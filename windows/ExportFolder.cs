using System.Runtime.InteropServices;
using System.Text.RegularExpressions;

namespace Circus;

/// <summary>
/// The folder for the files that the page saves. Until the user chooses one, it is the folder for downloads.
/// The choice is in a file next to the other data of the app, so all windows have the same one.
/// </summary>
internal sealed partial class ExportFolder(string store)
{
    static readonly Guid DownloadsId = new("374DE290-123F-4565-9164-39C4925E467B");

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, ExactSpelling = true, PreserveSig = false)]
    static extern string SHGetKnownFolderPath([MarshalAs(UnmanagedType.LPStruct)] Guid id, uint flags, nint token);

    public string? Chosen => File.Exists(store) && File.ReadAllText(store).Trim() is { Length: > 0 } path ? path : null;

    internal static string Downloads => SHGetKnownFolderPath(DownloadsId, 0, 0);

    /// <summary>What the page shows.</summary>
    public object State => new { path = Chosen ?? Downloads, chosen = Chosen != null };

    /// <param name="path">Null for the folder for downloads.</param>
    public void Choose(string? path)
    {
        if (path == null) File.Delete(store);
        else File.WriteAllText(store, path);
    }

    /// <summary>The path for a new file. It never names a file that is there.</summary>
    /// <param name="proposed">Where the web view wants to save it, in the folder for downloads.</param>
    public string PathFor(string proposed)
    {
        if (Chosen is not { } folder) return proposed;
        Directory.CreateDirectory(folder);
        string name = Path.GetFileNameWithoutExtension(proposed), ending = Path.GetExtension(proposed);
        // The web view already counted the files with this name in the folder for downloads.
        var counted = Count().Match(name);
        if (counted.Success && File.Exists(Path.Combine(Path.GetDirectoryName(proposed)!, counted.Groups[1].Value + ending)))
            name = counted.Groups[1].Value;
        var path = Path.Combine(folder, name + ending);
        for (int number = 1; File.Exists(path); number++) path = Path.Combine(folder, $"{name} ({number}){ending}");
        return path;
    }

    [GeneratedRegex(@"^(.+) \(\d+\)$")]
    private static partial Regex Count();
}
