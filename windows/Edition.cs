namespace Circus;

/// <summary>
/// Circus from a release, and three apps from the source that can stand next to each other: one that shows each commit of
/// a checkout, one that follows the finished versions, and the prototype. Only the folder of the app tells which one it is.
/// </summary>
internal sealed record Edition(string Name, string TaskbarId, string? Follows, string Icon, string FirstPage, Uri? Releases = null, bool IsPrototype = false)
{
    static readonly Edition Development = new("Circus Dev", "Circus.Development", Follows: null, "CircusDev.ico", "app-development.html");
    /// <summary>install.sh makes this folder and the checkout, which belongs to the app and moves with the branch.</summary>
    static readonly Edition Stable = new("Circus", "Circus.Stable", Follows: "main", "Circus.ico", "app.html");

    /// <summary>
    /// Its page simulates the agents, so nothing of the user is in it. A new page shows at once, and the checkout is
    /// made by install.sh as for Stable.
    /// </summary>
    static readonly Edition Prototype = new("Circus Prototype", "Circus.Prototype", Follows: "develop", "CircusPrototype.ico",
        "app-prototype.html", IsPrototype: true);

    /// <summary>get.ps1 makes this folder. The app has no checkout, and its updates are the releases.</summary>
    static readonly Edition Released = new("Circus", "Circus.Released", Follows: null, "Circus.ico", "app.html",
        new("https://github.com/alexshpunt/circus-app/releases/latest/download/manifest.json"));
    static readonly string ReleasedFolder = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Circus");

    public static readonly Edition Current = Of(InstallFolder.App);

    static Edition Of(string folder) =>
        folder.Equals(ReleasedFolder, StringComparison.OrdinalIgnoreCase) ? Released
        : Path.GetFileName(folder) switch { "CircusStable" => Stable, "CircusPrototype" => Prototype, _ => Development };

    public string IconFile => Path.Combine(InstallFolder.App, Icon);
}
