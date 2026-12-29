// The rows of the models of this computer and of the services, for the pages of the voice messages and of the speech.
const size = megabytes => megabytes < 1000 ? `${megabytes} MB` : `${(megabytes / 1000).toFixed(1)} GB`;

module.exports = function createSourceRows({esc}) {
  /** The action is in the data of the button, with the ID of the source. */
  const button = (action, {id,name}, label, hint) =>
    `<button class="minibtn" data-${action}="${id}" title="${esc(`${hint} ${name}`)}">${label}</button>`;
  const row = (source, buttons, lines, note = '') => `<li><div class="settings-agent"><span class="who">${esc(source.name)}${note && `<small>${note}</small>`}</span>${buttons}</div>${lines}</li>`;
  return {
    button,row,
    /** model: {id, name, about, megabytes, isReady, loaded}, see core-downloads.ts. */
    drawModel(model) {
      const {isReady,megabytes,loaded,about} = model,isLoading = loaded !== undefined;
      return row(model,
        isLoading ? button('cancel',model,'Cancel','Stop the download of') :
          isReady ? button('remove',model,'Remove','Delete the file of') : button('download',model,'Download','Download'),
        `<p>${esc(about)}</p>${isLoading ? `<progress max="${megabytes}" value="${loaded}" aria-label="Download of ${esc(model.name)}"></progress>` : ''}`,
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
    else if (old.outerHTML !== item.outerHTML) old.replaceWith(item);
  }
  if (at >= 0 && !place.contains(document.activeElement)) place.children[at].querySelector('button').focus();
};
