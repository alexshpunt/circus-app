// The files of the recordings and the way to Super Whisper, which the check plays, on each system. With the path of a built Circus.exe also the process that records.
// A computer without a microphone, such as the one of CI, checks there only that the process tells it and ends.
// Usage, from the root of the checkout: dotnet run --project checks/recorder [-- <Circus.exe>]
using System.Diagnostics;
using System.Text;
using System.Text.Json;
using Circus;

const int Rate = 16000, SecondBytes = Rate * 2;
var root = Directory.CreateTempSubdirectory("circus-recordings-").FullName;
try
{
    CheckFile();
    CheckFolder();
    Console.WriteLine("A recording is a whole file at each moment, and the folder keeps it for one day.");
    await CheckWhisper();
    Console.WriteLine("Super Whisper gives the text of its recording in its own mode, and the mode of the user comes back.");
    if (args is [var program]) await CheckProcess(program);
}
finally
{
    Directory.Delete(root, recursive: true);
}

// A crash or a power failure leaves the file as it is after a save.
void CheckFile()
{
    var path = Path.Combine(root, "sound.wav");
    using (var file = new SoundFile(path, Rate))
    {
        file.Add(new byte[SecondBytes]);
        file.Save();
        file.Add(new byte[100]);
        using var reader = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
        var whole = new byte[reader.Length];
        reader.ReadExactly(whole);
        Check(SoundBytes(whole) == SecondBytes, "the header of a running recording does not have the saved sound");
        Check(whole.Length == SoundFile.HeaderBytes + SecondBytes + 100, "the sound waits in the memory");
    }
    var bytes = File.ReadAllBytes(path);
    Check(SoundBytes(bytes) == SecondBytes + 100 && BitConverter.ToInt32(bytes, 4) == bytes.Length - 8, "the header of a complete recording");
    Check(Encoding.ASCII.GetString(bytes, 0, 4) + Encoding.ASCII.GetString(bytes, 8, 8) == "RIFFWAVEfmt ", "the file is no WAV");
    Check(BitConverter.ToInt32(bytes, 24) == Rate, "the rate");
}

void CheckFolder()
{
    var folder = new RecordingFolder(Path.Combine(root, "recordings"), SecondBytes);
    Check(folder.List(new HashSet<string>()).Length == 0, "a folder that is not there has recordings");
    folder.DeleteOld(DateTime.UtcNow);
    folder.Create();

    var now = DateTime.UtcNow;
    string first = Record(folder, now.AddHours(-2), 3), second = Record(folder, now.AddHours(-1), 1), running = Record(folder, now, 1);
    Record(folder, now.AddMinutes(-1), 0);
    folder.Note(first, Json("""{"sent":true}"""));
    folder.Note(first, Json("""{"text":"Привет"}"""));
    var list = Listed(folder, running);
    Check(list.Select(one => one.GetProperty("name").GetString()).SequenceEqual([second, first]), "the order, or an empty or running recording is in the list");
    Check(list[1].GetProperty("seconds").GetDouble() == 3, "the length");
    Check(list[1].GetProperty("about").GetProperty("sent").GetBoolean() && list[1].GetProperty("about").GetProperty("text").GetString() == "Привет", "the notes");
    Check(list[1].GetProperty("time").GetInt64() == new DateTimeOffset(now.AddHours(-2)).ToUnixTimeMilliseconds(), "the time of the start");

    // The page records a conversation itself.
    var said = folder.Keep(File.ReadAllBytes(folder.PathOf(first)), now, Json("""{"inTalk":true}"""));
    var again = folder.Keep(File.ReadAllBytes(folder.PathOf(first)), now, Json("""{"inTalk":true}"""));
    var kept = Listed(folder, running)[0];
    Check(said != again && kept.GetProperty("name").GetString() == again && kept.GetProperty("seconds").GetDouble() == 3 && kept.GetProperty("about").GetProperty("inTalk").GetBoolean(), "a piece of a conversation");
    Check(Math.Abs(kept.GetProperty("time").GetInt64() - new DateTimeOffset(now.AddSeconds(-3)).ToUnixTimeMilliseconds()) <= 2, "the time of the start of a piece");
    folder.Delete(said);
    folder.Delete(again);

    // A note that a power failure cut off.
    File.WriteAllText(Path.ChangeExtension(folder.PathOf(second), ".json"), "{\"sen");
    Check(Listed(folder, running)[0].GetProperty("about").ValueKind == JsonValueKind.Null, "a damaged note");

    File.SetLastWriteTimeUtc(folder.PathOf(first), now - RecordingFolder.Kept - TimeSpan.FromMinutes(1));
    File.SetLastWriteTimeUtc(folder.PathOf(second), now - RecordingFolder.Kept + TimeSpan.FromMinutes(1));
    folder.DeleteOld(now);
    Check(!File.Exists(folder.PathOf(first)) && !File.Exists(Path.ChangeExtension(folder.PathOf(first), ".json")), "an old recording stays");
    Check(File.Exists(folder.PathOf(second)), "a recording of the last day is gone");
    folder.Delete(second);
    Check(Directory.GetFiles(Path.Combine(root, "recordings"), second + "*").Length == 0, "a deleted recording left something");
    folder.Note(second, Json("""{"text":"late"}"""));
    Check(Directory.GetFiles(Path.Combine(root, "recordings"), second + "*").Length == 0, "late words bring a deleted recording back");

    foreach (var name in new[] { "../passwords", "a", "", second + "/../x" })
    {
        try { folder.PathOf(name); }
        catch (ArgumentException) { continue; }
        Check(false, $"the name {name} leads to a file");
    }
}

