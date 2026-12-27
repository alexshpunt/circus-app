namespace Circus;

/// <summary>
/// The logins of the chosen file while the user decides which ones to import. The settings of each chat keep their own
/// list on the screen, but the window has only the last file. The number tells whether a list is from that file.
/// </summary>
internal sealed class PasswordOffer
{
    List<Login> logins = [];
    public int Number { get; private set; }

    public void Show(IEnumerable<Login> found)
    {
        logins = [.. found];
        Number++;
    }

    public void Forget() => Show([]);

    /// <summary>The chosen logins by their places in the list with this number.</summary>
    public List<Login> Choose(int number, IEnumerable<int> places) => number == Number
        ? [.. places.Select(place => logins[place])]
        : throw new PasswordException("This list is out of date. Cancel and choose the file again.");
}
