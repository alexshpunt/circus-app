// The window of a comment: the tools, what was said before, the field with its files and the buttons. The chat, the views of
// the side panel and the tabs of extensions all open this one. Who opens it says what a press does and where the window stands.
const selectionTools = require('./toolbar');

const inFront = {preventScroll:true};

/**
 * The place above or below the words, in the middle of their first line. `rects` are the lines of the words and `frame` is
 * the view that the window stays in, both in pixels of the screen. `kept` is the side from before.
 * The window leaves it only when it grows over the words there and has room on the other side.
 */
function besideWords(box,{rects,frame,zoom = 1,kept}) {
  const [first] = rects,width = box.offsetWidth,height = box.offsetHeight,high = frame.height / zoom;
  const start = (first.top - frame.top) / zoom,end = (rects.at(-1).bottom - frame.top) / zoom;
  const above = start - height - 7,below = end + 7,bottom = high - height - 6;
  const fits = {above:above >= 6,below:below <= bottom},other = {above:'below',below:'above'}[kept];
  const side = kept && (fits[kept] || !fits[other]) ? kept : fits.above || !fits.below && start > high - end ? 'above' : 'below';
  const clamp = (value,most) => Math.max(6,Math.min(value,most));
  const left = clamp((first.left + first.width / 2 - frame.left) / zoom - width / 2,frame.width / zoom - width - 6);
  return {
    side,
    left:clamp(frame.left / zoom + left,innerWidth / zoom - width - 6),
    top:clamp(frame.top / zoom + clamp(side === 'above' ? above : below,bottom),innerHeight / zoom - height - 6)
  };
}

/**
 * parent: the element that holds the window. label, placeholder: the words of the field. buttons: [{id,label,title,main}].
 * comment(): the comment in the window, with `reaction` and `attachments`. isBusy(): the tools do nothing now.
 * canPoint(): the user talks with the agent, so a mark goes at once and the finger has the place of the microphone.
 * place({box,expanded,kept}): {left,top,side}, or nothing if there is no place now.
 * fill(): puts the comment into the large window. press(id): a reaction or a button. submit(ctrl): Enter in the field.
 * typed(text): the user changed the field. filesChanged(): the user changed the files of the comment.
 * leave(): the user of a phone put the window away. What they wrote stays.
 * words(): the selected text, for the buttons of other extensions. Without one they are not there.
 */
