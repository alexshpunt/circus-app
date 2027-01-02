// Settings → Memory: who picks the records for each message, such as a decision model with its key or an extension, and how far the local model is.
const {create} = require('memory/dom');
const pickValue = require('settings/pick');
const createModelForm = require('memory/model-form');
const createScope = require('memory/recall-scope'),createRules = require('memory/recall-rules'),createTrial = require('memory/recall-trial');

const LOOK_AGAIN_MS = 1000,ADD = 'Add a model…';
/** The choice without a decision model. An older Circus Core does not know it, and no models of the user either. */
const COMPUTER = 'local';
const OF_EXTENSION = 'extension:';
const nameOf = ({id,name,by,extension}) => id === COMPUTER ? name : `${name} · ${extension ? 'Extension' : by}`;
const megabytes = bytes => Math.round(bytes / 1e6);
/** Where the texts go. A model of Pi is named by its service there. */
const serviceOf = ({by}) => by.startsWith('Pi, ') ? by.slice(4) + ', with your login in Pi' : by;

/**
 * ask(): the function of the memory of this machine, see memory/client.js, or nothing before Circus Core is there.
 * settings(), turn(isOn): the switch, which keeps the model. projects(): those of this computer, in the order of the sidebar:
 * [{place, name, depth}], see sidebar/closed-projects.js. textField: see editor/text-fields.js. openRecord(): see memory/recall-trial.js.
 */
