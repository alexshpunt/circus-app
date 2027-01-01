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
    string webView2 = "";

    public string Folder { get; }

    public FeedbackDiagnostics(string data)
    {
        Folder = Path.Combine(data, "Feedback");
        log = new FeedbackLog(Folder);
        crash = new CrashReport(Path.Combine(data, "crash-version.txt"));
        mode = Path.Combine(data, "feedback-mode.txt");
        try
        {
            using var file = File.OpenRead(mode);
            if (file.Length > 5) return;
            using var reader = new StreamReader(file);
            var choice = reader.ReadToEnd();
            enabled = choice is "on" or "dumps";
            dumps = choice == "dumps";
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException) { enabled = true; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    public object State
    {
        get { lock (gate) return new { enabled, dumps, recording }; }
    }

    public string WebView2
    {
        set
        {
            lock (gate)
                if (enabled && Version.TryParse(value.Split(' ')[0], out var version)) webView2 = version.ToString();
        }
    }

    // A delayed press in another window must not turn collection back on.
    public void SetDumps(bool value)
    {
        lock (gate)
            if (enabled) Configure(true, value);
    }

    public void Configure(bool enabled, bool dumps)
    {
        lock (gate)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(mode)!);
                var part = $"{mode}.{Environment.ProcessId}.part";
                File.WriteAllText(part, !enabled ? "off" : dumps ? "dumps" : "on");
                File.Move(part, mode, overwrite: true);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                Disable();
                throw new IOException("Circus could not save the diagnostics setting.");
            }
            if (!enabled) Disable();
            else
            {
                this.enabled = true;
                this.dumps = dumps;
            }
        }
    }

    void Disable()
    {
        enabled = dumps = recording = false;
        webView2 = "";
        crash.Take();
    }

    public void Record(bool recording)
    {
        lock (gate)
        {
            if (!enabled || this.recording == recording) return;
            this.recording = false;
            try
            {
                if (recording) log.StartRecording();
                else log.Add("RECORD_STOP", true);
                this.recording = recording;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                throw new IOException("Circus could not write the recording.");
            }
        }
    }

    public void Event(string code)
    {
        lock (gate)
        {
            if (!enabled) return;
            try { log.Add(code, recording); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { recording = false; }
        }
    }

    public void Crash(bool webView)
    {
        lock (gate)
        {
            if (!enabled) return;
            Event(webView ? "CRASH_UI" : "CRASH_PROCESS");
            crash.Record(Build.Current.Version);
            if (dumps && !webView) crash.Dump(Folder);
        }
    }

    public string? TakeCrash()
    {
        lock (gate)
        {
            var version = crash.Take();
            return enabled ? version : null;
        }
    }

    [DllImport("kernel32.dll")]
    static extern bool GetPhysicallyInstalledSystemMemory(out ulong kilobytes);

    public object Snapshot()
    {
        lock (gate)
        {
            object[] events = [];
            if (!enabled) return new { events, system = new { } };
            try { events = log.Events(); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
            var system = new
            {
                Windows = Environment.OSVersion.Version.ToString(),
                Architecture = RuntimeInformation.OSArchitecture.ToString(),
                RAM = OperatingSystem.IsWindows() && GetPhysicallyInstalledSystemMemory(out var kb) ? $"{kb / 1024} MB" : "",
                Circus = Build.Current.Version,
                WebView2 = webView2
            };
            return new { events, system };
        }
    }
}
