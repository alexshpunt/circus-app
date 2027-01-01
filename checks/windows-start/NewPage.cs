// A newer page must not reload a window by itself. It waits until the user presses Update.
using System.IO;
using System.Net.Http;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Text.Json;

internal static partial class Check
{
    // Longer than the pause after which Circus installed updates by itself before 2027.
    static readonly TimeSpan Quiet = TimeSpan.FromSeconds(12), AnswerLimit = TimeSpan.FromSeconds(20);
    const string PageName = "document.querySelector('meta[name=check]')?.content";

    // The page of the prototype opened the program in a state. The state plays the Windows app and the agents itself.
    const string ShowsState = "document.body.dataset.state === 'open' && document.getElementById('stage').contentWindow.isState";

    static async Task TakeNewPage(int port, PagesOfWatcher pages)
    {
        // The page of the start comes without a question.
        await WaitFor(port, $"{PageName} === 'first' && window.restartLosses?.()?.length === 0");
        await Evaluate(port, "window.isSameWindow = true");
        pages.Offer();
        await WaitFor(port, "runner.updates.state()?.ready?.isPage && runner.updates.state().ready.commit === 'abcdef123456'");
        await Task.Delay(Quiet);
        if (!await IsTrue(port, $"{PageName} === 'first' && window.isSameWindow")) throw new InvalidOperationException("The window loaded the new page without a press.");

        // A failed check is not a loss. Even a confirmed update must wait for an answer.
        await Evaluate(port, "window.checkDrafts = window.restartLosses; window.restartLosses = () => ['Draft A']; runner.updates.install()");
        await WaitFor(port, "runner.updates.state().losses?.[0] === 'Draft A'");
        const string Dialog = "document.querySelector('.window').shadowRoot.querySelector('dialog[open]')";
        const string Confirm = Dialog + ".querySelector('.actions button:last-child').click()";
        await Evaluate(port, "window.restartLosses = () => ['Draft B']; " + Confirm);
        await WaitFor(port, "runner.updates.state().losses?.[0] === 'Draft B'");
        await Evaluate(port, "window.checks = 0; window.restartLosses = () => { window.checks++; return null }; " + Confirm);
        await WaitFor(port, "window.checks === 2 && runner.updates.state().deferred && !runner.updates.state().restarting");
        if (!await IsTrue(port, $"window.isSameWindow && runner.updates.state().ready && !{Dialog}"))
            throw new InvalidOperationException("The update did not wait for another press.");

        // One missed answer needs no extra press.
        await Evaluate(port, "window.restartLosses = () => { window.restartLosses = window.checkDrafts; return null }; runner.updates.install()");
        await WaitFor(port, $"{PageName} === 'second' && !!runner.updates.state() && !runner.updates.state().ready");
    }

    static async Task FollowPages(int port, PagesOfWatcher pages)
    {
        await WaitFor(port, $"{PageName} === 'first' && {ShowsState}");
        pages.Offer();
        await WaitFor(port, $"{PageName} === 'second' && {ShowsState}");
    }

    /// <summary>The program without the data of an earlier start.</summary>
    static void CopyApp(string from, string to)
    {
        if (Directory.Exists(to)) Directory.Delete(to, recursive: true);
        foreach (var file in Directory.EnumerateFiles(from, "*", SearchOption.AllDirectories))
        {
            var name = Path.GetRelativePath(from, file);
            if (name.StartsWith("WebView2" + Path.DirectorySeparatorChar)) continue;
            var target = Path.Combine(to, name);
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            File.Copy(file, target);
        }
    }

    static async Task WaitFor(int port, string condition)
    {
        for (var end = DateTime.UtcNow + PageLimit; DateTime.UtcNow < end; await Task.Delay(200))
            if (await IsTrue(port, condition)) return;
        throw new TimeoutException($"This did not become true: {condition}");
    }

    static async Task<bool> IsTrue(int port, string condition) =>
        (await Evaluate(port, $"!!({condition})")).TryGetProperty("value", out var value) && value.ValueKind == JsonValueKind.True;

    /// <summary>Runs a script in the page as after a press of the user.</summary>
    static async Task<JsonElement> Evaluate(int port, string expression)
    {
        using var limit = new CancellationTokenSource(AnswerLimit);
        using var http = new HttpClient();
        var pages = await http.GetFromJsonAsync<JsonElement>($"http://127.0.0.1:{port}/json/list", limit.Token);
        var page = pages.EnumerateArray().First(item => item.GetProperty("type").GetString() == "page");
        using var socket = new ClientWebSocket();
        await socket.ConnectAsync(new Uri(page.GetProperty("webSocketDebuggerUrl").GetString()!), limit.Token);
        var command = new { id = 1, method = "Runtime.evaluate", @params = new { expression, userGesture = true } };
        await socket.SendAsync(JsonSerializer.SerializeToUtf8Bytes(command), WebSocketMessageType.Text, true, limit.Token);
        using var answer = new MemoryStream();
        var buffer = new byte[4096];
        while (true)
        {
            var part = await socket.ReceiveAsync(buffer, limit.Token);
            answer.Write(buffer, 0, part.Count);
            if (part.EndOfMessage) break;
        }
        // A page that loads right now answers with an error.
        return JsonSerializer.Deserialize<JsonElement>(answer.ToArray()).TryGetProperty("result", out var told)
            && told.TryGetProperty("result", out var result) ? result : JsonSerializer.SerializeToElement(new { });
    }
}

/// <summary>Takes the place of the watcher of a build: it gives one page at the start and another one later.</summary>
internal sealed class PagesOfWatcher : IDisposable
{
    readonly string program, original, offer;

    /// <param name="app">The folder of the app.</param>
    /// <param name="name">The page in windows/ that it gives, from node src/build.mjs.</param>
    public PagesOfWatcher(string app, string name = "app.html")
    {
        program = Path.Combine(app, "wsl", "src", "windows-agents.mjs");
        offer = Path.Combine(app, "check-offer");
        original = File.ReadAllText(program);
        var page = JsonSerializer.Serialize(Path.GetFullPath(Path.Combine("windows", name)));
        File.WriteAllText(program, $$"""
            import { existsSync, readFileSync } from 'node:fs';
            const html = readFileSync({{page}},'utf8');
            const tell = value => process.stdout.write(JSON.stringify(value) + '\n');
            const give = name => {
              tell(['page',name === 'first' ? '111111111111' : 'abcdef123456']);
              tell(html.replace('<meta charset="utf-8">',`$&<meta name="check" content="${name}">`));
            };
            tell(['started',true]);
            give('first');
            const timer = setInterval(() => {
              if (!existsSync({{JsonSerializer.Serialize(offer)}})) return;
              clearInterval(timer);
              give('second');
            },200);
            process.stdin.on('close',() => process.exit()).resume();
            """);
    }

    public void Offer() => File.WriteAllText(offer, "");

    public void Dispose()
    {
        File.WriteAllText(program, original);
        File.Delete(offer);
    }
}
