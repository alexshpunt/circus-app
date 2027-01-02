using System.Runtime.InteropServices;
using System.Security;
using Microsoft.Win32;

namespace Circus;

/// <summary>
/// The notifications of Windows. They come from the functions of Windows itself, because the package of .NET for them is
/// several times as large as the app. All calls are on the thread of the windows.
/// </summary>
internal static class Toasts
{
    const string Manager = "Windows.UI.Notifications.ToastNotificationManager", Toast = "Windows.UI.Notifications.ToastNotification",
        Document = "Windows.Data.Xml.Dom.XmlDocument";
    /// <summary>All that a toast needs as long as it is there. Windows calls the handler.</summary>
    sealed record Shown(IToastNotification Toast, Pressed Handler);
    static readonly Dictionary<string, Shown> shown = [];
    static IToastNotifier? notifier;

    [DllImport("combase.dll", PreserveSig = false)]
    static extern void WindowsCreateString([MarshalAs(UnmanagedType.LPWStr)] string text, int length, out nint handle);
    [DllImport("combase.dll")]
    static extern int WindowsDeleteString(nint handle);
    [DllImport("combase.dll", PreserveSig = false)]
    static extern void RoGetActivationFactory(nint name, in Guid type, [MarshalAs(UnmanagedType.IUnknown)] out object factory);
    [DllImport("combase.dll", PreserveSig = false)]
    static extern void RoActivateInstance(nint name, [MarshalAs(UnmanagedType.IUnknown)] out object instance);

    /// <summary>Shows a silent toast. One with the same key goes away. pressed: runs on a thread of Windows.</summary>
    public static void Show(string key, string title, string text, Action pressed)
    {
        Hide(key);
        notifier ??= CreateNotifier();
        var document = WithText(Document, name => { RoActivateInstance(name, out var instance); return instance; });
        WithText($"""
            <toast><visual><binding template="ToastGeneric"><text>{SecurityElement.Escape(title)}</text><text>{SecurityElement.Escape(text)}</text></binding></visual><audio silent="true"/></toast>
            """, xml => { ((IXmlDocumentIO)document).LoadXml(xml); return 0; });
        ((IToastNotificationFactory)Factory(Toast, typeof(IToastNotificationFactory).GUID)).CreateToastNotification(document, out var toast);
        var handler = new Pressed(pressed);
        toast.AddActivated(handler, out _);
        notifier.Show(toast);
        shown[key] = new(toast, handler);
    }

    /// <summary>Takes all toasts away, also from the notification center.</summary>
    public static void HideAll()
    {
        foreach (var key in shown.Keys.ToArray()) Hide(key);
    }

    static void Hide(string key)
    {
        if (!shown.Remove(key, out var last)) return;
        try { notifier!.Hide(last.Toast); }
        catch (COMException) { /* The user took it away already. */ }
    }

    static IToastNotifier CreateNotifier()
    {
        var edition = Edition.Current;
        // Windows shows a toast only for an app that it knows, with this name and this picture.
        using (var app = Registry.CurrentUser.CreateSubKey($@"Software\Classes\AppUserModelId\{edition.TaskbarId}"))
        {
            app.SetValue("DisplayName", edition.Name);
            app.SetValue("IconUri", edition.IconFile);
        }
        var manager = (IToastNotificationManager)Factory(Manager, typeof(IToastNotificationManager).GUID);
        return WithText(edition.TaskbarId, id => { manager.CreateToastNotifierWithId(id, out var created); return created; });
    }

    static object Factory(string name, Guid type) =>
        WithText(name, handle => { RoGetActivationFactory(handle, type, out var factory); return factory; });

    static T WithText<T>(string text, Func<nint, T> use)
    {
        WindowsCreateString(text, text.Length, out var handle);
        try { return use(handle); }
        finally { WindowsDeleteString(handle); }
    }

    sealed class Pressed(Action run) : IActivatedHandler
    {
        public void Invoke(nint toast, nint arguments) => run();
    }

    // .NET has no marshalling for IInspectable, so each interface begins with its three functions, which nobody calls here.
    [ComImport, Guid("50AC103F-D235-4598-BBEF-98FE4D1A3AD4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IToastNotificationManager
    {
        void GetIids(); void GetRuntimeClassName(); void GetTrustLevel();
        void CreateToastNotifier(out IToastNotifier notifier);
        void CreateToastNotifierWithId(nint id, out IToastNotifier notifier);
    }

    [ComImport, Guid("75927B93-03F3-41EC-91D3-6E5BAC1B38E7"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IToastNotifier
    {
        void GetIids(); void GetRuntimeClassName(); void GetTrustLevel();
        void Show(IToastNotification toast);
        void Hide(IToastNotification toast);
    }

    [ComImport, Guid("04124B20-82C6-4229-B109-FD9ED4662B53"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IToastNotificationFactory
    {
        void GetIids(); void GetRuntimeClassName(); void GetTrustLevel();
        void CreateToastNotification([MarshalAs(UnmanagedType.Interface)] object document, out IToastNotification toast);
    }

    [ComImport, Guid("997E2675-059E-4E60-8B06-1760917C8B80"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IToastNotification
    {
        void GetIids(); void GetRuntimeClassName(); void GetTrustLevel();
        void GetContent(); void PutExpirationTime(); void GetExpirationTime(); void AddDismissed(); void RemoveDismissed();
        void AddActivated(IActivatedHandler handler, out long token);
    }

    [ComImport, Guid("6CD0E74E-EE65-4489-9EBF-CA43E87BA637"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IXmlDocumentIO
    {
        void GetIids(); void GetRuntimeClassName(); void GetTrustLevel();
        void LoadXml(nint xml);
    }

    /// <summary>TypedEventHandler of a toast and its arguments.</summary>
    [ComImport, Guid("AB54DE2D-97D9-5528-B6AD-105AFE156530"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivatedHandler
    {
        void Invoke(nint toast, nint arguments);
    }
}
