using System.Text.Json;

namespace Circus;

/// <summary>
/// The locks that a window holds for all Circus apps of this user: see src/machine-locks.js. Windows gives them back when
/// the app ends, also after a crash.
/// </summary>
internal sealed class MachineLocks : IDisposable
{
    readonly Dictionary<string, EventWaitHandle> held = [];

    public bool Answer(JsonElement message)
    {
        var name = message.GetProperty("name").GetString()!;
        // The object exists as long as somebody has it open, so whoever creates it has the lock.
        var systemName = @"Local\Circus.Lock." + name.Replace('\\', '/');
        switch (message.GetProperty("op").GetString())
        {
            case "take":
                var handle = new EventWaitHandle(false, EventResetMode.ManualReset, systemName, out var isNew);
                if (isNew) held.Add(name, handle); else handle.Dispose();
                return isNew;
            case "leave":
                if (held.Remove(name, out var own)) own.Dispose();
                return true;
            case "isTaken":
                if (!EventWaitHandle.TryOpenExisting(systemName, out var other)) return false;
                other.Dispose();
                return true;
            default:
                throw new ArgumentException("Circus does not know this operation of the locks.");
        }
    }

    public void Dispose()
    {
        foreach (var handle in held.Values) handle.Dispose();
        held.Clear();
    }
}
