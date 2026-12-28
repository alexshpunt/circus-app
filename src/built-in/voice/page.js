// The choice of the one who writes the transcripts, with the models of this computer and the services below it.
// The form of a service takes the place of all that.
const createEditor = require('./editor');
const NOBODY = 'Nobody';

const size = megabytes => megabytes < 1000 ? `${megabytes} MB` : `${(megabytes / 1000).toFixed(1)} GB`;

module.exports = function createPage({transcription,kit}) {
  const {menu,pickValue,esc,icon} = kit,box = document.createElement('div');
  box.className = 'voice';
  box.innerHTML = `<h2>Voice messages</h2>
    <p>Circus can turn each new voice message into text. You read it below the recording. An agent that cannot hear gets the text in place of the recording.</p>
    <div class="voice-sources">
      <div class="settings-row"><span id="voiceBy">Transcribed by</span><div><button class="minibtn settings-pick" data-do="choose" aria-labelledby="voiceBy" title="Who writes the transcripts"></button></div></div>
      <p data-note></p><p class="settings-error" role="alert"></p>
      <h3>On this computer</h3><p>Free. The recordings stay here.</p><ul class="settings-agents" data-list="models"></ul>
      <h3>Services</h3><p>With your own key. Each new recording goes to the service that you choose.</p><ul class="settings-agents" data-list="services"></ul>
    </div>`;
  const find = query => box.querySelector(query),chooser = find('[data-do=choose]');
  const shown = {models:'',services:''};
  // The service in the form.
  let edited = null;
  const editor = createEditor({save:transcription.save,kit},{leave:() => closeEditor()});
  box.append(editor.form);

  const state = () => transcription.state();
  const ready = () => [...state().models,...state().services].filter(({isReady}) => isReady);
  const inUse = () => ready().find(({id}) => id === state().used);
  const isLocal = source => state().models.includes(source);
  const say = text => {find('.voice-sources .settings-error').textContent = text};
  const button = (action, {id,name}, label, hint, look = 'minibtn') =>
    `<button class="${look}" data-${action}="${id}" title="${esc(`${hint} ${name}`)}">${label}</button>`;
  const row = (source, buttons, lines, note = '') => `<li><div class="settings-agent"><span class="who">${esc(source.name)}${note && `<small>${note}</small>`}</span>${buttons}</div>${lines}</li>`;

  function drawModel(model) {
    const {isReady,megabytes,loaded,about} = model,isLoading = loaded !== undefined;
    return row(model,
      isLoading ? button('cancel',model,'Cancel','Stop the download of') :
        isReady ? button('remove',model,'Remove','Delete the file of') : button('download',model,'Download','Download'),
      `<p>${esc(about)}</p>${isLoading ? `<progress max="${megabytes}" value="${loaded}" aria-label="Download of ${esc(model.name)}"></progress>` : ''}`,
      isLoading ? `${size(loaded)} of ${size(megabytes)}` : size(megabytes));
  }
  function drawService(service) {
    const {isReady,about,model,address} = service,name = service.models?.find(({id}) => id === model)?.name ?? model;
    return row(service,
      isReady ? button('edit',service,'Edit','Change') + button('remove',service,'Remove','Forget the key of') : button('edit',service,'Set up','Set up'),
      `<p>${esc(about)}</p>${isReady ? `<p class="facts">${esc([name,address].filter(Boolean).join(' · '))}</p>` : ''}`);
  }
  function describeUse(source) {
    if (!source) return ready().length ? 'Voice messages stay without text, and only agents that hear can get them.' :
      'Voice messages stay without text. Download a model or set up a service below.';
    if (isLocal(source)) return 'On this computer.';
    const price = source.models?.find(({id}) => id === source.model)?.hour;
    return `Each new recording goes to ${source.address ?? source.name}.${price ? ` An hour of speech costs about $${price.toFixed(2)}.` : ''}`;
  }
  function paint() {
    const source = inUse(),names = [NOBODY,...ready().map(({name}) => name)].map(esc);
    find('.voice-sources').hidden = !!edited;
    editor.form.hidden = !edited;
    chooser.innerHTML = pickValue(esc(source?.name ?? NOBODY),names);
    chooser.disabled = !ready().length;
    find('[data-note]').textContent = describeUse(source);
    say(state().problem ?? '');
    draw('models',state().models.map(drawModel).join(''));
    draw('services',state().services.map(drawService).join(''));
  }
  // A download draws several times each second. The button under the pointer or with the focus stays the same one.
  function draw(list, next) {
    if (shown[list] === next) return;
    const place = find(`[data-list=${list}]`),focused = place.contains(document.activeElement) && document.activeElement.closest('li');
    const at = focused ? [...place.children].indexOf(focused) : -1;
    const fresh = document.createElement('ul');
    fresh.innerHTML = shown[list] = next;
    for (const [index,item] of [...fresh.children].entries()) {
      const old = place.children[index],bar = old?.querySelector('progress'),now = item.querySelector('progress');
      if (bar && now) {
        bar.value = now.value;
        old.querySelector('small').textContent = item.querySelector('small').textContent;
      } else if (!old) place.append(item);
      else if (old.outerHTML !== item.outerHTML) old.replaceWith(item);
    }
    if (at >= 0 && !place.contains(document.activeElement)) place.children[at].querySelector('button').focus();
  }
  async function run(action, id) {
    say('');
    try { await transcription[action](id); } catch (error) { say(error.message); }
  }
  function closeEditor() {
    const {id} = edited;
    edited = null;
    paint();
    find(`[data-edit="${id}"]`).focus();
  }
  chooser.onclick = () => menu({anchor:chooser,width:260,items:[
    {name:NOBODY,current:!inUse(),id:null},
    ...ready().map(source => ({name:source.name,lead:icon(isLocal(source) ? 'machine' : 'browser'),current:source === inUse(),id:source.id}))
  ],onPick:({id}) => run('use',id)});
  box.onclick = ({target}) => {
    const {edit,...actions} = target.closest('li button')?.dataset ?? {},[[action,id] = []] = Object.entries(actions);
    if (edit) {
      edited = state().services.find(service => service.id === edit);
      paint();
      editor.open(edited);
    } else if (action) run(action,id);
  };
  transcription.watch(paint);
  return {name:'Voice messages',icon:'Mic',box,paint};
};