// Two recordings: one ends as usual, and the other because the app is gone.
async Task CheckProcess(string program)
{
    using var recorder = Process.Start(new ProcessStartInfo(program, ["--record"])
        { UseShellExecute = false, RedirectStandardInput = true, RedirectStandardOutput = true })!;
    string ended = Path.Combine(root, "ended.wav"), left = Path.Combine(root, "left.wav");
    try
    {
        var asked = Stopwatch.StartNew();
        var answer = await Ask("start", "a", ended);
        if (answer.GetProperty("type").GetString() == "failed")
        {
            Check(answer.GetProperty("reason").GetString() is "absent" or "denied" or "silent", "the reason: " + answer);
            Console.WriteLine($"There is no microphone to record with: {answer}");
        }
        else
        {
            Console.WriteLine($"The first sound was there after {asked.ElapsedMilliseconds} ms.");
            await Task.Delay(1500);
            Check((await Ask("end", "a")).GetProperty("type").GetString() == "ended", "the recording did not end");
            var seconds = (double)SoundBytes(File.ReadAllBytes(ended)) / SecondBytes;
            Check(seconds is > 1.3 and < 2.5, $"1.5 seconds became {seconds}");
            asked.Restart();
            Check((await Ask("start", "b", left)).GetProperty("type").GetString() == "started", "the second recording did not start");
            Console.WriteLine($"In the process that waited, it was there after {asked.ElapsedMilliseconds} ms.");
            await Task.Delay(700);
        }
        recorder.StandardInput.Close();
        Check(recorder.WaitForExit(5000), "the process stays without its app");
        if (File.Exists(left)) Check(SoundBytes(File.ReadAllBytes(left)) > SecondBytes / 2, "the recording of an app that is gone got lost");
        Console.WriteLine("The process records, and ends together with its app.");
    }
    finally
    {
        if (!recorder.HasExited) recorder.Kill();
    }

    async Task<JsonElement> Ask(string op, string name, string? path = null)
    {
        recorder.StandardInput.WriteLine(JsonSerializer.Serialize(new { op, name, path }));
        recorder.StandardInput.Flush();
        while (await recorder.StandardOutput.ReadLineAsync().WaitAsync(TimeSpan.FromSeconds(15)) is { } line)
            if (Json(line) is var told && told.GetProperty("type").GetString() != "level") return told;
        throw new InvalidOperationException("The process ended.");
    }
}

async Task CheckWhisper()
{
    var played = new PlayedWhisper(Path.Combine(root, "whisper"), SecondBytes);
    // It does not know the new mode yet. Its usual mode would paste the text into the window of the user, so it gets no file.
    Check((await Refusal(played)).Contains("start it again"), "the user does not learn what to do about the new mode");
    Check(played.Sound == null && played.Modes.Count == 0 && played.Active == "mail", "a recording went into the mode of the user");

    played.Restart();
    Check(await played.Whisper.Transcribe(new byte[500]) == "500 bytes", "the text is not the one of this recording");
    Check(played.Modes.SequenceEqual(["circus", "mail"]) && played.Active == "mail", "the mode of the user did not come back");
    var mode = played.Read("modes/circus.json");
    Check((string?)mode["voiceModelID"] == "fast" && (bool?)mode["autoPaste"] == false, "the mode is no copy of the usual one, or it pastes");
    Check((bool?)mode["overridesGlobal"] == true, "the general setting of Super Whisper decides about the pasting");
    Check(played.WasVeiled && !played.IsVeiled, "the window of Super Whisper shows, or the user does not get it back");
    Check(!File.Exists(OperatingSystem.IsWindows() ? played.Sound! : "/" + played.Sound), "the file stays");

    played.IsSilent = true;
    Check((await Refusal(played)).Contains("made no text"), "a recording without words has another reason");
    Check(played.Active == "mail", "the mode of the user did not come back after a failure");
    Check(!played.IsVeiled, "the user does not get the window back after a failure");

    // Version 1.8.3 took the setting out of a mode that was there before it.
    played.IsSilent = false;
    played.Sound = null;
    played.Write("modes/circus.json", """{"key":"circus","name":"Circus","voiceModelID":"own","autoPaste":null,"overridesGlobal":false}""");
    Check((await Refusal(played)).Contains("turned that off") && played.Sound == null, "a mode that pastes got a recording");
    mode = played.Read("modes/circus.json");
    Check((bool?)mode["autoPaste"] == false && (string?)mode["voiceModelID"] == "own", "the mode pastes still, or the choice of the user is gone");
    Check(await played.Whisper.Transcribe(new byte[700]) == "700 bytes", "the repaired mode gives no text");
}

async Task<string> Refusal(PlayedWhisper played)
{
    try { return "There is a text: " + await played.Whisper.Transcribe(new byte[500]); }
    catch (IOException e) { return e.Message; }
}

string Record(RecordingFolder folder, DateTime start, int seconds)
{
    var name = folder.Name(start);
    using var file = new SoundFile(folder.PathOf(name), Rate);
    file.Add(new byte[seconds * SecondBytes]);
    return name;
}

JsonElement[] Listed(RecordingFolder folder, string running) =>
    [.. folder.List(new HashSet<string> { running }).Select(one => JsonSerializer.SerializeToElement(one))];

static JsonElement Json(string text) => JsonSerializer.Deserialize<JsonElement>(text);
static int SoundBytes(byte[] file) => BitConverter.ToInt32(file, 40);

static void Check(bool isGood, string fault)
{
    if (!isGood) throw new InvalidOperationException("FAILED: " + fault);
}
