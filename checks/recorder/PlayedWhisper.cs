using System.Text.Json;
using System.Text.Json.Nodes;
using System.Web;
using Circus;

/// <summary>Plays Super Whisper: it has the same files and takes the same links. It also gets a recording of the user meanwhile.</summary>
sealed class PlayedWhisper
{
    readonly string data;
    public readonly List<string> Modes = [];
    public string? Sound;
    /// <summary>Nobody speaks in the next recording.</summary>
    public bool IsSilent;
    HashSet<string> known = [];
    public readonly SuperWhisper Whisper;

    public PlayedWhisper(string data, int bytesPerSecond)
    {
        this.data = data;
        Directory.CreateDirectory(Path.Combine(data, "modes"));
        Directory.CreateDirectory(Path.Combine(data, "recordings", "1"));
        Write("modes/default.json", """{"key":"default","name":"Default","voiceModelID":"fast","autoPaste":null}""");
        Write("recordings/1/meta.json", """{"modeName":"Circus","recordingDevice":"From File","result":"An old text"}""");
        Active = "mail";
        Whisper = new SuperWhisper(data, bytesPerSecond, link => Task.Run(() => Open(new Uri(link))), TimeSpan.FromSeconds(2));
        Restart();
    }

    /// <summary>It reads its modes only then. "mail" is a mode of the user.</summary>
    public void Restart() => known = [.. Directory.GetFiles(Path.Combine(data, "modes")).Select(file => Path.GetFileNameWithoutExtension(file)), "mail"];

    public string Active
    {
        get => (string)Read("preferences.json")["activeMode"]!;
        set => Write("preferences.json", JsonSerializer.Serialize(new { activeMode = value }));
    }

    public JsonNode Read(string file) => JsonNode.Parse(File.ReadAllText(Path.Combine(data, file)))!;
    void Write(string file, string text) => File.WriteAllText(Path.Combine(data, file), text);

    void Open(Uri link)
    {
        if (link.Host == "mode")
        {
            var key = HttpUtility.ParseQueryString(link.Query)["key"]!;
            if (known.Contains(key)) Modes.Add(Active = key);
            return;
        }
        Sound = link.AbsolutePath.TrimStart('/');
        if (IsSilent) return;
        var bytes = File.ReadAllBytes(OperatingSystem.IsWindows() ? Sound : "/" + Sound);
        var own = (string)Read($"modes/{Active}.json")["name"]!;
        foreach (var (name, mode, recordingDevice, result) in new[] { ("2", "Mail", "Microphone", "Words of the user"), ("3", own, "Microphone", "Words of the user"), ("4", own, "From File", $"{bytes.Length} bytes") })
        {
            Directory.CreateDirectory(Path.Combine(data, "recordings", name));
            // The file is there before its text.
            Write($"recordings/{name}/meta.json", "{\"modeName\":");
            Thread.Sleep(200);
            Write($"recordings/{name}/meta.json", JsonSerializer.Serialize(new { modeName = mode, recordingDevice, result }));
        }
    }
}
