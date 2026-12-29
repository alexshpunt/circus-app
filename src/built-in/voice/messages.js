// The spoken messages in the answers: the player with the text below it. The speaker of the window plays them there, so
// the user can stop and repeat a message in place.
const MESSAGE = 'speech',STATE = 'speech-state';

/** Returns {meet(speaker)}: the speaker comes from the half in the window. */
module.exports = function addSpokenMessages(circus) {
  const {chat,kit} = circus,{esc} = kit;
  // The players outlive a redraw of the chat, which would stop them.
  const players = new Map();
  let speaker;

  function lastStates() {
    const states = new Map();
    for (const state of chat.entries(STATE)) states.set(state.id,{...states.get(state.id),reason:undefined,...state});
    return states;
  }
  function playerOf(message) {
    const {id,src} = message;
    if (!src) return;
    let player = players.get(id);
    if (player?.src !== src) {
      player = Object.assign(document.createElement('audio'),{controls:true,src});
      player.setAttribute('aria-label','Spoken message');
      speaker.adjust(player);
      player.addEventListener('play',() => speaker.took(id,player));
      players.set(id,player);
    }
    return player;
  }
  const view = circus.addToAnswers(MESSAGE,(box, {data:{id,text}}) => {
    const live = speaker?.message(id),{state,reason,said} = {...lastStates().get(id),...live?.state && {state:live.state,reason:live.reason},...live?.said && {said:live.said}};
    const player = live && playerOf(live),hasFailed = state === 'failed';
    const isComing = live?.state === 'waits' && !player;
    const look = JSON.stringify([!!player,state,reason,said,isComing,!!speaker]);
    if (box.look === look && (!player || box.contains(player))) return;
    box.look = look;
    const hadFocus = box.contains(document.activeElement);
    box.classList.add('spoken');
    const button = (label, title) => `<button type="button" class="minibtn" title="${title}" ${isComing || !speaker ? 'disabled' : ''}>${label}</button>`;
    const rest = document.createElement('div');
    rest.innerHTML = `${player || hasFailed ? '' : button(isComing ? 'Getting the sound…' : 'Listen','Hear this message')}
      <p><em>${esc(text)}</em></p>${said ? `<p>The voice used other words: ${esc(said)}</p>` : ''}
      ${hasFailed ? `<p class="spoken-problem" role="alert"><span>${esc(reason ?? 'It was not spoken.')}</span>${button('Try again','Speak the text again. The agent does not get a message.')}</p>` : ''}`;
    // The player stays where it is: it stops when it leaves the page.
    if (!player || player.parentNode !== box) box.replaceChildren(...player ? [player] : []);
    else while (player.nextSibling) player.nextSibling.remove();
    box.append(...rest.childNodes);
    const press = box.querySelector('button');
    if (press) press.onclick = () => speaker.play({id,chat:chat.id,text,hasFailed});
    if (hadFocus) (press ?? player)?.focus();
  });
  circus.on('entries',view.update);

  return {
    meet(given) {
      speaker = given;
      const page = speaker.join(chat.id,{changed:view.update,player(id) {
        const player = playerOf(speaker.message(id));
        view.update();
        return player?.isConnected ? player : undefined;
      }});
      circus.on('recording',() => page.record(circus.message.isRecording()));
      window.addEventListener('pagehide',page.leave);
      view.update();
      return page.leave;
    }
  };
};
