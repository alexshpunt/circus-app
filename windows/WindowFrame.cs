using System.Diagnostics;
using System.Runtime.InteropServices;

namespace Circus;

internal class WindowFrame : Form
{
    const int NcCalcSize = 0x83, NcHitTest = 0x84, NcLeftDown = 0xa1;
    const int Caption = 2, TopEdge = 12, TopLeft = 13, TopRight = 14;

    [DllImport("user32.dll")]
    static extern bool ReleaseCapture();
    [DllImport("user32.dll")]
    static extern nint SendMessage(nint hwnd, int message, nint wParam, nint lParam);
    [DllImport("user32.dll")]
    static extern bool IsZoomed(nint hwnd);
    [DllImport("user32.dll")]
    static extern nint GetForegroundWindow();
    [DllImport("user32.dll")]
    static extern int GetWindowThreadProcessId(nint hwnd, out int process);

    protected WindowFrame()
    {
        Text = Edition.Current.Name;
        Icon = new Icon(Edition.Current.IconFile, LogicalToDeviceUnits(new Size(32, 32)));
        StartPosition = FormStartPosition.WindowsDefaultLocation;
        MinimumSize = new Size(340, 320);
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        Size = new Size(Math.Min(area.Width, LogicalToDeviceUnits(1200)),
                        Math.Min(area.Height, LogicalToDeviceUnits(850)));
    }

    // Keep Windows' sizing frame and snap behavior, replacing only the caption.
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == NcCalcSize && m.WParam != 0)
        {
            var left = Marshal.ReadInt32(m.LParam);
            var top = Marshal.ReadInt32(m.LParam, 4);
            base.WndProc(ref m);
            var border = Marshal.ReadInt32(m.LParam) - left;
            Marshal.WriteInt32(m.LParam, 4, top + (IsZoomed(m.HWnd) ? border : LogicalToDeviceUnits(4)));
            m.Result = 0;
            return;
        }
        if (m.Msg == NcHitTest && !IsZoomed(m.HWnd))
        {
            var point = new Point((int)m.LParam);
            if (point.Y < PointToScreen(Point.Empty).Y)
            {
                int corner = LogicalToDeviceUnits(12);
                m.Result = point.X < Left + corner ? TopLeft : point.X >= Right - corner ? TopRight : TopEdge;
                return;
            }
        }
        base.WndProc(ref m);
    }

    protected void DragCaption()
    {
        if (!MouseButtons.HasFlag(MouseButtons.Left)) return;
        ReleaseCapture();
        var point = Cursor.Position;
        SendMessage(Handle, NcLeftDown, Caption, (point.Y << 16) | (point.X & 0xffff));
    }

    /// <summary>The user looks at a window of Circus, also at one of another Circus app.</summary>
    protected static bool IsCircusInFront()
    {
        GetWindowThreadProcessId(GetForegroundWindow(), out var id);
        try
        {
            using var process = Process.GetProcessById(id);
            return process.ProcessName == Path.GetFileNameWithoutExtension(InstallFolder.Program);
        }
        catch (ArgumentException)
        {
            return false; // It ended meanwhile.
        }
    }

    public void BringForward()
    {
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        Activate();
    }
}
