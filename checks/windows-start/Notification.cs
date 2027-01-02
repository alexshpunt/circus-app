using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Automation;

/// <summary>A notification of Windows comes while another window is in front, and a press on it opens its chat in Circus.</summary>
internal static partial class Check
{
    const string ChatName = "Website", News = "Needs your answer";
    const int LeftDown = 2, LeftUp = 4;

    [DllImport("user32.dll")]
    static extern nint GetForegroundWindow();
    [DllImport("user32.dll")]
    static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll", EntryPoint = "mouse_event")]
    static extern void SendMouse(int flags, int x, int y, int data, nint extra);

    static async Task PressNotification(int port, Process app)
    {
        await WaitFor(port, "!!runner.notifications");
        await Evaluate(port, "chrome.webview.postMessage({type:'minimize'})");
        await WaitFor(port, "!runner.isFront");
        await Evaluate(port, "runner.notifications.isCircusInFront().then(value => { window.sawCircus = value })");
        await WaitFor(port, "window.sawCircus === false");

        await Evaluate(port, $$"""
            runner.notifications.show({key:'check',name:'{{ChatName}}',text:'{{News}}',open() { window.wasOpened = true } })
              .then(() => { window.isShown = true })
            """);
        await WaitFor(port, "window.isShown");
        var place = await FindNotification();
        Console.WriteLine($"Windows shows the notification at {place}.");
        SetCursorPos(place.X + place.Width / 2, place.Y + place.Height / 2);
        SendMouse(LeftDown, 0, 0, 0, 0);
        SendMouse(LeftUp, 0, 0, 0, 0);
        await WaitFor(port, "window.wasOpened && runner.isFront");
        app.Refresh();
        if (GetForegroundWindow() != app.MainWindowHandle) throw new InvalidOperationException("The press did not bring Circus to the front.");
        Console.WriteLine("A press on the notification opened Circus.");
    }

    static async Task<Rectangle> FindNotification()
    {
        var condition = new PropertyCondition(AutomationElement.NameProperty, News);
        for (var end = DateTime.UtcNow + PageLimit; DateTime.UtcNow < end; await Task.Delay(200))
            foreach (AutomationElement window in AutomationElement.RootElement.FindAll(TreeScope.Children, Condition.TrueCondition))
            {
                try
                {
                    if (window.FindFirst(TreeScope.Descendants, condition)?.Current.BoundingRectangle is { IsEmpty: false } place)
                    {
                        // It still moves in, and a press in the meantime goes past it.
                        await Task.Delay(1000);
                        return new((int)place.X, (int)place.Y, (int)place.Width, (int)place.Height);
                    }
                }
                catch (ElementNotAvailableException) { /* The window closed meanwhile. */ }
            }
        var windows = AutomationElement.RootElement.FindAll(TreeScope.Children, Condition.TrueCondition).Cast<AutomationElement>().Select(window => window.Current.Name);
        var settings = Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\PushNotifications", "ToastEnabled", "not set");
        var shell = Process.GetProcesses().Select(process => process.ProcessName).Where(name => name is "explorer" or "ShellExperienceHost" or "svchost").Distinct();
        throw new TimeoutException($"Windows does not show the notification. Windows: {string.Join(", ", windows)}. ToastEnabled: {settings}. Running: {string.Join(", ", shell)}.");
    }
}
