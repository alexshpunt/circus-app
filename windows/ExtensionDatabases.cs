using System.Text.Json;
using Microsoft.Data.Sqlite;
using SQLitePCL;

namespace Circus;

/// <summary>
/// The databases of the extensions, a SQLite file for each one. The app does not know what is in them. The chats and
/// windows of the app share the files.
/// </summary>
internal sealed class ExtensionDatabases(string folder)
{
    Task line = Task.CompletedTask;

    /// <summary>Runs the statements of a request after those before it, away from the thread of the window.</summary>
    public Task<(object? Result, string? Error)> Answer(JsonElement message)
    {
        // The window reuses the memory of its message.
        var request = message.Clone();
        var answer = line.ContinueWith(_ => Try(request), TaskScheduler.Default);
        line = answer;
        return answer;
    }

    (object? Result, string? Error) Try(JsonElement request)
    {
        try
        {
            return (Run(request.GetProperty("extension").GetString()!, request.GetProperty("statements")), null);
        }
        catch (Exception e) when (e is SqliteException or IOException or UnauthorizedAccessException or InvalidOperationException or KeyNotFoundException)
        {
            return (null, e.Message);
        }
    }

    /// <summary>Runs all of the statements or none. Returns the rows of each one.</summary>
    public List<List<Dictionary<string, object?>>> Run(string extension, JsonElement statements)
    {
        using var database = Open(extension);
        using var transaction = database.BeginTransaction(deferred: true);
        var results = new List<List<Dictionary<string, object?>>>();
        foreach (var statement in statements.EnumerateArray()) results.Add(Run(database.Handle!, statement));
        transaction.Commit();
        return results;
    }

    // SqliteCommand knows only parameters with a name, and an extension writes a question mark for each value.
    static List<Dictionary<string, object?>> Run(sqlite3 database, JsonElement request)
    {
        void Check(int code) => SqliteException.ThrowExceptionForRC(code, database);
        Check(raw.sqlite3_prepare_v2(database, request.GetProperty("sql").GetString(), out var statement, out string rest));
        using (statement)
        {
            if (!string.IsNullOrWhiteSpace(rest)) throw new InvalidOperationException("A request has one statement in each sql.");
            int number = 0;
            if (request.TryGetProperty("values", out var values))
                foreach (var value in values.EnumerateArray()) Check(Bind(statement, ++number, value));
            if (number != raw.sqlite3_bind_parameter_count(statement)) throw new InvalidOperationException("The statement needs a value for each question mark.");

            var rows = new List<Dictionary<string, object?>>();
            int code;
            while ((code = raw.sqlite3_step(statement)) == raw.SQLITE_ROW)
            {
                var row = new Dictionary<string, object?>();
                for (int column = 0; column < raw.sqlite3_column_count(statement); column++)
                    row[raw.sqlite3_column_name(statement, column).utf8_to_string()] = Read(statement, column);
                rows.Add(row);
            }
            if (code != raw.SQLITE_DONE) Check(code);
            return rows;
        }
    }

    static int Bind(sqlite3_stmt statement, int number, JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.String => raw.sqlite3_bind_text(statement, number, value.GetString()!),
        JsonValueKind.Number when value.TryGetInt64(out long whole) => raw.sqlite3_bind_int64(statement, number, whole),
        JsonValueKind.Number => raw.sqlite3_bind_double(statement, number, value.GetDouble()),
        JsonValueKind.True => raw.sqlite3_bind_int64(statement, number, 1),
        JsonValueKind.False => raw.sqlite3_bind_int64(statement, number, 0),
        JsonValueKind.Null => raw.sqlite3_bind_null(statement, number),
        _ => throw new InvalidOperationException("A value for the database is a text, a number, true, false or null.")
    };

    static object? Read(sqlite3_stmt statement, int column) => raw.sqlite3_column_type(statement, column) switch
    {
        raw.SQLITE_NULL => null,
        raw.SQLITE_INTEGER => raw.sqlite3_column_int64(statement, column),
        // JSON has no infinity.
        raw.SQLITE_FLOAT => raw.sqlite3_column_double(statement, column) is var number && double.IsFinite(number) ? number : null,
        _ => raw.sqlite3_column_text(statement, column).utf8_to_string()
    };

    SqliteConnection Open(string extension)
    {
        Directory.CreateDirectory(folder);
        // The name of a package can have a slash.
        var file = Path.Combine(folder, Uri.EscapeDataString(extension) + ".db");
        var database = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = file, Pooling = false }.ToString());
        try
        {
            database.Open();
            // An extension must not reach another file, such as the passwords.
            raw.sqlite3_limit(database.Handle, raw.SQLITE_LIMIT_ATTACHED, 0);
            using var command = database.CreateCommand();
            // What the user removes leaves no bytes in the file.
            command.CommandText = "PRAGMA secure_delete = ON;";
            command.ExecuteNonQuery();
            return database;
        }
        catch
        {
            database.Dispose();
            throw;
        }
    }
}
