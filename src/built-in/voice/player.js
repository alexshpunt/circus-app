// The player of what Circus says aloud, as a panel at the top of each chat: the text that the user reads aloud, or the
// spoken message of an agent. It is there while something has the turn, also in another chat than the one of the text.
const {SPEEDS} = require('./speeds');

// Back, Forward and the arrows go this far, in seconds. One second of a speech is less than a word.
const JUMP = 5,FAR_JUMP = 15;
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
      <button type="button" class="icon-button player-close" title="Stop and close" aria-label="Stop and close">${kit.cross}</button>
    </div>`;
  const title = panel.querySelector('.player-title');
  const failed = what => error => kit.toast(`${what}: ${error.message}`);

  const moveBy = seconds => {
    const {time,duration} = speaker.playback();
    if (duration !== undefined) speaker.seek(Math.min(duration,Math.max(0,time + seconds)));
  };
  const controls = kit.soundControls({time:clockOf,rates:SPEEDS,jump:JUMP,farJump:FAR_JUMP,run:{
    toggle:() => speaker.toggle(),stop:() => speaker.rewind(),step:moveBy,seek:seconds => speaker.seek(seconds),
    setRate:rate => speaker.setSpeed(rate).catch(failed('The speed did not change')),
    setVolume:volume => speaker.setVolume(volume),mute:() => speaker.mute()
  }});
  panel.append(controls.bar);

  // In a narrow chat the buttons take a second row.
  const makeRoom = () => panel.closest('#main')?.style.setProperty('--player-room',`${panel.offsetHeight + 24}px`);
  new ResizeObserver(() => {if (!panel.hidden) makeRoom()}).observe(panel);

  /** The chat keeps what the user reads in its place when the panel comes or goes. */
  function setHidden(isHidden) {
    if (panel.hidden === isHidden) return;
    const main = panel.closest('#main'),area = main?.querySelector(':scope > #chat');
    const roomOf = () => area ? parseFloat(getComputedStyle(area).paddingTop) : 0;
    // At the end of the chat the browser moves the text itself when the room goes, so the way starts here.
    const before = roomOf(),from = area?.scrollTop;
    panel.hidden = isHidden;
    if (!isHidden) makeRoom();
    main?.classList.toggle('has-player',!isHidden);
    const added = roomOf() - before;
    if (added) area.scrollTop = from + added;
  }
  function paint() {
    const playback = speaker?.playback();
    setHidden(!playback);
    if (!playback) return;
    const {text,isPaused,time,duration,speed:rate,volume} = playback;
    // No state: each message of a voice has words, this is only a guard.
    const words = text?.replace(/\s+/g,' ').trim().slice(0,200) || 'Spoken message';
    if (title.textContent !== words) title.textContent = words;
    controls.show({at:time,end:duration,isPlaying:!isPaused});
    controls.showRate(rate);
    controls.showVolume(volume);
  }
  title.onclick = () => speaker.goTo().catch(failed('The chat did not open'));
  panel.querySelector('.player-close').onclick = () => speaker.close();
  controls.slider.onkeydown = event => {
    const step = {ArrowLeft:-JUMP,ArrowDown:-JUMP,ArrowRight:JUMP,ArrowUp:JUMP}[event.key];
    if (!step) return;
    event.preventDefault();
    moveBy(step);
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
