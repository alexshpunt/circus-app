using System.Text;
using Microsoft.VisualBasic.FileIO;

namespace Circus;

/// <summary>An account of a site. A class and not a record, so that no text form of it shows the password.</summary>
internal sealed class Login(string origin, string username, string password)
{
    public string Origin => origin;
    public string Username => username;
    public string Password => password;
}

/// <summary>A message for the user. It never holds a password.</summary>
internal sealed class PasswordException(string message) : Exception(message);

/// <summary>The passwords that another browser or a password manager exported as CSV.</summary>
internal sealed class PasswordFile
{
    // Thousands of accounts. The parser reads a file with a quote that never closes in quadratic time.
    const long LargestFile = 2 * 1024 * 1024;
    // Chrome, Edge, Firefox and Safari call them url, username and password. Bitwarden has the login_ names, 1Password has website.
    static readonly string[] AddressNames = ["url", "login_uri", "website"];
    static readonly string[] UsernameNames = ["username", "login_username"];
    static readonly string[] PasswordNames = ["password", "login_password"];

    readonly List<Login> logins = [];
    public IReadOnlyList<Login> Logins => logins;
    /// <summary>The rows with an account that an earlier row already has.</summary>
    public int Repeated { get; private set; }
    public int WithoutAddress { get; private set; }
    public int WithoutPassword { get; private set; }
    public int Unreadable { get; private set; }

    public static PasswordFile Read(string path)
    {
        using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
        if (stream.Length > LargestFile) throw new PasswordException("The file is larger than 2 MB. Choose a password export.");
        using var parser = new TextFieldParser(stream, Encoding.UTF8)
        {
            Delimiters = [","], HasFieldsEnclosedInQuotes = true, TrimWhiteSpace = false
        };
        return new PasswordFile(parser);
    }

    PasswordFile(TextFieldParser parser)
    {
        var names = ReadRow(parser)?.Select(name => name.Trim().ToLowerInvariant()).ToArray() ?? [];
        int address = Find(names, AddressNames), username = Find(names, UsernameNames), password = Find(names, PasswordNames);
        if (address < 0 || username < 0 || password < 0)
            throw new PasswordException("The file has no columns for the address, the username and the password. Choose a CSV password export.");

        var known = new HashSet<(string, string)>();
        while (!parser.EndOfData)
        {
            if (ReadRow(parser) is not { } row) continue;
            if (row.Length != names.Length) Unreadable++;
            else if (OriginOf(row[address]) is not { } origin) WithoutAddress++;
            else if (row[password] == "") WithoutPassword++;
            else if (!known.Add((origin, row[username]))) Repeated++;
            else logins.Add(new Login(origin, row[username], row[password]));
        }
    }

    string[]? ReadRow(TextFieldParser parser)
    {
        try
        {
            return parser.ReadFields();
        }
        catch (MalformedLineException)
        {
            Unreadable++;
            return null;
        }
    }

    static int Find(string[] names, string[] wanted) => Array.FindIndex(names, name => wanted.Contains(name));

    /// <summary>The origin in the form that a page tells about itself. Null for an address without HTTPS.</summary>
    public static string? OriginOf(string? address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var url) || url.Scheme != Uri.UriSchemeHttps || url.Host == "") return null;
        try
        {
            var host = url.HostNameType == UriHostNameType.IPv6 ? url.Host : url.IdnHost;
            return "https://" + host + (url.IsDefaultPort ? "" : ":" + url.Port);
        }
        // TryCreate accepts hosts with characters that no domain can have.
        catch (UriFormatException) { return null; }
    }
}
