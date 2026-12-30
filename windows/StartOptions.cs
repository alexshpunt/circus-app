namespace Circus;

/// <summary>The command line. The shortcut has the first three values, and an update adds the others for one start.</summary>
internal sealed record StartOptions
{
    /// <summary>The WSL distribution and the checkout whose interface the app shows.</summary>
    public (string Distribution, string Checkout)? Live { get; init; }
    /// <summary>The manifest of the builds. By default they are the releases or the builds of this computer, see <see cref="Edition"/>.</summary>
    public Uri? Updates { get; init; }

    /// <summary>The installer waits for this event: the build works.</summary>
    public string? StartedEvent { get; init; }
    /// <summary>The place of the window before the restart, from <see cref="WindowPlace"/>.</summary>
    public string? Placement { get; init; }

    public static StartOptions Parse(string[] args)
    {
        var options = new StartOptions();
        var rest = new Queue<string>(args);
        while (rest.TryDequeue(out var name))
        {
            options = name switch
            {
                "--live" => options with { Live = (rest.Dequeue(), rest.Dequeue()) },
                "--updates" => options with { Updates = new Uri(rest.Dequeue()) },
                "--started" => options with { StartedEvent = rest.Dequeue() },
                "--placement" => options with { Placement = rest.Dequeue() },
                _ => throw new ArgumentException($"Circus does not know the option {name}")
            };
        }
        return options;
    }

    public IEnumerable<string> ToArguments()
    {
        if (Live is var (distribution, checkout)) foreach (var part in new[] { "--live", distribution, checkout }) yield return part;
        foreach (var (name, value) in new[]
            { ("--updates", Updates?.AbsoluteUri), ("--started", StartedEvent), ("--placement", Placement) })
        {
            if (value == null) continue;
            yield return name;
            yield return value;
        }
    }
}
