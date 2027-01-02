using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Circus;

/// <summary>
/// The recordings of the last day. A file has the time of its start as its name. What the page knows of it, such as its
/// words, is in a JSON file next to it.
/// </summary>
internal sealed class RecordingFolder(string folder, int bytesPerSecond)
{
    public static readonly TimeSpan Kept = TimeSpan.FromDays(1);
    const string NameFormat = "yyyyMMdd-HHmmss-fff", Ending = ".wav";

    /// <param name="time">The start of the recording.</param>
    public string Name(DateTime time) => time.ToUniversalTime().ToString(NameFormat, CultureInfo.InvariantCulture);

    /// <exception cref="ArgumentException">This is no name of a recording.</exception>
    public string PathOf(string name) =>
        TimeOf(name) != null ? Path.Combine(folder, name + Ending) : throw new ArgumentException("Circus does not know this recording.");

    public void Create() => Directory.CreateDirectory(folder);

    /// <summary>Makes a recording of a whole WAV file, which ends now, and returns its name.</summary>
    public string Keep(byte[] sound, DateTime now, JsonElement about)
    {
        Create();
        var start = now - TimeSpan.FromSeconds((double)Math.Max(0, sound.Length - SoundFile.HeaderBytes) / bytesPerSecond);
        // Two windows can keep one in the same millisecond.
        while (File.Exists(PathOf(Name(start)))) start += TimeSpan.FromMilliseconds(1);
        var name = Name(start);
        File.WriteAllBytes(PathOf(name), sound);
        Note(name, about);
        return name;
    }

    /// <summary>The newest one comes first. about: what Note() got.</summary>
    /// <param name="without">The names of recordings that still run.</param>
    public object[] List(IReadOnlySet<string> without) =>
        [.. from file in Files()
            where !without.Contains(file.Name) && file.Info.Length > SoundFile.HeaderBytes
            orderby file.Name descending
            select new
            {
                name = file.Name,
                time = new DateTimeOffset(file.Time).ToUnixTimeMilliseconds(),
                seconds = (double)(file.Info.Length - SoundFile.HeaderBytes) / bytesPerSecond,
                about = ReadNote(file.Name)
            }];

    /// <summary>Keeps these values with the recording. Those with other names stay.</summary>
    public void Note(string name, JsonElement about)
    {
        // It can be deleted already, and then nobody needs its words.
        if (!File.Exists(PathOf(name))) return;
        var note = ReadNote(name) ?? [];
        foreach (var value in about.EnumerateObject()) note[value.Name] = JsonSerializer.SerializeToNode(value.Value);
        File.WriteAllText(NoteOf(name), note.ToJsonString());
    }

    public void Delete(string name)
    {
        File.Delete(PathOf(name));
        File.Delete(NoteOf(name));
    }

    /// <summary>Deletes the recordings that are older than a day.</summary>
    public void DeleteOld(DateTime now)
    {
        foreach (var file in Files().Where(file => now.ToUniversalTime() - file.Info.LastWriteTimeUtc > Kept))
        {
            try { Delete(file.Name); }
            // Another program reads it. It goes the next time.
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
        }
    }

    IEnumerable<(string Name, DateTime Time, FileInfo Info)> Files()
    {
        if (!Directory.Exists(folder)) return [];
        return from path in Directory.GetFiles(folder, "*" + Ending)
               let name = Path.GetFileNameWithoutExtension(path)
               let time = TimeOf(name)
               where time != null
               select (name, time.Value, new FileInfo(path));
    }

    static DateTime? TimeOf(string name) =>
        DateTime.TryParseExact(name, NameFormat, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var time) ? time : null;

    string NoteOf(string name) => Path.ChangeExtension(PathOf(name), ".json");

    JsonObject? ReadNote(string name)
    {
        try { return JsonNode.Parse(File.ReadAllText(NoteOf(name))) as JsonObject; }
        // A note that was cut off by a power failure counts as no note.
        catch (Exception e) when (e is IOException or JsonException) { return null; }
    }
}
