using System.Buffers.Binary;

namespace Circus;

/// <summary>
/// A WAV file that grows during the recording. It is complete after each save, so a crash or a power failure costs at most
/// the sound after the last one.
/// </summary>
internal sealed class SoundFile : IDisposable
{
    public const int HeaderBytes = 44;
    readonly FileStream file;
    readonly int rate;

    /// <param name="rate">Samples in a second. There is one channel, and a sample has 16 bits.</param>
    public SoundFile(string path, int rate)
    {
        this.rate = rate;
        file = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.Read, bufferSize: 0);
        file.Write(Header(0));
    }

    public void Add(ReadOnlySpan<byte> sound) => file.Write(sound);

    /// <summary>Writes the length into the header, and waits until all of it is on the disk.</summary>
    public void Save()
    {
        var end = file.Position;
        file.Position = 0;
        file.Write(Header((int)end - HeaderBytes));
        file.Position = end;
        file.Flush(flushToDisk: true);
    }

    byte[] Header(int soundBytes)
    {
        const int sampleBytes = 2;
        var header = new byte[HeaderBytes];
        "RIFF"u8.CopyTo(header);
        Number(4, HeaderBytes - 8 + soundBytes);
        "WAVEfmt "u8.CopyTo(header.AsSpan(8));
        Number(16, 16); // the bytes of this part
        Short(20, 1); // plain numbers
        Short(22, 1); // channels
        Number(24, rate);
        Number(28, rate * sampleBytes);
        Short(32, sampleBytes);
        Short(34, sampleBytes * 8);
        "data"u8.CopyTo(header.AsSpan(36));
        Number(40, soundBytes);
        return header;

        void Number(int at, int value) => BinaryPrimitives.WriteInt32LittleEndian(header.AsSpan(at), value);
        void Short(int at, short value) => BinaryPrimitives.WriteInt16LittleEndian(header.AsSpan(at), value);
    }

    public void Dispose()
    {
        try { Save(); }
        finally { file.Dispose(); }
    }
}
