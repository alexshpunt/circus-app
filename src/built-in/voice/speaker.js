// Speaks the messages that agents wrote with `hc voice say`: one at a time in all windows of this computer, and never
// while the user records. An agent hears what became of its message through an entry in the history of its chat.
const MESSAGE = 'speech',STATE = 'speech-state',MUTED = 'muted',VOICES = 'voices',TURN = 'circus.speech';
// A message that comes later is an old one that the host told again. Clocks of machines can differ a little.
const LATE_MS = 5*60_000,PAUSE_MS = 500;
// Of several windows, the one that shows the chat takes the message.
const YIELD_MS = 300;

/**
 * chats, storage: of window.js. speech: see speech.js. locks: navigator.locks. createPlayer(): an audio element for a chat
 * without a page. Returns what the half in each chat uses.
 */
module.exports = function createSpeaker({chats,storage,speech,locks,createPlayer,clock = Date}) {
  // {id: {id, chat, text, state, reason, said, toldSaid, src, sound, isHeard, isAsked, isMissing, hasFailed}}. All that came,
  // sounded or was on the screen since the window opened. isHeard: the speaker decided about it. isAsked: the user wants to
  // hear it. isMissing: load() got no sound. toldSaid: the other words that are in the history.
  const messages = new Map(),pages = new Set(),recording = new Set(),queue = [];
  // The message that has the turn, with the player that sounds and leave(), which gives the turn away.
  let now;

  const muted = () => storage.get(MUTED) ?? [],voices = () => storage.get(VOICES) ?? {};
  const pageOf = chat => [...pages].findLast(page => page.chat() === chat);
  const tell = id => {for (const page of [...pages]) if (page.chat() === messages.get(id).chat) page.changed(id)};
  function setState(message, state, more = {}) {
    Object.assign(message,{state,reason:undefined,...more});
    tell(message.id);
    // The history does not get longer when the user hears an old message again.
    const {id,reason,said} = message;
    if (message.isAsked && !message.hasFailed && said === message.toldSaid) return;
    Object.assign(message,{hasFailed:state === 'failed',toldSaid:said});
    chats.addEntry(message.chat,STATE,{id,state,...reason && {reason},...said && {said}})
      .catch(error => console.warn('The agent did not hear of its spoken message:',error));
  }
  /** Why the user does not hear this message, or nothing. */
  function silence({chat}) {
    const {isOn,chats:where} = speech.state() ?? {};
    return !isOn ? 'off' : muted().includes(chat) && !pageOf(chat)?.isTalking ? 'muted' : where === 'open' && !chats.isShown(chat) ? 'closed' : undefined;
  }
  async function takeSound(message, isKept) {
    const {src,said} = await speech.make(message.text,{id:message.id,isKept,who:voices()[message.chat]});
    Object.assign(message,{src,said:said ?? message.said});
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
    leave(message);
  }

  async function hear({chat,time,data:{id,text}}) {
    // Its chat can show it before it comes here.
    const message = messages.get(id) ?? {id,chat,text};
    if (message.isHeard || clock.now() - time > LATE_MS) return;
    message.isHeard = true;
    messages.set(id,message);
    await speech.read();
    if (silence(message)) await new Promise(resolve => setTimeout(resolve,YIELD_MS));
    // Nobody waits for the lock: the window that has it speaks. It keeps it as long as another one could still ask.
    locks.request(`${TURN}.${id}`,{ifAvailable:true},async lock => {
      if (!lock) return;
      const reason = silence(message);
      // Settings that nobody can read are no choice of the user.
      if (speech.problem()) fail(message,new Error(speech.problem()));
      else if (reason) setState(message,reason); else enqueue(message);
      await new Promise(resolve => setTimeout(resolve,LATE_MS));
    });
  }
  function enqueue(message) {
    makeSound(message).catch(error => {if (!message.isAsked) fail(message,error)});
    queue.push(message);
    if (now || recording.size) setState(message,'waits');
    next();
  }
  async function next() {
    if (now || recording.size || !queue.length) return;
    const message = queue.shift(),turn = now = {message,...Promise.withResolvers()};
    // The windows of this computer speak in turn too.
    const {held} = await locks.query();
    if (!message.state && held.some(({name}) => name === TURN)) setState(message,'waits');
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
  /** The player sounds now. During a recording it only waits. */
  function sounds(turn) {
    if (now === turn && !turn.isHeld && turn.message.state !== 'speaking') setState(turn.message,'speaking');
  }
  /** A pause before the first sound makes the player fail too, and that is no fault. */
  function cannotPlay(turn, error) {
    if (now === turn && !turn.isHeld) fail(turn.message,error);
  }
  /** Resolves when it sounds, or at once when it has to wait. */
  async function play(turn, player) {
    turn.player = player;
    adjust(player);
    chats.mark(turn.message.chat,{word:'Speaking',stop:{title:'Stop speaking',run:() => stop(turn.message.chat)}});
    player.addEventListener('ended',() => leave(turn.message));
    // A press of the user on the player. The end of the sound pauses it too.
    player.addEventListener('pause',() => {if (now === turn && !turn.isHeld && player.paused && !player.ended) leave(turn.message)});
    if (!recording.size) return player.play();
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
    player?.pause();
    chats.mark(message.chat);
    resolve();
    if (pause) setTimeout(next,pause); else next();
  }
  function stop(chat) {
    for (const message of queue.filter(message => message.chat === chat)) unqueue(message);
    if (now && now.message.chat === chat) leave(now.message);
  }
  function record(page, isRecording) {
    if (isRecording) recording.add(page); else recording.delete(page);
    if (recording.size && now?.player && !now.isHeld) {
      now.isHeld = true;
      now.player.pause();
    } else if (!recording.size && now?.isHeld) {
      const turn = now;
      turn.isHeld = false;
      turn.player.play().then(() => sounds(turn),error => cannotPlay(turn,error));
    }
    next();
  }

  chats.onEntry(MESSAGE,hear);
  return {
    /** What the speaker knows of a message, or undefined for one from before the window opened. */
    message:id => messages.get(id),
    /**
     * A chat with a page. chat(): its ID, which a new chat gets later. player(id) gives the audio element of a message
     * there. changed(id) runs after each change of a message in this chat. Returns {record(isRecording), talk(isTalking),
     * stop(), sounding(), leave()}. During a talk the user hears also a muted chat. stop() drops all that waits, and
     * sounding() gives the player that the user hears now.
     */
    join(chat, {player,changed}) {
      const page = {chat,player,changed};
      pages.add(page);
      return {
        record:isRecording => record(page,isRecording),
        talk(isTalking) { page.isTalking = isTalking; },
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
      const message = messages.get(id) ?? {id,chat,text,isHeard:!!state};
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
    /** The user pressed play in the player of a message. It takes the turn, and the player goes on. */
    took(id, player) {
      if (now?.player === player) return;
      const message = messages.get(id);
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
    isMuted:chat => muted().includes(chat),
    mute(chat, isMuted) {
      storage.set(MUTED,[...muted().filter(id => id !== chat),...isMuted ? [chat] : []]);
      if (isMuted) stop(chat);
    },
    /** The own voice of a chat, {model, voice}, or undefined for the one of the settings. A silent chat keeps it. */
    voiceOf:chat => voices()[chat],
    setVoice(chat, who) {
      const {[chat]:_,...others} = voices();
      storage.set(VOICES,who ? {...others,[chat]:who} : others);
    }
  };
};
