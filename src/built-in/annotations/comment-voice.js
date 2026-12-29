// The microphone of a comment. A recording is a file of the comment, and the user can write next to it. What ends with it, such
// as Send, first stops the recording and, for an agent that does not hear, waits for its text.

/** comment(): the comment in the window. changed(): the row or the files of the comment changed. */
module.exports = function commentVoice({composerIcon,comment,changed}) {
  const {voice} = require('./core');
  const row = document.createElement('section');
  row.className = 'sound-row';
  row.hidden = true;
  row.setAttribute('aria-label','Voice comment');
  row.innerHTML = `<button class="tool" data-voice="drop" title="Discard the recording (Esc)" aria-label="Discard the recording">${composerIcon('close')}</button>
    <div class="take-wave" aria-hidden="true"></div><span class="note" role="status"></span><span class="time"></span>
    <button class="minibtn" data-voice="again" title="Try again">Try again</button>`;
  // {target, recording, src} from the start until the recording is in its comment, and with a text until that is there.
  let take = null,phase = '',again;

  function show(next,note = '') {
    phase = row.dataset.phase = next;
    row.hidden = !next;
    row.querySelector('.note').textContent = note;
    changed();
  }
  function fail(reason,run) {
    again = run;
    show('failed',reason);
  }
  function start() {
    const own = take = {target:comment()};
    own.recording = voice.start({row,left:keep,failed(reason) {
      take = null;
      fail(reason,start);
    }});
    if (own.recording) return show('recording');
    take = null;
    fail('Something else uses the microphone.',start);
  }
  /** Puts the recording into its comment. Resolves with false if that failed or the user discarded it. */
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
  /** Only ends the recording. It stays in the comment. */
  async function keep() {
    if (phase !== 'recording' || !await finish()) return;
    take = null;
    show('');
  }
  /** Runs go() when the agent can take all recordings of the comment. */
  async function settle(go) {
    if (phase === 'working') return;
    const isUnwritten = () => (comment().attachments ?? []).some(voice.needsText);
    if (phase === 'recording') {
      if (!await finish()) return;
    } else if (!isUnwritten()) return go();
    else take = {target:comment(),src:take?.src};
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
    if (own?.src) own.target.attachments = own.target.attachments.filter(src => src !== own.src);
    show('');
    return true;
  }
  row.addEventListener('click',({target}) => {
    const act = target.closest('button')?.dataset.voice;
    if (act === 'drop') cancel();
    if (act === 'again') again();
  });
  // The caret stays in the field.
  row.addEventListener('pointerdown',event => {if (event.target.closest('button')) event.preventDefault()});

  return {
    row,start,keep,settle,cancel,
    /** There is a recording, or the user makes one. */
    isUsed:() => !!phase || (comment()?.attachments ?? []).some(voice.isVoice),
    isRecording:() => phase === 'recording',
    isWorking:() => phase === 'working',
    /** The state of the button: nothing without a microphone. */
    button:() => voice.canRecord() ? phase === 'recording' ? 'on' : 'off' : undefined,
    /** The window goes. The recording stays with its comment, and nothing goes to the agent later. */
    leave() {
      if (phase === 'recording') return keep();
      take = null;
      if (phase) show('');
    }
  };
};
