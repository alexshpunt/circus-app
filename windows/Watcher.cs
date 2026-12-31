using System.ComponentModel;
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Circus;

/// <summary>
/// The program of Circus that talks to Circus Core: in WSL, where it also builds the page from the checkout, or on
/// Windows. When it does not start, the pages learn why, and one of them can start it again.
/// </summary>
internal sealed partial class Watcher : IDisposable
{
    // A distribution that starts first needs some seconds, and more on a busy computer.
    static readonly TimeSpan Patience = TimeSpan.FromSeconds(60), EndLimit = TimeSpan.FromSeconds(2);
    const string Started = "[\"started\",true]";
    const int KeptWords = 5;
    // The wsl.exe of a Windows without WSL, and an old one, write UTF-16 in the language of Windows.
    const string NoWsl = "WSL is not installed, is too old or does not have this distribution.";

    /// <summary>A line of its output, see src/app-pipe.mjs.</summary>
    public event Action<string>? Line;
    /// <summary>Why the agents are not there. The words are for the user.</summary>
    public event Action<string>? Unavailable;

    readonly AgentPlace place;
    readonly bool publishes;
    readonly Lock gate = new();
    Process? process;
    string? problem;
    bool isStarting, isJoined, disposed;

    public Watcher(AgentPlace place, bool publishes) => (this.place, this.publishes) = (place, publishes);

    public async void Start()
    {
        lock (gate)
        {
            if (isStarting || process != null || disposed) return;
            isStarting = true;
            problem = null;
        }
        try
        {
            var info = place switch
            {
                AgentPlace.Wsl wsl => InWsl(wsl),
                AgentPlace.Windows => OnWindows(await Task.Run(() => NodeProgram.Find(() =>
                    Report("Circus downloads Node.js, which the agents need. This happens only once.")))),
                _ => throw new InvalidOperationException("The chats of this Circus are in WSL, but it does not know where. Start it with its shortcut on the desktop, or install it again.")
            };
            var next = Process.Start(info)!;
            lock (gate)
            {
                process = next;
                isStarting = false;
                if (disposed) next.StandardInput.Close();
                else if (isJoined) Write("""{"op":"join"}""");
            }
            _ = Follow(next);
        }
        catch (Exception e) when (e is Win32Exception or InvalidOperationException or HttpRequestException or IOException
            or InvalidDataException or UnauthorizedAccessException or OperationCanceledException)
        {
            lock (gate) isStarting = false;
            Report(place is AgentPlace.Lost ? e.Message : Explain(e.Message));
        }
    }

    async Task Follow(Process running)
    {
        var words = new Queue<string>();
        string? cause = null;
        void Keep(string? line)
        {
            if (string.IsNullOrWhiteSpace(line)) return;
            if (line.Contains('\0')) line = NoWsl;
            lock (words)
            {
                if (Cause().IsMatch(line)) cause ??= line.Trim();
                if (words.Contains(line)) return;
                words.Enqueue(line.Trim());
                if (words.Count > KeptWords) words.Dequeue();
            }
        }
        running.ErrorDataReceived += (_, args) => Keep(args.Data);
        running.BeginErrorReadLine();
        var isStarted = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _ = TellDelay(isStarted.Task);
        try
        {
            while (await running.StandardOutput.ReadLineAsync().ConfigureAwait(false) is { } line)
            {
                if (line == Started)
                {
                    isStarted.TrySetResult();
                    lock (gate) problem = null;
                }
                // wsl.exe tells its errors here too.
                if (line is ['"' or '{' or '[', ..]) Line?.Invoke(line);
                else Keep(line);
            }
        }
        catch (Exception e) when (e is IOException or ObjectDisposedException) { /* The process is gone. */ }
        isStarted.TrySetResult();
        lock (gate)
        {
            if (disposed) return;
            process = null;
        }
        // The words of the end can come after the end of the output. A program that it started can keep them open.
        using (running)
        using (var limit = new CancellationTokenSource(EndLimit))
        {
            try { await running.WaitForExitAsync(limit.Token); }
            catch (OperationCanceledException) { }
        }
        lock (words) Report(Explain(cause ?? string.Join('\n', words)));
    }

