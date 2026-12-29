using System.Collections.Concurrent;
using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace Circus;

// One feed per application, independent of the lifetime of the first window.
internal sealed class Preview : IDisposable
{
    public byte[] Page { get; private set; }
    public event Action? Changed;
    public event Action<JsonElement>? AgentMessage;
    /// <summary>A message of the watcher to the app itself: its name and its value.</summary>
    public event Action<string, JsonElement>? AppMessage;
    // The feed also carries the messages of the chats to the agents and back.
    public bool HasAgents => process != null;
    /// <summary>The WSL distribution of the agents. Null without agents.</summary>
    public string? Distribution { get; }
    readonly Process? process;
    // The files of extensions that the watcher still reads, by the number of the request.
    readonly ConcurrentDictionary<int, TaskCompletionSource<string?>> reading = new();
    int lastReading;
    bool disposed;
    // The addresses of the running servers of extensions, from the watcher.
    volatile string[] servers = [];

    public Preview(StartOptions options)
    {
        using var file = typeof(Preview).Assembly.GetManifestResourceStream(Edition.Current.FirstPage)!;
        using var buffer = new MemoryStream();
        file.CopyTo(buffer);
        Page = buffer.ToArray();
        if (options.Live is not var (distro, checkout)) return;

        var info = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "wsl.exe"))
        {
            ArgumentList = { "--distribution", distro, "--cd", checkout, "--exec" },
            CreateNoWindow = true,
            UseShellExecute = false,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            StandardInputEncoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false),
            StandardOutputEncoding = Encoding.UTF8
        };
        ChooseWatcher(info, publishes: options.Updates == null);
        try
        {
            process = Process.Start(info);
            if (process == null) return;
            Distribution = distro;
            _ = ReadPages(process.StandardOutput);
        }
        catch (System.ComponentModel.Win32Exception) { /* Use the embedded page without WSL. */ }
    }

    // A package has the watcher and the agent host of its own commit. A build by hand uses those of the checkout.
    static void ChooseWatcher(ProcessStartInfo info, bool publishes)
    {
        if (!Directory.Exists(Path.Combine(InstallFolder.App, "wsl")))
        {
            info.ArgumentList.Add("/usr/bin/node");
            info.ArgumentList.Add("src/windows-preview.mjs");
            return;
        }

        info.ArgumentList.Add("/bin/sh");
        info.ArgumentList.Add("-c");
        info.ArgumentList.Add("exec /usr/bin/node \"$CIRCUS_APP/wsl/src/windows-preview.mjs\"");
        // WSL translates the paths of the variables with /p.
        info.Environment["CIRCUS_APP"] = InstallFolder.App;
        info.Environment["CIRCUS_FEED"] = publishes ? InstallFolder.Feed : "";
        info.Environment["CIRCUS_FOLLOW"] = Edition.Current.Follows ?? "";
        info.Environment["WSLENV"] = $"{Environment.GetEnvironmentVariable("WSLENV")}:CIRCUS_APP/p:CIRCUS_FEED/p:CIRCUS_FOLLOW".TrimStart(':');
    }

    async Task ReadPages(StreamReader reader)
    {
        try
        {
            while (await reader.ReadLineAsync().ConfigureAwait(false) is string line)
            {
                if (line.StartsWith('{')) AgentMessage?.Invoke(JsonSerializer.Deserialize<JsonElement>(line));
                if (line.StartsWith('['))
                {
                    var message = JsonSerializer.Deserialize<JsonElement>(line);
                    if (message[0].GetString() == "extension") TakeExtension(message[1]);
                    // At once: the page can ask for the address with the next message.
                    else if (message[0].GetString() == "servers") servers = message[1].Deserialize<string[]>()!;
                    else AppMessage?.Invoke(message[0].GetString()!, message[1]);
                }
                if (!line.StartsWith('"')) continue;
                var html = JsonSerializer.Deserialize<string>(line);
                if (html?.StartsWith("<!doctype html>") != true) continue;
                var bytes = Encoding.UTF8.GetBytes(html);
                if (bytes.AsSpan().SequenceEqual(Page)) continue;
                Page = bytes;
                Changed?.Invoke();
            }
        }
        catch (Exception e) when (e is IOException or ObjectDisposedException or JsonException)
        {
            // Keep the last complete page when the live feed ends.
        }
    }

    /// <summary>The text of a file of an extension. Null when there is none or the watcher does not answer.</summary>
    public async Task<string?> ReadExtension(string address)
    {
        if (process == null) return null;
        var id = Interlocked.Increment(ref lastReading);
        var answer = reading[id] = new(TaskCreationOptions.RunContinuationsAsynchronously);
        SendToAgents(JsonSerializer.SerializeToElement(new { op = "extension", id, address }));
        try
        {
            return await answer.Task.WaitAsync(TimeSpan.FromSeconds(10));
        }
        catch (TimeoutException)
        {
            return null;
        }
        finally
        {
            reading.TryRemove(id, out _);
        }
    }

    /// <summary>Whether a server of an extension runs at this address.</summary>
    public bool IsServer(string address) =>
        servers.Any(server => address.StartsWith(server + "/", StringComparison.Ordinal));

    void TakeExtension(JsonElement file)
    {
        if (reading.TryGetValue(file.GetProperty("id").GetInt32(), out var answer))
            answer.TrySetResult(file.GetProperty("text").GetString());
    }

    public void SendToAgents(JsonElement message)
    {
        try
        {
            process?.StandardInput.WriteLine(JsonSerializer.Serialize(message));
            process?.StandardInput.Flush();
        }
        catch (IOException) { /* The feed ended. The page keeps the message as unsent. */ }
    }

    // Windows Forms disposes the application when its loop ends, and Main does it again.
    public void Dispose()
    {
        if (disposed) return;
        disposed = true;
        process?.StandardInput.Close();
        process?.Dispose();
    }
}
