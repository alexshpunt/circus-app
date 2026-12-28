using System.Text.Json;

namespace Circus;

/// <summary>
/// The open windows and their places, in a file next to the data of their pages. So they come back at the next start,
/// also after a crash.
/// </summary>
internal sealed class OpenWindows : IDisposable
{
    /// <summary>The number of the window that every start opens. It keeps its place also after the user closed it.</summary>
    public const int First = 1;

    static readonly string List = Path.Combine(InstallFolder.Data, "windows.json");
    readonly SortedDictionary<int, string> places = Read();
    // A window tells each step while the user moves it.
    readonly System.Windows.Forms.Timer pause = new() { Interval = 500 };
    readonly Func<IEnumerable<KeyValuePair<int, SessionWindow>>> findWindows;

    public OpenWindows(Func<IEnumerable<KeyValuePair<int, SessionWindow>>> findWindows)
    {
        this.findWindows = findWindows;
        pause.Tick += (_, _) => Save();
    }

    public int[] Ids => [.. places.Keys];

    public string? PlaceOf(int id) => places.GetValueOrDefault(id);

    public void Watch(Form window)
    {
        window.Move += (_, _) => SaveSoon();
        window.SizeChanged += (_, _) => SaveSoon();
        window.FormClosing += (_, _) => Save();
    }

    public void Save()
    {
        pause.Stop();
        var changed = false;
        foreach (var (id, window) in findWindows())
        {
            // The first window has no number until its page is ready.
            if (id == 0 || !window.IsHandleCreated || window.IsDisposed) continue;
            var place = WindowPlace.ReadForStart(window.Handle);
            changed |= places.GetValueOrDefault(id) != place;
            places[id] = place;
        }
        if (changed) Write();
    }

    /// <summary>The user closed this window, and others stay open.</summary>
    public void Forget(int id)
    {
        if (id != First && places.Remove(id)) Write();
    }

    void SaveSoon()
    {
        pause.Stop();
        pause.Start();
    }

    static SortedDictionary<int, string> Read()
    {
        try
        {
            return JsonSerializer.Deserialize<SortedDictionary<int, string>>(File.ReadAllText(List)) ?? [];
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
            return [];
        }
    }

    // The places are not worth an error message. The next change writes them again.
    void Write()
    {
        try
        {
            var next = List + ".new";
            File.WriteAllText(next, JsonSerializer.Serialize(places));
            File.Move(next, List, overwrite: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }
    }

    public void Dispose() => pause.Dispose();
}
