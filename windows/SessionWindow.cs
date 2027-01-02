using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Circus;

internal sealed class SessionWindow : WindowFrame
{
    const string Home = "https://runner.invalid/";
    const string Extensions = Home + "extensions/";
    const string Recordings = Home + "recordings/";
    readonly WebView2 view = new() { Dock = DockStyle.Fill };
    readonly Preview preview;
    readonly RecorderDesk recorder;
    byte[]? rendered;
    WebPages? pages;
    PasswordDesk? passwords;
    readonly FeedbackFiles reports = new();
    readonly MachineLocks locks = new();
    readonly FolderDialog folderDialog, exportDialog;
    static readonly ExportFolder exportFolder = new(Path.Combine(InstallFolder.Data, "export-folder.txt"));
    // One for all windows, so that they wait for each other and not for a lock of the file.
    static readonly ExtensionDatabases databases = new(Path.Combine(InstallFolder.Data, "extensions"));
    JsonElement? restore;
    bool hasProfile, ready, capturing, closing, canClose;
    public event Action<JsonElement>? Command;
    /// <summary>The window could not show its page.</summary>
    public string? Failure { get; private set; }

    public SessionWindow(Preview preview, RecorderDesk recorder)
    {
        (this.preview, this.recorder) = (preview, recorder);
        folderDialog = new FolderDialog(this, preview.Distribution);
        // Windows saves the exports, so their folder keeps the path of Windows.
        exportDialog = new FolderDialog(this, null);
        Controls.Add(view);
        preview.Changed += OnPageChanged;
        preview.AgentMessage += OnAgentMessage;
        FormClosed += (_, _) =>
        {
            if (hasProfile) FeedbackDiagnostics.Current.Event("WINDOW_CLOSE");
            preview.Changed -= OnPageChanged;
            preview.AgentMessage -= OnAgentMessage;
            locks.Dispose();
            recorder.Leave(this);
            // Their page is gone, so a press could not open the chat.
            Toasts.HideAll();
        };
        Shown += Initialize;
        Activated += (_, _) =>
        {
            Post(new { type = "front", value = true });
            Toasts.HideAll();
            if (ready && hasProfile) Post(new { type = "feedbackState", state = FeedbackDiagnostics.Current.State });
        };
        Deactivate += (_, _) => Post(new { type = "front", value = false });
        Resize += (_, _) => Post(new { type = "size", maximized = Maximized });
    }

    bool Maximized => WindowState == FormWindowState.Maximized;

    static bool IsOwnFile(string address) =>
        address.StartsWith("blob:" + Home, StringComparison.Ordinal) || address.StartsWith("data:image/", StringComparison.Ordinal);

