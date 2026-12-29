namespace Circus;

/// <summary>
/// Two Circus apps can stand next to each other: one that shows each commit of a checkout, and one that follows the
/// finished versions. Both run the same builds, so only the folder of the app tells which one it is.
/// </summary>
internal sealed record Edition(string Name, string TaskbarId, string? Follows, string Icon, string FirstPage)
{
    static readonly Edition Development = new("Circus Dev", "Circus.Development", Follows: null, "CircusDev.ico", "app-development.html");
    /// <summary>install.sh makes this folder and the checkout, which belongs to the app and moves with the branch.</summary>
    static readonly Edition Stable = new("Circus", "Circus.Stable", Follows: "main", "Circus.ico", "app.html");

    public static readonly Edition Current = Path.GetFileName(InstallFolder.App) == "CircusStable" ? Stable : Development;

    public string IconFile => Path.Combine(InstallFolder.App, Icon);
}
