using Circus;
using System.Text.Json;

internal static class FeedbackDiagnosticsCheck
{
    static void Check(bool ok, string what)
    {
        if (!ok) throw new InvalidOperationException(what);
    }

    public static void Run(string root)
    {
        var app = new FeedbackDiagnostics(root);
        string FileInLog(string name) => Path.Combine(app.Folder, name);
        JsonElement Snapshot() => JsonSerializer.SerializeToElement(app.Snapshot(() => "130.0.1.2"));
        void State(bool enabled, bool dumps, bool recording) =>
            Check(JsonSerializer.Serialize(app.State) == JsonSerializer.Serialize(new { enabled, dumps, recording }), "diagnostics state");

        State(true, false, false);
        app.Record(true);
        State(true, false, true);
        app.Event("JS_CHAT");
        app.Event("JS_APP\nprivate");
        app.Record(false);
        var recording = File.ReadAllText(FileInLog("recording.log"));
        Check(recording.Contains("JS_CHAT") && recording.Contains("RECORD_STOP"), "manual recording");
        for (int i = 0; i < 400; i++) app.Event("WINDOW_OPEN");
        Check(File.Exists(FileInLog("previous.log")), "log rotation");
        Check(File.ReadAllText(FileInLog("recording.log")) == recording, "a stopped recording stays unchanged");
        Check(File.ReadAllText(FileInLog("error.log")).Contains("JS_CHAT"), "error survives rotation");
        foreach (var file in Directory.GetFiles(app.Folder, "*.log"))
        {
            Check(new FileInfo(file).Length <= 8192, "bounded log");
            Check(!File.ReadAllText(file).Contains("private"), "unknown codes stay out of logs");
        }
        File.AppendAllText(FileInLog("events.log"), "private JS_CHAT\n2026-12-01T12:00:00.0000000Z private\n");
        var snapshot = Snapshot();
        Check(!snapshot.ToString().Contains("private"), "damaged logs stay local");
        Check(snapshot.GetProperty("events").EnumerateArray().Any(row => row.GetProperty("code").GetString() == "JS_CHAT"), "saved error");
        Check(snapshot.GetProperty("system").GetProperty("WebView2").GetString() == "130.0.1.2", "browser version");

        foreach (bool dumps in new[] { false, true })
        {
            app.Configure(true, dumps);
            app = new FeedbackDiagnostics(root);
            State(true, dumps, false);
            app.Crash(webView: false);
            if (OperatingSystem.IsWindows())
                Check(File.Exists(FileInLog("crash.dmp")) == dumps, "host dump requires opt-in");
            app = new FeedbackDiagnostics(root);
            Check(app.TakeCrash() == Build.Current.Version, "first restart");
            app = new FeedbackDiagnostics(root);
            Check(app.TakeCrash() == null, "second restart");
        }

        app.Record(true);
        app.Crash(webView: true);
        var other = new FeedbackDiagnostics(root);
        other.Configure(false, false);
        File.Delete(FileInLog("crash.dmp"));
        var stopped = File.ReadAllText(FileInLog("recording.log"));
        app.Event("JS_APP");
        app.Crash(webView: false);
        Check(!File.Exists(Path.Combine(root, "crash-version.txt")), "a second copy must stop crash notes");
        Check(File.ReadAllText(FileInLog("recording.log")) == stopped, "no writes to an active recording while off");
        app.SetDumps(true);
        Check(!Snapshot().GetProperty("system").EnumerateObject().Any(), "a second copy must stop system details");
        State(false, false, false);
        Check(!File.Exists(FileInLog("crash.dmp")), "a second copy must stop dumps");
        var before = Directory.GetFiles(app.Folder, "*.log").Order().Select(File.ReadAllText).ToArray();
        app = new FeedbackDiagnostics(root);
        State(false, false, false);
        Check(app.TakeCrash() == null, "no pending crash while off");
        app.Event("JS_APP");
        app.Crash(webView: false);
        Check(!File.Exists(FileInLog("crash.dmp")) && !File.Exists(Path.Combine(root, "crash-version.txt")), "no crash evidence while off");
        Check(before.SequenceEqual(Directory.GetFiles(app.Folder, "*.log").Order().Select(File.ReadAllText)), "no writes while off");
        Check(Snapshot().GetProperty("events").GetArrayLength() == 0 && !Snapshot().GetProperty("system").EnumerateObject().Any(), "no data while off");
        var mode = Path.Combine(root, "feedback-mode.txt");
        File.WriteAllText(mode, "damaged");
        app = new FeedbackDiagnostics(root);
        State(false, false, false);
        app.Configure(true, true);
        app.Record(true);
        other.Configure(false, false);
        other.Configure(true, false);
        State(true, false, false);
        app.Record(true);
        var part = $"{mode}.{Environment.ProcessId}.part";
        Directory.CreateDirectory(part);
        try
        {
            app.Configure(false, false);
            throw new InvalidOperationException("A failed save must not restore the old choice.");
        }
        catch (IOException) { }
        State(false, false, false);
        Directory.Delete(part);
        app.Configure(true, false);
        State(true, false, false);
        File.Delete(mode);
        Directory.CreateDirectory(mode);
        try
        {
            app.Configure(false, false);
            throw new InvalidOperationException("A failed save must reach the window.");
        }
        catch (IOException) { }
        State(false, false, false);
        app = new FeedbackDiagnostics(root);
        State(false, false, false);
        Console.WriteLine("Local diagnostics rotate, retain the error and respect the user's choices after restart.");
    }
}
