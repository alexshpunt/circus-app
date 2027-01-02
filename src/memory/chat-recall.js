// Whether the agent of this chat gets records with each message: as in Settings, or an own choice of this chat. The choice is
// in the list of the chats, so Circus Core and all windows have the same one.
const {create} = require('memory/dom');
const NAMES = {'':'As in Settings',on:'On',off:'Off'};

/**
 * settings(): those of this computer. projects(): those around the chat as Circus Core knows them, the nearest first. own(): 'on', 'off' or nothing. choose(value): keeps it. isFar(): the chat runs on another
 * computer, whose Circus Core has its own settings. Returns {section, isOn()}: the section for chat-options.js, and whether the
 * next message brings records.
 */
module.exports = function createChatRecall({settings,projects,own,choose,isFar}) {
  const box = create('div'),plate = create('div',{className:'button-plate'}),note = create('p',{className:'recall-note'});
  // If nobody picks records, there is nothing to turn on.
  function general() {
    const all = settings(),place = projects().find(id => all?.memory_projects?.[id]);
    const model = place ? all.memory_projects[place].model : all?.memory_model;
    return model === 'nobody' ? undefined : all?.memory_recall;
  }
  const isKnown = () => !isFar() && general() !== undefined;
  box.className = 'chat-recall';
  plate.append(...Object.entries(NAMES).map(([value,name]) => create('button',{type:'button',value,textContent:name,title:value ? `${name}, only in this chat` : 'Follow Settings → Memory'})));
  box.append(plate,note);
  function paint() {
    const choice = own() ?? '';
    for (const button of plate.children) button.setAttribute('aria-pressed',button.value === choice);
    note.textContent = choice === 'on' ? 'Only this chat: the agent gets matching records of the memory.'
      : choice === 'off' ? 'Only this chat: no message goes to the model that picks the records.'
      : `It is ${general() ? 'on' : 'off'} in Settings.`;
  }
  plate.onclick = ({target}) => {
    const button = target.closest('button');
    if (!button) return;
    choose(button.value || undefined);
    paint();
  };
  return {
    section:{title:'Records with each message',scope:'this chat',box,paint,isShown:isKnown},
    // The other computer decides by its own settings.
    isOn:() => isFar() || isKnown() && (own() ? own() === 'on' : general())
  };
};
module.exports.css = `
.chat-recall .recall-note {margin:8px 0 0;color:var(--muted)}
`;
