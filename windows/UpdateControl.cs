using System.Text.Json;

namespace Circus;

/// <summary>Connects the updates with the windows: shows their state, and installs one when the user asks.</summary>
internal sealed class UpdateControl : IDisposable
{
    readonly Updates updates;
    readonly Preview preview;
    readonly Func<IEnumerable<SessionWindow>> findWindows;
    readonly string? startedEvent;
    bool pageStarted, watcherStarted, restarting;

    /// <summary>The place of the window that must open again, after the user asked for a restart.</summary>
    public string? RestartPlace { get; private set; }
    public object State => updates.StateWith(preview.NextCommit);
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
        updates.Changed += TellState;
        preview.NextChanged += () => ui.Post(_ => TellState(), null);
        _ = updates.Check();
    }

    void TellState()
    {
        foreach (var window in findWindows()) window.Post(State);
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

        if (!updates.IsReady && preview.NextCommit == null)
        {
            window.Post(State);
            return;
        }

        var confirmed = message.GetProperty("confirmed").GetBoolean() ? window.UpdateLosses : null;
        window.UpdateLosses = null;
        var losses = await FindLosses();
        if (losses == null)
        {
            window.Post(updates.StateWith(preview.NextCommit, "Circus could not check all windows. Try Update again."));
            return;
        }
        if (updates.IsReady && Installer.AnotherCopyRuns())
        {
            window.Post(updates.StateWith(preview.NextCommit, "Close the other copy of Circus and try Update again."));
            return;
        }
        if (losses.Length > 0 && (confirmed == null || !losses.SequenceEqual(confirmed)))
        {
            window.UpdateLosses = losses;
            window.Post(new { type = "update_losses", losses });
        }
        else if (updates.IsReady) await Restart();
        // A new page alone needs no restart. The windows load it and get the state again.
        else preview.ShowNext();
    }

    async Task<string[]?> FindLosses()
    {
        // A window can still be loading. Check all of them again together, since the update affects them all.
        var losses = await CheckWindows();
        if (losses != null) return losses;
        await Task.Delay(250);
        return await CheckWindows();
    }

    async Task<string[]?> CheckWindows()
    {
        var windows = findWindows().ToArray();
        var answers = await Task.WhenAll(windows.Select(window => window.FindLosses()));
        if (!windows.SequenceEqual(findWindows()) || answers.Any(answer => answer == null)) return null;
        return answers.SelectMany(answer => answer!).ToArray();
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
        updates.Dispose();
    }
}
