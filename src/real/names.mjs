// The two forms of a full path of Windows. The page and the core on another machine know them too, so the form of the
// path decides, and not the system of this program. The page has the same rules in links/names.js.
const WINDOWS = /^(?:[a-z]:(?=[\\/]|$)|\\\\)/i;

/** The form for the page: C:/shop/a.md. */
export const plain = path => WINDOWS.test(path) ? path.replaceAll('\\','/').replace(/^[a-z]/,disk => disk.toUpperCase()) : path;
/** The form for the agents and for programs: C:\shop\a.md. */
export const shown = path => WINDOWS.test(path) ? path.replaceAll('/','\\') : path;
/** The path with the home in place of ~. */
export const withHome = (path, home) => plain(path.replace(/^~(?=$|[\\/])/,() => home));
