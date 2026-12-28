using System.Diagnostics;
using System.Text;

namespace Circus;

/// <summary>
/// Chooses a folder of this computer in the dialog of Windows. The agents run in WSL, so the app gives and gets the
/// paths of WSL: a folder of Windows is /mnt/c/… there, and the dialog shows a folder of WSL as \\wsl.localhost\….
/// </summary>
internal sealed class FolderDialog(IWin32Window window, string distribution)
{
    bool isOpen;

    /// <summary>The path in WSL, or null when the user cancelled.</summary>
    public async Task<string?> Choose(string start)
    {
        // A second press can come before the first dialog blocks the window.
        if (isOpen) return null;
        isOpen = true;
        try
        {
            using var dialog = new FolderBrowserDialog { Description = "Choose Folder", UseDescriptionForTitle = true };
            // Without a folder to start in, Windows opens the one from the last time.
            if (await Translate("-w", start) is { } folder && Directory.Exists(folder)) dialog.InitialDirectory = folder;
            while (dialog.ShowDialog(window) == DialogResult.OK)
            {
                if (await Translate("-u", dialog.SelectedPath) is { } path) return path;
                MessageBox.Show(window, $"The agents run in {distribution} and cannot open this folder:\n{dialog.SelectedPath}\n\nChoose another one.",
                    dialog.Description, MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            return null;
        }
        finally
        {
            isOpen = false;
        }
    }

    // wslpath knows where the distribution mounts the disks. It refuses a network folder and another distribution.
    async Task<string?> Translate(string direction, string path)
    {
        using var process = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "wsl.exe"))
        {
            ArgumentList = { "--distribution", distribution, "--exec", "wslpath", direction, path },
            CreateNoWindow = true,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            StandardOutputEncoding = Encoding.UTF8
        })!;
        var translated = await process.StandardOutput.ReadToEndAsync();
        await process.WaitForExitAsync();
        return process.ExitCode == 0 ? translated.TrimEnd('\n') : null;
    }
}
