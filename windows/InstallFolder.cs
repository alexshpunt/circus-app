using System.Text.Json;

namespace Circus;

/// <summary>
/// The folder of the installed app and what belongs to its updates. All of it lies next to the app, so a copy of the
/// app in another folder has updates and data of its own.
/// </summary>
internal static class InstallFolder
{
    public static readonly string App = Path.TrimEndingDirectorySeparator(AppContext.BaseDirectory);
    public static readonly string Program = Path.Combine(App, "Circus.exe");
    /// <summary>The projects, chats and drafts. An update leaves them in place.</summary>
    public static readonly string Data = Path.Combine(App, "WebView2");
    /// <summary>The builds that come from this computer: see publish.sh.</summary>
    public static readonly string Feed = App + ".feed";
    /// <summary>The builds of Circus Dev. The prototype takes them too, because a second build of each commit would only cost time.</summary>
    public static readonly string DevelopmentFeed = Path.Combine(Path.GetDirectoryName(App)!, "Circus.feed");

    /// <summary>A checked build that waits for its installation. Only its receipt makes it valid.</summary>
    public static readonly string Next = App + ".new";
    static readonly string Receipt = App + ".new.json";
    /// <summary>The build before the last update.</summary>
    public static readonly string Previous = App + ".old";
    /// <summary>The files of a build that did not start.</summary>
    public static readonly string Failed = App + ".failed";
    static readonly string FailureNote = App + ".failed.json";

    public static Build? ReadyBuild()
    {
        var build = ReadBuild(Receipt);
        return build?.Replaces(Build.Current) == true && build != FailedBuild() ? build : null;
    }

    public static void MarkReady(Build build) => Write(Receipt, build);

    public static void ForgetReady()
    {
        File.Delete(Receipt);
        DeleteFolder(Next);
    }

    /// <summary>The last build that did not start. It is not offered again.</summary>
    public static Build? FailedBuild() => ReadBuild(FailureNote);

    public static void MarkFailed(Build build) => Write(FailureNote, build);

    /// <summary>The user went back to an older release with get.ps1, so the build did not fail.</summary>
    public static bool LeftByUser() =>
        File.Exists(FailureNote) && JsonSerializer.Deserialize<JsonElement>(File.ReadAllBytes(FailureNote)).TryGetProperty("left", out _);

    public static void ForgetFailure() => File.Delete(FailureNote);

    /// <summary>A program that still runs from the folder keeps its files there until a later call.</summary>
    public static void DeleteFolder(string folder)
    {
        if (!Directory.Exists(folder)) return;
        foreach (var file in Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories))
        {
            try { File.Delete(file); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
        }
        try { Directory.Delete(folder, recursive: true); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    static Build? ReadBuild(string file)
    {
        try { return Build.Read(JsonSerializer.Deserialize<JsonElement>(File.ReadAllBytes(file))); }
        // A note that was cut off by a power failure counts as no note.
        catch (Exception e) when (e is FileNotFoundException or JsonException or KeyNotFoundException) { return null; }
    }

    static void Write(string file, Build build) =>
        File.WriteAllText(file, JsonSerializer.Serialize(new { version = build.Version, commit = build.Commit }));
}
