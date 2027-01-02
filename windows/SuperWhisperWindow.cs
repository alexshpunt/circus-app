using System.Runtime.InteropServices;

namespace Circus;

/// <summary>
/// The window that Super Whisper shows while it works. It has no setting that hides it only for the recordings of Circus, so
/// Circus makes it clear before it opens. Hidden after it opened, it would flash. One that the user sees already stays as it is.
/// </summary>
internal static class SuperWhisperWindow
{
    const int ExtendedStyle = -20, Layered = 0x80000, ByAlpha = 2;
    // It closes right after the text. With a setting of the user it stays open, and then the user gets it back.
    static readonly TimeSpan Look = TimeSpan.FromMilliseconds(50), CloseLimit = TimeSpan.FromSeconds(1), AnswerLimit = TimeSpan.FromSeconds(2);
    static IntPtr veiled;

    public static async Task Veil(bool isOn)
    {
        // A change of the style waits for the other program, which can hang. The recording goes on without it then.
        try { await Task.Run(isOn ? Cover : Uncover).WaitAsync(AnswerLimit); }
        catch (TimeoutException) { }
    }

    static Task Cover()
    {
        var window = FindWindowEx(IntPtr.Zero, IntPtr.Zero, "Tauri Window", "Superwhisper");
        if (window == IntPtr.Zero || IsWindowVisible(window)) return Task.CompletedTask;
        veiled = window;
        SetWindowLong(window, ExtendedStyle, GetWindowLong(window, ExtendedStyle) | Layered);
        SetLayeredWindowAttributes(window, 0, 0, ByAlpha);
        return Task.CompletedTask;
    }

    static async Task Uncover()
    {
        var window = veiled;
        if (window == IntPtr.Zero) return;
        for (var waited = TimeSpan.Zero; waited < CloseLimit && IsWindowVisible(window); waited += Look) await Task.Delay(Look);
        SetLayeredWindowAttributes(window, 0, 255, ByAlpha);
        SetWindowLong(window, ExtendedStyle, GetWindowLong(window, ExtendedStyle) & ~Layered);
        veiled = IntPtr.Zero;
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string kind, string title);

    [DllImport("user32.dll")]
    static extern bool IsWindowVisible(IntPtr window);

    [DllImport("user32.dll")]
    static extern int GetWindowLong(IntPtr window, int index);

    [DllImport("user32.dll")]
    static extern int SetWindowLong(IntPtr window, int index, int value);

    [DllImport("user32.dll")]
    static extern bool SetLayeredWindowAttributes(IntPtr window, uint color, byte alpha, uint flags);
}
