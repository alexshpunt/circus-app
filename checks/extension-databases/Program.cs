// The databases that the Windows app gives to the extensions. It runs on each system.
using System.Text.Json;
using Circus;

var root = Directory.CreateTempSubdirectory("circus-extensions-").FullName;
var folder = Path.Combine(root, "extensions");
var other = Path.Combine(root, "passwords.db");

try
{
    Check(await Ask("browser", """[{"sql":"CREATE TABLE pages (url TEXT, count INTEGER, share REAL, note TEXT)"}]""") == "[[]]", "a new table");
    var rows = await Ask("browser", """
        [{"sql":"INSERT INTO pages VALUES (?, ?, ?, ?)","values":["https://bücher.example/'x'",9007199254740991,0.5,null]},
         {"sql":"SELECT url, count, share, note FROM pages WHERE count > ?","values":[true]}]
        """);
    Check(rows == """[[],[{"url":"https://bücher.example/'x'","count":9007199254740991,"share":0.5,"note":null}]]""", "the rows of each statement: " + rows);

    Check(await Ask("browser", """[{"sql":"SELECT 9e999 AS far"}]""") == """[[{"far":null}]]""", "a number that JSON does not have");

    // All or none.
    Check((await Ask("browser", """[{"sql":"DELETE FROM pages"},{"sql":"INSERT INTO missing VALUES (1)"}]""")).StartsWith("error: "), "a wrong statement passed");
    Check(await Count() == "[[{\"count\":1}]]", "a failed request changed the database");

    // Each new object stands for a restart. The requests keep their order.
    var added = Enumerable.Range(0, 50).Select(_ => Ask("browser", """[{"sql":"INSERT INTO pages (count) VALUES (1)"}]""")).ToArray();
    Check(await Count() == "[[{\"count\":51}]]", "a request overtook the earlier ones");
    await Task.WhenAll(added);
    Check(await Count(new ExtensionDatabases(folder)) == "[[{\"count\":51}]]", "the rows after a restart");

    // Another extension, also with a slash in its name, has a file of its own.
    Check((await Ask("@team/notes", """[{"sql":"SELECT * FROM pages"}]""")).StartsWith("error: "), "an extension reads the rows of another one");
    Check(Directory.GetFiles(root, "*", SearchOption.AllDirectories).All(file => Path.GetDirectoryName(file) == folder), "a file outside the folder");
    Check((await Ask("../passwords", """[{"sql":"SELECT 1 AS one"}]""")) == "[[{\"one\":1}]]" && !File.Exists(other), "a name leads out of the folder");

    // No way to another file.
    File.WriteAllText(other, "");
    foreach (var sql in new[] { $"ATTACH '{other}' AS other", $"VACUUM INTO '{other}.copy'" })
        Check((await Ask("browser", JsonSerializer.Serialize(new[] { new { sql } }))).StartsWith("error: "), sql + " passed");
    Check(!File.Exists(other + ".copy"), "a copy of the database");

    // What was removed is not in the file.
    await Ask("browser", """[{"sql":"INSERT INTO pages (url) VALUES ('synthetic-secret-7f3a')"}]""");
    Check(FileText().Contains("synthetic-secret-7f3a"), "the row is not in the file");
    await Ask("browser", """[{"sql":"DELETE FROM pages"}]""");
    Check(!FileText().Contains("synthetic-secret-7f3a"), "the removed row is still in the file");
    Console.WriteLine("Each extension has a database of its own and reaches no other file.");
}
finally
{
    Directory.Delete(root, recursive: true);
}

Task<string> Count(ExtensionDatabases? own = null) => Ask("browser", """[{"sql":"SELECT count(*) AS count FROM pages"}]""", own);

string FileText() => System.Text.Encoding.Latin1.GetString(File.ReadAllBytes(Path.Combine(folder, "browser.db")));

async Task<string> Ask(string extension, string statements, ExtensionDatabases? own = null)
{
    using var message = JsonDocument.Parse($$"""{"extension":{{JsonSerializer.Serialize(extension)}},"statements":{{statements}}}""");
    var (result, error) = await (own ?? Shared.Of(folder)).Answer(message.RootElement);
    return error == null ? JsonSerializer.Serialize(result, Shared.Plain) : "error: " + error;
}

static void Check(bool right, string what)
{
    if (!right) throw new InvalidOperationException("Failed: " + what);
}

static class Shared
{
    static ExtensionDatabases? databases;
    public static readonly JsonSerializerOptions Plain = new() { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    public static ExtensionDatabases Of(string folder) => databases ??= new(folder);
}
