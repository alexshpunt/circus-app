// Starts the built app without agents, waits until its window shows the page, and closes it as a user does.
// Usage: WindowsStart.exe <Circus.exe> <picture of the window>
// The app keeps its data next to its file, so give it a build of its own and not the installed app.
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Automation;

internal static class Check
{
    // The first start on a new machine also creates the profile of WebView2.
    static readonly TimeSpan StartLimit = TimeSpan.FromSeconds(90), PageLimit = TimeSpan.FromSeconds(30), CloseLimit = TimeSpan.FromSeconds(20);
    // The id of the field in src/frame.html. Its text changes with the state of the chat.
    const string MessageField = "input";

    static int Main(string[] args)
    {
        var (program, picture) = (args[0], args[1]);
        // The installer waits for the same event to learn whether a build works.
        var name = "Circus.Started." + Guid.NewGuid().ToString("N");
        using var started = new EventWaitHandle(false, EventResetMode.ManualReset, name);
        using var app = Process.Start(new ProcessStartInfo(program, ["--started", name]))!;
        try
        {
            WaitForStart(app, started);
            var field = WaitForMessageField(app);
            Console.WriteLine($"The page shows its message field at {field}.");
            SavePicture(picture);
            Close(app);
            Console.WriteLine("Circus started, showed its page and closed without an error.");
            return 0;
        }
        catch (Exception error)
        {
            Console.WriteLine($"FAILED {error.Message}");
            if (!app.HasExited) SavePicture(picture);
            return 1;
        }
        finally
        {
            if (!app.HasExited) app.Kill(entireProcessTree: true);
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
