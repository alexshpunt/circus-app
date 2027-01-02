// The transcripts of the voice messages of one chat, by the path of the recording. The agent host of the chat keeps them.
// An agent that hears gets the recording, and the text comes later, only for the user. Another agent gets the text as the
// message. Then `instead` is true, and the chat draws the recording in the place of these words.
const voiceText = require('speech/voice-text');
const transcript = require('speech/transcript');
const CHOOSE = 'Choose who turns your words into text: in Settings > Voice messages, or only for this chat under its three dots.';
// A recording in a message: of this window, or the file that the host kept.
const PLAYERS = `.resource>audio[aria-label="${voiceText.NAME}"],.reply-embed[data-words="${voiceText.NAME}"]`;
const DEAF = 'This agent does not hear. ' + CHOOSE;

/** The part of the message that holds the player. */
function blockOf(player, bubble) {
  while (player.parentNode !== bubble) player = player.parentNode;
  return player;
}

/**
 * source: see speech/source.js, or null. assets: the attachments of the page by their reference. keepFile(asset): brings a
 * recording to the machine of the agent and resolves with its path. readKept(path): the recording as a Blob.
 * keep(transcript): gives it to the agent host. written(asset,text): a recording of this window has its text. changed(): the chat draws the transcripts again.
 */
module.exports = function createTranscripts({source,assets,keepFile,readKept,keep,written = () => {},changed}) {
  const known = new Map(),running = new Set();
  const isUsed = async () => !!source && !!(await source.latest()).used;

  function set(one) {
    known.set(one.recording,one);
    changed();
  }
  // Without the host the user still reads it in this window.
  const save = one => keep(one).catch(error => console.warn('The host did not keep a transcript:',error));
  async function write(recording, read) {
    if (running.has(recording)) return;
    running.add(recording);
    const started = {recording,state:'working'};
    set(started);
    const saved = save(started);
    let ended;
    try {
      const text = await source.transcribe(await read());
      ended = text ? {recording,state:'done',text} : {recording,state:'empty'};
    } catch (error) {
      ended = {recording,state:'failed',error:error.message};
    }
    running.delete(recording);
    set(ended);
    await saved;
    await save(ended);
  }
  /** The place of the words in the text. They stand in a paragraph of their own. */
  function findWords(text, words) {
    for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words,at + 1)) {
      const before = text.slice(0,at),after = text.slice(at + words.length);
      if (/(^|\n\n)\s*$/.test(before) && /^\s*($|\n\n)/.test(after)) return {before,after};
    }
  }
  function drawThought(parts, markup, escape) {
    const hasMarks = parts.some(({html}) => html),drawn = [];
    let run = [];
    function endRun() {
      const all = run.map(path => known.get(path) ?? (hasMarks && {recording:path,state:'none'})).filter(Boolean);
      const done = all.filter(({state}) => state === 'done'),isJoined = done.length > 1;
      if (isJoined) drawn.push(transcript.markup({state:'done',text:done.map(({text}) => text.trim()).join(' ')},escape));
      drawn.push(...all.filter(({state}) => !isJoined || state !== 'done').map(markup));
      run = [];
    }
    for (const {text,html} of parts) {
      if (!html) {
        run.push(...recordingsIn(text));
        continue;
      }
      endRun();
      drawn.push(`<div class="thought-mark">${html}</div>`);
    }
    endRun();
    return drawn.join('');
  }
  const recordingsIn = text => voiceText.addresses(text).map(address => assets.get(address)?.recording ?? address);

  return {
    canUse:() => !!source?.state().used,
    /** What the host keeps about the chat. Nobody works on a transcript that a closed window left. */
    take(list = []) {
      for (const one of list) {
        if (running.has(one.recording)) continue;
        known.set(one.recording,one.state === 'working' ? {...one,state:'failed',error:'The transcript did not finish.'} : one);
      }
    },
    /** The agent has the recording of this window, and the host keeps it at the path. */
    async heard(reference, recording) {
      const asset = assets.get(reference);
      if (!asset?.isNew || known.has(recording)) return;
      asset.isNew = false;
      if (asset.words) {
        const one = {recording,state:'done',text:asset.words};
        set(one);
        return save(one);
      }
      if (!await isUsed()) return;
      await write(recording,() => asset.file);
      const {state,text} = known.get(recording);
      if (state === 'done') written(asset,text);
    },
    /** Makes the text for an agent that does not hear. Fails with a reason for the user, and with isEmpty for no words. */
    async prepare(reference) {
      const asset = assets.get(reference);
      if (asset.words) return asset.words;
      if (!await isUsed()) throw new Error(DEAF);
      const words = await source.transcribe(asset.file);
      if (!words) throw Object.assign(new Error('No words in this recording.'),{isEmpty:true});
      written(asset,words);
      return asset.words = words;
    },
    /** The text for the agent. Its machine gets the recording for the player. */
    async textFor(reference) {
      const words = await this.prepare(reference),asset = assets.get(reference);
      asset.recording = await keepFile({file:asset.file,name:voiceText.NAME + '.wav'});
      return words;
    },
    /** Tells the host which recordings the words of this message stand for, before the agent gets them. */
    async tell(prompt, text) {
      for (const address of voiceText.addresses(text)) {
        const {words,recording} = assets.get(address) ?? {};
        if (!recording) continue;
        const one = {recording,state:'done',text:words,instead:true,prompt};
        set(one);
        // The message is worth more than its player, so it goes also without the host.
        await save(one);
      }
    },
    /** The text of a message with the recordings in the place of their words. id: {prompt} or {message}. */
    place(text, {prompt,message}) {
      let shown = text;
      for (const one of known.values()) {
        if (!one.instead) continue;
        if (prompt ? one.prompt !== prompt : one.message && one.message !== message) continue;
        const found = findWords(shown,one.text);
        if (!found) continue;
        shown = found.before + voiceText.write(one.recording) + found.after;
        // The same words, typed later, are no recording.
        if (message && !one.message) {
          one.message = message;
          save(one);
        }
      }
      return shown;
    },
    /** The text of a message with words in the place of the recordings that have a transcript. */
    withWords:text => voiceText.addresses(text).reduce((shown,address) => {
      const one = known.get(assets.get(address)?.recording ?? address);
      return one?.state === 'done' ? shown.replace(voiceText.write(address),() => one.text) : shown;
    },text),
    /**
     * Shows the transcripts of a message. The pieces of one thought have one text below them. Other recordings, such as two
     * comments, have their own, each below its player. The players stay as they are.
     * thought: the parts of a thought in their order, {text} for words and {html} for what the user marked between them.
     */
    draw(bubble, text, escape, thought) {
      const paths = recordingsIn(text),markup = ({recording,state,text,error}) =>
        `<div data-recording="${escape(recording)}">${transcript.markup({state,text:text ?? error},escape)}</div>`;
      const players = thought || paths.length < 2 ? [] : [...bubble.querySelectorAll(PLAYERS)];
      const parts = players.length === paths.length && players.length ?
        paths.map((path,at) => ({html:known.has(path) ? markup(known.get(path)) : '',after:blockOf(players[at],bubble)})) :
        [{html:thought ? drawThought(thought,markup,escape) : paths.filter(path => known.has(path)).map(path => markup(known.get(path))).join('')}];
      const wanted = parts.filter(({html}) => html),old = [...bubble.querySelectorAll(':scope>.transcripts')];
      if (old.length === wanted.length && wanted.every(({html},at) => old[at].shown === html)) return;
      for (const box of old) box.remove();
      // From the last one, so that two recordings of one paragraph keep their order.
      for (const {html,after} of wanted.reverse()) {
        const box = Object.assign(document.createElement('div'),{className:'transcripts',innerHTML:html,shown:html});
        if (after) after.after(box);
        else bubble.append(box);
      }
    },
    /** Only the transcript. The message does not go to the agent again. */
    async retry(recording) {
      const own = [...assets.values()].find(asset => asset.recording === recording);
      if (!await isUsed()) return set({recording,state:'failed',error:CHOOSE});
      await write(recording,() => own?.file ?? readKept(recording));
    }
  };
};
