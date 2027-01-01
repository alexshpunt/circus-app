using System.Text.RegularExpressions;

namespace Circus;

/// <summary>The Circus Core of Windows. An update of Circus brings the one that it needs: see Updates.cs.</summary>
internal static partial class CoreProgram
{
    static readonly TimeSpan ProbeLimit = TimeSpan.FromSeconds(10);
    /// <summary>Its installer puts it there.</summary>
    static readonly string Program = PathOf("circus-core");
    /// <summary>An older one is there until it moves itself. An original Herdr Core has the same path.</summary>
    static readonly string FormerProgram = PathOf("herdr-core");

    /// <summary>The place of its package in a build. The watcher installs it from there: see core.mjs.</summary>
    public static readonly string Package = Path.Combine("wsl", "core.zip");

    /// <summary>Whether the installed core is older than this version. A core in another place updates itself.</summary>
    public static bool IsOlderThan(string version) =>
        InstalledVersion() is { } installed && IsOlder(installed, version);

    static string? InstalledVersion()
    {
        if (File.Exists(Program)) return VersionOf(Program);
        return File.Exists(FormerProgram) && VersionOf(FormerProgram) is { } version && version.Contains("-fork.") ? version : null;
    }

    // It answers with its name and its version.
    static string? VersionOf(string program) => ProgramVersion.Ask(program, ProbeLimit)?.Split(' ')[^1];

    static string PathOf(string name) => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", name, $"{name}.exe");

    static bool IsOlder(string version, string other) => string.CompareOrdinal(Padded(version), Padded(other)) < 0;

    // Numbers of the same length compare as text.
    static string Padded(string version) => Number().Replace(version, number => number.Value.PadLeft(10, '0'));

    [GeneratedRegex(@"\d+")]
    private static partial Regex Number();
}
