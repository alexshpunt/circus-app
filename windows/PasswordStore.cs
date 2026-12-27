using System.Security.Cryptography;
using System.Text;
using Microsoft.Data.Sqlite;

namespace Circus;

/// <summary>
/// The saved passwords. Windows encrypts each one for the current user, so another user or another computer cannot
/// read them. A program of the same user can.
/// </summary>
internal sealed class PasswordStore(string file)
{
    public sealed record Account(long Id, string Origin, string Username);

    public List<Account> List(string? origin = null)
    {
        using var database = Open();
        using var command = Command(database,
            "SELECT id, origin, username FROM accounts WHERE $origin IS NULL OR origin = $origin ORDER BY origin, username", ("$origin", origin));
        using var rows = command.ExecuteReader();
        var accounts = new List<Account>();
        while (rows.Read()) accounts.Add(new Account(rows.GetInt64(0), rows.GetString(1), rows.GetString(2)));
        return accounts;
    }

    /// <summary>The account with its password, only for its own origin.</summary>
    public Login? Reveal(long id, string origin)
    {
        using var database = Open();
        using var command = Command(database, "SELECT username, secret FROM accounts WHERE id = $id AND origin = $origin", ("$id", id), ("$origin", origin));
        using var rows = command.ExecuteReader();
        if (!rows.Read()) return null;
        return new Login(origin, rows.GetString(0), Decrypt(rows.GetFieldValue<byte[]>(1))
            ?? throw new PasswordException("Windows cannot decrypt this password. Import it again."));
    }

    /// <summary>The logins that the store does not have yet, with whether they replace another password.</summary>
    public List<(Login Login, bool Replaces)> FindNew(IEnumerable<Login> logins)
    {
        using var database = Open();
        var found = new List<(Login, bool)>();
        foreach (var login in logins)
        {
            using var command = Command(database, "SELECT secret FROM accounts WHERE origin = $origin AND username = $username",
                ("$origin", login.Origin), ("$username", login.Username));
            var secret = (byte[]?)command.ExecuteScalar();
            if (secret == null || Decrypt(secret) != login.Password) found.Add((login, secret != null));
        }
        return found;
    }

    /// <summary>Saves all of the logins or none.</summary>
    public void Import(IEnumerable<Login> logins)
    {
        using var database = Open();
        using var transaction = database.BeginTransaction();
        foreach (var login in logins)
        {
            var secret = ProtectedData.Protect(Encoding.UTF8.GetBytes(login.Password), null, DataProtectionScope.CurrentUser);
            using var command = Command(database,
                "INSERT INTO accounts (origin, username, secret) VALUES ($origin, $username, $secret) ON CONFLICT DO UPDATE SET secret = $secret",
                ("$origin", login.Origin), ("$username", login.Username), ("$secret", secret));
            command.Transaction = transaction;
            command.ExecuteNonQuery();
        }
        transaction.Commit();
    }

    public void Remove(long id)
    {
        using var database = Open();
        using var command = Command(database, "DELETE FROM accounts WHERE id = $id", ("$id", id));
        command.ExecuteNonQuery();
    }

    static string? Decrypt(byte[] secret)
    {
        try
        {
            return Encoding.UTF8.GetString(ProtectedData.Unprotect(secret, null, DataProtectionScope.CurrentUser));
        }
        // The file came from another user or computer.
        catch (CryptographicException) { return null; }
    }

    SqliteConnection Open()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        var database = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Pooling = false }.ToString());
        try
        {
            database.Open();
            // A removed password leaves no bytes in the file.
            using var command = Command(database, """
                PRAGMA secure_delete = ON;
                CREATE TABLE IF NOT EXISTS accounts (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    origin TEXT NOT NULL,
                    username TEXT NOT NULL,
                    secret BLOB NOT NULL,
                    UNIQUE (origin, username)
                );
                """);
            command.ExecuteNonQuery();
            return database;
        }
        catch
        {
            database.Dispose();
            throw;
        }
    }

    static SqliteCommand Command(SqliteConnection database, string text, params (string Name, object? Value)[] values)
    {
        var command = database.CreateCommand();
        command.CommandText = text;
        foreach (var (name, value) in values) command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        return command;
    }
}
