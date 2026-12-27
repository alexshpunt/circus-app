using System.Reflection;
using System.Text.Json;

namespace Circus;

/// <summary>One build of Circus. The commit names it, and the version puts builds in order.</summary>
internal sealed record Build(string Version, string Commit)
{
    /// <summary>The build that runs. publish.sh writes its version and commit into the assembly.</summary>
    public static Build Current { get; } = Parse(typeof(Build).Assembly
        .GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion);

    /// <summary>Reads "version+commit", the text that <c>Circus.exe --version</c> prints.</summary>
    public static Build Parse(string text)
    {
        var parts = text.Trim().Split('+', 2);
        return new Build(parts[0], parts.ElementAtOrDefault(1) ?? "");
    }

    public static Build Read(JsonElement json) =>
        new(json.GetProperty("version").GetString()!, json.GetProperty("commit").GetString()!);

    /// <summary>An amended commit has the version of the one that it replaces, so an equal version counts too.</summary>
    public bool Replaces(Build other) =>
        Commit != other.Commit && System.Version.Parse(Version) >= System.Version.Parse(other.Version);

    public override string ToString() => $"{Version}+{Commit}";
}
