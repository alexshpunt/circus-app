// The large preview of a picture of the chat and of a file in a draft, with the others next to it.
// `follow` lets another module lay its own view over the picture (editor/large-picture.js).
const {cross} = require('cross');
const openModal = require('modal');
const {isPhone} = require('phone/index');
const {viewOf} = require('editor/file-tile');
const arrow = (path,name) => require('themes/glyphs').withGlyph(`<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`,name);

/** opening(): runs before the preview covers the page. */
module.exports = function createImageViewer({opening}) {
  const element = document.createElement('dialog');
  element.id = 'imageViewer';
  element.className = 'whole';
  element.setAttribute('aria-label','Preview');
  element.innerHTML = `<header><span></span><small></small><button class="close-preview" aria-label="Close preview" title="Close (Esc)">${cross}</button></header>
    <div class="photo-stage"><img alt=""></div>
    <button class="prev" title="Previous (←)" aria-label="Previous image">${arrow('m15 5-7 7 7 7','back')}</button>
    <button class="next" title="Next (→)" aria-label="Next image">${arrow('m9 5 7 7-7 7','right')}</button>`;
  document.body.append(element);
  const find = selector => element.querySelector(selector);
  const photo = find('img'),stage = photo.parentElement,name = find('header span'),count = find('small'),close = find('.close-preview');
  const followers = [];
  // A film and a text have gestures of their own.
  const fingers = isPhone && require('phone/pinch')({box:stage,part:() => file ? undefined : photo,
    turn:step => gallery.length > 1 && change(step),leave:() => element.close()});
  let gallery = [],index = 0,file;

  function drop() {
    file?.close();
    file?.element.remove();
    file = null;
  }
  function change(delta) {
    index = (index + delta + gallery.length) % gallery.length;
    const picture = gallery[index];
    stage.classList.remove('zoomed');
    if (fingers) fingers.reset();
    drop();
    file = picture.draw?.();
    photo.hidden = !!file;
    if (file) {
      photo.removeAttribute('src');
      stage.append(file.element);
    } else photo.src = picture.url;
    name.textContent = photo.alt = picture.name;
    count.textContent = gallery.length > 1 ? `${index + 1} / ${gallery.length}` : '';
    for (const button of element.querySelectorAll('.prev,.next')) button.hidden = gallery.length < 2;
    for (const follower of followers) follower(picture);
  }
  /** pictures: [{url, name, canComment}], and for another file {name, draw()}, see file-sight.js. */
  function show(pictures,at = 0) {
    gallery = pictures;
    index = at;
    opening();
    if (!element.open) openModal(element);
    change(0);
    // The keys belong to the film or to the text.
    file?.element.focus({preventScroll:true});
  }

  close.onclick = () => element.close();
  find('.prev').onclick = () => change(-1);
  find('.next').onclick = () => change(1);
  element.onkeydown = event => {
    event.stopPropagation();
    // A view over the picture has its own use for the arrows.
    if (!['ArrowRight','ArrowLeft'].includes(event.key) || event.defaultPrevented || event.target.closest('.review-frame,video')) return;
    event.preventDefault();
    change(event.key === 'ArrowRight' ? 1 : -1);
  };
  element.onclick = event => {
    if (event.target === photo) {
      if (isPhone) return;
      const x = event.offsetX / photo.width,y = event.offsetY / photo.height;
      stage.classList.toggle('zoomed');
      stage.scrollLeft = photo.width * x - stage.clientWidth / 2;
      stage.scrollTop = photo.height * y - stage.clientHeight / 2;
    } else if (event.target === element || event.target === stage) element.close();
  };
  element.onclose = () => {
    gallery = [];
    drop();
    photo.removeAttribute('src');
    for (const follower of followers) follower(null);
  };

  return {
    element,stage,close,show,
    /** follower(picture): another picture came, or null when the preview closed. */
    follow:follower => followers.push(follower),
    /** Shows a picture or the tile of a file, with the others of its message, draft or comment. */
    open(target) {
      const group = target.closest('.attachments,#rich,.bubble,.reply') ?? target.closest('.reply-embed'),shown = [...group.querySelectorAll(target.closest('.reply-embed') ? '.reply-embed:not([data-frame=none]) img[src]:not(.review-stage *,.site-picture)' : 'img[src]:not(.file-tile *),button.file-tile')];
      // A picture that belongs to a comment has no comments itself.
      const canComment = !target.closest('.feedback-popup');
      show(shown.map(each => viewOf(each) ?? {url:each.src,name:each.alt,canComment}),shown.indexOf(target));
    }
  };
};
