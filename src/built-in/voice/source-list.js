// The rows of the models of this computer and of the services, for the pages of the voice messages and of the speech.
const size = megabytes => megabytes < 1000 ? `${megabytes} MB` : `${(megabytes / 1000).toFixed(1)} GB`;

module.exports = function createSourceRows({esc}) {
  /** The action is in the data of the button, with the ID of the source. */
  const button = (action, {id,name}, label, hint) =>
    `<button class="minibtn" data-${action}="${id}" title="${esc(`${hint} ${name}`)}">${label}</button>`;
  const row = (source, buttons, lines, note = '') => `<li class="settings-line" data-source="${esc(source.id)}"><span class="settings-what"><span class="who"><b>${esc(source.name)}</b>${note && ` <small>${note}</small>`}</span>${lines}</span><div>${buttons}</div></li>`;
  return {
    button,row,
    /** model: {id, name, about, megabytes, isReady, loaded}, see core-downloads.ts. */
    drawModel(model) {
      const {isReady,megabytes,loaded,about} = model,isLoading = loaded !== undefined;
      return row(model,
        isLoading ? button('cancel',model,'Cancel','Stop the download of') :
          isReady ? button('remove',model,'Remove','Delete the file of') : button('download',model,'Download','Download'),
        `<small>${esc(about)}</small>${isLoading ? `<progress max="${megabytes}" value="${loaded}" aria-label="Download of ${esc(model.name)}"></progress>` : ''}`,
        isLoading ? `${size(loaded)} of ${size(megabytes)}` : size(megabytes));
    }
  };
};
/** A download draws several times each second. The button under the pointer or with the focus stays the same one. */
module.exports.drawList = (place, next) => {
  if (place.drawnFrom === next) return;
  const focused = place.contains(document.activeElement) && document.activeElement.closest('li');
  const at = focused ? [...place.children].indexOf(focused) : -1;
  const fresh = document.createElement('ul');
  fresh.innerHTML = place.drawnFrom = next;
  for (const [index,item] of [...fresh.children].entries()) {
    const old = place.children[index],bar = old?.querySelector('progress'),now = item.querySelector('progress');
    if (bar && now) {
      bar.value = now.value;
      old.querySelector('small').textContent = item.querySelector('small').textContent;
    } else if (!old) place.append(item);
    // A row with its form stays, with what the user typed.
    else if (!old.querySelector('form') && old.outerHTML !== item.outerHTML) old.replaceWith(item);
  }
  if (at >= 0 && !place.contains(document.activeElement)) place.children[at].querySelector('button').focus();
};
/** The form of a service unfolds in its row, which then stays while the list draws again. */
module.exports.unfold = (row, form) => {
  if (form.parentElement?.parentElement === row) return;
  const more = Object.assign(document.createElement('div'),{className:'settings-more'});
  more.append(form);
  row.append(more);
};
module.exports.fold = (form, home) => {
  const more = form.parentElement;
  if (!more?.classList.contains('settings-more')) return;
  home.append(form);
  more.remove();
};
