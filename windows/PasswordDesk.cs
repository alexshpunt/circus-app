using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace Circus;

/// <summary>
/// Answers the app about the saved passwords. The app gets sites and usernames only. A password goes from the file into
/// the store, and from the store into the sign-in form of its site.
/// </summary>
internal sealed class PasswordDesk(SessionWindow window, WebPages pages)
{
    readonly PasswordStore store = new(Path.Combine(InstallFolder.Data, "passwords.db"));
    readonly PasswordOffer offer = new();

    public async void Receive(JsonElement message)
    {
        long id = message.GetProperty("id").GetInt64();
        // The dialog must not run inside the event of the web view.
        await Task.Yield();
        object? result = null;
        string? error = null;
        try
        {
            result = await Answer(message);
        }
        catch (Exception e) when (e is PasswordException or SqliteException or CryptographicException or IOException or UnauthorizedAccessException)
        {
            error = e.Message;
        }
        window.Post(new { type = "passwords", id, result, error });
    }

    public void ForgetFile() => offer.Forget();

    async Task<object?> Answer(JsonElement message)
    {
        switch (message.GetProperty("op").GetString())
        {
            case "choose": return await Choose();
            case "import":
                store.Import(offer.Choose(message.GetProperty("offer").GetInt32(),
                    message.GetProperty("logins").EnumerateArray().Select(place => place.GetInt32())));
                ForgetFile();
                break;
            case "cancel":
                // Another chat can have opened a file since.
                if (message.GetProperty("offer").GetInt32() == offer.Number) ForgetFile();
                return null;
            case "remove": store.Remove(message.GetProperty("account").GetInt64()); break;
            case "accounts": return FindAccounts(message.GetProperty("page").GetInt32());
            case "fill": return await Fill(message);
        }
        return store.List().Select(account => new { id = account.Id, origin = account.Origin, username = account.Username });
    }

    async Task<object?> Choose()
    {
        using var dialog = new OpenFileDialog { Title = "Choose exported passwords", Filter = "CSV files (*.csv)|*.csv|All files (*.*)|*.*" };
        if (dialog.ShowDialog(window) != DialogResult.OK) return null;
        var path = dialog.FileName;
        var (file, found) = await Task.Run(() =>
        {
            var read = PasswordFile.Read(path);
            return (read, store.FindNew(read.Logins));
        });
        offer.Show(found.Select(one => one.Login));
        return new
        {
            offer = offer.Number, file = Path.GetFileName(path),
            logins = found.Select(one => new { origin = one.Login.Origin, username = one.Login.Username, replaces = one.Replaces }),
            duplicates = file.Repeated + file.Logins.Count - found.Count,
            withoutAddress = file.WithoutAddress, withoutPassword = file.WithoutPassword, unreadable = file.Unreadable
        };
    }

    // The app gives the document back with its choice, so that the page after a navigation gets nothing.
    object FindAccounts(int page)
    {
        var (origin, document) = pages.PlaceOf(page);
        var accounts = origin == null ? [] : store.List(origin);
        return new { origin, document, accounts = accounts.Select(account => new { id = account.Id, username = account.Username }) };
    }

    async Task<object> Fill(JsonElement message)
    {
        int page = message.GetProperty("page").GetInt32(), document = message.GetProperty("document").GetInt32();
        var place = pages.PlaceOf(page);
        var login = place.Document == document && place.Origin is { } origin
            ? store.Reveal(message.GetProperty("account").GetInt64(), origin) : null;
        return login == null ? "gone" : await pages.Fill(page, document, login);
    }
}
