using System.Text.Json;

namespace Circus;

/// <summary>Connects the updates with the windows: shows their state, and restarts the app when nothing is lost.</summary>
internal sealed class UpdateControl : IDisposable
{
    static readonly TimeSpan PauseCheck = TimeSpan.FromSeconds(3);

    readonly Updates updates;
    readonly Preview preview;
    readonly Func<IEnumerable<SessionWindow>> findWindows;
    readonly System.Windows.Forms.Timer pauses = new() { Interval = (int)PauseCheck.TotalMilliseconds };
    readonly string? startedEvent;
    bool pageStarted, watcherStarted, restarting;

    /// <summary>The place of the window that must open again, after the user or a pause asked for a restart.</summary>
    public string? RestartPlace { get; private set; }
    public object State => updates.State;
    /// <summary>Whether the installer still waits for the sign that this build works.</summary>
    public bool InstallerWatches => startedEvent != null && !(pageStarted && watcherStarted);

    /// <param name="findWindows">Gives the open windows, the first one first.</param>
    public UpdateControl(StartOptions options, Preview preview, Func<IEnumerable<SessionWindow>> findWindows)
    {
        this.preview = preview;
        this.findWindows = findWindows;
        startedEvent = options.StartedEvent;
        watcherStarted = !preview.HasWatcher;
        var ui = SynchronizationContext.Current!;
        preview.AppMessage += (name, value) => ui.Post(_ => TakeAppMessage(name, value), null);

        updates = new Updates(options.Updates);
        updates.Changed += () => { foreach (var window in findWindows()) window.Post(updates.State); };
        pauses.Tick += async (_, _) => await InstallInPause();
        pauses.Start();
        _ = updates.Check();
    }

    /// <summary>A page asks to look for a new build or to install the one that is ready.</summary>
    public async void Receive(SessionWindow window, JsonElement message)
    {
        if (message.GetProperty("do").GetString() == "check")
        {
            preview.SendToAgents(JsonSerializer.SerializeToElement(new { op = "check_build" }));
            await updates.CheckAgain();
            return;
        }

        if (!updates.IsReady)
        {
            window.Post(updates.State);
            return;
        }

        var losses = message.GetProperty("confirmed").GetBoolean() ? [] : await FindLosses();
        if (losses.Length > 0) window.Post(new { type = "update_losses", losses });
        else await Restart();
    }

    async Task InstallInPause()
    {
        // With another copy the restart would install nothing, and the next pause would restart again.
        if (!updates.IsReady || restarting || Installer.AnotherCopyRuns()) return;
        var windows = findWindows().ToArray();
        if (windows.Any(window => window.UserWorksHere())) return;
        // Without an answer of a page the user decides when to restart.
        foreach (var window in windows) if (await window.FindLosses() is not []) return;
        await Restart();
    }

    async Task<string[]> FindLosses()
    {
        var losses = new List<string>();
        foreach (var window in findWindows().ToArray())
            losses.AddRange(await window.FindLosses() ?? [$"The window “{window.Text}” does not answer, so its drafts can be lost."]);
        if (Installer.AnotherCopyRuns())
            losses.Add("The update is not installed, because another copy of Circus is open. Close that copy first.");
        return [.. losses];
    }

    async Task Restart()
    {
        if (restarting) return;
        restarting = true;
        // A check can prepare a newer build now, in the folders that the installer uses.
        await updates.Stop();
        // The user can close the app during this wait.
        if (findWindows().ToArray() is not [var first, ..] windows) return;

        RestartPlace = WindowPlace.Read(first.Handle);
        foreach (var window in windows) window.Close();
    }

    void TakeAppMessage(string name, JsonElement value)
    {
        switch (name)
        {
            case "started":
                watcherStarted = true;
                TellStarted();
                break;
            case "build": _ = updates.TakeBuildState(value); break;
        }
    }

    public void PageStarted()
    {
        pageStarted = true;
        TellStarted();
    }

    /// <summary>The user closed the window before the build showed that it works. That is no failure.</summary>
    public void EndedByUser()
    {
        pageStarted = watcherStarted = true;
        TellStarted();
    }

    void TellStarted()
    {
        if (startedEvent == null || InstallerWatches) return;
        if (!EventWaitHandle.TryOpenExisting(startedEvent, out var started)) return;
        using (started) started.Set();
    }

    public void Dispose()
    {
        pauses.Dispose();
        updates.Dispose();
    }
}
