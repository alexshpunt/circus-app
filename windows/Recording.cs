using System.Collections.Concurrent;
using System.Diagnostics;
using System.Runtime.InteropServices;

namespace Circus;

/// <summary>
/// One recording, from the microphone into a file. A thread with a high priority only takes the sound, and another one
/// writes it, so a slow disk costs no word. Without its microphone it waits for the next one and goes on.
/// </summary>
internal sealed class Recording
{
    static readonly TimeSpan Look = TimeSpan.FromMilliseconds(100), FirstSoundLimit = TimeSpan.FromSeconds(5), SaveEvery = TimeSpan.FromSeconds(1);
    /// <summary>The wave of the page has a bar for each 80 ms.</summary>
    const int LevelSamples = Microphone.Rate * 80 / 1000;
    const int NoDevice = unchecked((int)0x80070490);

    readonly string path;
    readonly Action<object> tell;
    readonly BlockingCollection<byte[]> sounds = [];
    readonly Thread taking, writing;
    volatile bool isEnding;

    /// <param name="tell">Gets { type } with "started", "level", "failed" or "ended", see RecorderProgram.</param>
    public Recording(string path, Action<object> tell)
    {
        (this.path, this.tell) = (path, tell);
        taking = new Thread(Take) { IsBackground = true, Priority = ThreadPriority.Highest };
        writing = new Thread(Write) { IsBackground = true };
        taking.SetApartmentState(ApartmentState.MTA);
        taking.Start();
    }

    /// <summary>Ends the recording. Its file is complete after "ended".</summary>
    public void End() => isEnding = true;

    public void Join(TimeSpan limit)
    {
        if (taking.Join(limit) && writing.ThreadState != System.Threading.ThreadState.Unstarted) writing.Join(limit);
    }

    void Take()
    {
        // Windows gives such a thread its time also on a busy computer.
        uint task = 0;
        AvSetMmThreadCharacteristics("Pro Audio", ref task);
        var microphone = Open();
        if (microphone == null) return;
        writing.Start();

        for (var isLast = false; !isLast;)
        {
            // The last look comes after the end, so the last word is in the file.
            isLast = isEnding;
            try
            {
                if (!isLast) (microphone ??= new Microphone()).Wait(Look);
                while (microphone?.Take() is { } sound) sounds.Add(sound);
            }
            catch (Exception e) when (IsOfMicrophone(e))
            {
                microphone?.Dispose();
                microphone = null;
                Thread.Sleep(Look);
            }
        }
        microphone?.Dispose();
        sounds.CompleteAdding();
    }

    /// <summary>The microphone with its first sound. Without one it tells the reason.</summary>
    Microphone? Open()
    {
        Microphone? opened = null;
        try
        {
            opened = new Microphone();
            if (WaitForSound(opened)) return opened;
            if (isEnding) tell(new { type = "ended" });
            else tell(new { type = "failed", reason = "silent" });
        }
        catch (Exception e) when (IsOfMicrophone(e))
        {
            tell(new { type = "failed", reason = e is UnauthorizedAccessException ? "denied" : e.HResult == NoDevice ? "absent" : "other", message = e.Message });
        }
        opened?.Dispose();
        return null;
    }

    static bool IsOfMicrophone(Exception e) => e is COMException or UnauthorizedAccessException;

    /// <summary>The user hears nothing of a microphone that opens slowly, so the page tells only after this that it records.</summary>
    bool WaitForSound(Microphone microphone)
    {
        for (var waited = Stopwatch.StartNew(); !isEnding && waited.Elapsed < FirstSoundLimit;)
        {
            microphone.Wait(Look);
            if (microphone.Take() is not { } first) continue;
            sounds.Add(first);
            return true;
        }
        return false;
    }

    void Write()
    {
        try
        {
            using (var file = new SoundFile(path, Microphone.Rate))
            {
                tell(new { type = "started" });
                var level = new Level();
                var saved = Stopwatch.StartNew();
                foreach (var sound in sounds.GetConsumingEnumerable())
                {
                    file.Add(sound);
                    foreach (var power in level.Of(sound)) tell(new { type = "level", power });
                    if (saved.Elapsed < SaveEvery) continue;
                    file.Save();
                    saved.Restart();
                }
            }
            tell(new { type = "ended" });
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            End();
            tell(new { type = "failed", reason = "disk", message = e.Message });
        }
    }

    /// <summary>The mean power of each part of the sound, from 0 to 1.</summary>
    sealed class Level
    {
        double sum;
        int count;

        public IEnumerable<double> Of(byte[] sound)
        {
            for (int at = 0; at < sound.Length; at += Microphone.SampleBytes)
            {
                var sample = BitConverter.ToInt16(sound, at) / 32768.0;
                sum += sample * sample;
                if (++count < LevelSamples) continue;
                yield return sum / count;
                (sum, count) = (0, 0);
            }
        }
    }

    [DllImport("avrt.dll", CharSet = CharSet.Unicode, EntryPoint = "AvSetMmThreadCharacteristicsW")]
    static extern nint AvSetMmThreadCharacteristics(string task, ref uint index);
}
