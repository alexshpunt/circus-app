using System.Diagnostics;
using System.Formats.Tar;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;

namespace Circus;

/// <summary>
/// Finds the next build and prepares it next to the app. <see cref="Installer"/> puts it in place. The manifest has the
/// format { version, commit, targets: { "windows-x86_64": { url, sha256 } } }.
/// </summary>
internal sealed class Updates : IDisposable
{
    static readonly TimeSpan CheckInterval = TimeSpan.FromHours(1);
    static readonly TimeSpan FolderInterval = TimeSpan.FromSeconds(5);
    static readonly TimeSpan ProbeLimit = TimeSpan.FromSeconds(60);
    const string Target = "windows-x86_64";

    readonly Uri manifest;
    readonly HttpClient web = new();
    readonly SemaphoreSlim single = new(1);
    readonly System.Windows.Forms.Timer timer = new() { Interval = (int)CheckInterval.TotalMilliseconds };
    readonly System.Windows.Forms.Timer folder = new() { Interval = (int)FolderInterval.TotalMilliseconds };
    string? step, buildError, checkError;
    bool building;
    Build? ready;
    DateTimeOffset? checkedAt;

    /// <summary>The state for the page changed.</summary>
    public event Action? Changed;
    public bool IsReady => ready != null;

    public Updates(Uri? address)
    {
        manifest = address ?? new Uri(Path.Combine(InstallFolder.Feed, "manifest.json"));
        ready = InstallFolder.ReadyBuild();
        timer.Tick += async (_, _) => await Check();
        timer.Start();
        if (manifest.IsFile) WatchFolder();
    }

    // The watcher tells only about its own builds. An agent or the installer can publish one too.
    void WatchFolder()
    {
        var published = File.GetLastWriteTimeUtc(manifest.LocalPath);
        folder.Tick += async (_, _) =>
        {
            var now = File.GetLastWriteTimeUtc(manifest.LocalPath);
            if (now == published) return;
            published = now;
            await Check();
        };
        folder.Start();
    }

    public object State => new
    {
        type = "update", version = Build.Current.Version, commit = Build.Current.Commit, checkedAt,
        work = step ?? (building ? "building" : null),
        ready = ready == null ? null : new { version = ready.Version, commit = ready.Commit },
        error = buildError ?? checkError ?? StartError()
    };

    /// <summary>Looks for a newer build and prepares it. Shows an error instead of throwing it.</summary>
    public async Task Check()
    {
        await single.WaitAsync();
        try
        {
            Show("checking");
            checkError = null;
            if (await FindNewer() is var (build, package, hash) && build != ready)
            {
                Show("downloading");
                await Prepare(build, await Download(package), hash);
                ready = build;
            }
            checkedAt = DateTimeOffset.Now;
        }
        catch (Exception e)
        {
            // Whatever is wrong with the manifest or the package, this version goes on and the settings show the error.
            checkError = $"The update was not prepared: {e.Message}";
        }
        finally
        {
            single.Release();
        }
        Show(null);
    }

    /// <summary>Waits for the end of the check that runs now. No other one starts after it.</summary>
    public Task Stop() => single.WaitAsync();

    /// <summary>The user asks, so a build that did not start before gets another chance.</summary>
    public Task CheckAgain()
    {
        InstallFolder.ForgetFailure();
        return Check();
    }

    /// <summary>The watcher tells about the build of a new commit.</summary>
    public async Task TakeBuildState(JsonElement build)
    {
        var state = build.GetProperty("state").GetString();
        buildError = state == "failed" ? $"The new build failed: {build.GetProperty("error").GetString()}" : null;
        building = state == "building";
        Changed?.Invoke();
        if (state == "ready") await Check();
    }

    void Show(string? now)
    {
        step = now;
        Changed?.Invoke();
    }

    string? StartError()
    {
        if (InstallFolder.FailedBuild() is not { } failed || !failed.Replaces(Build.Current) || ready != null) return null;
        return $"Version {failed.Version} did not start, so version {Build.Current.Version} came back.";
    }

    async Task<(Build Build, Uri Package, string Hash)?> FindNewer()
    {
        // Nothing is published yet.
        if (manifest.IsFile && !File.Exists(manifest.LocalPath)) return null;
        var json = JsonSerializer.Deserialize<JsonElement>(await Download(manifest));
        var build = Build.Read(json);
        if (!build.Replaces(Build.Current) || build == InstallFolder.FailedBuild()) return null;
        var target = json.GetProperty("targets").GetProperty(Target);
        return (build, new Uri(manifest, target.GetProperty("url").GetString()), target.GetProperty("sha256").GetString()!);
    }

    async Task<byte[]> Download(Uri address) =>
        address.IsFile ? await File.ReadAllBytesAsync(address.LocalPath) : await web.GetByteArrayAsync(address);

    // The build that already waits stays valid until this one is complete.
    static Task Prepare(Build build, byte[] package, string hash) => Task.Run(() =>
    {
        if (!Convert.ToHexStringLower(SHA256.HashData(package)).Equals(hash, StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("the package is damaged, its checksum is wrong.");

        var part = InstallFolder.Next + ".part";
        InstallFolder.DeleteFolder(part);
        Directory.CreateDirectory(part);
        using (var archive = new GZipStream(new MemoryStream(package), CompressionMode.Decompress))
            TarFile.ExtractToDirectory(archive, part, overwriteFiles: true);

        var found = Build.Parse(AskVersion(Path.Combine(part, "Circus.exe")));
        if (found != build) throw new InvalidDataException($"the package has build {found} instead of {build}.");

        InstallFolder.ForgetReady();
        FileMoves.Retry(() => Directory.Move(part, InstallFolder.Next));
        InstallFolder.MarkReady(build);
    });

    static string AskVersion(string program)
    {
        using var process = Process.Start(new ProcessStartInfo(program, "--version")
        {
            RedirectStandardOutput = true, UseShellExecute = false, CreateNoWindow = true
        })!;
        var output = process.StandardOutput.ReadToEndAsync();
        if (process.WaitForExit(ProbeLimit)) return output.GetAwaiter().GetResult();
        process.Kill();
        throw new InvalidDataException("the new build does not run.");
    }

    public void Dispose()
    {
        timer.Dispose();
        folder.Dispose();
        web.Dispose();
    }
}
