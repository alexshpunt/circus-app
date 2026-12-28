namespace Circus;

/// <summary>
/// The addresses in the web that our own page may read. The page has all chats of the user, so it reaches nothing else.
/// checks/emoji.cjs reads this list, because a browser without this window has no such limit.
/// </summary>
internal static class WebServices
{
    // The extension "Emoji and GIFs": the search and the GIFs of KLIPY.
    static readonly string[] Addresses = ["https://api.klipy.com/", "https://static.klipy.com/"];

    public static bool Allows(string method, string address) =>
        method == "GET" && Addresses.Any(allowed => address.StartsWith(allowed, StringComparison.Ordinal));
}
