using System.Globalization;

namespace Circus;

/// <summary>Two small generations for each log. Only UTC times and known codes can enter a report.</summary>
internal sealed class FeedbackLog(string folder)
{
    const int Limit = 4096;
    string PathFor(string file) => Path.Combine(folder, file);

    static string? Component(string code) => code switch
    {
        "JS_APP" => "App",
        "JS_CHAT" => "Chat",
        "WEBVIEW_READY" or "WEBVIEW_FAILED" or "CRASH_UI" => "WebView2",
        "APP_START" or "WINDOW_OPEN" or "WINDOW_CLOSE" or "CRASH_PROCESS" => "Circus",
        "RECORD_START" or "RECORD_STOP" => "Feedback",
        _ => null
    };

    public void StartRecording()
    {
        Directory.CreateDirectory(folder);
        File.Delete(PathFor("recording-previous.log"));
        File.Delete(PathFor("recording.log"));
        Add("RECORD_START", true);
    }

    public void Add(string code, bool recording)
    {
        if (Component(code) == null) return;
        Directory.CreateDirectory(folder);
        var line = $"{DateTime.UtcNow:O} {code}\n";
        Append("events.log", "previous.log", line);
        if (code is "JS_APP" or "JS_CHAT" or "WEBVIEW_FAILED" or "CRASH_UI" or "CRASH_PROCESS")
            File.WriteAllLines(PathFor("error.log"), Lines("previous.log").Concat(Lines("events.log")).TakeLast(100));
        if (recording) Append("recording.log", "recording-previous.log", line);
    }

    void Append(string current, string previous, string line)
    {
        var file = new FileInfo(PathFor(current));
        if (file.Exists && file.Length + line.Length > Limit)
            File.Move(file.FullName, PathFor(previous), overwrite: true);
        File.AppendAllText(file.FullName, line);
    }

    IEnumerable<string> Lines(string name)
    {
        var file = new FileInfo(PathFor(name));
        if (!file.Exists || file.Length > 2 * Limit) return [];
        return File.ReadAllLines(file.FullName).Where(line =>
            line.Length > 29 && line[28] == ' ' && Component(line[29..]) != null &&
            DateTime.TryParseExact(line[..28], "O", CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var time)
            && time.Kind == DateTimeKind.Utc);
    }

    public object[] Events() =>
        new[] { "previous.log", "events.log", "recording-previous.log", "recording.log", "error.log" }
            .SelectMany(Lines).Distinct().Order(StringComparer.Ordinal)
            .Select(line => new { time = line[..28], component = Component(line[29..]), code = line[29..] }).ToArray();
}
