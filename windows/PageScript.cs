using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace Circus;

// The script of the app inside a real web page (such as src/built-in/browser/inside). It runs in a world of its own: the page shares
// its elements with it, but the scripts of the page cannot see it, call it or answer in its name.
internal sealed class PageScript(CoreWebView2 web, Action<JsonElement> heard, Action silent)
{
    const string World = "circus";
    // The page that is in the view now. Each new document has another one.
    int? context;
    // Two documents can have the same context, because each process of the browser counts its own. So a request for a
    // page that has just gone can land in the next one. The page knows it by this number (src/built-in/browser/inside/index.js).
    int documents;
    public int Document => documents;

    public async Task Install(string source)
    {
        web.GetDevToolsProtocolEventReceiver("Page.frameNavigated").DevToolsProtocolEventReceived += async (_, args) =>
        {
            var frame = JsonSerializer.Deserialize<JsonElement>(args.ParameterObjectAsJson).GetProperty("frame");
            if (!frame.TryGetProperty("parentId", out var _)) await Listen(frame.GetProperty("id").GetString()!);
        };
        await Call("Page.enable", new { });
        await Call("Page.addScriptToEvaluateOnNewDocument", new { source, worldName = World });
    }

    // Asks the page for its next messages until its document goes away.
    async Task Listen(string frameId)
    {
        int document = ++documents;
        context = null;
        try
        {
            var world = await Call("Page.createIsolatedWorld", new { frameId, worldName = World });
            if (document != documents) return;
            context = world.GetProperty("executionContextId").GetInt32();
            while (true)
            {
                var answer = await Call("Runtime.evaluate",
                    new { expression = $"circus.next({document})", contextId = context, awaitPromise = true, returnByValue = true });
                if (document != documents) return;
                // A document without the script, such as a PDF.
                if (answer.TryGetProperty("exceptionDetails", out var _)) break;
                var messages = answer.GetProperty("result").GetProperty("value").GetString()!;
                foreach (var message in JsonSerializer.Deserialize<JsonElement>(messages).EnumerateArray()) heard(message);
            }
        }
        catch (Exception e) when (e is COMException or ArgumentException or InvalidOperationException)
        {
            // The document went away, or the tab was closed.
        }
        if (document != documents) return;
        context = null;
        silent();
    }

    public async Task Tell(JsonElement message)
    {
        if (context is not { } page) return;
        try
        {
            await Call("Runtime.evaluate", new { expression = $"circus.take({message.GetRawText()})", contextId = page });
        }
        catch (Exception e) when (e is COMException or ArgumentException or InvalidOperationException)
        {
            // The document went away. Listen tells it.
        }
    }

    /// <summary>Writes the login into the sign-in form. The answer tells what it filled, see src/built-in/browser/inside/sign-in.js.</summary>
    public async Task<string> SignIn(int document, Login login)
    {
        if (document != documents || context is not { } page) return "gone";
        var values = JsonSerializer.Serialize(new { origin = login.Origin, username = login.Username, password = login.Password });
        try
        {
            var answer = await Call("Runtime.evaluate",
                new { expression = $"circus.signIn({document},{values})", contextId = page, returnByValue = true });
            return answer.GetProperty("result").TryGetProperty("value", out var filled) && filled.ValueKind == JsonValueKind.String
                ? filled.GetString()! : "none";
        }
        catch (Exception e) when (e is COMException or ArgumentException or InvalidOperationException)
        {
            // The document went away.
            return "gone";
        }
    }

    async Task<JsonElement> Call(string method, object parameters) => JsonSerializer.Deserialize<JsonElement>(
        await web.CallDevToolsProtocolMethodAsync(method, JsonSerializer.Serialize(parameters)));
}
