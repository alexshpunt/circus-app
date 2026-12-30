using System.ComponentModel;
using System.Diagnostics;
using System.IO.Compression;
using System.Security.Cryptography;

namespace Circus;

/// <summary>
/// The Node.js for the agents on Windows: the one of the user, or one that Circus downloads into a folder of its own.
/// Circus Core looks in the same folder and by the same rule. PATH stays as the user has it.
/// </summary>
internal static class NodeProgram
{
    /// <summary>A build with another version brings it with its update. The hash is from SHASUMS256.txt of the release.</summary>
    static readonly Version Brought = new(24, 24, 0);
    const string Hash = "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc";
    /// <summary>The scripts of Circus and of Circus Core need it.</summary>
    static readonly Version Needed = new(24, 0, 0);
    static readonly TimeSpan DownloadLimit = TimeSpan.FromMinutes(15), ProbeLimit = TimeSpan.FromSeconds(10);
    static readonly string Folder = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "circus-node");

    /// <param name="downloading">Runs before a download that the user must wait for.</param>
    public static async Task<string> Find(Action downloading)
    {
        if (OfUser() is { } own) return own;
        if (Newest() is var (version, program))
        {
            // The older one works until the next start.
            if (version < Brought) _ = Task.Run(async () =>
            {
                try { await Install(); }
                catch (Exception e) when (e is HttpRequestException or IOException or InvalidDataException or OperationCanceledException) { }
            });
            return program;
        }
        downloading();
        return await Install();
    }

    static string? OfUser()
    {
        var folders = (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator, StringSplitOptions.RemoveEmptyEntries);
        var program = folders.Select(folder => Path.Combine(folder.Trim('"'), "node.exe")).FirstOrDefault(File.Exists);
        return program != null && AskVersion(program) >= Needed ? program : null;
    }

    static (Version, string)? Newest()
    {
        if (!Directory.Exists(Folder)) return null;
        var found = Directory.GetDirectories(Folder)
            .Select(folder => (Version: Version.TryParse(Path.GetFileName(folder), out var version) ? version : null, Program: Path.Combine(folder, "node.exe")))
            .Where(one => one.Version != null && File.Exists(one.Program))
            .OrderByDescending(one => one.Version).FirstOrDefault();
        return found.Version == null ? null : (found.Version, found.Program);
    }

    static async Task<string> Install()
    {
        var name = $"node-v{Brought}-win-x64";
        using var web = new HttpClient { Timeout = DownloadLimit };
        var package = await web.GetByteArrayAsync($"https://nodejs.org/dist/v{Brought}/{name}.zip");
        if (Convert.ToHexStringLower(SHA256.HashData(package)) != Hash)
            throw new InvalidDataException("The download of Node.js is damaged, its checksum is wrong.");

        var target = Path.Combine(Folder, Brought.ToString());
        // Its name is no version, so nobody takes it before it is complete.
        var part = Path.Combine(Folder, $"{Guid.NewGuid():N}.part");
        try
        {
            await Task.Run(() => ZipFile.ExtractToDirectory(new MemoryStream(package), part));
            // The other Circus can be faster.
            if (!Directory.Exists(target)) FileMoves.Retry(() => Directory.Move(Path.Combine(part, name), target));
        }
        finally
        {
            InstallFolder.DeleteFolder(part);
        }
        foreach (var old in Directory.GetDirectories(Folder).Where(folder => folder != target)) DeleteUnused(old);
        return Path.Combine(target, "node.exe");
    }

    // An agent can still run with it. Then a later version deletes the folder.
    static void DeleteUnused(string folder)
    {
        if (!Version.TryParse(Path.GetFileName(folder), out _)) return;
        try { File.Delete(Path.Combine(folder, "node.exe")); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return; }
        InstallFolder.DeleteFolder(folder);
    }

    static Version? AskVersion(string program)
    {
        try
        {
            using var process = Process.Start(new ProcessStartInfo(program, "--version")
            {
                RedirectStandardOutput = true, UseShellExecute = false, CreateNoWindow = true
            })!;
            var output = process.StandardOutput.ReadToEndAsync();
            if (!process.WaitForExit(ProbeLimit))
            {
                process.Kill();
                return null;
            }
            return Version.TryParse(output.GetAwaiter().GetResult().Trim().TrimStart('v'), out var version) ? version : null;
        }
        catch (Win32Exception) { return null; }
    }
}
