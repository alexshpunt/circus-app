// The row of a recording that belongs to a comment or to a field inside a block, such as the answer to a question. The recording
// is a file of its target. What ends with it, such as Send, first stops the recording.

function ownTarget() {
  const own = {attachments:[]};
  return () => own;
}

/**
 * voice: see voice-note.js. icon(name): the drawing of a button. label: what the user records. target(): the object that gets
 * the recording into its `attachments`. words(text): takes the text of the recording in place of a target, see words-only.js.
 * changed(): the row or the files changed. look: the class of the round buttons.
 * keep: the title of a button that ends the recording. Without it another button does that, such as the one that began it.
 */
module.exports = function createVoiceRow({voice,icon,label,words,target = ownTarget(),changed,look = 'plate',keep:keepTitle}) {
  const row = document.createElement('section');
  row.className = 'sound-row';
  row.hidden = true;
  row.setAttribute('aria-label',label);
  row.innerHTML = `<button type="button" class="${look}" data-voice="drop" title="Discard the recording (Esc)" aria-label="Discard the recording">${icon('close')}</button>
    <div class="take-wave" aria-hidden="true"></div><span class="note" role="status"></span><span class="time"></span>
    <button type="button" class="minibtn" data-voice="again" title="Try again">Try again</button>
    ${keepTitle ? `<button type="button" class="${look}" data-voice="keep" title="${keepTitle}" aria-label="${keepTitle}">${icon('tick')}</button>` : ''}`;
  // {target, recording, src} from the start until the recording is in its target, and with a text until that is there.
  let take = null,phase = '',again,ending;

  function show(next,note = '') {
    phase = row.dataset.phase = next;
    row.hidden = !next;
    row.querySelector('.note').textContent = note;
    const button = row.querySelector('[data-voice=keep]'),isOver = next !== 'recording';
    if (button && !isOver) button.disabled = false;
    changed();
    // A disabled button loses the focus, so changed() moves it first.
    if (button && isOver) button.disabled = true;
  }
  function fail(reason,run) {
    again = run;
    show('failed',reason);
  }
  function start() {
    const own = take = {target:target()};
    own.recording = voice.start({row,left:ready,started:() => show('recording'),failed(reason) {
      take = null;
      fail(reason,start);
    }});
    if (own.recording) return show('recording','Starting…');
    take = null;
    fail('Something else uses the microphone.',start);
  }
  /** Puts the recording into its target. Resolves with false if that failed or the user discarded it. */
  async function finish() {
    const own = take;
    show('working');
    try {
      const src = await own.recording.stop();
      if (take !== own) return false;
      own.src = src;
      own.target.attachments = [...own.target.attachments ?? [],src];
      return true;
    } catch (error) {
      if (take === own) {
        take = null;
        fail(error.message,start);
      }
      return false;
    }
  }
  function giveWords() {
    const own = target(),text = own.attachments.map(voice.words).join(' ');
    own.attachments = [];
    words(text);
  }
  /** Only ends the recording. It stays in its target, or its words go into the field. */
  async function keep() {
    if (phase !== 'recording') return;
    if (words) return settle(giveWords);
    if (!await finish()) return;
    take = null;
    show('');
  }
  /** Ends a recording that runs. Resolves with false when it got lost, so nothing may go without it. */
  async function ready() {
    if (phase === 'recording') ending = keep();
    // A recording without its words waits for another try.
    else if (phase !== 'working') return !words || !take?.src;
    await ending;
    return !phase;
  }
  /** Runs go() when the agent can take all recordings of the target. */
  async function settle(go) {
    if (phase === 'working') return;
    const isUnwritten = () => (target().attachments ?? []).some(voice.needsText);
    if (phase === 'recording') {
      if (!await finish()) return;
    } else if (!isUnwritten()) return go();
    else take = {target:target(),src:take?.src};
    const own = take;
    if (isUnwritten()) {
      show('working','Transcribing…');
      try {
        for (const src of own.target.attachments.filter(voice.needsText)) await voice.makeText(src);
      } catch (error) {
        if (take === own) fail(error.message,() => settle(go));
        return;
      }
      if (take !== own) return;
    }
    take = null;
    show('');
    go();
  }
  /** Discards the recording, also one without a text. Returns false if there is none. */
  function cancel() {
    if (!phase) return false;
    const own = take;
    take = null;
    if (own && !own.src) own.recording?.cancel();
    if (own?.src) {
      own.target.attachments = own.target.attachments.filter(src => src !== own.src);
      voice.discard(own.src);
    }
    show('');
    return true;
  }
  row.addEventListener('click',event => {
    const act = event.target.closest('button')?.dataset.voice;
    if (act === 'keep') ready();
    if (act === 'drop') cancel();
    if (act === 'again') again();
  });
  // The caret stays in the field.
  row.addEventListener('pointerdown',event => {if (event.target.closest('button')) event.preventDefault()});

  return {
    row,start,keep,ready,settle,cancel,
    /** '', 'recording', 'working' or 'failed'. */
    phase:() => phase,
    /** There is a recording, or the user makes one. */
    isUsed:() => !!phase || (target()?.attachments ?? []).some(voice.isVoice),
    isRecording:() => phase === 'recording',
    isWorking:() => phase === 'working',
    /** The state of the button: nothing without a microphone. */
    button:() => voice.canRecord() ? phase === 'recording' ? 'on' : 'off' : undefined,
    /** The window or the field goes. The recording stays with its target, and nothing goes to the agent later. */
    leave() {
      // The words still go into their field.
      if (phase === 'recording' || words) return keep();
      take = null;
      if (phase) show('');
    }
  };
};