    async void Initialize(object? sender, EventArgs e)
    {
        try
        {
            var profile = Profile.Folder();
            hasProfile = !Edition.Current.IsPrototype;
            if (hasProfile) FeedbackDiagnostics.Current.Event("WINDOW_OPEN");
            var env = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            if (IsDisposed) return;
            await view.EnsureCoreWebView2Async(env);
            if (IsDisposed) return;
            var web = view.CoreWebView2;
            if (hasProfile) FeedbackDiagnostics.Current.Event("WEBVIEW_READY");
            web.ProcessFailed += (_, failure) =>
            {
                if (failure.ProcessFailedKind is CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.BrowserProcessExited)
                    recorder.Leave(this);
                if (!closing && !Edition.Current.IsPrototype &&
                    failure.ProcessFailedKind is CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.BrowserProcessExited &&
                    failure.Reason is CoreWebView2ProcessFailedReason.Crashed or CoreWebView2ProcessFailedReason.OutOfMemory)
                    FeedbackDiagnostics.Current.Crash(webView: true);
            };
            web.Settings.AreDefaultContextMenusEnabled = false;
            web.Settings.AreDevToolsEnabled = false;
            web.Settings.AreBrowserAcceleratorKeysEnabled = false;
            web.Settings.IsZoomControlEnabled = false;
            web.Settings.AreHostObjectsAllowed = false;
            web.Settings.IsStatusBarEnabled = false;
            web.NavigationStarting += (_, args) => args.Cancel = args.Uri != Home;
            web.NewWindowRequested += (_, args) => args.Handled = true;
            // Our own page saves exports as a blob and pictures as data. WebView2 shows the saved file with a link to its folder.
            web.DownloadStarting += SaveFile;
            // Only our own page can record a voice message, and save a file a while after the press or several in a row.
            web.PermissionRequested += (_, args) => args.State =
                args.PermissionKind is CoreWebView2PermissionKind.Microphone or CoreWebView2PermissionKind.MultipleAutomaticDownloads && args.Uri.TrimEnd('/') + "/" == Home
                    ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
            web.DocumentTitleChanged += (_, _) => Text = web.DocumentTitle;
            web.WebMessageReceived += Receive;
            web.NavigationCompleted += LetSpeak;
            web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
                CoreWebView2WebResourceRequestSourceKinds.All);
            web.WebResourceRequested += async (_, args) =>
            {
                if (args.Request.Uri.StartsWith(Extensions, StringComparison.Ordinal))
                {
                    using var deferral = args.GetDeferral();
                    var text = await preview.ReadExtension(new Uri(args.Request.Uri).AbsolutePath);
                    if (IsDisposed) return;
                    var body = text == null ? null : new MemoryStream(Encoding.UTF8.GetBytes(text), false);
                    args.Response = env.CreateWebResourceResponse(body, text == null ? 404 : 200,
                        text == null ? "Not Found" : "OK", "Content-Type: text/javascript; charset=utf-8");
                    return;
                }
                if (args.Request.Uri.StartsWith(Recordings, StringComparison.Ordinal))
                {
                    var sound = recorder.Open(args.Request.Uri[Recordings.Length..]);
                    args.Response = env.CreateWebResourceResponse(sound, sound == null ? 404 : 200, sound == null ? "Not Found" : "OK",
                        "Content-Type: audio/wav\r\nCache-Control: no-store");
                    return;
                }
                // Without a response of ours the request goes to the network.
                if (WebServices.Allows(args.Request.Method, args.Request.Uri) || preview.IsServer(args.Request.Uri)) return;
                if (args.Request.Uri != Home || args.ResourceContext != CoreWebView2WebResourceContext.Document)
                {
                    args.Response = env.CreateWebResourceResponse(null, 403, "Forbidden", "");
                    return;
                }
                rendered = preview.Page;
                args.Response = env.CreateWebResourceResponse(new MemoryStream(rendered, false), 200, "OK",
                    "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store");
            };
            pages = new WebPages(this, env);
            passwords = new PasswordDesk(this, pages);
            web.Navigate(Home);
        }
        catch (Exception error)
        {
            if (IsDisposed) return;
            if (hasProfile) FeedbackDiagnostics.Current.Event("WEBVIEW_FAILED");
            Failure = error.Message;
            Close();
        }
    }

    /// <summary>
    /// A page can start a sound only after a press of the user in it, and an agent can speak before that. So each new page
    /// gets an empty press. The browser option for this would stay on for the web pages of the Browser too.
    /// </summary>
    static async void LetSpeak(object? sender, CoreWebView2NavigationCompletedEventArgs args)
    {
        try
        {
            await ((CoreWebView2)sender!).CallDevToolsProtocolMethodAsync("Runtime.evaluate",
                """{"expression":"0","userGesture":true}""");
        }
        catch (Exception error) when (error is System.Runtime.InteropServices.COMException or InvalidOperationException)
        {
            // The window closed meanwhile.
        }
    }

    void Receive(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (args.Source != Home || IsDisposed) return;
        var message = JsonSerializer.Deserialize<JsonElement>(args.WebMessageAsJson);
        if (message.ValueKind != JsonValueKind.Object || !message.TryGetProperty("type", out var type)) return;
        switch (type.GetString())
        {
            case "minimize": WindowState = FormWindowState.Minimized; break;
            case "toggle": WindowState = Maximized ? FormWindowState.Normal : FormWindowState.Maximized; break;
            case "refresh": OnPageChanged(false); break;
            case "drag": BeginInvoke(DragCaption); break;
            case "close": BeginInvoke(Close); break;
            case "agents": preview.SendToAgents(message.GetProperty("message")); break;
            case "page": pages!.Receive(message); break;
            case "passwords": passwords!.Receive(message); break;
            case "databases": AnswerFromDatabase(message); break;
            case "folderDialog": AnswerFromFolderDialog(message); break;
            case "exportFolder": AnswerFromExportFolder(message); break;
            case "recordings": AnswerFromRecorder(message); break;
            case "superWhisper": AnswerFromSuperWhisper(message); break;
            case "locks": Post(new { type = "locks", id = message.GetProperty("id").GetInt64(), result = locks.Answer(message) }); break;
            case "notifications": AnswerNotifications(message); break;
            case "feedback" when !Edition.Current.IsPrototype: AnswerFeedback(message); break;
            case "outside":
                var opened = WebPages.OpenOutside(message.GetProperty("url").GetString());
                if (message.TryGetProperty("id", out var request))
                    Post(new { type = "outside", id = request.GetInt64(), result = opened });
                break;
            default: Command?.Invoke(message); break;
        }
    }

    /// <param name="kept">The windows that come back at the next start. Their pages keep a copy of their state.</param>
    public void Start(int id, JsonElement? session, string? simulate, int[] kept, string? crash)
    {
        ready = true;
        // The tabs and the locks of the page are gone after a reload.
        pages!.CloseAll();
        passwords!.ForgetFile();
        locks.Dispose();
        recorder.Leave(this);
        // The page of the prototype plays the agents and what else belongs to the user, see docs/states.md.
        var isReal = !Edition.Current.IsPrototype;
        Post(new
        {
            type = "start", id, session, simulate, restore, kept, maximized = Maximized, agents = isReal,
            feedback = isReal ? FeedbackDiagnostics.Current.State : null,
            crash, outside = isReal, pages = isReal, passwords = isReal, databases = isReal, folderDialog = isReal, exportFolder = isReal, recordings = isReal, superWhisper = isReal && SuperWhisperDesk.IsHere, system = preview.Distribution == null ? "windows" : "wsl", locks = true, notifications = true, front = ActiveForm == this
        });
        restore = null;
        OnPageChanged(false);
    }

    public void Post(object message)
    {
        if (ready && !IsDisposed) view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message));
    }

    void AnswerNotifications(JsonElement message)
    {
        bool result = true;
        string? error = null;
        switch (message.GetProperty("op").GetString())
        {
            case "isInFront": result = IsCircusInFront(); break;
            case "show":
                var key = message.GetProperty("key").GetString()!;
                try
                {
                    Toasts.Show(key, message.GetProperty("title").GetString()!, message.GetProperty("text").GetString()!, () =>
                    {
                        if (IsHandleCreated && !IsDisposed) BeginInvoke(() => OpenNotified(key));
                    });
                }
                catch (Exception e) when (e is ExternalException or UnauthorizedAccessException)
                {
                    error = e.Message;
                }
                break;
        }
        Post(new { type = "notifications", id = message.GetProperty("id").GetInt64(), result, error });
    }

    void OpenNotified(string key)
    {
        BringForward();
        Post(new { type = "notificationPressed", key });
    }

    async void AnswerFeedback(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        var diagnostics = FeedbackDiagnostics.Current;
        object? result = null;
        string? error = null;
        try
        {
            switch (message.GetProperty("op").GetString())
            {
                case "event":
                    diagnostics.Event(message.GetProperty("code").GetString() ?? "");
                    break;
                case "snapshot":
                    result = diagnostics.Snapshot(() => view.CoreWebView2.Environment.BrowserVersionString);
                    break;
                case "configure":
                    if (message.TryGetProperty("dumps", out var dumps)) diagnostics.SetDumps(dumps.GetBoolean());
                    else diagnostics.Configure(message.GetProperty("enabled").GetBoolean(), false);
                    break;
                case "record":
                    diagnostics.Record(message.GetProperty("recording").GetBoolean());
                    break;
                case "folder":
                    Directory.CreateDirectory(diagnostics.Folder);
                    using (System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(diagnostics.Folder) { UseShellExecute = true })) { }
                    break;
                case "save":
                    result = await reports.Save(message);
                    break;
                case "show": reports.Show(); break;
                case "drag":
                    // A native drag runs its own message loop. Leave the WebView2 callback first.
                    await Task.Yield();
                    if (!IsDisposed && MouseButtons.HasFlag(MouseButtons.Left)) reports.Drag(this);
                    break;
                default: throw new InvalidOperationException();
            }
        }
        catch (Exception)
        {
            // Neither paths nor exception messages belong in the page or its report.
            error = "Could not complete the feedback request.";
        }
        if (message.GetProperty("op").GetString() is "configure" or "record" or "event" or "snapshot")
        {
            var state = diagnostics.State;
            foreach (var window in Application.OpenForms.OfType<SessionWindow>())
                window.Post(new { type = "feedbackState", state });
        }
        Post(new { type = "feedback", id, result, error });
    }

    async void AnswerFromDatabase(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        var (result, error) = await databases.Answer(message);
        Post(new { type = "databases", id, result, error });
    }

    async void AnswerFromRecorder(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        var (result, error) = await recorder.Answer(this, message);
        Post(new { type = "recordings", id, result, error });
    }

    async void AnswerFromSuperWhisper(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        var (result, error) = await SuperWhisperDesk.Answer(message);
        Post(new { type = "superWhisper", id, result, error });
    }

    async void AnswerFromFolderDialog(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        // The dialog must not run inside the event of the web view.
        await Task.Yield();
        string? result = null, error = null;
        try
        {
            result = await folderDialog.Choose(message.GetProperty("start").GetString()!);
        }
        catch (Exception e) when (e is ExternalException or IOException)
        {
            error = e.Message;
        }
        Post(new { type = "folderDialog", id, result, error });
    }

    async void AnswerFromExportFolder(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        await Task.Yield();
        object? result = null;
        string? error = null;
        try
        {
            switch (message.GetProperty("op").GetString())
            {
                case "choose":
                    if (await exportDialog.Choose(exportFolder.Chosen ?? "") is { } path) exportFolder.Choose(path);
                    break;
                case "reset": exportFolder.Choose(null); break;
            }
            result = exportFolder.State;
        }
        catch (Exception e) when (e is ExternalException or IOException or UnauthorizedAccessException)
        {
            error = e.Message;
        }
        Post(new { type = "exportFolder", id, result, error });
    }

    void SaveFile(object? sender, CoreWebView2DownloadStartingEventArgs args)
    {
        args.Cancel = !IsOwnFile(args.DownloadOperation.Uri);
        if (args.Cancel) return;
        try
        {
            args.ResultFilePath = exportFolder.PathFor(args.ResultFilePath);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException)
        {
            // The drive can be away. The file is still saved, and the user learns where.
            BeginInvoke(() => MessageBox.Show(this, $"Circus cannot write into the folder for exports:\n{exportFolder.Chosen}\n\n{e.Message}\n\nThe file goes into the folder for downloads.",
                "Export", MessageBoxButtons.OK, MessageBoxIcon.Warning));
        }
    }

    public void FocusApp() => view.Focus();

    void OnAgentMessage(JsonElement message)
    {
        if (IsHandleCreated && !IsDisposed) BeginInvoke(() => Post(new { type = "agents", message }));
    }

    void OnPageChanged(bool asked)
    {
        if (IsHandleCreated && !IsDisposed)
            BeginInvoke(() =>
            {
                if (ready && !IsDisposed && rendered != preview.Page) CapturePage(asked);
            });
    }

    /// <summary>Only the losses shown in this window can be confirmed there.</summary>
    [System.ComponentModel.DesignerSerializationVisibility(System.ComponentModel.DesignerSerializationVisibility.Hidden)]
    internal string[]? UpdateLosses { get; set; }

    /// <summary>What a restart of the app would lose in this window, one line each. Null when the page does not answer.</summary>
    public async Task<string[]?> FindLosses()
    {
        if (!ready || closing) return null;
        try
        {
            var json = await view.ExecuteScriptAsync("window.restartLosses?.()").WaitAsync(TimeSpan.FromSeconds(1));
            return JsonSerializer.Deserialize<string[]?>(json);
        }
        catch (Exception e) when (e is TimeoutException or InvalidOperationException or JsonException or COMException)
        {
            return null;
        }
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (ready && !canClose && e.CloseReason == CloseReason.UserClosing)
        {
            e.Cancel = true;
            closing = true;
            CapturePage();
        }
        base.OnFormClosing(e);
    }

    /// <param name="asked">The user agreed to what a reload loses.</param>
    async void CapturePage(bool asked = false)
    {
        if (capturing) return;
        capturing = true;
        try
        {
            var json = await view.ExecuteScriptAsync("window.captureSession?.()").WaitAsync(TimeSpan.FromSeconds(1));
            restore = JsonSerializer.Deserialize<JsonElement?>(json);
        }
        catch (Exception e) when (e is TimeoutException or InvalidOperationException or JsonException
            or COMException)
        {
            // A stopped renderer must not prevent closing the window.
        }
        capturing = false;
        if (IsDisposed) return;
        if (!closing && restore is JsonElement state && state.TryGetProperty("deferred", out _))
        {
            if (!asked) return;
            // The page has stored a copy without the files, and it takes that one.
            restore = null;
        }
        ready = false;
        if (closing)
        {
            canClose = true;
            BeginInvoke(Close);
        }
        else view.Reload();
    }
}
