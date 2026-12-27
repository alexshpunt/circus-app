// The bookmarks on an empty tab, in the rows of a new tab.
const SHOWN = 50;
/** box: gets the rows. shownUrl, readableUrl: how the browser shows an address. Returns {draw(), isEmpty()}. */
module.exports = function createBookmarkStart({box,bookmarks,kit,shownUrl,readableUrl,visit,openNew}) {
  let pages = [];
  // The scheme shows only for http.
  const hostOf = url => shownUrl(url).replace(/^http:\/\//,'').split('/')[0];
  const pageOf = ({target}) => pages[[...box.children].indexOf(target.closest('.view-row'))];
  box.onclick = event => {
    const page = pageOf(event);
    if (page) (event.ctrlKey || event.metaKey ? openNew : visit)(page.url);
  };
  // The middle button scrolls by itself without this.
  box.onmousedown = event => {if (event.button === 1) event.preventDefault()};
  box.onauxclick = event => {
    const page = pageOf(event);
    if (page && event.button === 1) openNew(page.url);
  };
  return {
    isEmpty:() => !pages.length,
    async draw() {
      try {
        pages = await bookmarks.list({limit:SHOWN});
      } catch (error) {
        console.error('The bookmarks do not answer:',error);
        return;
      }
      box.innerHTML = pages.map(({url,title}) => kit.row({name:title || readableUrl(url),icon:'star',facts:title && hostOf(url)})).join('');
      for (const [index,row] of [...box.children].entries()) row.title = readableUrl(pages[index].url);
    }
  };
};
