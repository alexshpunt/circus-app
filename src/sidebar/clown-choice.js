// What runs a new clown: its model and its reasoning level, below the row of agents in the dialog.
const belowButton = require('below-button');
const USUAL_MODEL = 'Its usual model',NORMAL_LEVEL = 'medium',FLAT_MODELS = 12;

const clownChoiceHtml = () => `<div class="clown-choice"><button type="button" class="clown-button" id="clown-model" value="model" aria-haspopup="menu" aria-expanded="false"><span></span>${chevron()}</button>
  <button type="button" class="clown-button" id="clown-level" value="level" title="Reasoning" aria-haspopup="menu" aria-expanded="false"><span></span>${chevron()}</button></div>`;

/** agents: see settings/agents.js. Returns {get(), set({agent, model, level})}. */
function connectClownChoice(agents) {
  const place = $('.clown-choice'),[modelButton,levelButton] = place.querySelectorAll('button');
  const menu = require('row-menu')({root:place,name:'clown-menu'}),none = {name:USUAL_MODEL,run:() => pick()};
  let choice = {},loading = false;
  // The dialog is modal, so the menu stands in it. A press on a row is no press on a button of the dialog.
  place.onclick = event => event.stopPropagation();
  const agent = () => agents.list().find(({id}) => id === choice.agent) ?? {models:[],recent:[],levels:() => []};
  const levels = () => choice.model ? agent().levels(choice.model) : [];
  function paint() {
    const model = agent().models.find(({key}) => key === choice.model);
    modelButton.disabled = loading;
    modelButton.firstChild.textContent = loading ? 'Loading…' : model?.id ?? choice.model ?? USUAL_MODEL;
    modelButton.title = choice.model ?? 'Model';
    levelButton.hidden = !choice.level;
    levelButton.firstChild.textContent = choice.level ?? '';
  }
  function set(next) {
    choice = next;
    paint();
  }
  function pick(model) {
    const offered = model ? agent().levels(model) : [];
    set({agent:choice.agent,model,level:[choice.level,NORMAL_LEVEL].find(level => offered.includes(level)) ?? offered[0]});
  }
  const show = (rows, button) => menu.open(rows,belowButton(button,shell.page),button);
  const modelRow = ({key,id}) => ({name:id,title:key,chosen:key === choice.model,run:() => pick(key)});
  function showModels() {
    const {models,recent} = agent(),makers = [...new Set(models.map(({from}) => from))],usual = {...none,chosen:!choice.model};
    if (models.length <= FLAT_MODELS) return show([usual,{},...models.map(modelRow)],modelButton);
    // An agent can have hundreds of models, so the rest is behind the names of their makers.
    show([usual,...(recent.length ? [{},...recent.map(modelRow)] : []),{},
      ...makers.map(maker => ({name:maker || 'Other models',run:() => show(models.filter(({from}) => from === maker).map(modelRow),modelButton)}))],modelButton);
  }
  modelButton.onclick = async () => {
    if (menu.isOpen()) return menu.close();
    const {agent:id} = choice;
    if (!agent().models.length && agents.learn) {
      loading = true;
      paint();
      const error = await agents.learn(id).then(() => undefined,error => error);
      loading = false;
      if (!modelButton.isConnected) return;
      paint();
      if (error) $('#validation').textContent = error.message;
      // The user went on to another agent.
      if (error || choice.agent !== id) return;
    }
    showModels();
  };
  levelButton.onclick = () => menu.isOpen() ? menu.close()
    : show(levels().map(level => ({name:level,chosen:level === choice.level,run:() => set({...choice,level})})),levelButton);
  return {get:() => choice,set};
}
