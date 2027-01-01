// Speaks the messages that agents wrote with `circus voice say`: one at a time in all windows of this computer, and never
// while the user records. An agent hears what became of its message through an entry in the history of its chat.
// It speaks sentence by sentence, and begins while the agent still writes the command, see early-speech.js.
const createEarlySpeech = require('./early-speech');
const createReading = require('./reading');
const readWrittenSpeech = require('./written-speech');
const {split} = readWrittenSpeech;

const MESSAGE = 'speech',STATE = 'speech-state',VOICES = 'voices',TURN = 'circus.speech';
// A message that comes later is an old one that the host told again. Clocks of machines can differ a little.
const LATE_MS = 5*60_000,PAUSE_MS = 500;
// Of several windows, the one that shows the chat takes the message.
const YIELD_MS = 300;
// The message comes while its command runs. After that the same words are a new message.
const EXPECTED_MS = 10_000;

/** A short name for the kept sound of some words: 64 bits of FNV-1a. */
const nameOf = words => [...words].reduce((hash, letter) => BigInt.asUintN(64,(hash ^ BigInt(letter.codePointAt(0))) * 0x100000001b3n),0xcbf29ce484222325n).toString(16);

/** Resolves when the player can go to a time in its sound. A broken one tells its fault when it plays. */
const opened = player => player.readyState ? undefined : new Promise(resolve => {
  for (const name of ['loadedmetadata','error']) player.addEventListener(name,resolve,{once:true});
});

/**
 * chats, storage: of window.js. speech: see speech.js. locks: see machine-locks.js. createPlayer(): an audio element for a chat
 * without a page. Returns what the half in each chat uses.
 */
