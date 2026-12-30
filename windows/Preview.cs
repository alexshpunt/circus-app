using System.Collections.Concurrent;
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
    /// <summary>The WSL distribution of the agents. Null when they run on Windows.</summary>
    public string? Distribution { get; }
    /// <summary>Without it, nothing tells that a new build works but its page.</summary>
    public bool HasWatcher { get; }
    readonly Watcher watcher;
    // The files of extensions that the watcher still reads, by the number of the request.
    readonly ConcurrentDictionary<int, TaskCompletionSource<string?>> reading = new();
    int lastReading;
    // The addresses of the running servers of extensions, from the watcher.
    volatile string[] servers = [];

    public Preview(StartOptions options, AgentPlace place)
    {
        using var file = typeof(Preview).Assembly.GetManifestResourceStream(Edition.Current.FirstPage)!;
        using var buffer = new MemoryStream();
        file.CopyTo(buffer);
        Page = buffer.ToArray();

        Distribution = (place as AgentPlace.Wsl)?.Distribution;
        HasWatcher = place is not AgentPlace.Lost;
        watcher = new Watcher(place, publishes: options.Updates == null);
        watcher.Line += Take;
        watcher.Unavailable += message =>
            AgentMessage?.Invoke(JsonSerializer.SerializeToElement(new { op = "unavailable", message }));
        watcher.Start();
    }

    // A string is a page, an object belongs to the agents, and an array is for the app itself: see src/app-pipe.mjs.
    void Take(string line)
    {
        JsonElement message;
        try { message = JsonSerializer.Deserialize<JsonElement>(line); }
        // The last line of a watcher that ended can be cut off.
        catch (JsonException) { return; }
        switch (message.ValueKind)
        {
            case JsonValueKind.String: TakePage(message.GetString()!); break;
            case JsonValueKind.Object: AgentMessage?.Invoke(message); break;
            // At once: the page can ask for the address with the next message.
            case JsonValueKind.Array when message[0].GetString() == "servers": servers = message[1].Deserialize<string[]>()!; break;
            case JsonValueKind.Array when message[0].GetString() == "extension": TakeExtension(message[1]); break;
            case JsonValueKind.Array: AppMessage?.Invoke(message[0].GetString()!, message[1]); break;
        }
    }

    void TakePage(string html)
    {
        if (!html.StartsWith("<!doctype html>")) return;
        var bytes = Encoding.UTF8.GetBytes(html);
        if (bytes.AsSpan().SequenceEqual(Page)) return;
        Page = bytes;
        Changed?.Invoke();
    }

    /// <summary>The text of a file of an extension. Null when there is none or the watcher does not answer.</summary>
    public async Task<string?> ReadExtension(string address)
    {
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

    public void SendToAgents(JsonElement message) => watcher.Send(message);

    // Windows Forms disposes the application when its loop ends, and Main does it again.
    public void Dispose() => watcher.Dispose();
}
