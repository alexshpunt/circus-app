using System.ComponentModel;
using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace Circus;

/// <summary>
/// The recordings of all windows: it has the process that records, see <see cref="RecorderProgram"/>, and the folder with
/// the files. All of it runs on the thread of the windows, but the files and the process do not hold it up.
/// </summary>
internal sealed class RecorderDesk : IDisposable
{
    static readonly TimeSpan StartLimit = TimeSpan.FromSeconds(8), EndLimit = TimeSpan.FromSeconds(5), CloseLimit = TimeSpan.FromSeconds(3), CleanEvery = TimeSpan.FromMinutes(15);

    readonly RecordingFolder folder = new(Path.Combine(InstallFolder.Data, "recordings"), Microphone.Rate * Microphone.SampleBytes);
    readonly Dictionary<string, Take> takes = [];
    readonly SynchronizationContext windows = SynchronizationContext.Current!;
    readonly System.Windows.Forms.Timer cleaning = new() { Interval = (int)CleanEvery.TotalMilliseconds };
    Process? process;
    bool disposed;

    /// <summary>The number of the process that records. It has the name of the app, and it is no other copy of it.</summary>
    public static int? ProcessId { get; private set; }

    /// <summary>A recording that runs in this window.</summary>
    sealed record Take(SessionWindow Window)
    {
        public readonly TaskCompletionSource<Problem?> Started = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public readonly TaskCompletionSource<Problem?> Ended = new(TaskCreationOptions.RunContinuationsAsynchronously);
    }

    /// <param name="reason">As in <see cref="RecorderProgram"/>, or "recorder" when its process does not answer.</param>
    sealed record Problem(string reason, string? message = null);

    public RecorderDesk()
    {
        cleaning.Tick += (_, _) => Clean();
        cleaning.Start();
    }

    /// <summary>Starts the process before the user needs it, and deletes the recordings of yesterday.</summary>
    public void Prepare()
    {
        Clean();
        if (process == null && !disposed) StartProcess();
    }

    void Clean() => Task.Run(() => folder.DeleteOld(DateTime.UtcNow));

