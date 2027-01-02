using System.Diagnostics;
using System.Drawing.Drawing2D;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Circus;

// The real web pages in the views of extensions, each in a WebView2 of its own above the page of the app.
// The app tells where a page lies and which menus cover it. A page never talks to the app: only the script of the app
// inside it does (PageScript.cs).
internal sealed class WebPages(SessionWindow window, CoreWebView2Environment environment)
{
    // The sites keep their logins and storage apart from the storage of the app.
    const string Profile = "web";
    // A dialog also hides a page, but only for a short time.
    const int RestAfter = 60_000;
    readonly Dictionary<int, Page> pages = [];
    // The app counts its pages up from 1. Pages that a site opens count down.
    int opened;
    // For the next page that the app opens.
    string? script;

    sealed class Page
    {
        /// <summary>The script of the app for each document of this page.</summary>
        public readonly string? Source;
        public readonly PressedView View = new() { Visible = false };
        public Task Ready = Task.CompletedTask;
        public PageScript? Script;
        public bool Loading;
        /// <summary>The address that did not load, until another one loads.</summary>
        public string? Failed;
        public double Zoom = 1;
        readonly System.Windows.Forms.Timer rest = new() { Interval = RestAfter };

        public Page(string? source)
        {
            Source = source;
            rest.Tick += (_, _) => Use(CoreWebView2MemoryUsageTargetLevel.Low);
        }

        public void Show()
        {
            if (View.Visible) return;
            Use(CoreWebView2MemoryUsageTargetLevel.Normal);
            View.Visible = true;
        }

        public void Hide()
        {
            if (View.Visible) rest.Start();
            View.Visible = false;
        }

        // With Low, Windows gets most of the memory of the site back. Its scripts go on, unlike after TrySuspendAsync.
        void Use(CoreWebView2MemoryUsageTargetLevel level)
        {
            rest.Stop();
            try { if (View.CoreWebView2 is { } web) web.MemoryUsageTargetLevel = level; }
            catch (Exception e) when (e is COMException or ObjectDisposedException or InvalidOperationException)
            {
                // A page that crashed has no memory to give back.
            }
        }

        public void Close()
        {
            rest.Dispose();
            View.Dispose();
        }
    }

    // WebView2 raises GotFocus when the app gives it the focus, but not when the user presses in it. Windows tells each
    // parent of the pressed window about the press.
    sealed class PressedView : WebView2
    {
        const int ParentNotify = 0x210;
        const int LeftDown = 0x201, RightDown = 0x204, MiddleDown = 0x207, SideDown = 0x20B;
        public event Action? Pressed;

        protected override void WndProc(ref Message m)
        {
            base.WndProc(ref m);
            if (m.Msg == ParentNotify && ((int)m.WParam & 0xFFFF) is LeftDown or RightDown or MiddleDown or SideDown)
                Pressed?.Invoke();
        }
    }

    public void Receive(JsonElement message)
    {
        int id = message.GetProperty("id").GetInt32();
        var op = message.GetProperty("op").GetString();
        if (op == "script")
        {
            script = message.GetProperty("source").GetString();
            return;
        }
        if (op == "open")
        {
            Add(id, script);
            return;
        }
        // The app can still send a command for a page that has closed itself.
        if (!pages.TryGetValue(id, out var page)) return;
        switch (op)
        {
            case "place": Place(page, message); break;
            case "close": Remove(id); break;
            default: Command(id, page, op, message); break;
        }
    }

    public void CloseAll()
    {
        foreach (int id in pages.Keys.ToArray()) Remove(id);
    }

    /// <summary>The site that the page shows, and which of its documents.</summary>
    public (string? Origin, int Document) PlaceOf(int id) =>
        pages.TryGetValue(id, out var page) && page.Script is { } script
            ? (PasswordFile.OriginOf(page.View.CoreWebView2.Source), script.Document) : (null, 0);

    public async Task<string> Fill(int id, int document, Login login)
    {
        if (!pages.TryGetValue(id, out var page) || page.Script is not { } script) return "gone";
        var filled = await script.SignIn(document, login);
        // The user goes on in the form.
        if (filled is "both" or "username" or "password" && !page.View.IsDisposed) page.View.Focus();
        return filled;
    }

