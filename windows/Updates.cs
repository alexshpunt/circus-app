using System.Formats.Tar;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text.Json;

namespace Circus;

/// <summary>
/// Finds the next build and prepares it next to the app. <see cref="Installer"/> puts it in place. The manifest has the
/// format { version, commit, targets: { "windows-x86_64": { url, sha256, runtime: { url, sha256, list }, core: { version, url, sha256 } } } }.
/// The runtime is .NET, and the core is Circus Core. Only a release has them, in files of their own: see release.sh.
/// list is the hash of runtime.json in the runtime.
/// </summary>
internal sealed class Updates : IDisposable
{
    static readonly TimeSpan CheckInterval = TimeSpan.FromHours(1);
    static readonly TimeSpan FolderInterval = TimeSpan.FromSeconds(5);
    static readonly TimeSpan ProbeLimit = TimeSpan.FromSeconds(60);
    static readonly TimeSpan DownloadLimit = TimeSpan.FromMinutes(15);
    const string Target = "windows-x86_64", RuntimeList = "runtime.json";

    readonly Uri manifest;
    readonly HttpClient web = new() { Timeout = DownloadLimit };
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
        manifest = address ?? Edition.Current.Releases ?? new Uri(Path.Combine(Edition.Current.IsPrototype ? InstallFolder.DevelopmentFeed : InstallFolder.Feed, "manifest.json"));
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

    /// <param name="page">The commit of a newer page. The app shows it without a restart, so a build that waits comes first.</param>
    /// <param name="blocked">Why the requested update must wait.</param>
    public object StateWith(string? page, string? blocked = null) => new
    {
        type = "update", version = Build.Current.Version, commit = Build.Current.Commit, checkedAt,
        work = step ?? (building ? "building" : null),
        ready = ready != null ? new { version = ready.Version, commit = ready.Commit, isPage = false }
            : page != null ? new { version = "", commit = page, isPage = true } : null,
        deferred = blocked != null, error = blocked ?? buildError ?? checkError ?? StartError()
    };

    /// <summary>Looks for a newer build and prepares it. Shows an error instead of throwing it.</summary>
    public async Task Check()
    {
        await single.WaitAsync();
        try
        {
            Show("checking");
            checkError = null;
            if (await FindNewer() is var (build, package, runtime, core) && build != ready)
            {
                Show("downloading");
                await Prepare(build, package, runtime, core);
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
        if (InstallFolder.FailedBuild() is not { } failed || !failed.Replaces(Build.Current) || ready != null || InstallFolder.LeftByUser()) return null;
        return $"Version {failed.Version} did not start, so version {Build.Current.Version} came back.";
    }

    async Task<(Build Build, Package App, Runtime? Runtime, Core? Core)?> FindNewer()
    {
        // Nothing is published yet.
        if (manifest.IsFile && !File.Exists(manifest.LocalPath)) return null;
        var json = JsonSerializer.Deserialize<JsonElement>(await Download(manifest));
        var build = Build.Read(json);
        if (!build.Replaces(Build.Current) || build == InstallFolder.FailedBuild()) return null;
        var target = json.GetProperty("targets").GetProperty(Target);
        return (build, ReadPackage(target), target.TryGetProperty("runtime", out var runtime)
            ? new Runtime(ReadPackage(runtime), runtime.GetProperty("list").GetString()!) : null,
            target.TryGetProperty("core", out var core) ? new Core(ReadPackage(core), core.GetProperty("version").GetString()!) : null);
    }

    Package ReadPackage(JsonElement json) =>
        new(new Uri(manifest, json.GetProperty("url").GetString()), json.GetProperty("sha256").GetString()!);

    async Task<byte[]> Download(Uri address) =>
        address.IsFile ? await File.ReadAllBytesAsync(address.LocalPath) : await web.GetByteArrayAsync(address);

    // The build that already waits stays valid until this one is complete.
    Task Prepare(Build build, Package app, Runtime? runtime, Core? core) => Task.Run(async () =>
    {
        var part = InstallFolder.Next + ".part";
        InstallFolder.DeleteFolder(part);
        Directory.CreateDirectory(part);
        await Unpack(app, part);
        if (runtime != null && !CopyRuntime(InstallFolder.App, part, runtime.List)) await Unpack(runtime.Package, part);
        if (core != null && CoreProgram.IsOlderThan(core.Version))
            await File.WriteAllBytesAsync(Path.Combine(part, CoreProgram.Package), await DownloadPackage(core.Package));

        var found = Build.Parse(ProgramVersion.Ask(Path.Combine(part, "Circus.exe"), ProbeLimit)
            ?? throw new InvalidDataException("the new build does not run."));
        if (found != build) throw new InvalidDataException($"the package has build {found} instead of {build}.");

        InstallFolder.ForgetReady();
        FileMoves.Retry(() => Directory.Move(part, InstallFolder.Next));
        InstallFolder.MarkReady(build);
    });

    async Task Unpack(Package package, string folder)
    {
        using var archive = new GZipStream(new MemoryStream(await DownloadPackage(package)), CompressionMode.Decompress);
        TarFile.ExtractToDirectory(archive, folder, overwriteFiles: true);
    }

    async Task<byte[]> DownloadPackage(Package package)
    {
        var bytes = await Download(package.Address);
        return HasHash(bytes, package.Hash) ? bytes : throw new InvalidDataException("the package is damaged, its checksum is wrong.");
    }

    /// <summary>Takes .NET from the installed app. Returns false when the app has another one or a damaged file.</summary>
    static bool CopyRuntime(string from, string to, string list)
    {
        var file = Path.Combine(from, RuntimeList);
        if (!File.Exists(file)) return false;
        var bytes = File.ReadAllBytes(file);
        if (!HasHash(bytes, list)) return false;
        foreach (var part in JsonSerializer.Deserialize<JsonElement>(bytes).GetProperty("files").EnumerateObject())
        {
            var source = Path.Combine(from, part.Name);
            if (!File.Exists(source)) return false;
            var content = File.ReadAllBytes(source);
            if (!HasHash(content, part.Value.GetString()!)) return false;
            File.WriteAllBytes(Path.Combine(to, part.Name), content);
        }
        File.WriteAllBytes(Path.Combine(to, RuntimeList), bytes);
        return true;
    }

    static bool HasHash(byte[] bytes, string hash) =>
        Convert.ToHexStringLower(SHA256.HashData(bytes)).Equals(hash, StringComparison.OrdinalIgnoreCase);

    sealed record Package(Uri Address, string Hash);
    sealed record Runtime(Package Package, string List);
    sealed record Core(Package Package, string Version);

    public void Dispose()
    {
        timer.Dispose();
        folder.Dispose();
        web.Dispose();
    }
}
