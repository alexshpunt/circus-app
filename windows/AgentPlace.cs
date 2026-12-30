using System.Text.Json;
using System.Text.RegularExpressions;

namespace Circus;

/// <summary>
/// Where the agents and chats of this app are. The app chooses it once and stores it next to its folder, because in
/// another place the user would see an empty list. Only the user moves it, with a shortcut that names WSL.
/// </summary>
internal abstract partial record AgentPlace
{
    /// <summary>The Circus Core of a distribution. The page comes from a checkout there.</summary>
    public sealed record Wsl(string Distribution, string Checkout) : AgentPlace;
    /// <summary>The Circus Core of Windows. The page comes from the build.</summary>
    public sealed record Windows : AgentPlace;
    /// <summary>The app worked in WSL, and nothing tells where.</summary>
    public sealed record Lost : AgentPlace;

    static readonly string Note = InstallFolder.App + ".agents.json";

    /// <summary>Returns the place, and the options with which each later start finds it too.</summary>
    public static (AgentPlace Place, StartOptions Options) Choose(StartOptions options)
    {
        var place = Choose(options.Live, Read(Note), Directory.Exists(InstallFolder.Data), FindInShortcuts);
        if (place is not Lost) Write(Note, place);
        return (place, place is Wsl wsl ? options with { Live = (wsl.Distribution, wsl.Checkout) } : options);
    }

    /// <param name="named">What the command line names.</param>
    /// <param name="stored">What the app stored at an earlier start.</param>
    /// <param name="hasData">Whether the app ran before. Until it stored the place, it had agents only in WSL.</param>
    public static AgentPlace Choose((string Distribution, string Checkout)? named, AgentPlace? stored, bool hasData, Func<Wsl?> findInShortcuts)
    {
        if (named is var (distribution, checkout)) return new Wsl(distribution, checkout);
        if (stored != null) return stored;
        if (!hasData) return new Windows();
        return findInShortcuts() ?? (AgentPlace)new Lost();
    }

    public static AgentPlace? Read(string file)
    {
        try
        {
            var note = JsonSerializer.Deserialize<JsonElement>(File.ReadAllBytes(file));
            return note.GetProperty("system").GetString() == "windows" ? new Windows()
                : new Wsl(note.GetProperty("distribution").GetString()!, note.GetProperty("checkout").GetString()!);
        }
        catch (Exception e) when (e is FileNotFoundException or JsonException or KeyNotFoundException) { return null; }
    }

    public static void Write(string file, AgentPlace place)
    {
        if (place == Read(file)) return;
        object note = place is Wsl wsl
            ? new { system = "wsl", distribution = wsl.Distribution, checkout = wsl.Checkout }
            : new { system = "windows" };
        // In one step: a note that was cut off would look like an app that lost its place.
        var part = $"{file}.{Environment.ProcessId}.part";
        File.WriteAllText(part, JsonSerializer.Serialize(note));
        File.Move(part, file, overwrite: true);
    }

    // The shortcut of install.ps1 and what the user pinned.
    static Wsl? FindInShortcuts()
    {
        string Folder(Environment.SpecialFolder folder) => Environment.GetFolderPath(folder);
        var folders = new[]
        {
            Folder(Environment.SpecialFolder.DesktopDirectory),
            Folder(Environment.SpecialFolder.Programs),
            Path.Combine(Folder(Environment.SpecialFolder.ApplicationData), @"Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar")
        };
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")!)!;
        foreach (var file in folders.Where(Directory.Exists).SelectMany(folder => Directory.GetFiles(folder, "*.lnk")))
        {
            var shortcut = shell.CreateShortcut(file);
            if (!InstallFolder.Program.Equals((string)shortcut.TargetPath, StringComparison.OrdinalIgnoreCase)) continue;
            if (InArguments((string)shortcut.Arguments) is { } place) return place;
        }
        return null;
    }

    public static Wsl? InArguments(string arguments)
    {
        var words = Word().Matches(arguments).Select(match => match.Value.Trim('"')).SkipWhile(word => word != "--live").ToArray();
        return words is [_, var distribution, var checkout, ..] ? new Wsl(distribution, checkout) : null;
    }

    [GeneratedRegex("\"[^\"]*\"|\\S+")]
    private static partial Regex Word();
}
