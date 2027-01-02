// Starts the built app as on a computer without WSL, waits until its window shows the page, saves a file from it, presses a notification, and closes it as a user does.
// Then a newer page comes during the work, see NewPage.cs.
// Usage, from the root of the checkout: WindowsStart.exe <Circus.exe> <picture of the window>
// The app keeps its data next to its file, so give it a build of its own and not the installed app.
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Windows.Automation;
using Microsoft.Win32;

internal static partial class Check
{
    // The first start on a new machine also creates the profile of WebView2.
    static readonly TimeSpan StartLimit = TimeSpan.FromSeconds(90), PageLimit = TimeSpan.FromSeconds(30), CloseLimit = TimeSpan.FromSeconds(20), SaveLimit = TimeSpan.FromSeconds(20);
    // The id of the field in src/frame.html. Its text changes with the state of the chat.
    const string MessageField = "input";
    const string BrowserArguments = @"SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments";

    static int Main(string[] args)
    {
        var (program, picture) = (args[0], args[1]);
        var folder = Path.GetDirectoryName(Path.GetFullPath(program))!;
        var isGood = Run(program, picture, async (port, app) => { await SaveFiles(port, folder); await PressNotification(port, app); },
            "Circus started, showed its page, saved a file, opened from a notification and closed without an error.");
        using (var pages = new PagesOfWatcher(folder))
            isGood &= Run(program, picture, (port, _) => TakeNewPage(port, pages), "A newer page waited for the user, and Update showed it.");
        // Only the name of its folder makes the app the prototype.
        var prototype = Path.Combine(Path.GetDirectoryName(folder)!, "CircusPrototype");
        CopyApp(folder, prototype);
        using (var pages = new PagesOfWatcher(prototype, "app-prototype.html"))
            isGood &= Run(Path.Combine(prototype, "Circus.exe"), picture, (port, _) => FollowPages(port, pages), "The prototype started without agents and showed a newer page by itself.");
        return isGood ? 0 : 1;
    }

    static bool Run(string program, string picture, Func<int, Process, Task> check, string success)
    {
        // The installer waits for the same event to learn whether a build works.
        var name = "Circus.Started." + Guid.NewGuid().ToString("N");
        using var started = new EventWaitHandle(false, EventResetMode.ManualReset, name);
        var port = FreePort();
        var start = new ProcessStartInfo(program, ["--started", name]);
        using var debugging = OpenPort(start, port);
        using var app = Process.Start(start)!;
        try
        {
            WaitForStart(app, started);
            var field = WaitForMessageField(app);
            Console.WriteLine($"The page shows its message field at {field}.");
            check(port, app).GetAwaiter().GetResult();
            SavePicture(picture);
            Close(app);
            Console.WriteLine(success);
            return true;
        }
        catch (Exception error)
        {
            Console.WriteLine($"FAILED {error.Message}");
            if (!app.HasExited) SavePicture(picture);
            return false;
        }
        finally
        {
            if (!app.HasExited) app.Kill(entireProcessTree: true);
            debugging?.DeleteValue(Path.GetFileName(program), throwOnMissingValue: false);
        }
    }

    static void WaitForStart(Process app, EventWaitHandle started)
    {
        using var ended = new ManualResetEvent(false) { SafeWaitHandle = new(app.Handle, ownsHandle: false) };
        switch (WaitHandle.WaitAny([started, ended], StartLimit))
        {
            case 0: return;
            case 1: throw new InvalidOperationException($"Circus ended with the code {app.ExitCode} before its page started.");
            default: throw new TimeoutException("The page did not start.");
        }
    }

