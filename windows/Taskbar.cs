using System.Runtime.InteropServices;

namespace Circus;

/// <summary>
/// The button of the app in the taskbar. All windows of one app share it, and a window that the user pins starts the
/// same app with the same checkout again, also after an update.
/// </summary>
internal static class Taskbar
{
    const int ReadWrite = 2;
    static readonly Guid AppUserModel = new("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
    static readonly Guid PropertyStore = new("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");

    [DllImport("shell32.dll", PreserveSig = false)]
    static extern void SHGetPropertyStoreForWindow(nint window, in Guid type, out IPropertyStore store);
    [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
    static extern void SHGetPropertyStoreFromParsingName(string file, nint context, int mode, in Guid type, out IPropertyStore store);

    public static void Describe(nint window, StartOptions options)
    {
        var edition = Edition.Current;
        // What an update adds for one start does not belong to the pin.
        var start = new StartOptions { Live = options.Live, Updates = options.Updates };
        var command = string.Join(' ', start.ToArguments().Prepend(InstallFolder.Program).Select(part => $"\"{part}\""));
        SHGetPropertyStoreForWindow(window, PropertyStore, out var store);
        Set(store, 2, command);
        Set(store, 3, $"{edition.IconFile},0");
        Set(store, 4, edition.Name);
        // The last one: Windows reads the others with it.
        Set(store, 5, edition.TaskbarId);
        Marshal.ReleaseComObject(store);
    }

    /// <summary>Windows must take the values back before the window goes, or it keeps their memory.</summary>
    public static void Forget(nint window)
    {
        SHGetPropertyStoreForWindow(window, PropertyStore, out var store);
        foreach (var property in new[] { 5, 2, 3, 4 }) Set(store, property, null);
        Marshal.ReleaseComObject(store);
    }

    /// <summary>A shortcut with the ID of the app gets the windows of the app into its own button when the user pins it.</summary>
    public static void MarkShortcut(string file, string taskbarId)
    {
        SHGetPropertyStoreFromParsingName(Path.GetFullPath(file), 0, ReadWrite, PropertyStore, out var store);
        Set(store, 5, taskbarId);
        store.Commit();
        Marshal.ReleaseComObject(store);
    }

    static void Set(IPropertyStore store, int property, string? text)
    {
        var key = new Key { Format = AppUserModel, Property = property };
        // An empty value removes the property.
        var value = new Value { Type = (short)(text == null ? VarEnum.VT_EMPTY : VarEnum.VT_LPWSTR), Text = Marshal.StringToCoTaskMemUni(text) };
        try { store.SetValue(key, value); }
        finally { Marshal.FreeCoTaskMem(value.Text); }
    }

    [StructLayout(LayoutKind.Sequential)]
    struct Key { public Guid Format; public int Property; }

    // PROPVARIANT, only for a text.
    [StructLayout(LayoutKind.Sequential)]
    struct Value { public short Type, Reserved1, Reserved2, Reserved3; public nint Text, Reserved4; }

    [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IPropertyStore
    {
        void GetCount(out int count);
        void GetAt(int index, out Key key);
        void GetValue(in Key key, out Value value);
        void SetValue(in Key key, in Value value);
        void Commit();
    }
}
