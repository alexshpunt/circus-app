// The goal of the chat: the card of a proposal in the answers, and the line above the message field. The agent proposes it
// with `circus goal`, see core.ts, and only the user confirms or clears it here.
const state = require('./state');

module.exports = function showGoal(circus) {
  const {chat,kit} = circus,{esc} = kit,{TYPE} = state;
  circus.addStyles(require('./styles'));
  const read = () => state.read(chat.entries(TYPE));
  // The proposals with a decision that is on its way.
  const sending = new Set();

  /** Tells the agent and stores the decision. note goes with the next message, and words wake the agent now. */
  async function decide(proposal, event, comment) {
    const {id,title,objective,kind} = proposal,about = `your proposed goal “${title}”`;
    const words = {confirmed:`The user confirmed ${about}`,rejected:`The user rejected ${about}`,commented:`The user wrote about ${about} and has not decided yet`}[event];
    const {goal} = read(),stays = event === 'rejected' && goal ? ` The goal “${goal.title}” stays.` : '';
    const context = event === 'confirmed' ? state.contextOf({title,objective,kind}) : undefined;
    sending.add(id);
    view.update();
    try {
      await chat.addEntry(TYPE,{event,proposal:id,...comment && {text:comment}},
        {context,note:comment ? undefined : `${words}.${event === 'confirmed' ? ' It is active now.' : stays}`});
      if (comment) await chat.tell('Goal',`${words}:${stays} ${comment}`);
    } catch (error) {
      kit.toast(`The goal was not changed: ${error.message}`);
    }
    sending.delete(id);
    view.update();
  }

  function drawCard(box, proposal, current) {
    const {title,objective,kind,comment} = proposal,replaces = current?.status === 'active' ? current.title : '';
    box.innerHTML = `<section class="ask goal-card"><div class="ask-head"><strong>Goal proposal: ${esc(title)}</strong></div>
      <p>${esc(objective)}</p><p class="goal-fact">${esc(state.KINDS[kind])}</p>${replaces ? `<p class="goal-fact">Replaces the current goal: ${esc(replaces)}</p>` : ''}${comment ? `<p class="goal-fact">Your comment: ${esc(comment)}</p>` : ''}
      <textarea rows="2" aria-label="Comment for the agent" placeholder="Comment for the agent"></textarea>
      <div class="ask-actions"><button type="button" class="minibtn" data-do="rejected" title="Do not take this goal">Reject</button>
        <button type="button" class="minibtn" data-do="commented" title="Send the comment without a decision (Ctrl+Enter)" hidden>Send comment</button>
        <button type="button" class="mainbtn" data-do="confirmed" title="Make this the goal of the chat">Confirm</button></div></section>`;
    const field = box.querySelector('textarea'),send = box.querySelector('[data-do=commented]');
    const press = event => {
      const text = field.value.trim();
      if (event !== 'commented' || text) decide(proposal,event,text);
    };
    field.oninput = () => send.hidden = !field.value.trim();
    field.onkeydown = event => {
      if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
      event.preventDefault();
      press('commented');
    };
    for (const button of box.querySelectorAll('[data-do]')) button.onclick = () => press(button.dataset.do);
  }

  const OUTCOMES = {rejected:'rejected',replaced:'replaced by a newer one',cleared:'cleared'};
  const note = (words, text) => `<div class="goal-note"><p>${esc(words)}</p>${text ? `<p>${esc(text)}</p>` : ''}</div>`;
  function draw(box, {data}) {
    if (data.event !== 'proposed') {
      const words = {finished:'Goal finished',blocked:'Goal blocked',cleared:'Goal cleared'}[data.event];
      box.innerHTML = note(`${words}: ${data.title}`,data.reason);
      return;
    }
    const {goal,proposals,pending} = read(),proposal = proposals.get(data.id);
    if (!proposal) return;
    box.dataset.goal = data.id;
    // A redraw would take away what the user types, so the card stays while nothing of it changed.
    const look = JSON.stringify([proposal.outcome,proposal.comment,pending === proposal && goal?.title]);
    if (box.look !== look) {
      box.look = look;
      if (proposal.outcome === 'confirmed') box.innerHTML = note(`Goal confirmed: ${proposal.title}`,proposal.objective);
      else if (proposal.outcome) box.innerHTML = note(`Proposed goal ${OUTCOMES[proposal.outcome]}: ${proposal.title}`);
      else drawCard(box,proposal,goal);
    }
    for (const control of box.querySelectorAll('button,textarea')) control.disabled = sending.has(data.id);
  }
  const view = circus.addToAnswers(TYPE,draw,{shows:({data}) => ['proposed','finished','blocked','cleared'].includes(data.event)});

  /** The line of the proposal that waits, or of the goal. */
  const line = circus.addView('end-of-chat',place => {
    const {goal,pending} = read(),shown = pending ?? (goal?.status !== 'finished' && goal);
    if (!shown) return;
    const row = Object.assign(document.createElement('button'),{type:'button',className:'view-row',title:'Show the goal in the chat'});
    const word = pending ? 'waits for you' : shown.status === 'blocked' ? 'blocked' : shown.kind === 'standing' ? 'standing' : '';
    row.innerHTML = `${kit.icon('flag')}<span>Goal: ${esc(shown.title)}</span><small>${word}</small>`;
    row.onclick = () => {
      const card = document.querySelector(`[data-goal="${CSS.escape(shown.id)}"]`);
      if (card) chat.showPlace(card);
      // No state: the card is missing only when the chat has loaded a part of its history.
      else kit.toast('The card of this goal is in an earlier part of the chat.');
    };
    const box = Object.assign(document.createElement('div'),{className:'goal-line'});
    box.append(row);
    if (!pending) {
      const clear = Object.assign(document.createElement('button'),{type:'button',className:'icon-button',title:'Clear the goal',innerHTML:kit.cross});
      clear.setAttribute('aria-label','Clear the goal');
      clear.onclick = async () => {
        clear.disabled = true;
        try {
          await chat.addEntry(TYPE,{event:'cleared',title:shown.title},{context:'',note:`The user cleared the goal “${shown.title}” of this session. Do not work towards it any more.`});
        } catch (error) {
          kit.toast(`The goal was not cleared: ${error.message}`);
          clear.disabled = false;
        }
      };
      const place = Object.assign(document.createElement('span'),{className:'goal-clear'});
      place.append(clear);
      box.append(place);
    }
    place.append(box);
  });
  circus.on('entries',() => {
    view.update();
    line.update();
  });
};
