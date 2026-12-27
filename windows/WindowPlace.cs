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

    public static void Restore(nint window, string place) => SetWindowPlacement(window, Convert.FromHexString(place));
}
