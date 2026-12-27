// The star in the address field. It saves the open page and is filled on a saved one.
/** current(): {url, title} of the open page, or null. Returns {show(), look(), toggle()}. */
module.exports = function createStar({button,bookmarks,kit,current}) {
  // number: of the last question or change. A late answer to an earlier one does not count.
  let url = '',isSaved = false,number = 0;
  function draw() {
    const name = isSaved ? 'Remove the bookmark' : 'Bookmark this page';
    button.hidden = !url;
    button.title = name + ' (Ctrl+D)';
    button.setAttribute('aria-label',name);
    button.setAttribute('aria-pressed',String(isSaved));
    button.innerHTML = isSaved ? kit.icon('star') : kit.textIcon('star');
  }
  /** Asks again whether the page is saved. */
  async function look() {
    if (!url) return;
    const own = ++number;
    try {
      const answer = await bookmarks.has(url);
      if (own !== number) return;
      isSaved = answer;
      draw();
    } catch (error) {
      console.error('The bookmarks do not answer:',error);
    }
  }
  /** Follows the open page. */
  function show() {
    const next = current()?.url ?? '';
    if (next === url) return;
    url = next;
    isSaved = false;
    number++;
    draw();
    look();
  }
  async function toggle() {
    const page = current();
    if (!page) return;
    const was = isSaved,own = ++number;
    isSaved = !was;
    draw();
    try {
      await (was ? bookmarks.remove(page.url) : bookmarks.add(page));
    } catch (error) {
      kit.toast(`The bookmark was not ${was ? 'removed' : 'saved'}: ${error.message}`);
      if (own !== number) return;
      isSaved = was;
      draw();
    }
  }
  button.onclick = toggle;
  draw();
  return {show,look,toggle};
};
