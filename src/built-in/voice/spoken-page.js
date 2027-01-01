// Settings → Spoken messages: who speaks for the agents, with which voice, how fast and in which chats, and the conversation
// without buttons.
const createEditor = require('./editor');
const createCredit = require('./credit');
const createRows = require('./source-list'),{drawList,unfold,fold} = createRows;
const createSample = require('./sample');
const createConversationRows = require('./conversation-rows');
const HERE = 'Only the open chat',EVERYWHERE = 'All chats',SPEEDS = [1,1.25,1.5,1.75,2];
const ABOUT = {
  openrouter:'Voices of ElevenLabs, Google, Qwen and others.',
  openai:'Sounds natural, but can say a text in other words. The chat shows then what it said.',
  server:'Your gateway or your model on another computer.'
};
const SAID = '<p><em>The tests passed.</em></p>';
const speedName = speed => `${speed}×`;

/** speech: see speech.js. It comes from the window half, so the page is there before it. */
module.exports = function createSpokenPage({kit,transcription}) {
  const {menu,pickValue,esc,icon} = kit,{button,row,drawModel} = createRows(kit),box = document.createElement('div');
  box.className = 'voice';
  const pick = (what, name) => `<div class="settings-row" data-row="${what}"><span id="say-${what}">${name}</span><div>${what === 'voice' ? '<button class="minibtn" data-listen></button>' : ''}<button class="minibtn settings-pick" data-pick="${what}" aria-labelledby="say-${what}" title="${name}"></button></div></div>`;
  box.innerHTML = `<h2>Spoken messages</h2>
    <p>An agent can say a short message aloud, for example that the tests passed. The agent decides what to say. The message stays in the chat with its text.</p>
    <div class="voice-sources"><div class="settings-card"><div class="settings-block"><div data-place="on"></div></div>${pick('model','Voice model')}${pick('voice','Voice')}${pick('speed','Speed')}${pick('chats','Agents speak in')}</div>
      <p class="settings-foot" data-note></p><p class="settings-error" role="alert"></p>
      <p class="settings-foot" data-quiet>To keep one agent silent, press the right button on its chat and choose <b>Turn Off Speech</b>. Another voice for one chat is behind the three dots at its top.</p>
      <div data-place="conversation"></div>
      <h3>On this computer</h3><p>Free. The text stays here.</p><ul class="settings-agents" data-list="here"></ul>
      <h3>Services</h3><p>With the same keys as for <b>Voice messages</b>. Each spoken text goes to the service that you choose.</p><ul class="settings-agents" data-list="services"></ul>
    </div>`;
  const find = query => box.querySelector(query);
  let speech,edited = null;
  const choices = kit.examples({label:'A spoken message in the chat',place:'chat',options:[
    {value:true,name:'Agents can speak',html:`<div class="spoken"><audio controls></audio>${SAID}</div>`},
    {value:false,name:'Agents only write',html:`<div class="spoken"><button class="minibtn">Listen</button>${SAID}</div>`}
  ],choose:value => change({[value ? 'on' : 'off']:true})});
  find('[data-place=on]').replaceWith(choices.box);
  const credit = createCredit(kit,{changed:() => paint()});
  const editor = createEditor({save:options => speech.connect(options),kit,speaks:true},{leave() {
    const {id} = edited;
    edited = null;
    fold(editor.form,box);
    paint();
    credit.load(speech.credit,{isNew:true});
    find(`[data-setup="${id}"]`).focus({preventScroll:true});
  }});
  box.append(editor.form);

  const conversation = transcription && createConversationRows({kit,transcription,failed:text => say(text),setUp(judge) {
    // One form at a time.
    if (editor.form.childElementCount) editor.close();
    edited = judge;
    judgeEditor.open(judge);
    paint();
  }});
  if (conversation) find('[data-place=conversation]').replaceWith(conversation.box);
  else find('[data-place=conversation]').remove();
  const judgeEditor = createEditor({save:({id,key}) => conversation.choose({judge:id,key}),kit,speaks:true},{leave() {
    edited = null;
    paint();
    conversation.focus();
  }});
  judgeEditor.form.className = 'voice-card';
  (conversation?.box ?? find('[data-list=here]')).after(judgeEditor.form);
  const state = () => speech?.state();
  const model = () => state().models.find(({id}) => id === state().model);
  /** A model of this computer has none. */
  const serviceOf = ({service}) => state().services.find(({id}) => id === service);
  const say = text => {find('.voice-sources .settings-error').textContent = text};
  const sample = createSample({speech:() => speech,failed:say,changed:() => paint()});
  const playSample = () => {
    say('');
    return sample.play('settings');
  };

  function describe(chosen) {
    if (!chosen) return 'Agents only write. To let them speak, download a model or set up a service below.';
    if (!state().isOn) return 'Agents only write.';
    const service = serviceOf(chosen);
    if (!service) return 'The sound is made on this computer.';
    const {name,address} = service;
    return `Each spoken text goes to ${address ?? name}.${chosen.minute ? ` A minute of speech costs about $${chosen.minute}.` : ''}`;
  }
  function drawService(service) {
    const [label,hint] = service.isReady ? ['Edit','Change'] : ['Set up','Set up'];
    return row(service,button('setup',service,label,hint),`<p>${ABOUT[service.id] ?? ''}</p>${credit.draw(service)}`);
  }
  function paint() {
    for (const {form} of [editor,judgeEditor]) form.hidden = !edited || !form.childElementCount;
    if (conversation) conversation.box.hidden = true;
    if (!state()) return say(speech?.problem() ?? '');
    const {isOn,models,voice,speed,chats,here,services} = state(),chosen = model(),speaks = isOn && !!chosen;
    choices.show(speaks,!chosen);
    if (conversation) conversation.box.hidden = !speaks;
    find('[data-note]').textContent = describe(chosen);
    for (const place of [...box.querySelectorAll('[data-row]'),find('[data-quiet]')]) place.hidden = !speaks;
    if (chosen) {
      const {name = voice} = chosen.voices.find(({id}) => id === voice) ?? {};
      const show = (what, value, values) => {find(`[data-pick=${what}]`).innerHTML = pickValue(esc(value),values.map(esc))};
      show('model',chosen.name,models.map(({name}) => name));
      show('voice',name,chosen.voices.map(({name}) => name));
      show('speed',speedName(speed),SPEEDS.map(speedName));
      show('chats',chats === 'all' ? EVERYWHERE : HERE,[EVERYWHERE,HERE]);
      const listen = find('[data-listen]');
      listen.textContent = sample.playing() ? 'Stop' : 'Listen';
      listen.title = sample.playing() ? 'Stop the sample' : 'Hear a sample of this voice';
    }
    drawList(find('[data-list=here]'),here.map(drawModel).join(''));
    drawList(find('[data-list=services]'),services.map(drawService).join(''));
    if (edited && !judgeEditor.form.childElementCount) unfold(box.querySelector(`[data-source="${edited.id}"]`),editor.form);
  }

  async function change(options, isHeard) {
    say('');
    sample.stop();
    try {
      await speech.set(options);
      if (isHeard) return playSample();
    } catch (error) { say(error.message); }
    paint();
  }
  async function run(action, id) {
    say('');
    if (action === 'remove') sample.stop();
    try { await speech[action](id); } catch (error) { say(error.message); }
  }
  const menus = {
    model:() => state().models.map(one => ({name:one.name,lead:icon(serviceOf(one) ? 'browser' : 'machine'),value:serviceOf(one)?.name,current:one.id === state().model,options:{model:one.id}})),
    voice:() => model().voices.map(({id,name}) => ({name,current:id === state().voice,options:{voice:id},isHeard:true})),
    speed:() => SPEEDS.map(speed => ({name:speedName(speed),current:speed === state().speed,options:{speed},isHeard:true})),
    chats:() => [[HERE,'open'],[EVERYWHERE,'all']].map(([name,chats]) => ({name,current:chats === state().chats,options:{chats}}))
  };
  box.onclick = ({target}) => {
    const button = target.closest('.voice-sources button');
    if (!button || conversation?.box.contains(button)) return;
    const {pick,setup,listen,...actions} = button.dataset,[[action,id] = []] = Object.entries(actions);
    if (pick) menu({anchor:button,width:pick === 'model' ? 300 : 220,items:menus[pick](),onPick:({options,isHeard}) => change(options,isHeard)});
    else if (setup) {
      sample.stop();
      if (judgeEditor.form.childElementCount) judgeEditor.close();
      if (editor.form.childElementCount) editor.close();
      edited = state().services.find(({id}) => id === setup);
      fold(editor.form,box);
      paint();
      editor.open(edited);
    } else if (action) run(action,id);
    else if (sample.playing()) {
      sample.stop();
      paint();
    } else playSample();
  };
  return {
    page:{name:'Spoken messages',icon:'Megaphone',box,paint() {
      paint();
      speech?.read();
      if (speech) credit.load(speech.credit);
      conversation?.read();
    }},
    /** Returns the way back. */
    meet(given) {
      speech = given;
      paint();
      return speech.watch(paint);
    }
  };
};
