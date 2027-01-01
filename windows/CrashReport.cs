using Microsoft.Win32.SafeHandles;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace Circus;

/// <summary>Only a confirmed crash leaves a version for the next start. A missing or unreadable note is not a crash.</summary>
internal sealed class CrashReport(string path)
{
    [DllImport("dbghelp.dll", ExactSpelling = true)]
    [DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
    static extern bool MiniDumpWriteDump(nint process, int id, SafeFileHandle file, uint type,
        nint exception, nint streams, nint callback);

    /// <summary>Keep only the latest host minidump. The report never reads it.</summary>
    public void Dump(string folder)
    {
        if (!OperatingSystem.IsWindows()) return;
        var file = Path.Combine(folder, "crash.dmp");
        try
        {
            Directory.CreateDirectory(folder);
            using var process = Process.GetCurrentProcess();
            using var handle = File.OpenHandle(file, FileMode.Create, FileAccess.Write);
            if (MiniDumpWriteDump(process.Handle, process.Id, handle, 0, 0, 0, 0)) return;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or DllNotFoundException
            or EntryPointNotFoundException or System.ComponentModel.Win32Exception) { return; }
        try { File.Delete(file); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    public void Record(string version)
    {
        try
        {
            File.WriteAllText(path, version);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
    }

    public string? Take()
    {
        try
        {
            // Consume it even when the user turned offers off. A second window or restart must not offer it again.
            using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.None, 4096, FileOptions.DeleteOnClose);
            if (file.Length > 40) return null;
            using var reader = new StreamReader(file);
            return Version.TryParse(reader.ReadToEnd(), out var version) ? version.ToString() : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }
}
