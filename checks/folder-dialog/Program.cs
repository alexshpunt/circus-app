// Opens the real folder dialog of Windows and presses its buttons with messages, so it needs no pointer and no focus.
// Usage: FolderDialog.exe <WSL distribution> <folder in it>
using System.Runtime.InteropServices;
using System.Text;
using Circus;

internal static class Check
{
    const int Command = 0x111, Close = 0x10, SetText = 0xC, Ok = 1, Cancel = 2, FolderField = 1152;
    static readonly TimeSpan Patience = TimeSpan.FromSeconds(20);
    // The dialog fills its list after it shows.
    static readonly TimeSpan Settling = TimeSpan.FromSeconds(2);

    delegate bool Visit(nint window, nint data);
    [DllImport("kernel32.dll")]
    static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")]
    static extern bool EnumThreadWindows(uint thread, Visit visit, nint data);
    [DllImport("user32.dll")]
    static extern bool IsWindowVisible(nint window);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassName(nint window, StringBuilder name, int size);
    [DllImport("user32.dll")]
    static extern nint GetDlgItem(nint window, int id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern nint SendMessage(nint window, int message, nint first, string? text);
    [DllImport("user32.dll")]
    static extern bool PostMessage(nint window, int message, nint first, nint second);

    static uint thread;

    [STAThread]
    static int Main(string[] args)
    {
        var (distribution, folder) = (args[0], args[1]);
        var failed = 0;
        thread = GetCurrentThreadId();
        using var window = new Form { Text = "Check of the folder dialog" };
        window.Shown += async (_, _) =>
        {
            try
            {
                var dialog = new FolderDialog(window, distribution);
                async Task Expect(string name, string start, string? expected, Action act)
                {
                    var acting = Task.Run(act);
                    var path = await dialog.Choose(start);
                    await acting;
                    var passed = path == expected;
                    if (!passed) failed++;
                    Console.WriteLine($"{(passed ? "ok" : "FAILED")} {name}: {path ?? "nothing"}{(passed ? "" : $", expected {expected ?? "nothing"}")}");
                }
                await Expect("a folder of WSL opens and comes back", folder, folder, () => Press(FindPicker(), Ok));
                await Expect("a folder of Windows opens and comes back", "/mnt/c/Users", "/mnt/c/Users", () => Press(FindPicker(), Ok));
                await Expect("from WSL to Windows", folder, "/mnt/c/Windows", () => Type(FindPicker(), @"C:\Windows"));
                await Expect("from Windows to WSL", "/mnt/c/Users", folder,
                    () => Type(FindPicker(), $@"\\wsl.localhost\{distribution}{folder.Replace('/', '\\')}"));
                await Expect("a cancellation", folder, null, () => Press(FindPicker(), Cancel));
                await Expect("a folder that is gone", folder + "/gone", null, () => Press(FindPicker(), Cancel));
                await Expect("a network folder is refused, and the dialog opens again", folder, null, () =>
                {
                    Type(FindPicker(), @"\\localhost\c$\Windows");
                    PostMessage(Find(isPicker: false), Close, 0, 0);
                    Press(FindPicker(), Cancel);
                });
            }
            catch (Exception error)
            {
                failed++;
                Console.WriteLine($"FAILED {error}");
            }
            Environment.Exit(failed == 0 ? 0 : 1);
        };
        Application.Run(window);
        return 0;
    }

    static nint FindPicker() => Find(isPicker: true);

    static nint Find(bool isPicker)
    {
        for (var end = DateTime.UtcNow + Patience; DateTime.UtcNow < end; Thread.Sleep(50))
        {
            nint found = 0;
            EnumThreadWindows(thread, (window, _) =>
            {
                var name = new StringBuilder(16);
                GetClassName(window, name, name.Capacity);
                if (IsWindowVisible(window) && name.ToString() == "#32770" && GetDlgItem(window, FolderField) != 0 == isPicker) found = window;
                return found == 0;
            }, 0);
            if (found == 0) continue;
            Thread.Sleep(Settling);
            return found;
        }
        throw new TimeoutException(isPicker ? "The folder dialog did not open" : "The message did not open");
    }

    static void Press(nint window, int button) => PostMessage(window, Command, button, GetDlgItem(window, button));

    static void Type(nint window, string path)
    {
        SendMessage(GetDlgItem(window, FolderField), SetText, 0, path);
        // The first press opens the typed folder in the dialog, and the second one chooses it.
        Press(window, Ok);
        Thread.Sleep(Settling);
        Press(window, Ok);
        // The next search must not find this dialog again.
        Thread.Sleep(Settling);
    }
}
