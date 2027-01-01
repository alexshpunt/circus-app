// The rows for the conversation without buttons: when the words of the user go to the agent, and the sound for it.
const AGENT = 'agent',NOBODY = 'nobody';
const COMPLETE = 'When the thought is complete';
const NAMES = {[AGENT]:'At once, in pieces',[NOBODY]:'After a pause'};
const NOTES = {
  [AGENT]:'The agent hears you while you speak. It waits for the end of your thought and can already look at your files. This costs more answers of the agent.',
  [NOBODY]:'Each longer pause sends your words. The agent answers then, also when you only think.'
};
const KEY_PAGES = {openrouter:'openrouter.ai/keys'};

/** setUp(judge): shows the form for the key of this service. failed(text): tells the user what went wrong. */
module.exports = function createConversationRows({kit,transcription,failed,setUp}) {
  const {menu,pickValue,esc} = kit,box = document.createElement('div');
  box.className = 'talk-rows';
  const row = (what, name) => `<div class="settings-row"><span id="talk-${what}">${name}</span><div><button class="minibtn settings-pick" data-talk="${what}" aria-labelledby="talk-${what}" title="${name}"></button></div></div>`;
  box.innerHTML = `<h3>Conversation</h3><p>Press the wave next to the empty message field and talk. The agent answers aloud.</p>
    <div class="settings-card">${row('judge','My words go')}${row('chime','Sound when they go')}</div><p class="settings-foot" data-note></p>`;
  const find = query => box.querySelector(query);
  let judges = [];

  function paint() {
    const {judge,hasChime,used} = transcription.state(),service = judges.find(({id}) => id === judge);
    const show = (what, value, values) => {find(`[data-talk=${what}]`).innerHTML = pickValue(esc(value),values.map(esc))};
    show('judge',NAMES[judge] ?? COMPLETE,[...Object.values(NAMES),COMPLETE]);
    show('chime',hasChime === false ? 'Off' : 'On',['Off','On']);
    find('[data-note]').textContent = NOTES[judge] ?? (used ? `${service?.name ?? judge} reads your words as text after each pause and decides whether you finished.` :
      'This needs your words as text. Choose who writes them in Voice messages. Until then each longer pause sends them.');
  }
  async function read() {
    try { ({judges = []} = await transcription.turns()); } catch (error) { failed(error.message); }
    paint();
  }
  async function choose(options) {
    ({judges = []} = await transcription.setTurns(options));
    paint();
  }
  async function pick(options) {
    failed('');
    try {
      await choose(options);
      if (options.hasChime) transcription.playChime();
    } catch (error) { failed(error.message); }
  }
  const menus = {
    judge() {
      const {judge} = transcription.state(),item = (id, name, more) => ({name,current:id === judge,options:{judge:id},...more});
      return [item(AGENT,NAMES[AGENT]),item(NOBODY,NAMES[NOBODY]),...judges.map(one => item(one.id,COMPLETE,{key:one.name,needed:one.isReady ? undefined : one}))];
    },
    chime() {
      const isOn = transcription.state().hasChime !== false;
      return [['On',true],['Off',false]].map(([name,hasChime]) => ({name,current:hasChime === isOn,options:{hasChime}}));
    }
  };
  box.onclick = ({target}) => {
    const button = target.closest('[data-talk]');
    if (button) menu({anchor:button,width:button.dataset.talk === 'judge' ? 340 : 160,items:menus[button.dataset.talk](),
      onPick:({options,needed}) => needed ? setUp({...needed,keyPage:KEY_PAGES[needed.id]}) : pick(options)});
  };
  transcription.watch(paint);
  paint();
  return {box,read,choose,focus:() => find('[data-talk=judge]').focus()};
};
