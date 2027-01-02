using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Circus;

/// <summary>
/// Super Whisper, a program of the user, turns a recording into text. It takes a file by a link and writes the text into
/// its own folder. Its mode "Circus" does not paste the text into the window in front, and it is on only for the recording.
/// </summary>
/// <param name="data">The folder where it keeps its modes and its recordings.</param>
/// <param name="open">Gives it a link, and starts it if it does not run.</param>
/// <param name="veil">Keeps its window out of sight with true, and gives the window back with false. It must not throw.</param>
/// <param name="patience">How long it may take for a mode and for the start of its work. It needs some seconds when it does not run yet.</param>
internal sealed class SuperWhisper(string data, int bytesPerSecond, Action<string> open, Func<bool, Task> veil, TimeSpan patience)
{
    public const string ModeKey = "circus", ModeName = "Circus";
    const string Usual = "default", FromFile = "From File";
    static readonly TimeSpan Look = TimeSpan.FromMilliseconds(150), LeastLimit = TimeSpan.FromSeconds(60);
    // One recording after the other, because the mode is the same for all.
    readonly SemaphoreSlim turn = new(1, 1);

    string Preferences => Path.Combine(data, "preferences.json");
    string Recordings => Path.Combine(data, "recordings");
    string PathOfMode(string key) => Path.Combine(data, "modes", key + ".json");

    /// <exception cref="IOException">There is no text, and the message says why.</exception>
    public async Task<string> Transcribe(byte[] sound)
    {
        await turn.WaitAsync();
        var file = Path.Combine(Path.GetTempPath(), $"circus-{Guid.NewGuid():N}.wav");
        try
        {
            CreateMode();
            await File.WriteAllBytesAsync(file, sound);
            var former = ActiveMode();
            try
            {
                await Switch(ModeKey);
                var before = Names();
                // Its window is there only after its start, so not before the change of the mode.
                await veil(true);
                open("superwhisper://file//" + file.Replace('\\', '/'));
                return await Text(before, LimitFor(sound.Length));
            }
            finally
            {
                await veil(false);
                // The mode of an app that Circus left hanging earlier is not the one of the user.
                await Switch(former is null or ModeKey ? Usual : former);
            }
        }
        finally
        {
            try { File.Delete(file); }
            // It still reads the file. Windows clears this folder.
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
            turn.Release();
        }
    }

    // As long as the sound itself, for a model that runs on a slow computer.
    TimeSpan LimitFor(int bytes) => LeastLimit + TimeSpan.FromSeconds((double)bytes / bytesPerSecond);

    /// <summary>The mode starts as a copy of the usual one. After that it belongs to the user, who can change all of it but the pasting.</summary>
    void CreateMode()
    {
        var isThere = File.Exists(PathOfMode(ModeKey));
        var mode = Read(PathOfMode(isThere ? ModeKey : Usual));
        if (isThere && (mode == null || mode["autoPaste"]?.GetValueKind() == JsonValueKind.False)) return;
        if (mode == null) throw new IOException("Super Whisper has no usual mode. Open it once and try again.");
        mode["key"] = ModeKey;
        mode["name"] = ModeName;
        mode["autoPaste"] = false;
        // Without it, version 1.8.3 lets its general setting decide and takes autoPaste out of the file.
        mode["overridesGlobal"] = true;
        var draft = PathOfMode(ModeKey) + ".new";
        File.WriteAllText(draft, mode.ToJsonString(new() { WriteIndented = true }));
        File.Move(draft, PathOfMode(ModeKey), overwrite: true);
        // It reads the change only at its start, and until then it would paste the text into the window in front.
        if (isThere) throw new IOException($"The mode “{ModeName}” of Super Whisper pasted each text. Circus turned that off. Quit Super Whisper, start it again and try once more.");
    }

    string? ActiveMode() => (string?)Read(Preferences)?["activeMode"];

    async Task Switch(string key)
    {
        if (ActiveMode() == key) return;
        open("superwhisper://mode?key=" + Uri.EscapeDataString(key));
        for (var since = Stopwatch.StartNew(); ActiveMode() != key; await Task.Delay(Look))
            // It reads its modes only at its start, and it does not take the link of a mode that it does not know.
            if (since.Elapsed > patience) throw new IOException(key == ModeKey
                ? $"Super Whisper does not know its new mode “{ModeName}” yet. Quit Super Whisper, start it again and try once more."
                : $"Super Whisper did not turn on its mode “{key}” again.");
    }

    HashSet<string> Names() => Directory.Exists(Recordings) ? [.. Directory.GetDirectories(Recordings).Select(path => Path.GetFileName(path))] : [];

    /// <summary>The user can speak into Super Whisper at the same time. The mode and the device tell which text is this one.</summary>
    async Task<string> Text(HashSet<string> before, TimeSpan limit)
    {
        for (var since = Stopwatch.StartNew(); since.Elapsed < limit; await Task.Delay(Look))
        {
            var made = Names().Except(before).ToList();
            // A recording without words gets no folder, and it says nothing about it.
            if (made.Count == 0 && since.Elapsed > patience) throw new IOException("Super Whisper made no text. Perhaps nobody speaks in the recording.");
            foreach (var name in made)
                if (Read(Path.Combine(Recordings, name, "meta.json")) is { } about && (string?)about["modeName"] == ModeName
                    && (string?)about["recordingDevice"] == FromFile && (string?)about["result"] is { } text)
                    return text;
        }
        throw new IOException("Super Whisper did not answer in time.");
    }

    // It can be writing the file at this moment.
    static JsonObject? Read(string path)
    {
        try { return JsonNode.Parse(File.ReadAllText(path)) as JsonObject; }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { return null; }
    }
}
