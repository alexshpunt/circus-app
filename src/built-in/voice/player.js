// The player of what Circus says aloud, as a panel at the top of each chat: the text that the user reads aloud, or the
// spoken message of an agent. It is there while something has the turn, also in another chat than the one of the text.
const {SPEEDS,speedName} = require('./speeds');

// The arrows go this far.
const JUMP = 5;
const clockOf = seconds => `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}`;

/** Returns {meet(speaker)}: it comes from the half in the window. */
module.exports = function addPlayer(circus) {
  const {kit} = circus;
  let speaker;
  const panel = document.createElement('div');
  panel.className = 'field-row player';
  panel.hidden = true;
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label','Read aloud');
  panel.innerHTML = `<div class="player-head">
      <span class="player-icon">${kit.textIcon('read-aloud')}</span>
      <button type="button" class="player-title" title="Show in the chat"></button>
      <button type="button" class="icon-button" data-run="toggle"></button>
      <button type="button" class="minibtn player-speed" data-run="speed" title="Speed" aria-haspopup="menu"></button>
      <button type="button" class="icon-button" data-run="close" title="Stop and close" aria-label="Stop and close">${kit.cross}</button>
    </div>
    <div class="player-track"><span data-time></span><input class="slider" type="range" min="0" step="0.1" aria-label="Time"><span data-duration></span></div>`;
  const find = selector => panel.querySelector(selector);
  const title = find('.player-title'),toggle = find('[data-run=toggle]'),speed = find('[data-run=speed]'),slider = find('input');
  const failed = what => error => kit.toast(`${what}: ${error.message}`);

  /** The chat keeps what the user reads in its place when the panel comes or goes. */
  function setHidden(isHidden) {
    if (panel.hidden === isHidden) return;
    const main = panel.closest('#main'),area = main?.querySelector(':scope > #chat');
    const roomOf = () => area ? parseFloat(getComputedStyle(area).paddingTop) : 0;
    const before = roomOf();
    panel.hidden = isHidden;
    main?.classList.toggle('has-player',!isHidden);
    const added = roomOf() - before;
    if (added) area.scrollTop += added;
  }
  function paint() {
    const playback = speaker?.playback();
    setHidden(!playback);
    if (!playback) return;
    const {text,isPaused,time,duration,speed:rate} = playback;
    // No state: each message of a voice has words, this is only a guard.
    const words = text?.replace(/\s+/g,' ').trim().slice(0,200) || 'Spoken message';
    if (title.textContent !== words) title.textContent = words;
    const action = isPaused ? 'Play' : 'Pause';
    if (toggle.title !== action) {
      toggle.title = action;
      toggle.setAttribute('aria-label',action);
      toggle.innerHTML = kit.textIcon(action.toLowerCase());
    }
    speed.textContent = speedName(rate);
    const isWhole = duration !== undefined;
    slider.disabled = !isWhole;
    slider.max = isWhole ? duration : 1;
    slider.value = isWhole ? time : 0;
    slider.style.setProperty('--at',`${isWhole ? time/duration*100 : 0}%`);
    slider.setAttribute('aria-valuetext',clockOf(time));
    find('[data-time]').textContent = clockOf(time);
    find('[data-duration]').textContent = isWhole ? clockOf(duration) : '…';
    find('[data-duration]').title = isWhole ? '' : 'The rest of the sound is not there yet';
  }
  title.onclick = () => speaker.goTo().catch(failed('The chat did not open'));
  toggle.onclick = () => speaker.toggle();
  find('[data-run=close]').onclick = () => speaker.close();
  speed.onclick = () => {
    const current = speaker.playback()?.speed;
    kit.menu({anchor:speed,align:'right',width:120,items:SPEEDS.map(rate => ({name:speedName(rate),current:rate === current,rate})),
      onPick:({rate}) => speaker.setSpeed(rate).catch(failed('The speed did not change'))});
  };
  slider.oninput = () => speaker.seek(Number(slider.value));
  slider.onkeydown = event => {
    const step = {ArrowLeft:-JUMP,ArrowDown:-JUMP,ArrowRight:JUMP,ArrowUp:JUMP}[event.key];
    if (!step) return;
    event.preventDefault();
    speaker.seek(Math.max(0,speaker.playback().time + step));
  };
  circus.addView('top-of-chat',box => box.append(panel));

  return {
    meet(given) {
      speaker = given;
      const stopWatching = speaker.watch(paint);
      paint();
      return () => {
        stopWatching();
        speaker = undefined;
        paint();
      };
    }
  };
};
