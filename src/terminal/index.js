// A terminal of the user in the side panel, next to the work of the agent. It imitates a shell with ready answers.
// Each choice in a new tab opens another one.
const {answer,complete,folder} = require('terminal/commands');

module.exports = function startTerminals({files,panels,clock,feedback,reviewThread,Pop,composerIcon,snapshots}) {
  const styles = document.createElement('style');
  styles.textContent = require('terminal/styles');
  document.head.append(styles);
  const terminals = [];
  let serial = 0;

  function openTerminal() {
    const root = document.createElement('section'),view = document.createElement('div'),label = 'Terminal' + (++serial > 1 ? ' ' + serial : '');
    root.id = 'docTerminal' + serial;
    root.className = 'review-frame';
    root.setAttribute('aria-label',label);
    root.innerHTML = `<div class="review-head"><div class="review-bar">
      <button class="review-count" aria-expanded="false" title="Annotations">${composerIcon('prompt')}<span></span></button>
    </div></div>
    <div class="review-list" hidden aria-label="Annotations"></div>
    <div class="review-stage"></div>`;
    view.className = 'terminal';
    view.innerHTML = `<div role="log"></div><div class="terminal-prompt"><span><span class="t-path">${folder}</span>
      <span class="t-branch">retry-payments</span> $</span><input aria-label="Command" autocomplete="off" autocapitalize="off" spellcheck="false"></div>`;
    const stage = root.querySelector('.review-stage'),counter = root.querySelector('.review-count'),doc = {name:label,page:view};
    stage.append(view);
    const openPanel = () => {
      if (!root.isConnected) document.getElementById('documents').append(root);
      panels.openReview(root,'',label);
    };
    const notes = require('document-review/notes')({root,stage,counter,list:root.querySelector('.review-list'),feedback,reviewThread,panels,Pop,
      repaint:() => drawing.refresh(),
      prepare(note) {
        if (panels.currentPane() !== root.id) openPanel();
        drawing.reach(note);
        if (!note.strokes) return true;
        note.target.scrollIntoView({block:'nearest'});
        return false;
      },
      bring:({target}) => target.scrollIntoView({block:'nearest'})});
    const drawing = snapshots.create({root,current:() => doc,before:counter,notes:() => notes});
    terminals.push(notes);
    const log = view.firstElementChild,prompt = view.lastElementChild,input = prompt.querySelector('input');
    const past = [];
    let at = 0,running;

    const atEnd = () => view.scrollHeight - view.scrollTop - view.clientHeight < 24;
    function print(entry) {
      const follow = atEnd(),line = document.createElement('pre');
      line.textContent = entry.text ?? entry;
      if (entry.tone) line.className = 't-' + entry.tone;
      log.append(line);
      if (follow) view.scrollTop = view.scrollHeight;
    }
    function echo(text) {
      const line = document.createElement('div'),typed = document.createElement('bdi');
      line.className = 'terminal-prompt';
      typed.textContent = text;
      line.append(prompt.firstElementChild.cloneNode(true),typed);
      log.append(line);
      view.scrollTop = view.scrollHeight;
    }
    // The input stays in the page while a command runs, so that it still gets Ctrl+C.
    function busy(value) {
      running = value;
      prompt.firstElementChild.hidden = !!value;
      input.setAttribute('aria-label',value ? 'Input of the running command' : 'Command');
      if (!value && view.contains(document.activeElement)) view.scrollTop = view.scrollHeight;
    }
    function run(text) {
      echo(text);
      if (!text.trim()) return;
      past.push(text);
      at = past.length;
      if (text.trim() === 'clear') return log.replaceChildren();
      const {lines,running:stays} = answer(text,files);
      let index = 0;
      const next = () => {
        while (index < lines.length && !lines[index].wait) print(lines[index++]);
        if (index === lines.length) return busy(stays && {});
        busy({job:clock.after(() => {
          if (!view.isConnected) return;
          print({...lines[index++]});
          next();
        },lines[index].wait)});
      };
      next();
    }
    function interrupt() {
      if (running) clock.cancel(running.job);
      if (running) print('^C');
      else echo(input.value + '^C');
      busy();
      input.value = '';
    }
    input.onkeydown = event => {
      const plain = !event.ctrlKey && !event.altKey && !event.metaKey;
      if (event.ctrlKey && event.key.toLowerCase() === 'c' && getSelection().isCollapsed && input.selectionStart === input.selectionEnd) interrupt();
      else if (event.ctrlKey && event.key.toLowerCase() === 'l') log.replaceChildren();
      else if (!plain || event.isComposing) return;
      else if (event.key === 'Enter') {
        const text = input.value;
        input.value = '';
        // A running command gets the line. This one does not read it.
        running ? print(text) : run(text);
      } else if (event.key === 'Tab' && !event.shiftKey && input.value && !running) input.value = complete(input.value,files);
      else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        at = Math.max(0,Math.min(past.length,at + (event.key === 'ArrowUp' ? -1 : 1)));
        input.value = past[at] ?? '';
      } else return;
      event.preventDefault();
      event.stopPropagation();
    };
    // A press writes into the prompt, as in a real terminal. A selection stays for the copy.
    view.onclick = event => {if (getSelection().isCollapsed && !event.target.closest('.snapshot')) input.focus({preventScroll:true})};
    openPanel();
    drawing.show();
    notes.refresh();
    input.focus({preventScroll:true});
  }
  panels.offer({name:'Terminal',icon:'terminal',open:openTerminal});
  const holder = mark => terminals.find(notes => notes.has(mark));
  return {
    has:mark => !!holder(mark),
    reveal:mark => holder(mark).reveal(mark),
    sync() {for (const notes of terminals) notes.sync()},
    picture() {}
  };
};
