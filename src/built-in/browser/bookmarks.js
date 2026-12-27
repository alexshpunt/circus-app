// The pages that the user saved, in the database of the history. They stay until the user removes them.
const {withoutSecrets} = require('./secrets');
const {readableUrl,pageName} = require('./address');
const {wordsOf,siteOf,searchText,cleanTitle} = require('./suggest');

// page: the address of the same page in the history, which keeps no anchor and no secret.
const SCHEMA = [{sql:`CREATE TABLE IF NOT EXISTS bookmarks (id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL, site TEXT NOT NULL, text TEXT NOT NULL, page TEXT NOT NULL)`}];
/** The condition that a row of the table has all the words, one value for each. */
const hasWords = (table, words) => words.map(() => `instr(${table}.text, ?) > 0`).join(' AND ') || '1';
/** The bookmarks with all the words, and how often each page was visited. The most visited ones come first, so that the limit keeps them. */
const matching = words => ({sql:`SELECT bookmarks.url, bookmarks.title, bookmarks.site, page, coalesce(count, 0) AS count, coalesce(last, 0) AS last
  FROM bookmarks LEFT JOIN pages ON pages.url = page WHERE ${hasWords('bookmarks',words)} ORDER BY coalesce(count, 0) DESC, bookmarks.id DESC LIMIT 200`,values:words});

/** run: runs statements in the database, see history.js. */
function createBookmarks(run) {
  return {
    /** Keeps the exact address: a cut one may not open. */
    async add({url,title:given}) {
      const title = cleanTitle(url,given),page = withoutSecrets(pageName(url));
      await run({sql:'INSERT OR IGNORE INTO bookmarks (url, title, site, text, page) VALUES (?, ?, ?, ?, ?)',
        values:[url,title,siteOf(url),searchText(readableUrl(url),title),page]});
    },
    async remove(url) {
      await run({sql:'DELETE FROM bookmarks WHERE url = ?',values:[url]});
    },
    async has(url) {
      const [rows] = await run({sql:'SELECT 1 FROM bookmarks WHERE url = ?',values:[url]});
      return rows.length > 0;
    },
    /** Returns [{id, url, title}], the newest first. after: the last one of the part before. */
    async list({search = '',after,limit}) {
      const words = wordsOf(search);
      const [rows] = await run({sql:`SELECT id, url, title FROM bookmarks WHERE id < ? AND ${hasWords('bookmarks',words)} ORDER BY id DESC LIMIT ?`,
        values:[after?.id ?? Number.MAX_SAFE_INTEGER,...words,limit]});
      return rows;
    }
  };
}
module.exports = {SCHEMA,hasWords,matching,createBookmarks};
