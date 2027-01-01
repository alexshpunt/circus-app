using System.IO.Compression;
using System.Text;
using System.Text.Json;

namespace Circus;

internal static class FeedbackFilesCheck
{
    public static async Task Run()
    {
        var folder = Directory.CreateTempSubdirectory("circus-feedback-").FullName;
        try
        {
            var files = new FeedbackFiles(folder);
            const string report = "Reviewed: café\r\nNext line\n";
            const string png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
            JsonElement Message(params string[] pictures) => JsonSerializer.SerializeToElement(new
            {
                report, events = "", system = "Windows", pictures, name = "../other.zip"
            });
            var message = Message("data:image/png;base64," + png);
            var first = JsonSerializer.SerializeToElement(await files.Save(message));
            var path = Path.Combine(folder, first.GetProperty("name").GetString()!);
            if (first.GetProperty("bytes").GetInt64() != new FileInfo(path).Length)
                throw new Exception("The size does not match the saved ZIP.");
            await files.Save(message);
            using (var zip = ZipFile.OpenRead(path))
            {
                void Check(string name, byte[] expected)
                {
                    using var entry = zip.GetEntry(name)!.Open();
                    using var copy = new MemoryStream();
                    entry.CopyTo(copy);
                    if (!copy.ToArray().SequenceEqual(expected)) throw new Exception($"Changed {name}.");
                }
                if (zip.Entries.Count != 3) throw new Exception("Unexpected files in the ZIP.");
                Check("report.txt", Encoding.UTF8.GetBytes(report));
                Check("system.txt", "Windows"u8.ToArray());
                Check("picture-1.png", Convert.FromBase64String(png));
            }

            try
            {
                await files.Save(Message("file:///other.png"));
                throw new Exception("A picture path was accepted.");
            }
            catch (InvalidDataException) { }

            var picture = "data:image/png;base64," + Convert.ToBase64String(new byte[1_000_000]);
            var large = JsonSerializer.SerializeToElement(await files.Save(Message(Enumerable.Repeat(picture, 27).ToArray())));
            if (large.GetProperty("name").ValueKind != JsonValueKind.Null || large.GetProperty("bytes").GetInt64() <= 25_000_000)
                throw new Exception("The page did not get the size of the oversized ZIP.");
            if (Directory.GetFiles(folder).Length != 2) throw new Exception("Expected two complete reports.");
        }
        finally { Directory.Delete(folder, true); }
    }
}
