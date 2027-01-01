using System.Runtime.InteropServices;

namespace Circus;

/// <summary>All windows share one choice. The crash handler can run on a different thread.</summary>
internal sealed class FeedbackDiagnostics
{
    public static readonly FeedbackDiagnostics Current = new(InstallFolder.Data);
    readonly Lock gate = new();
    readonly string mode;
    readonly CrashReport crash;
    readonly FeedbackLog log;
    bool enabled, dumps, recording;
    readonly string mutexName;
    bool saveFailed;
    Guid epoch;

    public string Folder { get; }

    public FeedbackDiagnostics(string data)
    {
        Folder = Path.Combine(data, "Feedback");
        log = new FeedbackLog(Folder);
        crash = new CrashReport(Path.Combine(data, "crash-version.txt"));
        mode = Path.Combine(data, "feedback-mode.txt");
        var path = System.Text.Encoding.UTF8.GetBytes(Path.GetFullPath(mode).ToUpperInvariant());
        mutexName = "Circus.Feedback." + Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(path));
    }

    // Another process can share this profile. Keep the choice and the operation under the same lock.
    // The crash handler must not wait indefinitely for a stuck process.
    bool Access(Action action)
    {
        lock (gate)
        {
            try
            {
                using var mutex = new Mutex(false, mutexName);
                try
                {
                    if (!mutex.WaitOne(250)) return false;
                }
                catch (AbandonedMutexException) { } // We now own the lock. Read the last complete choice.
                try
                {
                    ReadMode();
                    action();
                    return true;
                }
                finally { mutex.ReleaseMutex(); }
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or WaitHandleCannotBeOpenedException)
            {
                return false;
            }
        }
    }

    void ReadMode()
    {
        enabled = dumps = false;
        if (saveFailed) return;
        try
        {
            using var file = File.OpenRead(mode);
            if (file.Length > 38) return;
            using var reader = new StreamReader(file);
            var fields = reader.ReadToEnd().Split(':');
            Guid generation = default;
            if (fields.Length > 2 || fields.Length == 2 && !Guid.TryParseExact(fields[1], "N", out generation)) return;
            enabled = fields[0] is "on" or "dumps";
            dumps = fields[0] == "dumps";
            if (generation != epoch) recording = false;
            epoch = generation;
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            enabled = true;
            epoch = default;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
        finally { if (!enabled) recording = false; }
    }

    public object State
    {
        get
        {
            object state = new { enabled = false, dumps = false, recording = false };
            Access(() => state = new { enabled, dumps, recording });
            return state;
        }
    }

    // A delayed press in another window must not turn collection back on.
    public void SetDumps(bool value) => Save(null, value);

    public void Configure(bool enabled, bool dumps) => Save(enabled, dumps);

    void Save(bool? collect, bool keepDumps)
    {
        lock (gate)
        {
            if (Access(() =>
            {
                if (collect == null && !enabled) return;
                // A recorder that missed both the off and on presses must not start again.
                var generation = enabled ? epoch : Guid.NewGuid();
                var choice = keepDumps ? "dumps" : "on";
                Directory.CreateDirectory(Path.GetDirectoryName(mode)!);
                var part = $"{mode}.{Environment.ProcessId}.part";
                File.WriteAllText(part, collect == false ? "off" : $"{choice}:{generation:N}");
                File.Move(part, mode, overwrite: true);
                saveFailed = false;
                if (collect == false)
                {
                    recording = false;
                    crash.Take();
                }
            })) return;
            // Do not fall back to the old file on the next event.
            saveFailed = true;
            recording = false;
            throw new IOException("Circus could not save the diagnostics setting.");
        }
    }

    public void Record(bool recording)
    {
        if (!Access(() =>
        {
            if (!enabled || this.recording == recording) return;
            this.recording = false;
            if (recording) log.StartRecording();
            else log.Add("RECORD_STOP", true);
            this.recording = recording;
        })) throw new IOException("Circus could not write the recording.");
    }

    void Add(string code)
    {
        try { log.Add(code, recording); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { recording = false; }
    }

    public void Event(string code) => Access(() =>
    {
        if (enabled) Add(code);
    });

    public void Crash(bool webView) => Access(() =>
    {
        if (!enabled) return;
        Add(webView ? "CRASH_UI" : "CRASH_PROCESS");
        crash.Record(Build.Current.Version);
        if (dumps && !webView) crash.Dump(Folder);
    });

    public string? TakeCrash()
    {
        string? result = null;
        Access(() =>
        {
            var version = crash.Take();
            if (enabled) result = version;
        });
        return result;
    }

    [DllImport("kernel32.dll")]
    static extern bool GetPhysicallyInstalledSystemMemory(out ulong kilobytes);

    public object Snapshot(Func<string> browserVersion)
    {
        object[] events = [];
        object system = new { };
        Access(() =>
        {
            if (!enabled) return;
            try { events = log.Events(); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
            system = new
            {
                Windows = Environment.OSVersion.Version.ToString(),
                Architecture = RuntimeInformation.OSArchitecture.ToString(),
                RAM = OperatingSystem.IsWindows() && GetPhysicallyInstalledSystemMemory(out var kb) ? $"{kb / 1024} MB" : "",
                Circus = Build.Current.Version,
                WebView2 = Version.TryParse(browserVersion().Split(' ')[0], out var version) ? version.ToString() : ""
            };
        });
        return new { events, system };
    }
}
