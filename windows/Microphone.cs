using System.Runtime.InteropServices;

namespace Circus;

/// <summary>
/// The default microphone of Windows. It gives the sound as the models take it: one channel with 16000 samples of 16 bits
/// each second. Windows converts it from the format of the device.
/// </summary>
internal sealed class Microphone : IDisposable
{
    public const int Rate = 16000, SampleBytes = 2;
    /// <summary>Windows keeps so much sound until somebody takes it, so a busy computer loses nothing.</summary>
    static readonly TimeSpan Kept = TimeSpan.FromSeconds(2);
    const int Capture = 1, Console = 0, AllContexts = 23, Shared = 0, IsSilent = 2;
    const uint EventDriven = 0x00040000, Convert = 0x80000000, GoodConversion = 0x08000000;

    readonly AutoResetEvent hasSound = new(false);
    readonly IAudioClient client;
    readonly IAudioCaptureClient capture;

    /// <exception cref="COMException">There is no microphone, or Windows does not give it.</exception>
    /// <exception cref="UnauthorizedAccessException">The user does not let programs use it.</exception>
    public Microphone()
    {
        var devices = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        devices.GetDefaultAudioEndpoint(Capture, Console, out var device);
        device.Activate(typeof(IAudioClient).GUID, AllContexts, 0, out var activated);
        client = (IAudioClient)activated;
        var format = new WaveFormat
        {
            Tag = 1, Channels = 1, Rate = Rate, BytesPerSecond = Rate * SampleBytes, BlockBytes = SampleBytes, Bits = SampleBytes * 8
        };
        client.Initialize(Shared, EventDriven | Convert | GoodConversion, Kept.Ticks, 0, format, 0);
        client.SetEventHandle(hasSound.SafeWaitHandle.DangerousGetHandle());
        client.GetService(typeof(IAudioCaptureClient).GUID, out var service);
        capture = (IAudioCaptureClient)service;
        client.Start();
    }

    /// <summary>Waits for sound, but not longer than this.</summary>
    public void Wait(TimeSpan limit) => hasSound.WaitOne(limit);

    /// <summary>The next part of the sound that is there, or null.</summary>
    /// <exception cref="COMException">The microphone is gone.</exception>
    public byte[]? Take()
    {
        capture.GetNextPacketSize(out var waiting);
        if (waiting == 0) return null;
        capture.GetBuffer(out var data, out var samples, out var flags, 0, 0);
        var sound = new byte[samples * SampleBytes];
        if ((flags & IsSilent) == 0) Marshal.Copy(data, sound, 0, sound.Length);
        capture.ReleaseBuffer(samples);
        return sound;
    }

    public void Dispose()
    {
        try { client.Stop(); }
        catch (COMException) { /* The microphone is gone. */ }
        Marshal.ReleaseComObject(capture);
        Marshal.ReleaseComObject(client);
        hasSound.Dispose();
    }

    [StructLayout(LayoutKind.Sequential, Pack = 2)]
    sealed class WaveFormat
    {
        public ushort Tag, Channels;
        public int Rate, BytesPerSecond;
        public ushort BlockBytes, Bits, MoreBytes;
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    class MMDeviceEnumerator;

    // The methods stand in the order of Windows, also those that nobody calls.
    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        void EnumAudioEndpoints(int flow, int states, out nint devices);
        void GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        void Activate([MarshalAs(UnmanagedType.LPStruct)] Guid id, int context, nint options, [MarshalAs(UnmanagedType.IUnknown)] out object activated);
    }

    [ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient
    {
        void Initialize(int mode, uint flags, long duration, long period, WaveFormat format, nint session);
        void GetBufferSize(out uint samples);
        void GetStreamLatency(out long latency);
        void GetCurrentPadding(out uint samples);
        void IsFormatSupported(int mode, WaveFormat format, out nint closest);
        void GetMixFormat(out nint format);
        void GetDevicePeriod(out long usual, out long shortest);
        void Start();
        void Stop();
        void Reset();
        void SetEventHandle(nint handle);
        void GetService([MarshalAs(UnmanagedType.LPStruct)] Guid id, [MarshalAs(UnmanagedType.IUnknown)] out object service);
    }

    [ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCaptureClient
    {
        void GetBuffer(out nint data, out int samples, out int flags, nint position, nint time);
        void ReleaseBuffer(int samples);
        void GetNextPacketSize(out int samples);
    }
}
