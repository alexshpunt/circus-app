// The last recordings, over the microphone. A short press records, and a long one or the right button opens the list: nobody finds a
// long press alone, so the title of the button names both.
const LONG_PRESS = 450;
const styles = `
.pop.recording-list{padding:5px 0;font:var(--font-small)}
.recording-list .rows{max-height:min(340px,60vh);overflow-y:auto}
.recording-row{display:flex;align-items:center;gap:4px;padding:3px 7px}
.recording-row+.recording-row{box-shadow:0 -1px var(--line)}
.recording-row .what{flex:1;min-width:0;margin:0 6px;display:grid;gap:1px}
.recording-row .what>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.recording-row :is(.facts,.words.none){color:var(--muted);font-variant-numeric:tabular-nums}
.recording-list .empty{margin:0;padding:8px 13px;color:var(--muted)}
.recording-list .empty.failed{color:var(--err)}
`;
const TIME = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'});
const lengthOf = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2,'0');
const dayOf = time => new Date(time).toDateString();

/**
 * button: the microphone. kept: see kept-recordings.js. icon(name): the drawing of a button. Pop: the menu of the page.
 * actions: {send(one), insert(one), canUse(), canWrite(one)}. canUse(): the message field is free. canWrite(): there is a text, or
 * somebody can make it.
 */
module.exports = function createRecordingList({button,kept,icon,Pop,actions,page = window}) {
  const {document} = page;
  let box,player,playing,timer,wasLong = false;
  if (!kept.canList) return;
  document.head.append(Object.assign(document.createElement('style'),{textContent:styles}));

  function create(tag, props, ...children) {
    const element = Object.assign(document.createElement(tag),props);
    element.append(...children);
    return element;
  }
  function tool(act, name, title, run, disabled = false) {
    const element = create('button',{type:'button',className:'icon-button',innerHTML:icon(name),title,onclick:run,disabled});
    element.setAttribute('aria-label',title);
    element.dataset.act = act;
    return element;
  }
  function showPlaying(element, isOn) {
    const title = isOn ? 'Pause' : 'Listen';
    Object.assign(element,{innerHTML:icon(isOn ? 'pause' : 'play'),title});
    element.setAttribute('aria-label',title);
  }
  function silence() {
    if (!player) return;
    player.pause();
    page.URL.revokeObjectURL(player.src);
    if (playing) showPlaying(playing,false);
    player = playing = null;
  }
  async function listen(one, element) {
    if (playing === element) return silence();
    silence();
    playing = element;
    showPlaying(element,true);
    try {
      const sound = await kept.read(one.name);
      if (playing !== element) return;
      player = new page.Audio(page.URL.createObjectURL(sound));
      player.onended = silence;
      await player.play();
    } catch (error) {
      // A pause before the first sound also ends here.
      if (playing !== element) return;
      playing = null;
      showPlaying(element,false);
      tell(element.closest('.recording-row'),error.message);
    }
  }
  function tell(row, text) {
    const words = row.querySelector('.words');
    words.textContent = text;
    words.classList.add('none');
  }
  async function remove(one, row) {
    if (row.contains(playing)) silence();
    try { await kept.drop(one.name); } catch (error) { return tell(row,error.message); }
    const next = row.nextElementSibling ?? row.previousElementSibling;
    row.remove();
    if (next) next.querySelector('[data-act=drop]').focus();
    else show([]);
    Pop.position();
  }
  function use(act, one) {
    Pop.close(true);
    actions[act](one);
  }
  function rowOf(one) {
    const {time,seconds,about} = one,text = about?.text,isFree = actions.canUse(),canWrite = actions.canWrite(one);
    const day = dayOf(time) === dayOf(Date.now()) ? '' : 'Yesterday ';
    const facts = [day + TIME.format(time),lengthOf(seconds),about?.sent ? 'sent' : 'not sent'].join(' · ');
    const play = tool('listen','play','Listen',() => listen(one,play));
    const row = create('div',{className:'recording-row'},play,
      create('div',{className:'what'},create('span',{className:'words' + (text ? '' : ' none'),textContent:text || 'No text yet',title:text ?? ''}),
        create('span',{className:'facts',textContent:facts})),
      tool('send','send',about?.sent ? 'Send again' : 'Send',() => use('send',one),!isFree),
      tool('insert','as-text',canWrite ? 'Insert as text' : 'Insert as text. First choose who makes the text, in Settings → Voice messages',() => use('insert',one),!isFree || !canWrite));
    row.append(tool('drop','close','Delete this recording (Delete)',() => remove(one,row)));
    row.setAttribute('role','group');
    row.setAttribute('aria-label',text || facts);
    return row;
  }
  function show(list, failure) {
    box.replaceChildren(list.length ? create('div',{className:'rows'},...list.map(rowOf))
      : create('p',{className:'empty' + (failure ? ' failed' : ''),textContent:failure ?? 'No recordings of the last 24 hours.'}));
    (box.querySelector('button') ?? box).focus({preventScroll:true});
  }
  // The arrows go over the buttons as over a table. All other keys keep their meaning, so Tab and Enter work too.
  function move(event) {
    const button = event.target.closest?.('.recording-row button');
    if (!button) return false;
    const row = button.parentElement,buttons = [...row.querySelectorAll('button:enabled')];
    const side = {ArrowLeft:-1,ArrowRight:1}[event.key],other = {ArrowUp:row.previousElementSibling,ArrowDown:row.nextElementSibling}[event.key];
    if (event.key === 'Delete') row.querySelector('[data-act=drop]').click();
    else if (side) buttons.at((buttons.indexOf(button) + side) % buttons.length).focus();
    // Not each row has all of its buttons now. Delete is always there.
    else if (other) (other.querySelector(`[data-act=${button.dataset.act}]:enabled`) ?? other.querySelector('[data-act=drop]')).focus();
    else return event.key.startsWith('Arrow');
    return true;
  }
  async function open() {
    let list = [],failure;
    try { list = await kept.list(); } catch (error) { failure = `The recordings did not open: ${error.message}`; }
    // The message field can have another state by now.
    if (!button.checkVisibility()) return;
    Pop.open({anchor:button,align:'right',onClose:silence,view:{className:'recording-list',width:380,key:move,
      mount(element) {
        box = element;
        box.tabIndex = -1;
        box.setAttribute('role','dialog');
        box.setAttribute('aria-label','Last recordings');
        show(list,failure);
      },
      focus() {(box.querySelector('button') ?? box).focus({preventScroll:true})}}});
    button.setAttribute('aria-expanded','true');
  }
  const isOpen = () => Pop.isOpen() && Pop.anchor === button;

  button.setAttribute('aria-haspopup','dialog');
  button.title += '. Hold it or press the right button for the last recordings';
  button.addEventListener('pointerdown',({button:which}) => {
    clearTimeout(timer);
    wasLong = false;
    if (which || isOpen()) return;
    timer = setTimeout(() => {
      wasLong = true;
      open();
    },LONG_PRESS);
  });
  for (const end of ['pointerup','pointerleave','pointercancel']) button.addEventListener(end,() => clearTimeout(timer));
  // The release after a long press is no press. With the list open a press closes it.
  button.addEventListener('click',event => {
    if (!wasLong && !isOpen()) return;
    if (!wasLong) Pop.close();
    wasLong = false;
    event.stopImmediatePropagation();
  },true);
  button.addEventListener('contextmenu',event => {
    event.preventDefault();
    clearTimeout(timer);
    if (!wasLong) open();
  });
};