    // The page tells its start before it draws the chat, so the event alone does not show that the user sees something.
    static Rectangle WaitForMessageField(Process app)
    {
        var condition = new AndCondition(
            new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit),
            new PropertyCondition(AutomationElement.AutomationIdProperty, MessageField),
            new PropertyCondition(AutomationElement.IsOffscreenProperty, false));
        for (var end = DateTime.UtcNow + PageLimit; DateTime.UtcNow < end; Thread.Sleep(200))
        {
            app.Refresh();
            if (app.MainWindowHandle == 0) continue;
            var field = AutomationElement.FromHandle(app.MainWindowHandle).FindFirst(TreeScope.Descendants, condition);
            if (field?.Current.BoundingRectangle is { IsEmpty: false } place)
                return new((int)place.X, (int)place.Y, (int)place.Width, (int)place.Height);
        }
        throw new TimeoutException("The window does not show the message field of the page.");
    }

    // An administrator, such as the user of CI, gets no arguments from the environment, only from the policies of the machine.
    static RegistryKey? OpenPort(ProcessStartInfo start, int port)
    {
        var argument = $"--remote-debugging-port={port}";
        if (!Environment.IsPrivilegedProcess)
        {
            start.Environment["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = argument;
            return null;
        }
        var policies = Registry.LocalMachine.CreateSubKey(BrowserArguments);
        policies.SetValue(Path.GetFileName(start.FileName), argument);
        return policies;
    }

    static int FreePort()
    {
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        return ((IPEndPoint)listener.LocalEndpoint).Port;
    }

    static async Task SaveFiles(int port, string app)
    {
        var id = Guid.NewGuid().ToString("N");
        string name = $"circus-check-{id}.md", store = Path.Combine(app, "WebView2", "export-folder.txt");
        await SaveFileFromPage(port, name, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads", name));
        // The settings keep the folder that the user chose in this file.
        var chosen = Directory.CreateDirectory(Path.Combine(Path.GetTempPath(), "circus-check-" + id)).FullName;
        try
        {
            var folder = Path.Combine(chosen, "Exports");
            await File.WriteAllTextAsync(store, folder);
            Directory.CreateDirectory(folder);
            await File.WriteAllTextAsync(Path.Combine(folder, name), "An earlier export");
            await SaveFileFromPage(port, name, Path.Combine(folder, $"circus-check-{id} (1).md"));
            if (await File.ReadAllTextAsync(Path.Combine(folder, name)) != "An earlier export") throw new InvalidOperationException("The export replaced an earlier file.");
        }
        finally
        {
            File.Delete(store);
            Directory.Delete(chosen, recursive: true);
        }
    }

    // Presses a link as src/save-file.js does. A chat to export would need an agent.
    static async Task SaveFileFromPage(int port, string name, string file)
    {
        const string text = "Saved by the page";
        var press = $"Object.assign(document.createElement('a'),{{href:URL.createObjectURL(new Blob(['{text}'])),download:'{name}'}}).click()";
        await Evaluate(port, press);
        try
        {
            for (var end = DateTime.UtcNow + SaveLimit; DateTime.UtcNow < end; await Task.Delay(200))
            {
                // The file gets its name only when it is complete.
                if (!File.Exists(file)) continue;
                var saved = await File.ReadAllTextAsync(file, Encoding.UTF8);
                if (saved != text) throw new InvalidOperationException($"The saved file has other text: {saved}");
                Console.WriteLine($"The page saved {file}.");
                return;
            }
            throw new TimeoutException($"The page did not save {file}.");
        }
        finally
        {
            File.Delete(file);
        }
    }

    // The whole screen: a message about an error is a window of its own.
    static void SavePicture(string file)
    {
        var screen = System.Windows.Forms.Screen.PrimaryScreen!.Bounds;
        using var bitmap = new Bitmap(screen.Width, screen.Height);
        using (var graphics = Graphics.FromImage(bitmap)) graphics.CopyFromScreen(screen.Location, Point.Empty, screen.Size);
        bitmap.Save(file, ImageFormat.Png);
    }

    static void Close(Process app)
    {
        // An open error message blocks the window, and then it does not take the request.
        if (!app.CloseMainWindow()) throw new InvalidOperationException("The window cannot be closed.");
        if (!app.WaitForExit(CloseLimit)) throw new TimeoutException("Circus did not close.");
        if (app.ExitCode != 0) throw new InvalidOperationException($"Circus closed with the code {app.ExitCode}.");
    }
}
