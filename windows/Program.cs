using System.Text.Json;

namespace Circus;

internal sealed class Program : ApplicationContext
{
    readonly Dictionary<int, SessionWindow> windows = [];
    readonly Dictionary<int, JsonElement> saved = [];
    readonly Dictionary<int, string> titles = [];
    readonly List<int> recent = [];
    readonly HashSet<int> hidden = [];
    readonly Preview preview;
    readonly UpdateControl updates;
    readonly OpenWindows open;
    readonly RecorderDesk recorder;
    readonly StartOptions options;
    int nextId, seedCount;

    [STAThread]
    static void Main(string[] args)
    {
        if (args is ["--version"])
        {
            Console.Out.Write(Build.Current);
            return;
        }

        // install.ps1 marks its shortcut with this, because PowerShell cannot.
        if (args is ["--mark-shortcut", var shortcut, var taskbarId])
        {
            Taskbar.MarkShortcut(shortcut, taskbarId);
            return;
        }

        if (args is [RecorderProgram.Argument])
        {
            RecorderProgram.Run();
            return;
        }

        ApplicationConfiguration.Initialize();
        // Before an update, so that the new build starts in the same place.
        var (place, options) = AgentPlace.Choose(StartOptions.Parse(args));
        // The installer starts this build to see whether it works, so it must not install anything itself.
        if (options.StartedEvent == null && Installer.InstallReady(options)) return;

        if (!Edition.Current.IsPrototype)
            AppDomain.CurrentDomain.UnhandledException += (_, failure) =>
            {
                if (failure.IsTerminating) FeedbackDiagnostics.Current.Crash(webView: false);
            };

        string? restartPlace;
        using (var app = new Program(options, place))
        {
            Application.Run(app);
            restartPlace = app.updates.RestartPlace;
        }
        if (restartPlace != null) Installer.Restart(options with { StartedEvent = null, Placement = restartPlace });
    }

    Program(StartOptions options, AgentPlace place)
    {
        this.options = options;
        // The updates finish their waits on this thread, also before the first window opens.
        SynchronizationContext.SetSynchronizationContext(new WindowsFormsSynchronizationContext());
        recorder = new RecorderDesk();
        preview = new Preview(options, place);
        updates = new UpdateControl(options, preview, () => windows.OrderBy(entry => entry.Key).Select(entry => entry.Value));
        open = new OpenWindows(() => windows);
        Open(0);
    }

    void Open(int id, string? simulate = null)
    {
        if (windows.TryGetValue(id, out var existing))
        {
            existing.BringForward();
            Touch(id);
            return;
        }

        var window = new SessionWindow(preview, recorder);
        windows.Add(id, window);
        window.HandleCreated += (_, _) => Taskbar.Describe(window.Handle, options);
        window.HandleDestroyed += (_, _) => Taskbar.Forget(window.Handle);
        window.Activated += (_, _) => Touch(id);
        window.FormClosed += (_, closed) =>
        {
            windows.Remove(id);
            // The last window, an update and the end of Windows close the app, and then all windows come back.
            if (windows.Count > 0 && updates.RestartPlace == null && window.Failure == null && closed.CloseReason == CloseReason.UserClosing)
                open.Forget(id);
            CheckStart(window);
            if (!saved.ContainsKey(id) && id > seedCount)
            {
                titles.Remove(id);
                recent.Remove(id);
                hidden.Remove(id);
                Broadcast();
            }
            if (windows.Count == 0) ExitThread();
        };
        window.Command += message =>
        {
            switch (message.GetProperty("type").GetString())
            {
                case "ready":
                    var isStart = nextId == 0;
                    if (isStart) Seed(message.GetProperty("seeds"));
                    if (id == 0)
                    {
                        windows.Remove(id);
                        id = ++nextId;
                        windows.Add(id, window);
                    }
                    saved.TryGetValue(id, out var snapshot);
                    window.Start(id, snapshot.ValueKind == JsonValueKind.Object ? snapshot : null, simulate, open.Ids,
                        isStart && !Edition.Current.IsPrototype ? FeedbackDiagnostics.Current.TakeCrash() : null);
                    simulate = null;
                    open.Save();
                    Touch(id);
                    window.Post(Catalog());
                    window.Post(updates.State);
                    updates.PageStarted();
                    if (isStart) OpenOthers(id);
                    if (isStart && !Edition.Current.IsPrototype) recorder.Prepare();
                    break;
                case "update":
                    updates.Receive(window, message);
                    break;
                case "open":
                    int created = ++nextId;
                    var session = message.GetProperty("session");
                    if (session.TryGetProperty("history", out _)) saved[created] = session;
                    Open(created, message.TryGetProperty("simulate", out var mode) ? mode.GetString() : null);
                    break;
                case "recent":
                    if (message.GetProperty("id").TryGetInt32(out int other) && titles.ContainsKey(other))
                        Open(other);
                    break;
                case "clear":
                    hidden.UnionWith(recent);
                    Broadcast();
                    break;
                case "save":
                    var data = message.GetProperty("session");
                    saved[id] = data;
                    SetTitle(id, data.GetProperty("title").GetString());
                    break;
                case "title":
                    SetTitle(id, message.GetProperty("title").GetString());
                    break;
            }
        };
        window.Show();
        var place = id == 0 ? options.Placement ?? open.PlaceOf(OpenWindows.First) : open.PlaceOf(id);
        if (place != null) WindowPlace.Restore(window.Handle, place);
        open.Watch(window);
    }

    // The windows that were open at the end of the last run. The first one stays in front.
    void OpenOthers(int first)
    {
        var others = open.Ids.Where(id => id != first).ToArray();
        if (others.Length == 0) return;
        nextId = Math.Max(nextId, others.Max());
        foreach (var id in others) Open(id);
        windows[first].BringForward();
    }

    // The installer reads the exit without a start as a failure and tries again. Without it the user must know.
    void CheckStart(SessionWindow window)
    {
        if (window.Failure == null) updates.EndedByUser();
        else if (!updates.InstallerWatches)
            MessageBox.Show(window.Failure, Edition.Current.Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
    }

    void Seed(JsonElement seeds)
    {
        foreach (var seed in seeds.EnumerateArray())
        {
            int id = seed.GetProperty("id").GetInt32();
            nextId = Math.Max(nextId, id);
            titles[id] = seed.GetProperty("title").GetString()!;
            recent.Add(id);
        }
        seedCount = nextId;
    }

    void SetTitle(int id, string? title)
    {
        if (string.IsNullOrEmpty(title) || titles.GetValueOrDefault(id) == title) return;
        titles[id] = title;
        if (!Touch(id)) Broadcast();
    }

    bool Touch(int id)
    {
        if (!titles.ContainsKey(id)) return false;
        if (!hidden.Remove(id) && recent.LastOrDefault() == id) return false;
        recent.Remove(id);
        recent.Add(id);
        Broadcast();
        return true;
    }

    object Catalog() => new {
        type = "catalog", entries = recent.Select(id => new { id, title = titles[id] }), hidden
    };

    void Broadcast()
    {
        var catalog = Catalog();
        foreach (var window in windows.Values) window.Post(catalog);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            open.Dispose();
            recorder.Dispose();
            updates.Dispose();
            preview.Dispose();
        }
        base.Dispose(disposing);
    }
}
