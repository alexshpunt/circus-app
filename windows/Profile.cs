namespace Circus;

// The folder where WebView2 keeps the projects, chats and drafts of the app.
internal static class Profile
{
    static readonly string Local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

    public static string Folder()
    {
        var folder = InstallFolder.Data;
        // Before 2026-12-26 the app was called Agent Runner. Its data moves here at the first start of Circus.
        var old = Path.Combine(Local, "AgentRunnerPrototype", "WebView2");
        if (InstallFolder.App != Path.Combine(Local, "Circus") || Directory.Exists(folder) || !Directory.Exists(old))
            return folder;
        try
        {
            Directory.Move(old, folder);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw new IOException("Close Agent Runner, then start Circus again. Circus takes over its projects and chats.", e);
        }
        return folder;
    }
}
