using System.ComponentModel;
using System.Diagnostics;

namespace Circus;

/// <summary>
/// Puts a build that is ready in the place of this one, starts it and watches its start. When it does not start, the
/// previous build comes back. This runs in the previous build while it has no window, so a broken build cannot stop it.
/// </summary>
internal static class Installer
{
    const int StartAttempts = 3;
    // The computer can be busy with the builds of many agents.
    static readonly TimeSpan StartLimit = TimeSpan.FromSeconds(60);

    /// <summary>Starts Circus after the end of its windows, with the new build if one is ready.</summary>
    public static void Restart(StartOptions options)
    {
        if (!InstallReady(options)) Start(options).Dispose();
    }

    /// <summary>
    /// Installs the build that is ready, if there is one, and starts Circus. Returns false when nothing was done.
    /// </summary>
    public static bool InstallReady(StartOptions options)
    {
        if (InstallFolder.ReadyBuild() is not { } next || AnotherCopyRuns()) return false;

        InstallFolder.DeleteFolder(InstallFolder.Previous);
        InstallFolder.DeleteFolder(InstallFolder.Failed);
        // A file that still runs stays in the folder, so each update has its own part of it.
        var update = Guid.NewGuid().ToString("N");
        var previous = Path.Combine(InstallFolder.Previous, update);
        var moves = new FileMoves();
        try
        {
            moves.MoveApp(InstallFolder.App, previous);
            moves.MoveApp(InstallFolder.Next, InstallFolder.App);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            moves.Undo();
            GiveUp(next, options);
            return true;
        }
        InstallFolder.ForgetReady();

        if (Starts(options)) return true;

        new FileMoves().MoveApp(InstallFolder.App, Path.Combine(InstallFolder.Failed, update));
        new FileMoves().MoveApp(previous, InstallFolder.App);
        GiveUp(next, options);
        return true;
    }

    /// <summary>Whether another Circus runs from this folder. Two copies share the files, so no build can be installed then.</summary>
    public static bool AnotherCopyRuns()
    {
        foreach (var process in Process.GetProcessesByName("Circus"))
        {
            using (process)
            {
                if (process.Id == Environment.ProcessId || process.Id == RecorderDesk.ProcessId) continue;
                try
                {
                    if (InstallFolder.Program.Equals(process.MainModule?.FileName, StringComparison.OrdinalIgnoreCase))
                        return true;
                }
                catch (Exception e) when (e is Win32Exception or InvalidOperationException)
                {
                    // It ended just now, or it belongs to another user.
                }
            }
        }
        return false;
    }

    static void GiveUp(Build next, StartOptions options)
    {
        InstallFolder.MarkFailed(next);
        InstallFolder.ForgetReady();
        Start(options).Dispose();
    }

    static bool Starts(StartOptions options)
    {
        for (int attempt = 0; attempt < StartAttempts; attempt++)
        {
            var name = "Circus.Started." + Guid.NewGuid().ToString("N");
            using var started = new EventWaitHandle(false, EventResetMode.ManualReset, name);
            try
            {
                using var process = Start(options with { StartedEvent = name });
                if (WaitForStart(process, started)) return true;
            }
            catch (Win32Exception)
            {
                // Windows cannot run the file.
            }
        }
        return false;
    }

    static bool WaitForStart(Process process, EventWaitHandle started)
    {
        using var ended = new ManualResetEvent(false) { SafeWaitHandle = new(process.Handle, ownsHandle: false) };
        // The event comes first: a user can close the window directly after the start.
        if (WaitHandle.WaitAny([started, ended], StartLimit) == 0) return true;
        try
        {
            if (!process.HasExited) process.Kill(entireProcessTree: true);
        }
        catch (AggregateException)
        {
            // A helper process of the build stays. The previous build must come back anyway.
        }
        process.WaitForExit();
        return false;
    }

    static Process Start(StartOptions options) =>
        Process.Start(new ProcessStartInfo(InstallFolder.Program, options.ToArguments()))!;
}

/// <summary>Moves of files that can go back. Windows lets anyone move the files of a running program, but not replace them.</summary>
internal sealed class FileMoves
{
    // A virus scanner can hold a new file for a moment.
    const int MoveAttempts = 25;
    static readonly TimeSpan MovePause = TimeSpan.FromMilliseconds(200);

    readonly Stack<(string From, string To)> done = [];

    /// <summary>Moves all files of a build and leaves the data of the user.</summary>
    public void MoveApp(string from, string to)
    {
        var folders = Directory.GetDirectories(from).Where(folder => !folder.Equals(InstallFolder.Data, StringComparison.OrdinalIgnoreCase));
        var files = Directory.GetFiles(from)
            .Concat(folders.SelectMany(folder => Directory.GetFiles(folder, "*", SearchOption.AllDirectories)));
        foreach (var file in files.ToArray())
        {
            var target = Path.Combine(to, Path.GetRelativePath(from, file));
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            Move(file, target);
            done.Push((file, target));
        }
    }

    public void Undo()
    {
        while (done.TryPop(out var move)) Move(move.To, move.From);
    }

    static void Move(string from, string to) => Retry(() => File.Move(from, to));

    /// <summary>Repeats a move that fails, for a few seconds.</summary>
    public static void Retry(Action move)
    {
        for (int attempt = 1; ; attempt++)
        {
            try
            {
                move();
                return;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException && attempt < MoveAttempts)
            {
                Thread.Sleep(MovePause);
            }
        }
    }
}