module.exports = function createWindow({parent,label,placeholder,buttons,quotes = true,draftEditor,composerIcon,
  comment,isBusy = () => false,canPoint,words = () => '',place,fill,press,submit,typed,filesChanged,leave}) {
  const {isPhone,sheet} = require('./core').phone;
  const box = document.createElement('div');
  box.className = 'format-menu feedback-popup';
  box.hidden = true;
  // In the top layer, so that the user can drag it out of the panel.
  box.popover = 'manual';
  // Without the field the window itself takes the keys.
  box.tabIndex = -1;
  box.innerHTML = `<div class="comment-tools"></div>
    <div class="comment-edit">
      <div class="thread-body" aria-live="polite"></div>
      <div class="thread-status" role="status"></div>
      <textarea rows="2" aria-label="${label}" placeholder="${placeholder}"></textarea>
      <div class="edit-actions">${buttons.map(({id,label:name = '',title = '',main}) =>
        `<button class="${main ? 'mainbtn' : 'minibtn'}" data-act="${id}" title="${title}">${name}</button>`).join('')}</div>
    </div>`;
  const find = selector => box.querySelector(selector);
  const tools = find('.comment-tools'),edit = find('.comment-edit'),input = find('textarea'),actions = find('.edit-actions');
  const body = find('.thread-body'),status = find('.thread-status');
  // The field is in the page only while the user can write.
  edit.remove();
  // writes: the user asked for the field. Next to a recording it is only there then, or with a text.
  let expanded = false,picker = false,writes = false,side,extras = [];
  const reactions = require('./reaction-list')(box,() => {picker = false});
  const frame = require('./popup-frame')(box,() => position(true));
  const attachments = require('./comment-attachments')(box,{draftEditor,target:comment,changed() {
    filesChanged();
    position(true);
  }});
  const voice = require('./core').createVoiceRow({voice:require('./core').voice,icon:composerIcon,label:'Voice comment',look:'tool',target:comment,changed() {
    if (box.hidden) return;
    paintTools();
    attachments.paint();
    filesChanged();
    position(true);
  }});
  input.after(voice.row);
  // These buttons take the files of the comment away.
  status.addEventListener('click',() => voice.cancel(),true);

  // While the field grows, the window stays on its side of the words, see besideWords().
  function position(keepSide = false) {
    // On a phone the styles give the place: the lower edge.
    if (box.hidden || isPhone) return;
    if (!frame.place()) {
      const at = place({box,expanded,kept:keepSide ? side : undefined});
      if (!at) return;
      side = at.side;
      box.style.left = at.left + 'px';
      box.style.top = at.top + 'px';
    }
    reactions.place();
  }
  const layout = new ResizeObserver(sizes => position(sizes.every(({target}) => target === box)));
  layout.observe(box);
  if (parent !== document.body) layout.observe(parent);

  const focusOn = id => find(`[data-act="${id}"]`).focus(inFront);
  const hasField = () => writes || !!input.value || !voice.isUsed();
  const focus = () => (hasField() ? input : box).focus(inFront);
  function paintField() {
    const isShown = hasField(),{activeElement} = document;
    if (edit.classList.contains('without-field') !== isShown) return;
    edit.classList.toggle('without-field',!isShown);
    if (activeElement === input || activeElement === box) focus();
  }
  function putAway() {
    if (!box.hidden) voice.settle(leave);
  }
  function resize() {
    box.classList.toggle('wide',expanded);
    box.classList.toggle('format-bar',!expanded);
    if (expanded) sheet.open(box,putAway);
    else sheet.close(box);
  }
  function paintTools() {
    extras = words() ? require('./core').selectionActions() : [];
    tools.innerHTML = selectionTools(composerIcon,comment(),expanded,picker,quotes,canPoint() ? 'point' : voice.button(),expanded && hasField(),extras).tools;
    resize();
    // A field that moves in the page loses the caret.
    if (!expanded) edit.remove();
    else if (!edit.parentNode) tools.after(edit);
    paintField();
    position();
  }
  function draw() {
    paintTools();
    if (!expanded) return;
    fill();
    // The text says if there is a field.
    paintTools();
    attachments.paint();
    position();
  }
  /** Opens the field, or goes back to the small menu. The text stays for the next time. */
  function expand(on) {
    expanded = writes = on;
    picker = false;
    if (!on) frame.reset();
    else getSelection().removeAllRanges();
    draw();
    if (!on) focusOn('comment');
    else if (!input.hidden) focus();
  }
  function pick(on) {
    picker = on;
    paintTools();
    if (on) find('.emoji-grid button').focus(inFront);
    else focusOn('more');
  }

  /** Starts a recording, or ends it and leaves it in the comment. */
  function record() {
    if (voice.isRecording()) voice.keep();
    else {
      if (!expanded) expand(true);
      writes = false;
      voice.start();
    }
    focus();
  }
  /** Opens and closes the field next to a recording. Without a recording the window goes back to the small menu. */
  function write() {
    if (!expanded || hasField() && !voice.isRecording()) return expand(!expanded);
    writes = !writes;
    paintTools();
    focus();
  }

  // The words stay selected and the caret stays in the field.
  box.addEventListener('pointerdown',event => {if (event.target.closest('[data-act]')) event.preventDefault()});
  box.addEventListener('click',event => {
    const id = event.target.closest('button')?.dataset.act;
    if (!id || id !== 'close' && (isBusy() || voice.isWorking())) return;
    if (id === 'voice') return record();
    if (id === 'comment') return write();
    if (id === 'more') return pick(!picker);
    if (id.startsWith('tool-')) {
      extras[id.slice(5)].run(words());
      // A comment that the user writes stays.
      if (!expanded) press('close');
      return;
    }
    picker = false;
    if (['save','send','ask'].includes(id)) voice.settle(() => press(id));
    else press(id);
  });
  input.oninput = () => {
    writes = true;
    typed(input.value);
  };

  /** Handles the keys of the window. Returns true if the key is done. */
  function key(event) {
    if (box.hidden) return false;
    if (event.key === 'Escape' && picker) {
      pick(false);
      return true;
    }
    if (event.key === 'Escape' && voice.cancel()) return true;
    if (reactions.key(event) || frame.key(event)) return true;
    if (event.key === 'Tab' || tools.contains(event.target) && ['ArrowLeft','ArrowRight'].includes(event.key)) {
      const items = [...box.querySelectorAll('button,textarea')].filter(item => item.getClientRects().length && !item.disabled);
      const at = items.indexOf(event.target),back = event.shiftKey || event.key === 'ArrowLeft';
      items[at < 0 ? back ? items.length - 1 : 0 : (at + (back ? -1 : 1) + items.length) % items.length]?.focus(inFront);
      return true;
    }
    if (![input,box].includes(event.target) || event.key !== 'Enter' || event.shiftKey || event.isComposing) return false;
    const ctrl = event.ctrlKey || event.metaKey;
    // A phone has no Shift, so Enter makes a new line there.
    if (isPhone && !ctrl) return false;
    if (!isBusy()) voice.settle(() => submit(ctrl));
    return true;
  }

  return {
    box,input,actions,body,status,
    button:id => actions.querySelector(`[data-act="${id}"]`),
    show(large) {
      // A chat has many views with comments. Only the open window is in the page.
      if (!box.isConnected) parent.append(box);
      box.hidden = false;
      if (!box.matches(':popover-open')) box.showPopover();
      expanded = large;
      picker = writes = false;
      frame.reset();
      draw();
    },
    start(mode) {
      if (mode === 'record' && !canPoint() && voice.button() === 'off') record();
      else expand(true);
    },
    hide() {
      sheet.close(box);
      box.hidden = true;
      voice.leave();
      picker = expanded = false;
      edit.remove();
      box.remove();
    },
    /** Only shows a comment that the agent already has. */
    showSent({title,reaction,meaning,text,files}) {
      tools.innerHTML = `<header>${title}${selectionTools(composerIcon,comment()).action('close','Close',composerIcon('close'))}</header><div class="sent-body"></div>`;
      const body = tools.lastChild;
      if (meaning) {
        const label = document.createElement('span');
        if (meaning === reaction) label.className = 'ui-emoji';
        label.textContent = meaning;
        body.append(label,text ? '  ' : '');
      }
      if (text) body.append(text);
      if (files?.length) tools.lastChild.append(attachments.show(files));
      expanded = true;
      resize();
      edit.remove();
      position();
      find('button').focus(inFront);
    },
    remove() {
      layout.disconnect();
      box.remove();
    },
    isExpanded:() => expanded,
    isRecording:voice.isRecording,
    /** A press elsewhere must not close the window now: the user speaks, or waits for the text. */
    holds:() => voice.isRecording() || voice.isWorking(),
    files:attachments.show,
    draw,paintTools,expand,focus,position,key
  };
};
module.exports.besideWords = besideWords;
