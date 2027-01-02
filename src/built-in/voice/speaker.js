// Speaks the messages that agents wrote with `circus voice say`: one at a time in all windows of this computer, and never
// while the user records. An agent hears what became of its message through an entry in the history of its chat.
// It speaks sentence by sentence, and begins while the agent still writes the command, see early-speech.js.
const createEarlySpeech = require('./early-speech');
const createReading = require('./reading');
const readWrittenSpeech = require('./written-speech');
const {split} = readWrittenSpeech;

const MESSAGE = 'speech',STATE = 'speech-state',VOICES = 'voices',VOLUME = 'volume',TURN = 'circus.speech';
// A message that comes later is an old one that the host told again. Clocks of machines can differ a little.
const LATE_MS = 5*60_000,PAUSE_MS = 500;
// Of several windows, the one that shows the chat takes the message.
const YIELD_MS = 300;
// The message comes while its command runs. After that the same words are a new message.
const EXPECTED_MS = 10_000;
// What a player tells while its sound moves.
const MOVES = ['timeupdate','durationchange','playing','pause','ratechange'];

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
  // A text that the user reads aloud is not in here: {chat, reading, id, text, isAsked, early, kept, who, show, failed},
  // see read(). reading: what the caller calls it. id: of the kept sound of the whole text.
  const messages = new Map(),pages = new Set(),recording = new Set(),queue = [];
  // The same for what agents write now: {command/number: message}. isDraft: the message itself did not come yet, so it has no
  // id and no text. isStarted: it speaks without waiting for the message. isElsewhere: another window does that.
  const written = new Map();
  // The turn of one message: {message, player, page, isStarted, isHeld, isPaused, isWhole, before, pieceDone}. isHeld: it
  // waits while the user records. isPaused: the user paused it. isWhole: the player has all of the sound, so its length
  // is known. Else it has one piece of it, and before has the seconds of the earlier ones.
  let now;
  const readingWatchers = new Set(),playWatchers = new Set();
  // The names of the readings whose sound this computer has.
  const keptReadings = new Set();
  const changed = () => {for (const run of [...playWatchers]) run()};
  const readingsChanged = () => {
    for (const run of [...readingWatchers]) run();
    changed();
  };

  const voices = () => storage.get(VOICES) ?? {},volumeOf = () => storage.get(VOLUME) ?? 1;
  let isMuted = false;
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
  /** The name of the kept sound of a reading. The words of the same voice are paid once. */
  function readingName(chat, words) {
    const {model,voice} = voices()[chat] ?? speech.state() ?? {};
    return `read-${nameOf(JSON.stringify([model,voice,words]))}`;
  }
  /** The sound of a text in the voice of its chat, or in options.who. options: see speech.js. */
  const make = (chat, text, options) => speech.make(text,{who:voices()[chat],...options});
  function hasKept({id}) {
    if (keptReadings.has(id)) return;
    keptReadings.add(id);
    readingsChanged();
  }
  async function takeSound(message, isKept) {
    const early = !isKept && await message.early?.all();
    const {src,said} = await make(message.chat,message.text,{id:message.id,isKept,parts:early?.ids,keepsParts:!!message.reading,...message.who && {who:message.who}});
    Object.assign(message,{src,said:said ?? early?.said ?? message.said});
    // No page has a player for a text that the user reads.
    if (message.reading) hasKept(message); else tell(message.id);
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
    // A paused sound must not keep the agent quiet.
    if (now?.isPaused) return leave(now.message,0);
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
    turn.isStarted = true;
    readingsChanged();
    try {
      if (message.reading) return await speakReading(turn);
      if (message.early && !message.early.isOver()) return await speakSentences(turn);
      await makeSound(message);
      if (now !== turn) return;
      const page = pageOf(message.chat),player = page?.player(message.id);
      if (player) turn.page = page;
      turn.isWhole = true;
      await play(turn,player ?? createPlayer(message.src));
      sounds(turn);
    } catch (error) {
      cannotPlay(turn,error);
    }
  }
  /** The kept sound of the whole text, or else its pieces until the whole sound is made of them. */
  async function speakReading(turn) {
    const {message} = turn;
    await message.kept;
    if (now !== turn) return;
    if (message.src) {
      turn.isWhole = true;
      await play(turn,createPlayer(message.src));
      return sounds(turn);
    }
    // Without the whole sound the pieces go on, and a fault of one of them is told by its turn.
    takeSound(message).then(() => switchToWhole(turn).catch(error => cannotPlay(turn,error)),() => {});
    await speakSentences(turn);
  }
  /** The whole sound goes on at the place where its piece is, so the user can go anywhere in it. */
  async function switchToWhole(turn) {
    if (now !== turn) return;
    const whole = createPlayer(turn.message.src);
    await opened(whole);
    if (now !== turn) return;
    const piece = turn.player;
    whole.currentTime = (turn.before ?? 0) + (piece?.currentTime ?? 0);
    turn.isWhole = true;
    turn.player = undefined;
    piece?.pause();
    turn.pieceDone?.();
    await play(turn,whole);
    sounds(turn);
  }
  /** One sentence after the other. The player of the message takes over between two of them when it has the whole sound. */
  async function speakSentences(turn) {
    const {message} = turn;
    let seconds = 0;
    for (let index = 0; ; index++) {
      const sound = await message.early.sound(index);
      if (now !== turn || turn.isWhole) return;
      if (!sound) return leave(message);
      const page = pageOf(message.chat),whole = !message.reading && message.src && page?.player(message.id);
      if (whole) {
        turn.page = page;
        await opened(whole);
        if (now !== turn) return;
        whole.currentTime = seconds;
        turn.isWhole = true;
        await play(turn,whole);
        return sounds(turn);
      }
      const player = createPlayer(sound.src),{promise,resolve} = Promise.withResolvers();
      turn.pieceDone = resolve;
      // A pause or the whole sound can take the piece before it began.
      await play(turn,player,resolve).catch(error => {if (!turn.isWhole && !turn.isPaused && !turn.isHeld) throw error});
      sounds(turn);
      await promise;
      if (now !== turn || turn.isWhole) return;
      seconds += player.duration;
      turn.before = seconds;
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
    if (now === turn && !turn.isHeld && !turn.isPaused) fail(turn.message,error);
  }
  /** Resolves when it sounds, or at once when it has to wait. */
  function play(turn, player, ended = () => leave(turn.message)) {
    turn.player = player;
    adjust(player);
    chats.mark(turn.message.chat,{word:'Speaking',stop:{title:'Stop speaking',run:() => stop(turn.message.chat)}});
    player.addEventListener('ended',ended);
    // A press of the user on the player of the message. The end of the sound pauses it too.
    player.addEventListener('pause',() => {
      if (now === turn && turn.player === player && !turn.isHeld && !turn.isPaused && player.paused && !player.ended) leave(turn.message);
    });
    for (const name of MOVES) player.addEventListener(name,changed);
    changed();
    if (mustWait(turn.message)) turn.isHeld = true;
    else if (!turn.isPaused) return player.play();
    player.pause();
    return Promise.resolve();
  }
  function level() {
    const player = now?.player;
    if (player) Object.assign(player,{volume:volumeOf(),muted:isMuted});
    changed();
  }
  /** The user can change the speed and the volume in the player, so only a new one gets them. */
  function adjust(player) {
    if (player.dataset.speed) return;
    player.dataset.speed = player.defaultPlaybackRate = player.playbackRate = speech.state()?.speed ?? 1;
    player.volume = volumeOf();
    if (isMuted) player.muted = true;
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
  /** A text that the user reads and that never gets its turn must not cost more. */
  function drop(message) {
    unqueue(message);
    if (message.reading) message.early.stop();
  }
  function stop(chat) {
    for (const message of queue.filter(message => message.chat === chat)) drop(message);
    if (now && now.message.chat === chat) leave(now.message);
    readingsChanged();
  }
  function stopReading(id) {
    for (const message of queue.filter(message => message.reading === id)) drop(message);
    if (now && now.message.reading === id) leave(now.message);
    readingsChanged();
  }
  function record(page, isRecording) {
    if (isRecording) recording.add(page); else recording.delete(page);
    holdOrGoOn();
  }
  function goOn(turn) {
    if (turn.player && !turn.isHeld && !turn.isPaused) turn.player.play().then(() => sounds(turn),error => cannotPlay(turn,error));
    changed();
  }
  function holdOrGoOn() {
    const isHeld = now && mustWait(now.message);
    if (isHeld && now.player && !now.isHeld) {
      now.isHeld = true;
      now.player.pause();
      changed();
    } else if (!isHeld && now?.isHeld) {
      const turn = now;
      turn.isHeld = false;
      goOn(turn);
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
     * there. changed(id) runs after each change of a message in this chat, and show(id) scrolls to one. Returns {write(calls), record(isRecording), talk(isTalking),
     * yield(isUserSpeaking), isTalking(), overtake(), stop(), sounding(), leave()}. Agents speak only during a talk. While
     * the user speaks no answer begins, and overtake() drops those that waited: new words of the user went. stop() drops all that waits, and
     * sounding() gives the player that the user hears now.
     */
    join(chat, {player,changed,show}) {
      const page = {chat,player,changed,show,time:clock.now(),calls:new Map()};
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
     * The user wants to hear a text that no agent said aloud. id: what the caller calls it. text: the words to say, see
     * spoken-words.js. show(): scrolls its chat to it. failed(reason): nobody spoke. It takes the place of another text
     * that sounds or waits.
     */
    read({id,chat,text,show,failed}) {
      const who = voices()[chat],idOf = words => readingName(chat,words);
      const early = createReading(text,idOf,(words, id) => speech.make(words,{id,who}));
      const message = {chat,reading:id,id:idOf(text),text,who,early,show,failed,isAsked:true};
      message.kept = speech.make(text,{id:message.id,isKept:true,who}).then(({src}) => {
        message.src = src;
        hasKept(message);
      },() => {
        keptReadings.delete(message.id);
        early.begin();
      });
      for (const other of queue.filter(other => other.reading)) drop(other);
      queue.unshift(message);
      if (now) leave(now.message,0); else next();
      readingsChanged();
    },
    /**
     * What has the turn now, or undefined: {chat, id, text, isPaused, time, duration, speed, volume}. time and duration are in
     * seconds, and duration is missing until all of the sound is there.
     */
    playback() {
      if (!now?.isStarted) return;
      const {message,player,isPaused,isHeld,isWhole,before} = now;
      return {chat:message.chat,id:message.reading ?? message.id,text:message.text,isPaused:!!(isPaused || isHeld),
        time:(isWhole ? 0 : before ?? 0) + (player?.currentTime ?? 0),
        duration:isWhole && Number.isFinite(player?.duration) ? player.duration : undefined,
        speed:player?.playbackRate ?? speech.state()?.speed ?? 1,volume:isMuted ? 0 : volumeOf()};
    },
    /** Pauses what sounds, or goes on with it. */
    toggle() {
      if (!now) return;
      now.isPaused = !now.isPaused;
      if (now.isPaused) now.player?.pause();
      goOn(now);
    },
    seek(seconds) {
      if (!now?.isWhole || !now.player) return;
      now.player.currentTime = seconds;
      changed();
    },
    /** Pauses what sounds at its start. */
    rewind() {
      if (!now?.isWhole || !now.player) return;
      now.isPaused = true;
      now.player.pause();
      now.player.currentTime = 0;
      changed();
    },
    /** For this sound and all later ones, also in the next window. */
    setVolume(volume) {
      storage.set(VOLUME,volume);
      isMuted = false;
      level();
    },
    /** Without a sound until the window closes, or back. A voice that is silent for good would look like a fault. */
    mute() {
      const isSilent = isMuted || !volumeOf();
      if (isSilent && !volumeOf()) storage.set(VOLUME,1);
      isMuted = !isSilent;
      level();
    },
    /** Stops what has the turn. Other messages that wait come after it. */
    close() {
      if (!now) return;
      if (now.message.reading) stopReading(now.message.reading); else leave(now.message);
    },
    /** For this sound and all later ones. */
    async setSpeed(speed) {
      await speech.set({speed});
      const player = now?.player;
      if (player) player.dataset.speed = player.defaultPlaybackRate = player.playbackRate = speed;
      changed();
    },
    /** Shows the chat of what has the turn, and the place of it. */
    async goTo() {
      const message = now?.message;
      if (!message) return;
      await chats.open(message.chat);
      if (message.show) message.show(); else pageOf(message.chat)?.show?.(message.id);
    },
    /** run() after each change of playback(). Returns the way back. */
    watch(run) {
      playWatchers.add(run);
      return () => playWatchers.delete(run);
    },
    /** Whether this computer has the sound of these words in the voice of the chat, so that they cost nothing. */
    isKept:(chat, words) => keptReadings.size > 0 && keptReadings.has(readingName(chat,words)),
    /** Learns which sounds earlier windows left. Without them each text only looks like a new one. */
    async findKept() {
      for (const id of await speech.kept()) keptReadings.add(id);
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
      if (now?.player === player) {
        // The user goes on in the player of the message after a pause.
        if (now.isPaused) {
          now.isPaused = false;
          changed();
        }
        return;
      }
      const message = messages.get(id);
      message.isTaken = true;
      unqueue(message);
      if (now) leave(now.message);
      const turn = now = {message,page:pageOf(message.chat),isStarted:true,isWhole:true,...Promise.withResolvers()};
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
      readingsChanged();
    }
  };
};