    /// <summary>
    /// Answers { op } of a page. "start" gives { name } or { problem }, "stop" gives { problem } after the file is complete,
    /// "drop" deletes the recording, also while it runs, "list" gives the recordings, and "note" keeps { about } with one.
    /// "keep" makes a recording of { data, about }, a WAV file in Base64 that the page recorded, and gives { name }.
    /// </summary>
    public async Task<(object? Result, string? Error)> Answer(SessionWindow window, JsonElement message)
    {
        string Name() => message.GetProperty("name").GetString()!;
        try
        {
            switch (message.GetProperty("op").GetString())
            {
                case "start": return (await Start(window), null);
                case "stop": return (new { problem = await Stop(Name()) }, null);
                case "drop":
                    await Stop(Name());
                    await Task.Run(() => folder.Delete(Name()));
                    return (null, null);
                case "list":
                    var running = takes.Keys.ToHashSet();
                    return (await Task.Run(() => folder.List(running)), null);
                case "note":
                    await Task.Run(() => folder.Note(Name(), message.GetProperty("about")));
                    return (null, null);
                case "keep":
                    var sound = message.GetProperty("data").GetBytesFromBase64();
                    return (new { name = await Task.Run(() => folder.Keep(sound, DateTime.UtcNow, message.GetProperty("about"))) }, null);
                default: throw new ArgumentException("Circus does not know this operation of the recordings.");
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or FormatException)
        {
            return (null, e.Message);
        }
    }

    /// <summary>The file of a recording, for the page. Null when it is gone.</summary>
    public Stream? Open(string name)
    {
        try { return new FileStream(folder.PathOf(name), FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException) { return null; }
    }

    /// <summary>The page of this window is gone. Its microphone closes, and the recording stays.</summary>
    public void Leave(SessionWindow window)
    {
        foreach (var name in takes.Where(entry => entry.Value.Window == window).Select(entry => entry.Key).ToArray()) _ = Stop(name);
    }

    async Task<object> Start(SessionWindow window)
    {
        folder.Create();
        if (process == null) StartProcess();
        if (process == null) return new { problem = new Problem("recorder") };

        var name = folder.Name(DateTime.UtcNow);
        var take = takes[name] = new Take(window);
        Send(new { op = "start", name, path = folder.PathOf(name) });
        var problem = await Within(take.Started.Task, StartLimit);
        if (problem == null) return new { name };
        takes.Remove(name);
        return new { problem };
    }

    /// <summary>Does nothing for a recording that does not run.</summary>
    async Task<Problem?> Stop(string name)
    {
        if (!takes.TryGetValue(name, out var take)) return null;
        Send(new { op = "end", name });
        var problem = await Within(take.Ended.Task, EndLimit);
        takes.Remove(name);
        // The file is complete without its process, but for the last second.
        return problem is { reason: "recorder" } && File.Exists(folder.PathOf(name)) ? null : problem;
    }

    // A process that hangs can have the microphone open, so it goes.
    async Task<Problem?> Within(Task<Problem?> answer, TimeSpan limit)
    {
        try { return await answer.WaitAsync(limit); }
        catch (TimeoutException)
        {
            process?.Kill();
            return new Problem("recorder");
        }
    }

    void StartProcess()
    {
        var utf8 = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false);
        try
        {
            process = Process.Start(new ProcessStartInfo(InstallFolder.Program, [RecorderProgram.Argument])
            {
                UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true,
                StandardInputEncoding = utf8, StandardOutputEncoding = utf8
            })!;
            ProcessId = process.Id;
            _ = Task.Run(() => Follow(process));
        }
        // The page records itself then.
        catch (Win32Exception) { process = null; }
    }

    async Task Follow(Process running)
    {
        try
        {
            while (await running.StandardOutput.ReadLineAsync() is { } line)
            {
                var message = JsonSerializer.Deserialize<JsonElement>(line);
                windows.Post(_ => Receive(message), null);
            }
        }
        catch (Exception e) when (e is IOException or ObjectDisposedException or JsonException) { /* The process is gone. */ }
        windows.Post(_ => End(running), null);
    }

    void Receive(JsonElement message)
    {
        var name = message.GetProperty("name").GetString()!;
        if (!takes.TryGetValue(name, out var take)) return;
        switch (message.GetProperty("type").GetString())
        {
            case "started": take.Started.TrySetResult(null); break;
            case "level": take.Window.Post(new { type = "recordings", name, power = message.GetProperty("power").GetDouble() }); break;
            case "ended": take.Ended.TrySetResult(null); break;
            case "failed":
                var problem = new Problem(message.GetProperty("reason").GetString()!, message.TryGetProperty("message", out var words) ? words.GetString() : null);
                take.Started.TrySetResult(problem);
                take.Ended.TrySetResult(problem);
                break;
        }
    }

    // The next recording starts it again.
    void End(Process ended)
    {
        if (process != ended) return;
        process = null;
        ProcessId = null;
        ended.Dispose();
        foreach (var take in takes.Values)
        {
            take.Started.TrySetResult(new Problem("recorder"));
            take.Ended.TrySetResult(new Problem("recorder"));
        }
    }

    void Send(object message)
    {
        try
        {
            process?.StandardInput.WriteLine(JsonSerializer.Serialize(message));
            process?.StandardInput.Flush();
        }
        catch (IOException) { /* It ended, see Follow(). */ }
    }

    /// <summary>Waits until the process is gone. Its files are those of the app, and an update moves them next.</summary>
    public void Dispose()
    {
        if (disposed) return;
        disposed = true;
        cleaning.Dispose();
        if (process is not { } running) return;
        process = null;
        ProcessId = null;
        try
        {
            running.StandardInput.Close();
            if (running.WaitForExit(CloseLimit)) return;
            running.Kill();
            running.WaitForExit(CloseLimit);
        }
        catch (Exception e) when (e is IOException or Win32Exception or InvalidOperationException) { /* It is gone already. */ }
        finally { running.Dispose(); }
    }
}
