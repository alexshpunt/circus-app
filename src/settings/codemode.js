// Settings → Tools: which agents work with files and commands through one tool for scripts, in place of their own tools.
const {createExamples} = require('settings/examples');
const at = '09:16:12',text = lines => lines.join('\n');
const read = {kind:'read',path:'src/prices.js',text:text(['export const tax = 0.2;'])};
const test = {kind:'bash',command:'node --test',text:text(['✔ keeps the total','✔ rounds to cents']),exit:0};
const OWN = [
  {t:at,name:'read',args:read.path,durationMs:12,actions:[{...read,ms:12}]},
  {t:'09:16:15',name:'bash',args:test.command,durationMs:640,exit:0,actions:[{...test,ms:640}]}
];
const SCRIPT = [{t:at,name:'codemode',durationMs:655,source:"await read('src/prices.js'); return bash('node --test');",actions:[{...read,ms:9},{...test,ms:640}]}];

/** agents: gives [{id, name, codemode}] of this machine. codemode: whether the agent can work so. stepHtml: draws a step of the chat. */
module.exports = function createCodemodeSettings({source,agents,stepHtml,harnessIcon,esc,toast}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Tools</h2>
    <p>With scripts, an agent reads and changes files and runs commands with the same tool as Pi, and one step can do many things. Its own tools for this are off.</p>
    <ul class="settings-agents settings-codemode"></ul>
    <div data-place="examples"></div>
    <p>A change applies the next time an agent starts. An agent that works now keeps its tools. Scripts do not ask for permissions. If they do not work on this machine, the agent gets its own tools, and the chat tells why.</p>
    <p class="nowhere"></p>`;
  const rows = box.querySelector('ul'),place = box.querySelector('[data-place]'),nowhere = box.querySelector('.nowhere');
  const steps = (name, list) => `<div class="work-list">${list.map((step,index) => stepHtml(step,'sample-'+name,index)).join('')}</div>`;
  const looks = createExamples({label:'The same work in the chat',place:'chat',width:300,options:() => [
    {value:false,name:'Own tools',html:steps('own',OWN)},
    {value:true,name:'Scripts',html:steps('script',SCRIPT)}
  ]});
  place.append(looks.box);
  rows.onchange = ({target}) => {
    const settings = structuredClone(source.settings()),others = settings.codemode_agents.filter(id => id !== target.dataset.agent);
    settings.codemode_agents = target.checked ? [...others,target.dataset.agent] : others;
    source.changeSettings(settings).catch(error => {
      toast(`The settings were not saved: ${error.message}`);
      paint();
    });
  };
  function paint() {
    const {codemode_agents:chosen} = source.settings(),able = agents().filter(({codemode}) => codemode);
    const isOld = chosen === undefined,isThere = !isOld && able.length > 0;
    rows.hidden = place.hidden = !isThere;
    nowhere.textContent = isThere ? '' : isOld ? 'This needs a newer Circus Core.' : 'No agent on this machine can work with scripts. They need Linux or WSL.';
    if (!isThere) return;
    const html = able.map(({id,name}) => `<li><label class="settings-switch"><input type="checkbox" data-agent="${esc(id)}"><span class="who">${harnessIcon(id)}<span>${esc(name)}</span></span></label></li>`).join('');
    if (rows.shown !== html) rows.innerHTML = rows.shown = html;
    const on = able.filter(({id}) => chosen.includes(id));
    for (const field of rows.querySelectorAll('input')) field.checked = chosen.includes(field.dataset.agent);
    // With both ways at the same time, neither example is the one in use.
    looks.show(on.length === able.length ? true : on.length ? undefined : false);
  }
  return {id:'codemode',group:'Chat',name:'Tools',icon:'Wrench',box,paint};
};
