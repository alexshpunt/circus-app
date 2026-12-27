// The import of passwords and the encrypted store of the Windows app. It runs on Windows only, because Windows encrypts
// the passwords. All accounts and passwords here are made up.
using System.Text;
using Circus;
using Microsoft.Data.Sqlite;

const string Secret = "synthetic-secret-7f3a", Shop = "https://shop.example.com";
var folder = Directory.CreateTempSubdirectory("circus-passwords-").FullName;
string database = Path.Combine(folder, "data", "passwords.db"), csv = Path.Combine(folder, "export.csv");

try
{
    // The exports of the browsers and password managers.
    Same([$"{Shop}|mira|{Secret}"], Texts(Read($"name,url,username,password,note\nShop,{Shop}/login?next=1,mira,{Secret},\n").Logins), "Chrome");
    Same([$"{Shop}|mira|{Secret}"], Texts(Read($"\uFEFF\"url\",\"username\",\"password\",\"httpRealm\"\r\n\"{Shop}\",\"mira\",\"{Secret}\",\"\"\r\n").Logins), "Firefox");
    Same([$"{Shop}|mira|{Secret}"], Texts(Read($"folder,type,name,login_uri,login_username,login_password\n,login,Shop,{Shop},mira,{Secret}\n").Logins), "Bitwarden");
    Same([$"{Shop}|a, \"b\"| p,\"q\"\nend "], Texts(Read($"url,username,password\n{Shop},\"a, \"\"b\"\"\",\" p,\"\"q\"\"\nend \"\n").Logins), "quotes, commas, spaces and line breaks");

    var mixed = Read($"""
        url,username,password
        {Shop},mira,{Secret}
        {Shop}/other,mira,second
        http://shop.example.com,mira,{Secret}
        android://abc@com.example/,mira,{Secret}
        {Shop},empty,
        {Shop},short
        https://WIKI.example.net:8443/x,,{Secret}
        https://bücher.example:443,mira,{Secret}
        https://b{'\uFFFD'}cher.example,mira,{Secret}
        """);
    Same([$"{Shop}|mira|{Secret}", $"https://wiki.example.net:8443||{Secret}", $"https://xn--bcher-kva.example|mira|{Secret}"], Texts(mixed.Logins), "origins");
    Same([1, 3, 1, 1], [mixed.Repeated, mixed.WithoutAddress, mixed.WithoutPassword, mixed.Unreadable], "skipped rows");
    foreach (var wrong in new[] { "", $"site,login,secret\n{Shop},mira,{Secret}\n" })
        Check(!Fails<PasswordException>(() => Read(wrong)).Message.Contains(Secret), "the error shows a password");
    Check(Fails<PasswordException>(() => Read(new string('x', 2 * 1024 * 1024 + 1))).Message.Contains("larger than"), "a large file was read");

    // Two chats of a window can each show a file. Only the last one can be imported.
    var offer = new PasswordOffer();
    offer.Show(mixed.Logins);
    int earlier = offer.Number;
    Same([mixed.Logins[2], mixed.Logins[0]], offer.Choose(earlier, [2, 0]), "chosen logins");
    offer.Show([mixed.Logins[1]]);
    Fails<PasswordException>(() => offer.Choose(earlier, [0]));
    Same([mixed.Logins[1]], offer.Choose(offer.Number, [0]), "logins of the last file");
    int last = offer.Number;
    offer.Forget();
    Fails<PasswordException>(() => offer.Choose(last, [0]));

    // Each new store stands for a restart of the app.
    PasswordStore Store() => new(database);
    Store().Import(mixed.Logins);
    var saved = Store().List();
    Same([Shop, "https://wiki.example.net:8443", "https://xn--bcher-kva.example"], saved.Select(account => account.Origin), "saved accounts");
    var shop = Store().List(Shop).Single();
    Same([Secret], [Store().Reveal(shop.Id, Shop)?.Password], "password after a restart");
    foreach (var other in new[] { "https://shop.example.com:8443", "http://shop.example.com", "https://example.com", "https://a.shop.example.com" })
        Check(Store().Reveal(shop.Id, other) == null && Store().List(other).Count == 0, other + " got the password of the shop");

    Login same = new(Shop, "mira", Secret), changed = new(Shop, "mira", "changed"), added = new(Shop, "new", Secret);
    Same([(changed, true), (added, false)], Store().FindNew([same, changed, added]), "new accounts");

    // An import that fails halfway keeps the old passwords and adds nothing.
    IEnumerable<Login> Broken()
    {
        yield return changed;
        yield return added;
        throw new IOException("The disk is full.");
    }
    Fails<IOException>(() => Store().Import(Broken()));
    Same([Secret], [Store().Reveal(shop.Id, Shop)?.Password], "password after a failed import");
    Same(saved, Store().List(), "accounts after a failed import");

    Store().Import([changed]);
    Same([(shop.Id, "changed")], [(Store().List(Shop).Single().Id, Store().Reveal(shop.Id, Shop)?.Password)], "replaced password");

    Store().Remove(shop.Id);
    Check(Store().List(Shop).Count == 0 && Store().Reveal(shop.Id, Shop) == null, "the removed account came back");
    Store().Import([added]);
    Check(Store().Reveal(shop.Id, Shop) == null, "a new account took the number of the removed one");

    foreach (var file in Directory.GetFiles(Path.GetDirectoryName(database)!))
        foreach (var encoding in new[] { Encoding.UTF8, Encoding.Unicode })
            Check(File.ReadAllBytes(file).AsSpan().IndexOf(encoding.GetBytes(Secret)) < 0, file + " has a password as plain text");

    // A password of another Windows user.
    using (var connection = new SqliteConnection($"Data Source={database};Pooling=False"))
    {
        connection.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "UPDATE accounts SET secret = x'00010203'";
        command.ExecuteNonQuery();
    }
    var foreign = Store().List(Shop).Single();
    Fails<PasswordException>(() => Store().Reveal(foreign.Id, Shop));
    Same([(added, true)], Store().FindNew([added]), "an unreadable password can be imported again");

    Console.WriteLine("Passwords are imported whole or not at all, and only their own site gets them.");
}
finally
{
    Directory.Delete(folder, true);
}

PasswordFile Read(string text)
{
    File.WriteAllText(csv, text);
    return PasswordFile.Read(csv);
}

static IEnumerable<string> Texts(IEnumerable<Login> logins) => logins.Select(login => $"{login.Origin}|{login.Username}|{login.Password}");

static void Check(bool right, string wrong)
{
    if (!right) throw new Exception(wrong);
}

static void Same<T>(IEnumerable<T> expected, IEnumerable<T> actual, string what) =>
    Check(expected.SequenceEqual(actual), $"{what}: expected {string.Join("; ", expected)}, got {string.Join("; ", actual)}");

static TError Fails<TError>(Action action) where TError : Exception
{
    try
    {
        action();
    }
    catch (TError error)
    {
        return error;
    }
    throw new Exception("no " + typeof(TError).Name);
}