module.exports = function createSpeaker({chats,storage,speech,locks,createPlayer,clock = Date}) {
  // {id: {id, chat, text, state, reason, said, toldSaid, src, sound, isHeard, isAsked, isTaken, hasBegun, isMissing, hasFailed, early}}.
  // All that came, sounded or was on the screen since the window opened. isHeard: the speaker decided about it. isAsked: the
  // user wants to hear it. isTaken: the user pressed play in its player. isMissing: load() got no sound. toldSaid, toldState:
  // what is in the history. early: its sentences, if it has several or the page saw the command.
  // An answer that the user reads aloud is not in here and has no id: {chat, reading, isAsked, early, failed}, see read().
  const messages = new Map(),pages = new Set(),recording = new Set(),queue = [];
  // The same for what agents write now: {command/number: message}. isDraft: the message itself did not come yet, so it has no
  // id and no text. isStarted: it speaks without waiting for the message. isElsewhere: another window does that.
  const written = new Map();
  // The message that has the turn, with the player that sounds and leave(), which gives the turn away.
  let now;
  const readingWatchers = new Set();
  const readingsChanged = () => {for (const run of [...readingWatchers]) run()};

  const voices = () => storage.get(VOICES) ?? {};
  const pageOf = chat => [...pages].findLast(page => page.chat() === chat);
  const tell = id => {for (const page of [...pages]) if (page.chat() === messages.get(id).chat) page.changed(id)};
  function setState(message, state, more = {}) {
    Object.assign(message,{state,reason:undefined,...more});
    // No agent wrote a reading, so no history and no player hear of it.
    if (message.isDraft || message.reading) return;
    tell(message.id);
    // The history does not get longer when the user hears an old message again.
    const {id,reason,said} = message;
    if (message.isAsked && !message.hasFailed && said === message.toldSaid) return;
    Object.assign(message,{hasFailed:state === 'failed',toldSaid:said,toldState:state});
    chats.addEntry(message.chat,STATE,{id,state,...reason && {reason},...said && {said}})
      .catch(error => console.warn('The agent did not hear of its spoken message:',error));
  }
  /** Why the user does not hear this message, or nothing. */
  function silence({chat}) {
    return !speech.state()?.isOn ? 'off' : !pageOf(chat)?.isTalking ? 'idle' : undefined;
  }
  /** The user speaks in this chat, so an answer that nobody heard yet must not begin. */
  const isYielding = ({chat,isAsked,isTaken,hasBegun}) => !isAsked && !isTaken && !hasBegun && !!pageOf(chat)?.isUserSpeaking;
  const mustWait = message => recording.size > 0 || isYielding(message);
  /** The sound of a text in the voice of its chat. options: see speech.js. */
  const make = (chat, text, options) => speech.make(text,{...options,who:voices()[chat]});
  async function takeSound(message, isKept) {
    const early = !isKept && await message.early?.all();
    const {src,said} = await make(message.chat,message.text,{id:message.id,isKept,parts:early?.ids});
    Object.assign(message,{src,said:said ?? early?.said ?? message.said});
    tell(message.id);
  }
  const makeSound = message => message.sound ??= takeSound(message);
  function unqueue(message) {
    const at = queue.indexOf(message);
    if (at >= 0) queue.splice(at,1);
  }
  function fail(message, error) {
    message.sound = undefined;
    unqueue(message);
    setState(message,'failed',{reason:error.message});
    message.failed?.(error.message);
    leave(message);
    readingsChanged();
  }

  const createSentences = chat => createEarlySpeech((text, id) => make(chat,text,{id}));
  /** The message with this ID, also when only its words were known until now. */
  function receive({id,chat,text}) {
    // Its chat can show it before it comes here.
    if (messages.has(id)) return messages.get(id);
    const draft = [...written.values()].find(message => message.isDraft && message.chat === chat && message.early.fits(text));
    const message = draft && !draft.isElsewhere ? Object.assign(draft,{id,text}) : {id,chat,text,isElsewhere:draft?.isElsewhere};
    if (draft) draft.isDraft = false;
    // Several sentences begin sooner one by one, also from an agent that gives only complete commands.
    if (!draft && split(text,true).length > 1) message.early = createSentences(chat);
    message.early?.complete(text);
    messages.set(id,message);
    return message;
  }
  async function hear({chat,time,data:{id,text}}) {
    if (clock.now() - time > LATE_MS) return;
    const message = receive({id,chat,text});
    if (message.isHeard) return;
    Object.assign(message,{isHeard:true,time});
    if (message.isElsewhere) return;
    if (message.isStarted) {
      const {state,toldState,reason} = message;
      if (state !== toldState) setState(message,state,{reason});
      return;
    }
    await speech.read();
    if (silence(message)) await new Promise(resolve => setTimeout(resolve,YIELD_MS));
    // Nobody waits for the lock: the window that has it speaks. It keeps it as long as another one could still ask.
    locks.request(`${TURN}.${id}`,{ifAvailable:true},async lock => {
      if (!lock) return;
      const reason = silence(message);
      // Settings that nobody can read are no choice of the user.
      if (message.isTaken) {
        // The user played it before its turn came, so it does not come a second time.
      } else if (speech.problem()) fail(message,new Error(speech.problem()));
      else if (reason) setState(message,reason); else enqueue(message);
      await new Promise(resolve => setTimeout(resolve,LATE_MS));
    });
  }
  /** calls: the commands that the agent writes or runs now, see chat.commands() in extensions/api.js. */
  function write(page, calls) {
    const chat = page.chat();
    for (const {id,time,command,isWhole} of calls) {
      // It can have spoken before the page was there.
      if (time < page.time) continue;
      page.calls.set(id,isWhole);
      for (const [index,said] of readWrittenSpeech(command,isWhole).entries()) {
        const key = `${id}/${index}`;
        if (!written.has(key) && !silence({chat}) && !speech.problem()) prepare(key,{chat,time,...said});
        written.get(key)?.early?.grow(said.sentences,said.isWhole);
      }
    }
    for (const [id,isWhole] of page.calls) if (!calls.some(call => call.id === id)) {
      page.calls.delete(id);
      forget(id,isWhole);
    }
  }
  function prepare(key, {chat,time,sentences,isWhole,isNext}) {
    const early = createSentences(chat),message = {chat,early,isDraft:true};
    early.grow(sentences,isWhole);
    // The message can be faster than the page.
    const drafts = [...written.values()];
    const known = [...messages.values()].find(message => message.chat === chat && message.time >= time && !drafts.includes(message) && early.fits(message.text));
    written.set(key,known ?? message);
    if (known) return;
    locks.request(`${TURN}.${key}`,{ifAvailable:true},async lock => {
      message.isElsewhere = !lock;
      if (!lock) return;
      early.begin();
      if (isNext && message.isDraft) {
        message.isStarted = true;
        enqueue(message);
      }
      await new Promise(resolve => setTimeout(resolve,LATE_MS));
    });
  }
  /** The command is over. isWhole: it ran, and did not stop before its end. */
  function forget(id, isWhole) {
    for (const [key,message] of written) {
      if (!key.startsWith(id + '/') || !message.isDraft) continue;
      if (!isWhole) {
        message.isDraft = false;
        message.early.stop();
        unqueue(message);
        leave(message);
      } else if (message.isStarted) setTimeout(() => {message.isDraft = false},EXPECTED_MS);
    }
  }
  function enqueue(message) {
    if (message.early) message.early.begin();
    else makeSound(message).catch(error => {if (!message.isAsked) fail(message,error)});
    queue.push(message);
    if ((now || recording.size) && !isYielding(message)) setState(message,'waits');
    next();
  }
  async function next() {
    const message = !now && queue.find(message => !mustWait(message));
    if (!message) return;
    unqueue(message);
    const turn = now = {message,...Promise.withResolvers()};
    // The windows of this computer speak in turn too.
    const isTaken = await locks.isTaken(TURN);
    if (!message.state && isTaken) setState(message,'waits');
    locks.request(TURN,async () => {
      if (now === turn) speak(turn);
      await turn.promise;
    });
  }
  async function speak(turn) {
    const {message} = turn;
    const reason = !message.isAsked && silence(message);
    if (reason) {
      setState(message,reason);
      return leave(message,0);
    }
    try {
      if (message.early && !message.early.isOver()) return await speakSentences(turn);
      await makeSound(message);
      if (now !== turn) return;
      const page = pageOf(message.chat),player = page?.player(message.id);
      if (player) turn.page = page;
      await play(turn,player ?? createPlayer(message.src));
      sounds(turn);
    } catch (error) {
      cannotPlay(turn,error);
    }
  }
  /** One sentence after the other. The player of the message takes over between two of them when it has the whole sound. */
  async function speakSentences(turn) {
    const {message} = turn;
    let seconds = 0;
    for (let index = 0; ; index++) {
      const sound = await message.early.sound(index);
      if (now !== turn) return;
      if (!sound) return leave(message);
      const page = pageOf(message.chat),whole = message.src && page?.player(message.id);
      if (whole) {
        turn.page = page;
        await opened(whole);
        if (now !== turn) return;
        whole.currentTime = seconds;
        await play(turn,whole);
        return sounds(turn);
      }
      const player = createPlayer(sound.src),{promise,resolve} = Promise.withResolvers();
      await play(turn,player,resolve);
      sounds(turn);
      await promise;
      if (now !== turn) return;
      seconds += player.duration;
      turn.player = undefined;
    }
  }
  /** The player sounds now. While it is held it only waits. */
  function sounds(turn) {
    if (now !== turn || turn.isHeld) return;
    turn.message.hasBegun = true;
    if (turn.message.state !== 'speaking') setState(turn.message,'speaking');
  }
  /** A pause before the first sound makes the player fail too, and that is no fault. */
  function cannotPlay(turn, error) {
    if (now === turn && !turn.isHeld) fail(turn.message,error);
  }
  /** Resolves when it sounds, or at once when it has to wait. */
  async function play(turn, player, ended = () => leave(turn.message)) {
    turn.player = player;
    adjust(player);
    chats.mark(turn.message.chat,{word:'Speaking',stop:{title:'Stop speaking',run:() => stop(turn.message.chat)}});
    player.addEventListener('ended',ended);
    // A press of the user on the player. The end of the sound pauses it too.
    player.addEventListener('pause',() => {if (now === turn && !turn.isHeld && player.paused && !player.ended) leave(turn.message)});
    if (!mustWait(turn.message)) return player.play();
    turn.isHeld = true;
    player.pause();
  }
  /** The user can change the speed in the player, so only a new one gets it. */
  function adjust(player) {
    if (player.dataset.speed) return;
    player.dataset.speed = player.defaultPlaybackRate = player.playbackRate = speech.state()?.speed ?? 1;
  }
  /** The message has no turn any more, and after a short pause the next one speaks. */
  function leave(message, pause = PAUSE_MS) {
    if (now?.message !== message) return;
    const {player,resolve} = now;
    now = undefined;
    message.early?.stop();
    player?.pause();
    chats.mark(message.chat);
    resolve();
    readingsChanged();
    if (pause) setTimeout(next,pause); else next();
  }
  function stop(chat) {
    for (const message of queue.filter(message => message.chat === chat)) unqueue(message);
    if (now && now.message.chat === chat) leave(now.message);
    readingsChanged();
  }
  function stopReading(id) {
    for (const message of queue.filter(message => message.reading === id)) unqueue(message);
    if (now && now.message.reading === id) leave(now.message);
    readingsChanged();
  }
  function record(page, isRecording) {
    if (isRecording) recording.add(page); else recording.delete(page);
    holdOrGoOn();
  }
  function holdOrGoOn() {
    const isHeld = now && mustWait(now.message);
    if (isHeld && now.player && !now.isHeld) {
      now.isHeld = true;
      now.player.pause();
    } else if (!isHeld && now?.isHeld) {
      const turn = now;
      turn.isHeld = false;
      turn.player.play().then(() => sounds(turn),error => cannotPlay(turn,error));
    }
    next();
  }

  function yieldTo(page, isUserSpeaking) {
    if (!!page.isUserSpeaking === isUserSpeaking) return;
    page.isUserSpeaking = isUserSpeaking;
    page.changed();
    holdOrGoOn();
  }
  /** The agent did not know these words of the user, so an answer that waits for them came too early. */
  function overtake(chat) {
    // An agent that heard "waits" relies on it.
    const isEarly = message => message.chat === chat && !message.state && !message.isAsked && !message.isTaken && !message.hasBegun;
    for (const message of queue.filter(isEarly)) {
      unqueue(message);
      message.early?.stop();
      setState(message,'early');
    }
    if (!now || !isEarly(now.message)) return;
    setState(now.message,'early');
    leave(now.message,0);
  }

  chats.onEntry(MESSAGE,hear);
  return {
    /** What the speaker knows of a message, or undefined for one from before the window opened. */
    message:id => messages.get(id),
    /**
     * A chat with a page. chat(): its ID, which a new chat gets later. player(id) gives the audio element of a message
     * there. changed(id) runs after each change of a message in this chat. Returns {write(calls), record(isRecording), talk(isTalking),
     * yield(isUserSpeaking), isTalking(), overtake(), stop(), sounding(), leave()}. Agents speak only during a talk. While
     * the user speaks no answer begins, and overtake() drops those that waited: new words of the user went. stop() drops all that waits, and
     * sounding() gives the player that the user hears now.
     */
    join(chat, {player,changed}) {
      const page = {chat,player,changed,time:clock.now(),calls:new Map()};
      pages.add(page);
      return {
        write:calls => write(page,calls),
        record:isRecording => record(page,isRecording),
        talk(isTalking) {
          page.isTalking = isTalking;
          if (!isTalking) yieldTo(page,false);
        },
        yield:isUserSpeaking => yieldTo(page,isUserSpeaking),
        isTalking:() => !!page.isTalking,
        isYielding:() => !!page.isUserSpeaking,
        overtake:() => overtake(chat()),
        stop:() => stop(chat()),
        sounding:() => now && now.message.chat === chat() && !now.isHeld && now.player && !now.player.paused ? now.player : undefined,
        leave() {
          pages.delete(page);
          record(page,false);
          // The player goes with the page.
          if (now?.page === page) leave(now.message);
        }
      };
    },
    /**
     * Gets the sound for a player that the user sees, without a word. state: of the message in the history. With speech off,
     * now or at the time of the message, it takes only a sound that this computer kept.
     */
    async load({id,chat,text,state}) {
      const message = messages.get(id) ?? (state ? {id,chat,text,isHeard:true} : receive({id,chat,text}));
      if (message.src || message.sound || message.isLoading || message.isMissing || state === 'failed') return;
      messages.set(id,message);
      message.isLoading = true;
      try {
        const isOn = (await speech.read())?.isOn && state !== 'off';
        if (isOn || message.sound) await makeSound(message);
        else {
          await takeSound(message,true);
          message.sound ??= Promise.resolve();
        }
        // The history keeps other words, because the sound comes without them the next time.
        const known = message.state ?? state;
        if (known && message.said && message.said !== message.toldSaid) setState(message,known);
      } catch {
        // The user did not ask for it. A press on Listen tells the reason.
        if (message.isAsked) return;
        Object.assign(message,{sound:undefined,isMissing:true});
        tell(id);
      } finally {
        message.isLoading = false;
      }
    },
    /** The user wants to hear this message now, also one that was silent or that failed. */
    play({id,chat,text,hasFailed}) {
      if (!messages.has(id)) messages.set(id,{id,chat,text,hasFailed,isHeard:true});
      const message = messages.get(id);
      if (now?.message === message) return;
      unqueue(message);
      message.isAsked = true;
      Object.assign(message,{state:'waits',reason:undefined});
      queue.unshift(message);
      tell(id);
      // A stop can end the turn before it began, and the player must come also then.
      makeSound(message).catch(error => fail(message,error));
      if (now) leave(now.message,0); else next();
    },
    /**
     * The user wants to hear an answer that no agent said aloud. id: of its last message. text: the words to say, see
     * spoken-words.js. failed(reason): nobody spoke. It takes the place of another answer that sounds or waits.
     */
    read({id,chat,text,failed}) {
      const who = voices()[chat],{model,voice} = who ?? speech.state();
      // The words of the same voice are paid once.
      const early = createReading(text,words => speech.make(words,{id:`read-${nameOf(JSON.stringify([model,voice,words]))}`,who}));
      const message = {chat,reading:id,early,failed,isAsked:true};
      for (const other of queue.filter(other => other.reading)) unqueue(other);
      early.begin();
      queue.unshift(message);
      if (now) leave(now.message,0); else next();
      readingsChanged();
    },
    /** Whether the user hears this answer now or soon. */
    isReading:id => now?.message.reading === id || queue.some(message => message.reading === id),
    stopReading,
    /** run() after each start and end of a reading. Returns the way back. */
    watchReadings(run) {
      readingWatchers.add(run);
      return () => readingWatchers.delete(run);
    },
    /** The user pressed play in the player of a message. It takes the turn, and the player goes on. */
    took(id, player) {
      if (now?.player === player) return;
      const message = messages.get(id);
      message.isTaken = true;
      unqueue(message);
      if (now) leave(now.message);
      const turn = now = {message,page:pageOf(message.chat),...Promise.withResolvers()};
      locks.request(TURN,() => turn.promise);
      play(turn,player).catch(error => cannotPlay(turn,error));
    },
    adjust,
    /** After a change of the settings: nobody goes on who may not speak now. */
    check() {
      if (now && !now.message.isAsked && speech.state()?.isOn === false) leave(now.message);
    },
    /** The own voice of a chat, {model, voice}, or undefined for the one of the settings. */
    voiceOf:chat => voices()[chat],
    setVoice(chat, who) {
      const {[chat]:_,...others} = voices();
      storage.set(VOICES,who ? {...others,[chat]:who} : others);
    }
  };
};
