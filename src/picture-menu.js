// The menu of the right button on a picture: in the preview, in a message, in an attachment and in a document.
const atPointer = require('at-pointer');
const PLACES = '#imageViewer,.bubble,.reply-embed,#rich,.attachments,.picture-frame,.review-page';

function pictureAt(target) {
  if (!target.closest?.(PLACES) || target.closest('.snapshot,button.picture-pin')) return null;
  const picture = target.closest('img') || target.closest('.picture-frame')?.querySelector('img,canvas');
  return picture?.localName === 'canvas' || picture?.naturalWidth ? picture : null;
}
// The clipboard takes only PNG.
function pngOf(picture) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas,{width:picture.naturalWidth || picture.width,height:picture.naturalHeight || picture.height});
  canvas.getContext('2d').drawImage(picture,0,0,canvas.width,canvas.height);
  return new Promise((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The picture is empty.')),'image/png'));
}
/** It fails when the clipboard is not available. */
const copyPicture = picture => navigator.clipboard.write([new ClipboardItem({'image/png':pngOf(picture)})]);
function save(picture,name) {
  const link = document.createElement('a');
  link.href = picture.src || picture.toDataURL('image/png');
  link.download = name;
  link.click();
}

module.exports = ({clock}) => {
  const menu = document.createElement('div');
  menu.className = 'pop row-menu picture-menu';
  menu.hidden = true;
  menu.setAttribute('role','menu');
  menu.setAttribute('aria-label','Picture');
  menu.innerHTML = '<button type="button" class="pop-row" role="menuitem" data-id="copy">Copy</button><button type="button" class="pop-row" role="menuitem" data-id="save">Save</button>';
  const [copyButton,saveButton] = menu.children;
  let picture, before, closing;
  function hide() {
    if (menu.hidden) return;
    menu.hidden = true;
    clock.cancel(closing);
    if (menu.contains(document.activeElement)) before?.focus?.({preventScroll:true});
  }
  function show(target,x,y) {
    clock.cancel(closing);
    if (menu.hidden) before = document.activeElement;
    picture = target;
    copyButton.textContent = 'Copy';
    // Nothing outside an open dialog can be pressed.
    (target.closest('dialog') || document.body).append(menu);
    menu.hidden = false;
    atPointer(menu,{x,y});
    copyButton.focus({preventScroll:true});
  }
  copyButton.onclick = async () => {
    try {
      await copyPicture(picture);
      copyButton.textContent = 'Copied';
    } catch {
      copyButton.textContent = 'Copy is blocked here';
    }
    closing = clock.after(hide,900);
  };
  saveButton.onclick = () => {
    const name = picture.alt || picture.getAttribute('aria-label') || 'Picture';
    hide();
    save(picture,/\.\w{2,5}$/.test(name) && picture.localName === 'img' ? name : name + '.png');
  };
  document.addEventListener('contextmenu',event => {
    const target = pictureAt(event.target);
    if (!target) return hide();
    event.preventDefault();
    event.stopPropagation();
    show(target,event.clientX,event.clientY);
  },true);
  // A press outside only closes the menu. It does not close the preview below it.
  document.addEventListener('pointerdown',event => {
    if (menu.hidden || menu.contains(event.target)) return;
    hide();
    if (event.button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const swallow = click => {click.preventDefault();click.stopImmediatePropagation()};
    window.addEventListener('click',swallow,{capture:true,once:true});
    window.addEventListener('pointerdown',() => window.removeEventListener('click',swallow,true),{capture:true,once:true});
  },true);
  window.addEventListener('blur',hide);
  window.addEventListener('resize',hide);
  menu.onclick = event => event.stopPropagation();
  menu.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Escape') hide();
    else if (['ArrowDown','ArrowUp'].includes(event.key)) (document.activeElement === copyButton ? saveButton : copyButton).focus();
    else return;
    event.preventDefault();
  };
};
module.exports.copyPicture = copyPicture;
