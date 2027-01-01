// The spoken messages in the answers: the player with the text below it. The speaker of the window plays them there, so
// the user can stop and repeat a message in place. The player is there at once, and its sound comes when the user sees it.
const createSoundLevel = require('./sound-level');

const MESSAGE = 'speech',STATE = 'speech-state';
// The sound is there before the user scrolls to its message.
const NEAR = '300px';
// Such a message has no state yet when the speaker still decides about it.
const NEW_MS = 60_000;
const UNSAID = new Set(['early','idle']);

/** Returns {meet(speaker, speech)}: both come from the half in the window. */
module.exports = function addSpokenMessages(circus) {
  const {chat,kit} = circus,{esc} = kit;
  // The players outlive a redraw of the chat, which would stop them.
  const players = new Map(),levelOf = createSoundLevel();
  let speaker,page;

  function lastStates() {
    const states = new Map();
    for (const state of chat.entries(STATE)) states.set(state.id,{...states.get(state.id),reason:undefined,...state});
    return states;
  }
  function playerOf(message) {
    const {id,src} = message;
    let player = players.get(id);
    if (!player) {
      player = Object.assign(document.createElement('audio'),{controls:true});
      player.setAttribute('aria-label','Spoken message');
      player.addEventListener('play',() => speaker.took(id,player));
      players.set(id,player);
    }
    if (src && player.src !== src) {
      player.src = src;
      speaker.adjust(player);
    }
    return player;
  }
  const load = box => {if (box.isSeen && box.message) speaker?.load(box.message)};
  const seen = new IntersectionObserver(changes => {
    for (const {isIntersecting,target} of changes) if (isIntersecting) {
      seen.unobserve(target);
      target.isSeen = true;
      load(target);
    }
  },{rootMargin:NEAR});
  const view = circus.addToAnswers(MESSAGE,(box, {data:{id,text}}) => {
    const live = speaker?.message(id),{state,reason,said} = {...lastStates().get(id),...live?.state && {state:live.state,reason:live.reason},...live?.said && {said:live.said}};
    const hasFailed = state === 'failed';
    // While speech was off, only a press of the user may give the text to a service.
    const hasPlayer = live?.src || !(hasFailed || state === 'off' || live?.isMissing && state !== 'waits');
    const player = hasPlayer && playerOf({id,src:live?.src});
    if (!box.message) seen.observe(box);
    box.message = {id,chat:chat.id,text,state};
    load(box);
    const look = JSON.stringify([!!player,state,reason,said,!!speaker]);
    if (box.look === look && (!player || box.contains(player))) return;
    box.look = look;
    const hadFocus = box.contains(document.activeElement);
    box.classList.add('spoken');
    const button = (label, title) => `<button type="button" class="minibtn" title="${title}" ${speaker ? '' : 'disabled'}>${label}</button>`;
    const rest = document.createElement('div');
    rest.innerHTML = `${player || hasFailed ? '' : button('Listen','Hear this message')}
      <p><em>${esc(text)}</em></p>${said ? `<p>The voice used other words: ${esc(said)}</p>` : ''}
      ${hasFailed ? `<p class="spoken-problem" role="alert"><span>${esc(reason ?? 'It was not spoken.')}</span>${button('Try again','Speak the text again. The agent does not get a message.')}</p>` : ''}`;
    // The player stays where it is: it stops when it leaves the page.
    if (!player || player.parentNode !== box) box.replaceChildren(...player ? [player] : []);
    else while (player.nextSibling) player.nextSibling.remove();
    box.append(...rest.childNodes);
    const press = box.querySelector('button');
    if (press) press.onclick = () => speaker.play({id,chat:chat.id,text,hasFailed});
    if (hadFocus) (press ?? player)?.focus();
  },{shows({time,data:{id}}) {
    // An answer that came too early would part the pieces of a thought, and one outside of a conversation was no message.
    // The agent answers both again.
    const state = speaker?.message(id)?.state ?? lastStates().get(id)?.state;
    // A new message without a state is still open. Only a conversation shows it then, so that no other one gets a sound.
    return state ? !UNSAID.has(state) : page?.isTalking() && !page.isYielding() || Date.now() - time > NEW_MS;
  }});
  circus.on('entries',view.update);

  return {
    meet(given, speech) {
      speaker = given;
      page = speaker.join(() => chat.id,{changed:view.update,show(id) {
        const player = players.get(id);
        if (player?.isConnected) chat.showPlace(player.parentElement);
      },player(id) {
        const player = playerOf(speaker.message(id));
        view.update();
        return player?.isConnected ? player : undefined;
      }});
      circus.on('commands',() => page.write(chat.commands()));
      circus.on('recording',() => page.record(circus.message.isRecording()));
      window.addEventListener('pagehide',page.leave);
      const voice = circus.addSpeaker({isOn:() => !!speech.state()?.isOn,talk:page.talk,yield:page.yield,overtake:page.overtake,drop:page.stop,level() {
        const player = page.sounding();
        return player && levelOf(player);
      }});
      const stopWatching = speech.watch(voice.update);
      view.update();
      return () => {
        stopWatching();
        voice.remove();
        page.leave();
        page = undefined;
      };
    }
  };
};
