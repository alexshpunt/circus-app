using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;

namespace Circus;

/// <summary>
/// The Super Whisper of this computer, for the pages. It puts each text into the clipboard, so the clipboard gets back what
/// the user had there. All of it runs on the thread of the windows.
/// </summary>
internal static class SuperWhisperDesk
{
    static readonly TimeSpan Look = TimeSpan.FromMilliseconds(100), CopyLimit = TimeSpan.FromSeconds(3), Patience = TimeSpan.FromSeconds(10);
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    static readonly string Program = Path.Combine(Local, "superwhisper", "Superwhisper.exe");
    static readonly SuperWhisper Whisper = new(Path.Combine(Local, "com.superwhisper.app"), Microphone.Rate * Microphone.SampleBytes, Open, SuperWhisperWindow.Veil, Patience);

    public static bool IsHere => File.Exists(Program);

    /// <summary>Answers { data }, a WAV file in Base64, with its text.</summary>
    public static async Task<(string? Result, string? Error)> Answer(JsonElement message)
    {
        try
        {
            var held = Held();
            var text = await Whisper.Transcribe(message.GetProperty("data").GetBytesFromBase64());
            _ = GiveBack(held, text);
            return (text, null);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or FormatException) { return (null, e.Message); }
        catch (Win32Exception) { return (null, "Super Whisper did not start."); }
    }

    // The link can start the program, which then runs longer than Circus. So the shell starts it, and it gets no handles of Circus.
    static void Open(string link)
    {
        using var started = Process.Start(new ProcessStartInfo(Program, [link]) { UseShellExecute = true });
    }

    /// <summary>A copy of the clipboard. Its own object is gone as soon as another program writes there.</summary>
    static DataObject? Held()
    {
        try
        {
            if (Clipboard.GetDataObject() is not { } data) return null;
            var copy = new DataObject();
            foreach (var format in data.GetFormats(autoConvert: false))
                if (data.GetData(format, autoConvert: false) is { } value) copy.SetData(format, autoConvert: false, value);
            return copy.GetFormats(autoConvert: false).Length > 0 ? copy : null;
        }
        // Another program has it open.
        catch (ExternalException) { return null; }
    }

    // The text comes into the clipboard some time after the file with it. What the user copied meanwhile stays.
    static async Task GiveBack(DataObject? held, string text)
    {
        if (held == null) return;
        for (var since = Stopwatch.StartNew(); since.Elapsed < CopyLimit; await Task.Delay(Look))
        {
            try
            {
                if (Clipboard.GetText().Trim() != text.Trim()) continue;
                Clipboard.SetDataObject(held, copy: true);
                return;
            }
            catch (ExternalException) { /* Another program has it open. */ }
        }
    }
}
