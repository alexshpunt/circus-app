// The frame of everything that stands in an answer: a header with the name and the buttons, and the content below it.
// It owns Copy and Expand. A kind (kinds.js) only draws its content and says what Copy gives.
const {chevron} = require('chevron');
const {reveal} = require('reveal');
const {plain,nameOf} = require('links/names');

function create(tag,properties = {},...children) {
  const node = Object.assign(document.createElement(tag),properties);
  node.append(...children);
  return node;
}
function createCopyButton(icon,title,onclick) {
  const button = create('button',{type:'button',className:'icon-button embed-copy',title,innerHTML:icon,onclick});
  button.setAttribute('aria-label',title);
  return button;
}
/** The way to the file. A press and the right button work as on each link to a file (links/files.js). */
function linkTo(path,line) {
  const link = create('a',{className:'embed-name',textContent:nameOf(path)});
  link.setAttribute('href',plain(path).split('/').map(encodeURIComponent).join('/').replaceAll('%3A',':') + (line ? ':' + line : ''));
  return link;
}
function scrollerOf(node) {
  let el = node.parentElement;
  while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  return el;
}

/**
 * icon: the drawing of Copy. give(content): puts a text or a picture into the clipboard and says how it went.
 * openWith: the button of Files that opens a file in another program. changed(work): work changes the height.
 */
module.exports = function createInserts({icon,give,changed}) {
  const updates = new WeakMap(),widths = new ResizeObserver(entries => {
    for (const {target} of entries) if (target.isConnected) updates.get(target)?.();
  });

  /**
   * path, line: the file, or name: words in its place. range: such as "lines 3–9". note: the folder or the words of the agent.
   * file: what `openWith` opens. copies: the tooltip of Copy, and copy() resolves with a text or a picture.
   * view: {element, isCut(), open(isOpen)}. isCut says that the small box hides a part, open shows all of it or not.
   * Returns the parts of the place, the button that stays last, and update() for a content that changed its size.
   */
  return function insert({path,line,name,range,note,file,openWith,copies,copy,view,isOpen = false,onOpen}) {
    const head = create('div',{className:'embed-head review-bar'},path ? linkTo(path,line) : create('span',{className:'embed-name',textContent:name}));
    if (range) head.append(create('span',{className:'embed-range',textContent:range}));
    head.append(create('small',{textContent:note ?? '',title:note ?? ''}));

    const grow = create('button',{type:'button',className:'embed-grow',hidden:true});
    const plate = create('span',{className:'open-with button-plate',hidden:true});
    plate.setAttribute('role','group');
    plate.setAttribute('aria-label','Open in another app');
    const copyButton = createCopyButton(icon,copies,() => give(copy));
    head.append(grow,plate,copyButton);
    if (file && openWith) openWith.button(plate,() => file)();
    // The list of the comments and the drawing tools come next to the bar, as in Files.
    const top = create('div',{className:'embed-top review-head'},head);
    if (!view) return {parts:[top],last:copyButton,update() {}};

    const body = create('div',{className:'embed-body'},view.element);
    const isCut = view.isCut ?? (() => body.scrollHeight > body.clientHeight + 1);
    function update() {
      const box = top.parentElement;
      if (!box) return;
      box.classList.toggle('is-open',isOpen);
      grow.hidden = !isOpen && !isCut();
      grow.innerHTML = (isOpen ? 'Collapse' : 'Expand') + chevron();
      grow.title = isOpen ? 'Back to the small box' : 'Show all of it here';
      grow.setAttribute('aria-expanded',isOpen);
      // The arrow keys scroll what does not fit. A comment gives the focus back to its text.
      body.tabIndex = view.scrolls && !grow.hidden && !isOpen ? 0 : -1;
    }
    grow.onclick = () => {
      const box = top.parentElement,scroller = scrollerOf(box),before = head.getBoundingClientRect().top;
      // An answer that goes on does not push away what the user opens.
      if (!isOpen) reveal(head,head,{hold:true});
      isOpen = !isOpen;
      onOpen(isOpen);
      changed(() => {
        view.open?.(isOpen);
        update();
      });
      // The header stays under the pointer, also when a long content closes far below its start.
      if (scroller) scroller.scrollTop += head.getBoundingClientRect().top - before;
      if (isOpen) reveal(head,box,{hold:true});
    };
    if (isOpen) view.open?.(true);
    updates.set(body,update);
    widths.observe(body);
    return {parts:[top,body],last:copyButton,update};
  };
};
Object.assign(module.exports,{create,createCopyButton,linkTo});
