using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;

namespace Circus;

// One feed per application, independent of the lifetime of the first window.
internal sealed class Preview : IDisposable
{
    /// <summary>The page of the windows. It changes only at the start and when the user takes the next one.</summary>
    public byte[] Page { get; private set; }
    /// <summary>The page changed. True when the user asked for it, so that no window waits.</summary>
    public event Action<bool>? Changed;
    /// <summary>The commit of a newer page that waits for the user, or null.</summary>
    public string? NextCommit => next?.Commit;
    /// <summary>Another page waits now, or none.</summary>
    public event Action? NextChanged;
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
    volatile NextPage? next;
    string pageCommit = "";
    bool hasPageOfWatcher;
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
            case JsonValueKind.Array when message[0].GetString() == "page": pageCommit = message[1].GetString()!; break;
            case JsonValueKind.Array when message[0].GetString() == "extension": TakeExtension(message[1]); break;
            case JsonValueKind.Array: AppMessage?.Invoke(message[0].GetString()!, message[1]); break;
        }
    }

    void TakePage(string html)
    {
        if (!html.StartsWith("<!doctype html>")) return;
        var bytes = Encoding.UTF8.GetBytes(html);
        var isShown = bytes.AsSpan().SequenceEqual(Page);
        // The first one belongs to the start: the page in the build can be older. The prototype has no work to disturb.
        if (!hasPageOfWatcher || Edition.Current.IsPrototype)
        {
            hasPageOfWatcher = true;
            if (isShown) return;
            Page = bytes;
            Changed?.Invoke(false);
            return;
        }
        // A reload in the middle of the work disturbs the user, so each later page waits.
        next = isShown ? null : new(bytes, pageCommit);
        NextChanged?.Invoke();
    }

    /// <summary>The user takes the page that waits.</summary>
    public void ShowNext()
    {
        if (next is not { } page) return;
        next = null;
        Page = page.Html;
        Changed?.Invoke(true);
    }

    sealed record NextPage(byte[] Html, string Commit);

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
