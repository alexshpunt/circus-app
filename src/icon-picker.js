// The choice of an icon for a chat or a project: a row of ready icons, and a button that opens all of them in groups.

/** Fits the image into a small square, so that the chat keeps only the icon. */
async function imageIcon(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = 64,width = image.naturalWidth || size,height = image.naturalHeight || size;
    const scale = size / Math.max(width,height);
    const canvas = Object.assign(document.createElement('canvas'),{width:size,height:size});
    canvas.getContext('2d').drawImage(image,(size - width * scale) / 2,(size - height * scale) / 2,width * scale,height * scale);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * quick: the names in the row. groups: {title: [names]} of the panel. draw(name): the picture.
 * own: the label of the choice without an icon, for an agent with its own mark. upload: the user can take an image.
 * choose(icon): the user chose. toggled(open): the panel opened or closed, so the size is another one.
 */
module.exports = function createIconPicker({quick,groups,draw,own,upload,choose,toggled = () => {}}) {
  const element = document.createElement('fieldset');
  element.className = 'icon-picker';
  element.innerHTML = `<legend>Icon</legend>
    <div class="look-choices"><div class="quick-icons"></div><button type="button" class="look-more" title="More icons" aria-label="More icons" aria-expanded="false">${require('more-icon')}</button></div>
    <div class="look-extra" hidden><div class="icon-library"></div>${upload ? `
      <button type="button" class="icon-upload" title="Use an image from this computer">Upload image…</button>
      <input type="file" accept="image/*" aria-label="Icon image" hidden><p role="alert"></p>` : ''}</div>`;
  const find = selector => element.querySelector(selector);
  const row = find('.quick-icons'),more = find('.look-more'),panel = find('.look-extra'),library = find('.icon-library');
  const inputs = () => [...element.querySelectorAll('[type=radio]')];
  let chosen = '';

  function choice(group, icon) {
    const label = !icon ? own : icon.startsWith('data:') ? 'Your image' : icon;
    return `<label title="${label}"><input type="radio" name="${group}" value="${icon}" aria-label="${label}">${draw(icon)}</label>`;
  }
  // An icon from the panel or from the disk takes the last place of the row.
  function fillRow() {
    const icons = [...quick];
    if (chosen && !icons.includes(chosen)) icons[icons.length - 1] = chosen;
    row.innerHTML = [...(own ? [''] : []),...icons].map(icon => choice('icon',icon)).join('');
  }
  // The inputs stay in place, so the arrow keys can go through a group.
  function show(icon = '') {
    chosen = icon;
    if (![...row.querySelectorAll('input')].some(input => input.value === icon)) fillRow();
    for (const input of inputs()) input.checked = input.value === icon;
  }
  function open(shown) {
    if (panel.hidden !== shown) return;
    // The pictures are many, so they wait for the first look at them.
    if (shown && !library.firstChild) {
      library.innerHTML = Object.entries(groups).map(([title,icons]) =>
        `<div role="group" aria-label="${title}"><p>${title}</p><div class="look-choices">${icons.map(icon => choice('library-icon',icon)).join('')}</div></div>`).join('');
      show(chosen);
    }
    panel.hidden = !shown;
    more.setAttribute('aria-expanded',shown);
    if (upload) find('[role=alert]').textContent = '';
    toggled(shown);
    const current = shown && library.querySelector('label:has(:checked)');
    if (current) library.scrollTop = current.offsetTop - (library.clientHeight - current.offsetHeight) / 2;
  }
  async function take(file) {
    const error = find('[role=alert]'),before = chosen;
    error.textContent = '';
    try {
      const icon = await imageIcon(file);
      // The user can close the panel or choose another icon while the image loads.
      if (!element.isConnected || panel.hidden || chosen !== before) return;
      show(icon);
      choose(icon);
    } catch {
      error.textContent = 'Cannot read this image. Choose a PNG, JPEG, WebP or SVG file.';
    }
  }

  element.addEventListener('change',({target}) => {
    if (target.type !== 'radio') return;
    // A ready icon closes the panel that it replaces.
    if (target.name === 'icon') open(false);
    show(target.value);
    choose(target.value);
  });
  // A dialog takes a press on any other button for its answer.
  element.addEventListener('click',event => {if (event.target.closest('button')) event.stopPropagation()});
  more.onclick = () => open(panel.hidden);
  if (upload) {
    const file = find('[type=file]');
    find('.icon-upload').onclick = () => file.click();
    file.onchange = () => {
      const [image] = file.files;
      file.value = '';
      if (image) take(image);
    };
  }
  return {element,show,open};
};

module.exports.css = `
.icon-picker {min-width:0;margin:0;padding:0;border:0}
.icon-picker legend {margin-bottom:4px;padding:0}
.icon-library {position:relative;display:grid;gap:8px;max-height:min(248px,40vh);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--muted) 35%,transparent) transparent}
.icon-library p {margin:0 0 2px;font-size:12px;line-height:16px;color:var(--muted)}
.icon-picker .icon-upload {justify-self:start;height:32px;padding:0 8px;border-radius:6px;color:var(--ink-secondary);cursor:pointer}
.icon-picker .icon-upload:hover {background:var(--hover)}
.icon-picker .icon-upload:focus-visible {outline:2px solid var(--row-focus);outline-offset:-2px}
.icon-picker [role=alert] {margin:0;color:var(--error,#a62626)}
.icon-picker [role=alert]:empty {display:none}
`;
