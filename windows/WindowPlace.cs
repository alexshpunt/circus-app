using System.Runtime.InteropServices;

namespace Circus;

/// <summary>The place, size and state of a window as text, so that the next build opens in the same place.</summary>
internal static class WindowPlace
{
    // The WINDOWPLACEMENT structure of Windows. Its first field is its size.
    const int Size = 44;

    [DllImport("user32.dll")]
    static extern bool GetWindowPlacement(nint window, byte[] placement);
    [DllImport("user32.dll")]
    static extern bool SetWindowPlacement(nint window, byte[] placement);

    public static string Read(nint window)
    {
        var placement = new byte[Size];
        placement[0] = Size;
        GetWindowPlacement(window, placement);
        return Convert.ToHexString(placement);
    }

    /// <summary>The same for a later start. A minimized window comes back in its last visible size.</summary>
    public static string ReadForStart(nint window)
    {
        const int Flags = 4, Show = 8, Normal = 1, Minimized = 2, Maximized = 3, RestoreToMaximized = 2;
        var placement = Convert.FromHexString(Read(window));
        if (placement[Show] == Minimized)
            placement[Show] = (placement[Flags] & RestoreToMaximized) != 0 ? (byte)Maximized : (byte)Normal;
        return Convert.ToHexString(placement);
    }

    public static void Restore(nint window, string place) => SetWindowPlacement(window, Convert.FromHexString(place));
}
