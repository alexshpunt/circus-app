// The choice of the one who writes the transcripts, with the models of this computer and the services below it.
// The form of a service unfolds in its row.
const createEditor = require('./editor');
const createCredit = require('./credit');
const createRows = require('./source-list'),{drawList,unfold,fold} = createRows;
const NOBODY = 'Nobody';
const messageOf = text => `<div class="u-wrap"><div class="bubble md"><audio controls></audio>${text}</div></div>`;

module.exports = function createPage({transcription,kit}) {
  const {menu,pickValue,esc,icon} = kit,{button,row,drawModel} = createRows(kit),box = document.createElement('div');
  box.className = 'voice';
  box.innerHTML = `<h2>Voice messages</h2>
    <p>Circus can turn each new voice message into text. You read it below the recording. An agent that cannot hear gets the text in place of the recording.</p>
    <div class="voice-sources">
      <div class="settings-card">
        <div class="settings-row"><span id="voiceBy">Transcribed by</span><div><button class="minibtn settings-pick" data-do="choose" aria-labelledby="voiceBy" title="Who writes the transcripts"></button></div></div>
        <div class="settings-block"><div data-place="examples"></div></div>
      </div>
      <p class="settings-foot" data-note></p><p class="settings-error" role="alert"></p>
      <h3>On this computer</h3><p>Free. The recordings stay here.</p><ul class="settings-agents" data-list="models"></ul>
      <h3>Services</h3><p>With your own key. Each new recording goes to the service that you choose.</p><ul class="settings-agents" data-list="services"></ul>
      <h3 data-programs>Other programs</h3><p data-programs>A program of this computer gets each new recording and answers with the text.</p><ul class="settings-agents" data-programs data-list="programs"></ul>
    </div>`;
  const find = query => box.querySelector(query),chooser = find('[data-do=choose]');
  const examples = kit.examples({label:'Your voice message in the chat',place:'chat',options:[
    {value:false,name:NOBODY,html:messageOf('')},
    {value:true,name:'With a transcript',html:messageOf('<p class="transcript"><em>Show the yearly price first.</em></p>')}
  ]});
  find('[data-place=examples]').replaceWith(examples.box);
  // The service in the form.
  let edited = null;
  const credit = createCredit(kit,{changed:() => paint()});
  const editor = createEditor({save:transcription.save,kit},{leave:() => closeEditor()});
  box.append(editor.form);

  const state = () => transcription.state();
  // Before the first answer of Circus Core there are none.
  const programs = () => state().programs ?? [];
  const ready = () => [...state().models,...state().services,...programs()].filter(({isReady}) => isReady);
  const inUse = () => ready().find(({id}) => id === state().used);
  const isLocal = source => state().models.includes(source);
  const isProgram = source => programs().some(({id}) => id === source.id);
  const say = text => {find('.voice-sources .settings-error').textContent = text};

  function drawService(service) {
    const {isReady,about,model,address} = service,name = service.models?.find(({id}) => id === model)?.name ?? model;
    return row(service,
      isReady ? button('edit',service,'Edit','Change') + button('remove',service,'Remove','Forget the key of') : button('edit',service,'Set up','Set up'),
      `<p>${esc(about)}</p>${isReady ? `<p class="facts">${esc([name,address].filter(Boolean).join(' · '))}</p>` : ''}${credit.draw(service)}`);
  }
  function describeUse(source) {
    if (!source) return ready().length ? 'Voice messages stay without text, and only agents that hear can get them.' :
      'Voice messages stay without text. Download a model or set up a service below.';
    if (isLocal(source)) return 'On this computer.';
    if (isProgram(source)) return `Each new recording goes to ${source.name}. Its mode “Circus” decides if the sound leaves this computer.`;
    const price = source.models?.find(({id}) => id === source.model)?.hour;
    return `Each new recording goes to ${source.address ?? source.name}.${price ? ` An hour of speech costs about $${price.toFixed(2)}.` : ''}`;
  }
  function paint() {
    const source = inUse(),names = [NOBODY,...ready().map(({name}) => name)].map(esc);
    editor.form.hidden = !edited;
    chooser.innerHTML = pickValue(esc(source?.name ?? NOBODY),names);
    chooser.disabled = !ready().length;
    examples.show(!!source);
    find('[data-note]').textContent = describeUse(source);
    say(state().problem ?? '');
    drawList(find('[data-list=models]'),state().models.map(drawModel).join(''));
    drawList(find('[data-list=services]'),state().services.map(drawService).join(''));
    for (const part of box.querySelectorAll('[data-programs]')) part.hidden = !programs().length;
    drawList(find('[data-list=programs]'),programs().map(program => row(program,'',`<p>${esc(program.isReady ? program.about : 'It is not on this computer, so new recordings stay without text.')}</p>`)).join(''));
    if (edited) unfold(box.querySelector(`[data-source="${edited.id}"]`),editor.form);
  }
  async function run(action, id) {
    say('');
    try { await transcription[action](id); } catch (error) { say(error.message); }
  }
  function closeEditor() {
    const {id} = edited;
    edited = null;
    fold(editor.form,box);
    paint();
    credit.load(transcription.credit,{isNew:true});
    find(`[data-edit="${id}"]`).focus({preventScroll:true});
  }
  chooser.onclick = () => menu({anchor:chooser,width:260,items:[
    {name:NOBODY,current:!inUse(),id:null},
    ...ready().map(source => ({name:source.name,lead:icon(isLocal(source) || isProgram(source) ? 'machine' : 'browser'),current:source === inUse(),id:source.id}))
  ],onPick:({id}) => run('use',id)});
  box.onclick = ({target}) => {
    const {edit,...actions} = target.closest('li button')?.dataset ?? {},[[action,id] = []] = Object.entries(actions);
    if (edit) {
      edited = state().services.find(service => service.id === edit);
      fold(editor.form,box);
      paint();
      editor.open(edited);
    } else if (action) run(action,id);
  };
  transcription.watch(paint);
  return {name:'Voice messages',icon:'Mic',box,paint() {
    paint();
    credit.load(transcription.credit);
  }};
};
