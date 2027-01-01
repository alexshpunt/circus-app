using System.Diagnostics;
using System.IO.Compression;
using System.Text;
using System.Text.Json;

namespace Circus;

/// <summary>Only the last report generated in this window can be shown or dragged.</summary>
internal sealed class FeedbackFiles
{
    const long Limit = 25_000_000;
    const string Png = "data:image/png;base64,";
    readonly string? folder;
    string? saved;
    int saving;

    public FeedbackFiles() { }
    internal FeedbackFiles(string folder) => this.folder = folder;

    /// <summary>Save the reviewed snapshot. Above the attachment limit, return the ZIP size without a file.</summary>
    public async Task<object> Save(JsonElement message)
    {
        if (Interlocked.Exchange(ref saving, 1) != 0)
            throw new InvalidOperationException("A report is already being saved.");
        saved = null;
        try
        {
            var snapshot = message.Clone();
            var result = await Task.Run(() => Generate(snapshot));
            saved = result.path;
            return new { bytes = result.bytes, name = Path.GetFileName(saved) };
        }
        finally { Interlocked.Exchange(ref saving, 0); }
    }

    (long bytes, string? path) Generate(JsonElement message)
    {
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            AddText(zip, "report.txt", message.GetProperty("report"));
            AddText(zip, "events.log", message.GetProperty("events"));
            AddText(zip, "system.txt", message.GetProperty("system"));
            int number = 0;
            foreach (var picture in message.GetProperty("pictures").EnumerateArray())
            {
                if (picture.GetString() is not { } url || !url.StartsWith(Png, StringComparison.Ordinal))
                    throw new InvalidDataException("Expected a PNG picture.");
                // The page has already encoded and compressed the reviewed pixels.
                var entry = zip.CreateEntry($"picture-{++number}.png", CompressionLevel.NoCompression);
                using var output = entry.Open();
                output.Write(Convert.FromBase64String(url[Png.Length..]));
            }
        }
        if (buffer.Length > Limit) return (buffer.Length, null);
        return (buffer.Length, Publish(buffer, folder ?? ExportFolder.Downloads));
    }

    static void AddText(ZipArchive zip, string name, JsonElement field)
    {
        var text = field.GetString() ?? throw new InvalidDataException($"Missing text for {name}.");
        if (text.Length == 0) return;
        using var output = zip.CreateEntry(name).Open();
        output.Write(Encoding.UTF8.GetBytes(text));
    }

    static string Publish(MemoryStream buffer, string folder)
    {
        Directory.CreateDirectory(folder);
        var temporary = Path.Combine(folder, Path.GetRandomFileName());
        var file = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        try
        {
            using (file) buffer.WriteTo(file);
            // Move without overwrite: two windows can finish at the same time.
            for (int i = 0; ; i++)
            {
                var path = Path.Combine(folder, i == 0 ? "report.zip" : $"report ({i}).zip");
                try
                {
                    File.Move(temporary, path);
                    return path;
                }
                catch (IOException) when (File.Exists(path)) { }
            }
        }
        catch
        {
            File.Delete(temporary);
            throw;
        }
    }

#if WINDOWS
    string Current => File.Exists(saved) ? saved : throw new FileNotFoundException("The report is not available.");

    /// <summary>Select the report in Explorer.</summary>
    public void Show()
    {
        var explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
        using var process = Process.Start(explorer, $"/select,\"{Current}\"");
    }

    /// <summary>Start a copy-only file drag on the window thread.</summary>
    public void Drag(Control owner)
    {
        var data = new DataObject();
        data.SetFileDropList(new System.Collections.Specialized.StringCollection { Current });
        owner.DoDragDrop(data, DragDropEffects.Copy);
    }
#endif
}
