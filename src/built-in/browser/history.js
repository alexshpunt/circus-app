// The visits of the user in the database of the extension, for all chats and windows. A visit is one opened page.
const {DAY,HALF,AT_START,rank,complete,splitTyped,wordsOf,siteOf,searchText,cleanTitle} = require('./suggest');
const {withoutSecrets} = require('./secrets');
const {readableUrl} = require('./address');
const {SCHEMA:BOOKMARKS,hasWords,matching,createBookmarks} = require('./bookmarks');
/** Chrome keeps its history for the same time. */
const KEPT = 90 * DAY;
const CANDIDATES = 200;

// The number of visits and the last one of each page follow the visits. A page without visits goes.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS pages (id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE, title TEXT NOT NULL, site TEXT NOT NULL,
    text TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0)`,
  'CREATE INDEX IF NOT EXISTS pages_site ON pages (site)',
  'CREATE TABLE IF NOT EXISTS visits (id INTEGER PRIMARY KEY, page INTEGER NOT NULL, time INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS visits_time ON visits (time, id)',
  'CREATE INDEX IF NOT EXISTS visits_page ON visits (page, time)',
  `CREATE TRIGGER IF NOT EXISTS visit_added AFTER INSERT ON visits BEGIN
    UPDATE pages SET count = count + 1, last = max(last, new.time) WHERE id = new.page; END`,
  `CREATE TRIGGER IF NOT EXISTS visit_removed AFTER DELETE ON visits BEGIN
    UPDATE pages SET count = count - 1, last = coalesce((SELECT max(time) FROM visits WHERE page = old.page), 0) WHERE id = old.page;
    DELETE FROM pages WHERE id = old.page AND count = 0; END`
].map(sql => ({sql}));

/** database: circus.database. now: the clock. */
module.exports = function createHistory(database, now = Date.now) {
  let ready;
  const expire = () => ({sql:'DELETE FROM visits WHERE time < ?',values:[now() - KEPT]});
  async function run(...statements) {
    ready ??= database.run([...SCHEMA,...BOOKMARKS,expire()]);
    try {
      await ready;
    } catch (error) {
      // The next call tries again.
      ready = undefined;
      throw error;
    }
    return database.run(statements);
  }
  const describe = (address, given) => {
    const url = withoutSecrets(address),title = cleanTitle(url,given);
    return {url,title,text:searchText(readableUrl(url),title)};
  };

  return {
    bookmarks:createBookmarks(run),
    async record(address, title) {
      const {url,title:name,text} = describe(address,title);
      await run(expire(),
        {sql:'INSERT INTO pages (url, title, site, text) VALUES (?, ?, ?, ?) ON CONFLICT (url) DO UPDATE SET title = excluded.title, text = excluded.text',
          values:[url,name,siteOf(url),text]},
        {sql:'INSERT INTO visits (page, time) SELECT id, ? FROM pages WHERE url = ?',values:[now(),url]});
    },
    /** A page often gets its title after it loaded. */
    async rename(address, title) {
      const {url,title:name,text} = describe(address,title);
      await run({sql:'UPDATE pages SET title = ?, text = ? WHERE url = ?',values:[name,text,url]});
    },
    /** Returns {pages: [{url, title, isSaved, page}], completed: {text, url} or null}. isSaved: a bookmark, and page is its address here. */
    async suggest(text) {
      const words = wordsOf(text),{rest} = splitTyped(text.toLowerCase());
      if (!words.length) return {pages:[],completed:null};
      const [pages,sites,saved] = await run(
        {sql:`SELECT url, title, site, count, last FROM pages WHERE ${hasWords('pages',words)}
          ORDER BY count / (1.0 + max(0, ? - last) / ${HALF}.0) * (CASE WHEN substr(site, 1, ?) = ? THEN ${AT_START} ELSE 1 END) DESC LIMIT ${CANDIDATES}`,
          values:[...words,now(),rest.length || 1,rest]},
        {sql:'SELECT site, url, sum(count) AS count, max(count) FROM pages WHERE site >= ? AND site < ? GROUP BY site ORDER BY sum(count) DESC LIMIT 5',
          values:[rest,rest + '\uffff']},
        matching(words));
      return {pages:rank(pages,saved,text,now()),completed:complete(sites,text)};
    },
    /** Removes a page with all its visits. */
    async remove(url) {
      await run({sql:'DELETE FROM visits WHERE page = (SELECT id FROM pages WHERE url = ?)',values:[url]});
    },
    async removeVisit(id) {
      await run({sql:'DELETE FROM visits WHERE id = ?',values:[id]});
    },
    async clear() {
      // The pages go first, so the trigger of each visit has nothing to count.
      await run({sql:'DELETE FROM pages'},{sql:'DELETE FROM visits'});
    },
    /** Returns visits [{id, time, url, title}], the newest first. after: the last visit of the part before. */
    async list({search = '',after,limit}) {
      const words = wordsOf(search);
      const [visits] = await run({
        sql:`SELECT visits.id, time, url, title FROM visits JOIN pages ON pages.id = visits.page
          WHERE time >= ? AND (time, visits.id) < (?, ?) AND ${hasWords('pages',words)} ORDER BY time DESC, visits.id DESC LIMIT ?`,
        values:[now() - KEPT,after?.time ?? Number.MAX_SAFE_INTEGER,after?.id ?? 0,...words,limit]});
      return visits;
    }
  };
};
