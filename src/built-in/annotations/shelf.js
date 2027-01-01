// The list of comments over a message field: how many there are, and each one with its words. It starts folded.

/**
 * marks(): the comments to show. jump(mark): goes to a comment. status(): the HTML next to the number, by default nothing.
 * Returns {element, update()}.
 */
module.exports = function createShelf({composerIcon,chevron,marks,jump,remove,status = () => ''}) {
  const {voice} = require('./core');
  const element = document.createElement('section');
  element.className = 'annotations';
  element.setAttribute('aria-label','Annotations for agent');
  let expanded = false;

  function drawRow(mark) {
    const row = document.createElement('div');
    row.className = 'feedback-item';
    row.innerHTML = `<button class="jump-note" title="Go to annotation"><span></span><bdi></bdi><bdi></bdi></button>
      <button class="remove-note" title="Remove annotation" aria-label="Remove annotation">${composerIcon('close')}</button>`;
    const [go,away] = row.querySelectorAll('button'),[sign,quote,comment] = go.children;
    if (mark.reaction) {
      sign.className = 'ui-emoji';
      sign.textContent = mark.reaction;
    }
    else sign.innerHTML = composerIcon('comment');
    quote.textContent = `“${mark.passage || mark.quote}”`;
    const all = mark.attachments ?? [],voices = all.filter(voice.isVoice).length,files = all.length - voices;
    comment.textContent = [mark.comment,voices && (voices === 1 ? 'Voice message' : voices + ' voice messages'),
      files && (files === 1 ? '1 attachment' : files + ' attachments')].filter(Boolean).join(' · ');
    go.onclick = () => jump(mark);
    away.onclick = () => remove(mark);
    return row;
  }
  function update() {
    const list = marks();
    element.hidden = !list.length;
    if (!list.length) {
      expanded = false;
      element.replaceChildren();
      return;
    }
    const top = element.querySelector('.feedback-list')?.scrollTop ?? 0;
    element.innerHTML = `<header><button aria-expanded="${expanded}" data-click="toggle">${composerIcon('comment')}${list.length === 1 ? '1 annotation' : list.length + ' annotations'}${chevron()}</button>
      <div role="status">${status()}</div></header>`;
    if (!expanded) return;
    const rows = document.createElement('div');
    rows.className = 'feedback-list';
    rows.append(...list.map(drawRow));
    element.append(rows);
    rows.scrollTop = top;
  }
  element.addEventListener('click',({target}) => {
    if (!target.closest('[data-click=toggle]')) return;
    expanded = !expanded;
    update();
    element.querySelector('button').focus({preventScroll:true});
  });
  update();
  return {element,update};
};