module.exports = function createRecallSettings({ask,settings,turn,openRecord,projects,textField,esc,Pop,settingsStep}) {
  const box = create('div',{className:'memory-recall'});
  box.innerHTML = `<h3>Records with each message</h3>
    <p>Your agent gets the names and summaries of the records that help with your message. A decision model picks the right ones best. It does not chat. Messages between agents bring none: agents search with circus memory.</p>
    <p data-old hidden>This needs a newer Circus Core.</p>
    <div class="settings-card" data-picker>
      <label class="settings-switch" hidden><input type="checkbox"><span>Records come with each message</span></label>
      <div class="settings-row" hidden><span id="recallModel">Picked by</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="recallModel" title="What picks the records"></button>
        <button type="button" class="minibtn" data-key title="Type a new key for this service">Change key</button>
        <button type="button" class="minibtn" data-edit title="Change or remove this model">Change model</button></div>
        <div class="settings-more"><form novalidate hidden></form></div></div>
    </div>
    <p class="settings-foot" data-note></p>
    <p class="settings-foot" data-local aria-live="polite"></p>
    <p class="settings-error" role="alert"></p>`;
  const find = query => box.querySelector(query),row = find('.settings-row'),pick = find('.settings-pick'),form = find('form'),keyButton = find('[data-key]'),editButton = find('[data-edit]'),card = find('[data-picker]'),power = card.querySelector('.settings-switch');
  // What the machine told last, what the user waits for, and the service in the form.
  let told,choosing,edited,isAsking = false,nextLook;
  const modelForm = createModelForm({esc,Pop,save:saveModel,remove:removeModel,close:() => {
    edited = undefined;
    say('');
    draw();
    pick.focus();
  }});
  find('.settings-more').append(modelForm.box);
  const say = text => {find(':scope>.settings-error').textContent = text};
  const scope = createScope({projects,Pop,esc,own:chooseOwn,changed() {
    if (edited) closeForm();
    say('');
    draw();
  }});
  card.before(scope.box);
  /** The project that the page is for. Circus Core wants none for all projects. */
  const forProject = () => scope.place() ? {project:scope.place()} : {};
  const choice = () => createScope.choiceFor(told,projects(),scope.place());
  const rules = createRules({projects,textField,Pop,esc,catalogs:async () => (await request('GET','/memory')).catalogs,async save(changed) {
    const project = forProject();
    await request('POST','/memory/rules',{rules:changed,...project});
    // The answer can come after the user took the own choice away.
    const kept = project.project ? told.projects[project.project] : told;
    if (kept) kept.rules = changed;
    trial.outdated();
  }});
  const trial = createTrial({openRecord,projects,textField,Pop,esc,run:body => request('POST','/memory/trial',body)});
  box.append(rules.box,trial.box);
  const chosen = () => told.models.find(({id}) => id === (choosing === undefined ? choice().chosen : choosing));

  async function request(method, path, body) {
    const answer = await ask()({method,path,...body && {body}});
    if (answer.status >= 400) throw Object.assign(new Error(answer.body?.error ?? `Circus Core answered ${answer.status}`),{status:answer.status});
    return answer.body;
  }
  async function look() {
    if (isAsking || !ask()) return;
    isAsking = true;
    clearTimeout(nextLook);
    try {
      told = await request('GET','/memory/models');
      draw();
    } catch (error) {
      find('[data-old]').hidden = error.status !== 404;
      if (error.status !== 404) say('The decision models did not come: ' + error.message);
    } finally {
      isAsking = false;
    }
    if (isPicking() && told.local.state === 'loading' && box.checkVisibility()) nextLook = setTimeout(look,LOOK_AGAIN_MS);
  }
  /** Whether something picks records, in at least one project. */
  const isPicking = () => !!told && [told,...Object.values(told.projects ?? {})].some(({chosen}) => chosen);
  async function chooseOwn(project, isOwn) {
    say('');
    try {
      await request('POST','/memory/own',{project,isOwn});
      if (isOwn) told.projects[project] = {chosen:told.chosen,rules:told.rules};
      else delete told.projects[project];
      trial.outdated();
    } catch (error) {
      say('Not saved: ' + error.message);
    }
    draw();
  }
  function describeLocal({state,received,total,reason}) {
    if (!isPicking()) return '';
    if (state === 'loading') return `The local model that finds records by their meaning is loading: ${megabytes(received)} of ${megabytes(total)} MB. Until then the search uses only words.`;
    if (state === 'failed') return `The search uses only words, because the local model did not load: ${reason}. Circus tries again by itself.`;
    return '';
  }
  function draw() {
    const model = chosen(),names = ['Nobody',...told.models.map(nameOf),...canAdd() ? [ADD] : []];
    // The chosen one can be gone, such as after a logout from Pi.
    const now = choice(),picker = choosing === undefined ? now.chosen : choosing,lost = !model && picker,isAll = !scope.place();
    const lostExtension = lost && lost.startsWith(OF_EXTENSION) ? `Extension ${lost.slice(OF_EXTENSION.length)}` : undefined;
    find('[data-old]').hidden = true;
    scope.draw(told);
    card.hidden = !now.isOwn;
    rules.box.hidden = !told.rules || !now.isOwn || !picker;
    trial.box.hidden = !told.rules || !isPicking();
    if (told.rules) {
      rules.paint(now.rules,{place:scope.place(),isUnchecked:picker === COMPUTER,extension:model?.extension});
      trial.paint(told,scope.place());
    }
    row.hidden = false;
    pick.innerHTML = pickValue(esc(model ? nameOf(model) : lostExtension ?? (lost || 'Nobody')),names.map(esc));
    // Without a model it has no effect, and an older Circus Core does not know it.
    const isOn = settings()?.memory_recall;
    power.hidden = !isAll || !isPicking() || isOn === undefined;
    power.firstChild.checked = isOn;
    pick.disabled = choosing !== undefined;
    keyButton.hidden = !model?.keyPage || !!edited || choosing !== undefined;
    editButton.hidden = !model?.own || !!edited || choosing !== undefined;
    find('[data-note]').textContent = !now.isOwn ? '' : choosing !== undefined ? 'Checking if it answers… A new model also gets a test with invented records, which can take some minutes.'
      : model && isOn === false ? 'It is off. No message goes to the model, and your agents find records only when they search with circus memory. One chat can have its own choice under its three dots.'
      : model?.id === COMPUTER ? 'This computer finds at most 5 records by the words and the meaning of your message. Nothing checks them, so many do not fit. No text leaves the computer for this.'
      : model?.extension ? `Each message of yours, the answer before it and up to 100 summaries go to ${model.by}, which can send them on. This includes the records of private projects that the chat can read.`
      : model ? `Each message of yours, the answer before it and up to 100 summaries go to ${serviceOf(model)}. This includes the records of private projects that the chat can read.`
      : lostExtension ? 'This extension is off, gone or broken, so nothing checks the records. Turn it on again or choose something else.'
      : lost ? 'This model is not there any more, so nothing checks the records. Choose another one.'
      : 'Your agents get no records by themselves. They find them only when they search with circus memory. Choose what picks them to change this.';
    find('[data-local]').textContent = isOn === false ? '' : describeLocal(told.local);
  }
  /** Circus Core tries the model before it takes it. Resolves to nothing, or to the reason why the model stays unused. */
  async function tryModel(id, key) {
    say('');
    choosing = id;
    draw();
    try {
      if (key) await request('POST','/memory/key',{service:id,key});
      const project = forProject();
      await request('POST','/memory/model',{model:id,...project});
      const kept = project.project ? told.projects[project.project] : told;
      if (kept) kept.chosen = id;
      trial.outdated();
    } catch (error) {
      return error.message;
    } finally {
      choosing = undefined;
      draw();
      await look();
    }
  }
  async function choose(id, key) {
    const problem = await tryModel(id,key);
    say(problem ?? '');
    return !problem;
  }
  const canAdd = () => told.models.some(({id}) => id === COMPUTER);
  /** The model stays when it answers but picks badly, so that the user can correct it. */
  async function saveModel(draft) {
    const {id} = await request('POST','/memory/model/save',draft);
    return {id,problem:await tryModel(id)};
  }
  async function removeModel(id) {
    await request('POST','/memory/model/remove',{id});
    await look();
  }
  function openModelForm(model) {
    if (edited) closeForm();
    edited = model ?? {};
    say('');
    draw();
    modelForm.open(model);
  }
  function openForm(model) {
    modelForm.hide();
    edited = model;
    form.hidden = false;
    form.innerHTML = `<label class="settings-field"><span>Key for ${esc(model.by)}</span><input type="password" autocomplete="off" spellcheck="false" placeholder="${model.isReady ? 'Saved. Type a new one to replace it.' : ''}"></label>
      <p class="facts"><a href="${esc(model.keyPage)}" target="_blank" rel="noopener noreferrer">Get a key</a> · It stays on this computer.</p>
      <div class="settings-actions"><button type="button" class="minibtn" data-cancel title="Leave without a change">Cancel</button><button class="mainbtn" title="Try the key and save it">Save</button></div>`;
    say('');
    draw();
    form.querySelector('input').focus();
  }
  // What the user typed does not stay in the page.
  function closeForm() {
    edited = undefined;
    modelForm.hide();
    form.hidden = true;
    form.replaceChildren();
    say('');
    draw();
    pick.focus();
  }
  form.onclick = ({target}) => {if (target.closest('[data-cancel]')) closeForm()};
  // The form unfolds in the page, so Escape closes it and not the settings.
  form.onkeydown = event => {
    // No state: Escape only closes the form.
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    closeForm();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const field = form.querySelector('input'),save = form.querySelector('.mainbtn'),key = field.value.trim();
    if (save.disabled) return;
    say(key ? '' : 'Paste the key.');
    if (!key) return field.focus();
    save.disabled = field.readOnly = true;
    save.textContent = 'Checking…';
    const works = await choose(edited.id,key);
    if (!form.contains(field)) return;
    if (works) return closeForm();
    save.disabled = field.readOnly = false;
    save.textContent = 'Save';
    field.focus();
  };
  power.onchange = ({target}) => turn(target.checked);
  keyButton.onclick = () => openForm(chosen());
  editButton.onclick = () => openModelForm(chosen());
  pick.onclick = () => Pop.open({anchor:pick,width:260,onPick:item => item.run(),items:[
    {name:'Nobody',current:!choice().chosen,run:() => choose(null)},
    ...told.models.map(model => ({name:nameOf(model),desc:model.isReady ? (model.own ?? model.extension)?.about || undefined : 'Needs a key',current:model.id === choice().chosen,run:() => {
      if (!model.isReady) return openForm(model);
      if (edited) closeForm();
      return choose(model.id);
    }})),
    ...canAdd() ? [{name:ADD,desc:'Each decision model with an address, with or without a key',run:() => openModelForm()}] : []
  ]});
  return {box,paint() {if (told) draw()},async shown() {
    say('');
    await look();
    if (told?.rules) await rules.load();
  }};
};
module.exports.css = createRules.css + createTrial.css + `
.memory-recall {display:grid;gap:8px}
.memory-recall form:not([hidden]) {display:grid;gap:8px}
.memory-recall form .settings-pick {width:max-content}
.memory-recall form .settings-error:empty {display:none}
.memory-recall .facts a {color:var(--panel-accent);text-underline-offset:3px}
`;
