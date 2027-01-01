using System.ComponentModel;
using System.Diagnostics;

namespace Circus;

/// <summary>Asks a program for its version.</summary>
internal static class ProgramVersion
{
    /// <summary>Returns what the program answers to <c>--version</c>, or null when it does not run or takes longer than the limit.</summary>
    public static string? Ask(string program, TimeSpan limit)
    {
        try
        {
            using var process = Process.Start(new ProcessStartInfo(program, "--version")
            {
                RedirectStandardOutput = true, UseShellExecute = false, CreateNoWindow = true
            })!;
            var output = process.StandardOutput.ReadToEndAsync();
            if (process.WaitForExit(limit)) return output.GetAwaiter().GetResult().Trim();
            process.Kill();
            return null;
        }
        catch (Win32Exception) { return null; }
    }
}
