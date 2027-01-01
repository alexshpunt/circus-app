namespace Circus;

/// <summary>Only a confirmed crash leaves a version for the next start. A missing or unreadable note is not a crash.</summary>
internal sealed class CrashReport(string path)
{
    public static readonly CrashReport Current = new(Path.Combine(InstallFolder.Data, "crash-version.txt"));

    public void Record(string version)
    {
        try
        {
            File.WriteAllText(path, version);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    public string? Take()
    {
        try
        {
            // Consume it even when the user turned offers off. A second window or restart must not offer it again.
            using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.None, 4096, FileOptions.DeleteOnClose);
            if (file.Length > 40) return null;
            using var reader = new StreamReader(file);
            return Version.TryParse(reader.ReadToEnd(), out var version) ? version.ToString() : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }
}
