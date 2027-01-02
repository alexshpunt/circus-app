using System.Diagnostics;
using System.Text;
using System.Text.Json;

namespace Circus;

/// <summary>
/// The process that records, a second start of Circus.exe. Neither a slow page nor a busy app can hold it up. It is there
/// before the user needs it, because its start takes longer than a word, and it has no microphone open until then.
///
/// It reads { op: "start", name, path } and { op: "end", name }, one in each line, and writes { name, type }:
/// - "started": the file has the first sound
/// - "level" with the power of 80 ms, from 0 to 1
/// - "ended": the file is complete. Without "started" there is none
/// - "failed" with a reason: "denied", "absent", "silent", "disk" or "other", and the message of Windows
/// </summary>
internal static class RecorderProgram
{
    public const string Argument = "--record";
    static readonly TimeSpan EndLimit = TimeSpan.FromSeconds(2);

    public static void Run()
    {
        using var self = Process.GetCurrentProcess();
        self.PriorityClass = ProcessPriorityClass.High;
        var utf8 = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false);
        using var input = new StreamReader(Console.OpenStandardInput(), utf8);
        var output = new StreamWriter(Console.OpenStandardOutput(), utf8) { AutoFlush = true };
        var running = new Dictionary<string, Recording>();

        while (input.ReadLine() is { } line)
        {
            var message = JsonSerializer.Deserialize<JsonElement>(line);
            var name = message.GetProperty("name").GetString()!;
            if (message.GetProperty("op").GetString() == "start")
                running[name] = new Recording(message.GetProperty("path").GetString()!, told => Tell(name, told));
            else if (running.Remove(name, out var recording)) recording.End();
        }
        // The app is gone, also after a crash. What the user said until now stays in the file.
        foreach (var recording in running.Values) recording.End();
        foreach (var recording in running.Values) recording.Join(EndLimit);

        void Tell(string name, object told)
        {
            var event_ = JsonSerializer.SerializeToNode(told)!;
            event_["name"] = name;
            try
            {
                lock (output) output.WriteLine(event_.ToJsonString());
            }
            catch (IOException) { /* The app is gone. */ }
        }
    }
}
