// Where the Windows app looks for its agents. A user of WSL whose app went to the Circus Core of Windows would see an
// empty list of chats.
using Circus;

// The browser check supplies the reviewed text and pictures and drops this ZIP into a local file field.
if (args is ["--report", var destination])
{
    using var message = System.Text.Json.JsonDocument.Parse(Console.OpenStandardInput());
    var result = await new FeedbackFiles(destination).Save(message.RootElement);
    Console.WriteLine(System.Text.Json.JsonSerializer.Serialize(result));
    return 0;
}

var wsl = new AgentPlace.Wsl("Ubuntu 26", "/home/mira/my circus");
var other = new AgentPlace.Wsl("Debian", "/srv/circus");
var folder = Directory.CreateTempSubdirectory("circus-place-").FullName;
var note = Path.Combine(folder, "Circus.agents.json");
try
{
    AgentPlace.Wsl? Unasked() => throw new InvalidOperationException("The shortcuts were read without need");
    Same(new AgentPlace.Windows(), AgentPlace.Choose(null, null, hasData: false, Unasked), "a new install");
    Same(wsl, AgentPlace.Choose((wsl.Distribution, wsl.Checkout), null, hasData: false, Unasked), "a shortcut that names WSL");
    Same(wsl, AgentPlace.Choose(null, wsl, hasData: true, Unasked), "a start of the program itself after WSL");
    Same(other, AgentPlace.Choose((other.Distribution, other.Checkout), wsl, hasData: true, Unasked), "a shortcut with a new checkout");
    Same(new AgentPlace.Windows(), AgentPlace.Choose(null, new AgentPlace.Windows(), hasData: true, Unasked), "a later start on Windows");
    // The app of a user from before the note.
    Same(wsl, AgentPlace.Choose(null, null, hasData: true, () => wsl), "an old install with its shortcut");
    Same(new AgentPlace.Lost(), AgentPlace.Choose(null, null, hasData: true, () => null), "an old install without a shortcut");

    Same(null, AgentPlace.Read(note), "no note");
    foreach (AgentPlace place in new AgentPlace[] { wsl, new AgentPlace.Windows(), other })
    {
        AgentPlace.Write(note, place);
        Same(place, AgentPlace.Read(note), "the note");
    }
    Same(1, Directory.GetFiles(folder).Length, "the files after a write");
    File.WriteAllText(note, "{\"system\":\"wsl\",");
    Same(null, AgentPlace.Read(note), "a damaged note");

    Same(wsl, AgentPlace.InArguments("--live \"Ubuntu 26\" \"/home/mira/my circus\""), "the arguments of install.ps1");
    Same(wsl, AgentPlace.InArguments("\"--live\" \"Ubuntu 26\" \"/home/mira/my circus\" \"--updates\" \"file:///x\""), "the arguments of a pin");
    Same(null, AgentPlace.InArguments(""), "a shortcut without arguments");
    Console.WriteLine("The app finds its agents where they were.");

    var marker = Path.Combine(folder, "crash-version.txt");
    var crash = new CrashReport(marker);
    Same(null, crash.Take(), "a normal start");
    crash.Record("1.2.3");
    Same("1.2.3", File.ReadAllText(marker), "only the version of the crashed build");
    Same("1.2.3", new CrashReport(marker).Take(), "the first restart after a crash");
    Same(null, new CrashReport(marker).Take(), "the second restart");
    File.WriteAllText(marker, "private text");
    Same(null, crash.Take(), "a damaged crash note");
    Same(false, File.Exists(marker), "a damaged note is gone");
    Console.WriteLine("Only the first restart gets the version of a crashed build.");
    FeedbackDiagnosticsCheck.Run(folder);
    await FeedbackFilesCheck.Run();
    return 0;
}
catch (Exception error)
{
    Console.WriteLine($"FAILED {error.Message}");
    return 1;
}
finally
{
    Directory.Delete(folder, recursive: true);
}

static void Same<T>(T expected, T actual, string what)
{
    if (!Equals(expected, actual)) throw new InvalidOperationException($"{what}: {actual} and not {expected}");
}
