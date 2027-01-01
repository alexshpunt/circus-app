using System.Text.RegularExpressions;

namespace Circus;

/// <summary>The Circus Core of Windows. An update of Circus brings the one that it needs: see Updates.cs.</summary>
internal static partial class CoreProgram
{
    static readonly TimeSpan ProbeLimit = TimeSpan.FromSeconds(10);
    /// <summary>Its installer puts it there.</summary>
    static readonly string Program = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "herdr-core", "herdr-core.exe");

    /// <summary>The place of its package in a build. The watcher installs it from there: see core.mjs.</summary>
    public static readonly string Package = Path.Combine("wsl", "core.zip");

    /// <summary>Whether the installed core is older than this version. A core in another place updates itself.</summary>
    public static bool IsOlderThan(string version) =>
        // It answers with its name and its version.
        File.Exists(Program) && ProgramVersion.Ask(Program, ProbeLimit) is { } answer && IsOlder(answer.Split(' ')[^1], version);

    public static bool IsOlder(string version, string other) => string.CompareOrdinal(Padded(version), Padded(other)) < 0;

    // Numbers of the same length compare as text.
    static string Padded(string version) => Number().Replace(version, number => number.Value.PadLeft(10, '0'));

    [GeneratedRegex(@"\d+")]
    private static partial Regex Number();
}