    public static bool OpenOutside(string? url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var address)) return false;
        if (address.Scheme is not ("http" or "https" or "mailto")) return false;
        try
        {
            // A running browser can take the URL without starting a new process.
            Process.Start(new ProcessStartInfo(address.AbsoluteUri) { UseShellExecute = true })?.Dispose();
            return true;
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException)
        {
            return false;
        }
    }

    Page Add(int id, string? source)
    {
        var page = new Page(source);
        pages.Add(id, page);
        window.Controls.Add(page.View);
        page.View.BringToFront();
        page.Ready = Prepare(id, page);
        return page;
    }

    void Remove(int id)
    {
        if (!pages.Remove(id, out var page)) return;
        bool focused = page.View.ContainsFocus;
        window.Controls.Remove(page.View);
        page.Close();
        if (focused) window.FocusApp();
    }

    async Task Prepare(int id, Page page)
    {
        var options = environment.CreateCoreWebView2ControllerOptions();
        options.ProfileName = Profile;
        await page.View.EnsureCoreWebView2Async(environment, options);
        var web = page.View.CoreWebView2;
        web.Settings.AreHostObjectsAllowed = false;
        web.Settings.IsWebMessageEnabled = false;

        if (page.Source != null)
        {
            page.Script = new PageScript(web,
                message => Post(id, new { type = "page", id, @event = "site", message }),
                () => Post(id, new { type = "page", id, @event = "silent" }));
            await page.Script.Install(page.Source);
        }

        web.NavigationStarting += (_, _) => Tell(id, page, loading: true);
        web.NavigationCompleted += (_, args) =>
        {
            page.Failed = args.IsSuccess ? null : web.Source;
            Tell(id, page, loading: false);
        };
        web.SourceChanged += (_, _) => Tell(id, page, page.Loading);
        web.HistoryChanged += (_, _) => Tell(id, page, page.Loading);
        web.DocumentTitleChanged += (_, _) => Tell(id, page, page.Loading);
        web.NewWindowRequested += (_, args) => OpenFromSite(id, args);
        web.WindowCloseRequested += (_, _) => window.BeginInvoke(() =>
        {
            // The app closes the tab, and the tab closes its page.
            Post(id, new { type = "page", id, @event = "closed" });
        });
        page.View.GotFocus += (_, _) => Post(id, new { type = "page", id, @event = "focus" });
        page.View.Pressed += () => Post(id, new { type = "page", id, @event = "focus" });
        page.View.KeyDown += (_, args) => PassKey(id, args);
    }

    // A sign-in in a window of its own needs the link to the page that opened it, so the new tab is that window.
    async void OpenFromSite(int id, CoreWebView2NewWindowRequestedEventArgs args)
    {
        args.Handled = true;
        if (!args.IsUserInitiated) return;
        using var deferral = args.GetDeferral();
        int own = --opened;
        // A page that has just closed can still open one.
        var page = Add(own, pages.GetValueOrDefault(id)?.Source);
        window.Post(new { type = "page", id, @event = "window", opened = own });
        try
        {
            await page.Ready;
            args.NewWindow = page.View.CoreWebView2;
        }
        catch (Exception e) when (e is ObjectDisposedException or InvalidOperationException)
        {
            // The tab was closed before its page was ready.
        }
    }

    async void Command(int id, Page page, string? op, JsonElement message)
    {
        try { await page.Ready; }
        catch (Exception e) when (e is ObjectDisposedException or InvalidOperationException) { return; }
        if (page.View.IsDisposed) return;
        var web = page.View.CoreWebView2;
        switch (op)
        {
            case "go": web.Navigate(message.GetProperty("url").GetString()!); break;
            case "back": web.GoBack(); break;
            case "forward": web.GoForward(); break;
            case "reload": web.Reload(); break;
            case "stop": web.Stop(); break;
            case "focus": page.View.Focus(); break;
            case "leave": window.FocusApp(); break;
            case "tell": await (page.Script?.Tell(message.GetProperty("message")) ?? Task.CompletedTask); break;
            case "picture": await SendPicture(id, web); break;
        }
    }

    // The app lays the picture under its menus, its dialogs and the drawings of the user. The agent gets it with a drawing.
    const string PictureFormat = """{"format":"webp","quality":88,"optimizeForSpeed":true}""";
    async Task SendPicture(int id, CoreWebView2 web)
    {
        var url = "";
        try
        {
            var answer = await web.CallDevToolsProtocolMethodAsync("Page.captureScreenshot", PictureFormat);
            url = "data:image/webp;base64," + JsonSerializer.Deserialize<JsonElement>(answer).GetProperty("data").GetString();
        }
        catch (Exception e) when (e is COMException or ObjectDisposedException or InvalidOperationException)
        {
            // A page that crashed or is closing has no picture.
        }
        Post(id, new { type = "page", id, @event = "picture", url });
    }

    // All numbers are pixels of the window. Without a box the page is out of view.
    static void Place(Page page, JsonElement message)
    {
        var view = page.View;
        if (message.GetProperty("box") is not { ValueKind: JsonValueKind.Object } place)
        {
            page.Hide();
            return;
        }
        var box = BoxOf(place);
        view.Bounds = box;
        double zoom = message.GetProperty("zoom").GetDouble();
        // The user can also zoom the site itself. Only a new zoom of the app replaces that.
        if (zoom != page.Zoom) view.ZoomFactor = page.Zoom = zoom;
        CutOut(view, message.GetProperty("covers"), box);
        page.Show();
    }

    // A WebView2 paints over everything of the app. So the menus of the app show through holes in it.
    static void CutOut(Control view, JsonElement covers, Rectangle box)
    {
        var old = view.Region;
        Region? region = null;
        foreach (var cover in covers.EnumerateArray())
        {
            region ??= new Region(new Rectangle(Point.Empty, box.Size));
            var hole = BoxOf(cover);
            hole.Offset(-box.X, -box.Y);
            using var shape = Rounded(hole, cover.GetProperty("radius").GetInt32());
            region.Exclude(shape);
        }
        if (region == null && old == null) return;
        view.Region = region;
        old?.Dispose();
    }

    static GraphicsPath Rounded(Rectangle box, int radius)
    {
        var path = new GraphicsPath();
        int size = Math.Min(2 * radius, Math.Min(box.Width, box.Height));
        if (size <= 0)
        {
            path.AddRectangle(box);
            return path;
        }
        path.AddArc(box.Left, box.Top, size, size, 180, 90);
        path.AddArc(box.Right - size, box.Top, size, size, 270, 90);
        path.AddArc(box.Right - size, box.Bottom - size, size, size, 0, 90);
        path.AddArc(box.Left, box.Bottom - size, size, size, 90, 90);
        path.CloseFigure();
        return path;
    }

    static Rectangle BoxOf(JsonElement box)
    {
        int Read(string name) => box.GetProperty(name).GetInt32();
        return new Rectangle(Read("x"), Read("y"), Read("width"), Read("height"));
    }

    // The keys of src/tabs/keys.js.
    static bool IsTabKey(KeyEventArgs args) => args.Control && !args.Alt && (args.KeyCode is Keys.T or Keys.Tab or Keys.PageUp or Keys.PageDown
        || !args.Shift && args.KeyCode is Keys.W or Keys.F4 or (>= Keys.D1 and <= Keys.D9));

    // The name that the page of the app expects.
    static string NameOf(Keys key) => key switch
    {
        Keys.PageUp => "pageup",
        Keys.PageDown => "pagedown",
        >= Keys.D1 and <= Keys.D9 => ((char)key).ToString(),
        _ => key.ToString().ToLowerInvariant()
    };

    // The keys of the app also work while a site has the focus. The site keeps all the others.
    void PassKey(int id, KeyEventArgs args)
    {
        if (args.KeyData is not (Keys.Control | Keys.F or Keys.Control | Keys.Shift | Keys.F or Keys.Control | Keys.L or Keys.Control | Keys.H or Keys.Control | Keys.J or Keys.Control | Keys.D
            or Keys.Control | Keys.Shift | Keys.O or Keys.Control | Keys.Shift | Keys.P or Keys.Control | Keys.Alt | Keys.B) && !IsTabKey(args)) return;
        args.Handled = true;
        window.FocusApp();
        Post(id, new
        {
            type = "page", id, @event = "key",
            key = NameOf(args.KeyCode), shift = args.Shift, alt = args.Alt
        });
    }

    void Tell(int id, Page page, bool loading)
    {
        page.Loading = loading;
        var web = page.View.CoreWebView2;
        Post(id, new
        {
            type = "page", id, @event = "state", loading, failed = page.Failed == web.Source,
            url = web.Source, title = web.DocumentTitle, back = web.CanGoBack, forward = web.CanGoForward
        });
    }

    void Post(int id, object message)
    {
        if (pages.ContainsKey(id)) window.Post(message);
    }
}