    // Node.js prints the code, the error and its stack. Only the error helps the user.
    [GeneratedRegex(@"^\s*\w*Error( \[\w+\])?: ")]
    private static partial Regex Cause();

    async Task TellDelay(Task started)
    {
        if (await Task.WhenAny(started, Task.Delay(Patience)) != started)
            Report(Explain($"it has not answered for {Patience.TotalSeconds:0} seconds. Circus goes on waiting."));
    }

    string Explain(string reason)
    {
        var start = place is AgentPlace.Wsl { Distribution: var distribution }
            ? $"The chats of this Circus are in WSL ({distribution}), and it does not answer"
            : "The part of Circus that talks to the agents did not start";
        return reason == "" ? start + "." : $"{start}: {reason}";
    }

    void Report(string message)
    {
        lock (gate) problem = message;
        Unavailable?.Invoke(message);
    }

    /// <summary>Gives it a message of a page, see src/real/hosts.mjs.</summary>
    public void Send(JsonElement message)
    {
        var op = message.GetProperty("op").GetString();
        string? known;
        lock (gate)
        {
            if (op == "join") isJoined = true;
            if (process != null && !disposed) Write(JsonSerializer.Serialize(message));
            known = problem;
        }
        if (known == null) return;
        // A page that opens after the failure hears of it too, and the user can try again.
        if (op == "join") Unavailable?.Invoke(known);
        if (op == "connect") Start();
    }

    void Write(string line)
    {
        try
        {
            process!.StandardInput.WriteLine(line);
            process.StandardInput.Flush();
        }
        catch (IOException) { /* It ended. The page keeps the message as unsent. */ }
    }

    ProcessStartInfo InWsl(AgentPlace.Wsl wsl)
    {
        var info = Piped(Path.Combine(Environment.SystemDirectory, "wsl.exe"), "--distribution", wsl.Distribution, "--cd", wsl.Checkout, "--exec");
        // Without it, also a present wsl.exe tells its errors in UTF-16.
        info.Environment["WSL_UTF8"] = "1";
        // A package has the watcher and the agent host of its own commit. A build by hand uses those of the checkout.
        if (!Directory.Exists(Path.Combine(InstallFolder.App, "wsl")))
        {
            info.ArgumentList.Add("/usr/bin/node");
            info.ArgumentList.Add("src/windows-preview.mjs");
            return info;
        }

        info.ArgumentList.Add("/bin/sh");
        info.ArgumentList.Add("-c");
        info.ArgumentList.Add("exec /usr/bin/node \"$CIRCUS_APP/wsl/src/windows-preview.mjs\"");
        // WSL translates the paths of the variables with /p.
        info.Environment["CIRCUS_APP"] = InstallFolder.App;
        info.Environment["CIRCUS_FEED"] = publishes && !Edition.Current.IsPrototype ? InstallFolder.Feed : "";
        info.Environment["CIRCUS_FOLLOW"] = Edition.Current.Follows ?? "";
        info.Environment["CIRCUS_PROTOTYPE"] = Edition.Current.IsPrototype ? "1" : "";
        info.Environment["WSLENV"] = $"{Environment.GetEnvironmentVariable("WSLENV")}:CIRCUS_APP/p:CIRCUS_FEED/p:CIRCUS_FOLLOW:CIRCUS_PROTOTYPE".TrimStart(':');
        return info;
    }

    static ProcessStartInfo OnWindows(string node) => Piped(node, Path.Combine(InstallFolder.App, "wsl", "src", "windows-agents.mjs"));

    static ProcessStartInfo Piped(string program, params string[] arguments) => new(program, arguments)
    {
        CreateNoWindow = true,
        UseShellExecute = false,
        RedirectStandardInput = true,
        RedirectStandardOutput = true,
        RedirectStandardError = true,
        StandardInputEncoding = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false),
        StandardOutputEncoding = Encoding.UTF8,
        StandardErrorEncoding = Encoding.UTF8
    };

    public void Dispose()
    {
        lock (gate)
        {
            if (disposed) return;
            disposed = true;
            process?.StandardInput.Close();
            process?.Dispose();
        }
    }
}
