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
    public bool IsDeaf;
    public readonly SuperWhisper Whisper;

    public PlayedWhisper(string data, int bytesPerSecond)
    {
        this.data = data;
        Directory.CreateDirectory(Path.Combine(data, "modes"));
        Directory.CreateDirectory(Path.Combine(data, "recordings", "1"));
        Write("modes/default.json", """{"key":"default","name":"Default","voiceModelID":"fast","autoPaste":null}""");
        Write("recordings/1/meta.json", """{"modeName":"Circus","result":"An old text"}""");
        Active = "mail";
        Whisper = new SuperWhisper(data, bytesPerSecond, link => Task.Run(() => Open(new Uri(link))));
    }

    public string Active
    {
        get => (string)Read("preferences.json")["activeMode"]!;
        set => Write("preferences.json", JsonSerializer.Serialize(new { activeMode = value }));
    }

    public JsonNode Read(string file) => JsonNode.Parse(File.ReadAllText(Path.Combine(data, file)))!;
    void Write(string file, string text) => File.WriteAllText(Path.Combine(data, file), text);

    void Open(Uri link)
    {
        if (IsDeaf) return;
        if (link.Host == "mode")
        {
            Modes.Add(Active = HttpUtility.ParseQueryString(link.Query)["key"]!);
            return;
        }
        Sound = link.AbsolutePath.TrimStart('/');
        var bytes = File.ReadAllBytes(OperatingSystem.IsWindows() ? Sound : "/" + Sound);
        foreach (var (name, mode, result) in new[] { ("2", "Mail", "Words of the user"), ("3", (string)Read($"modes/{Active}.json")["name"]!, $"{bytes.Length} bytes") })
        {
            Directory.CreateDirectory(Path.Combine(data, "recordings", name));
            // The file is there before its text.
            Write($"recordings/{name}/meta.json", "{\"modeName\":");
            Thread.Sleep(200);
            Write($"recordings/{name}/meta.json", JsonSerializer.Serialize(new { modeName = mode, result }));
        }
    }
}
