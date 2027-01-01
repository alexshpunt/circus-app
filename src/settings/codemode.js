// Settings → Tools: which agents work with files and commands through one tool for scripts, in place of their own tools.
const {createExamples} = require('settings/examples');
const text = lines => lines.join('\n');
const read = {kind:'read',path:'src/prices.js',text:text(['export const tax = 0.2;','export const rounding = 1;']),ms:9};
const edit = {kind:'edit',path:'src/prices.js',before:'export const rounding = 1;',after:'export const rounding = 0.01;',ms:14};
const test = {kind:'run',command:'node --test',output:text(['✔ keeps the total','✔ rounds to cents']),exit:0,ms:640};
const step = (t, name, action) => ({t,name,durationMs:action.ms,exit:action.exit,actions:[action]});
const OWN = [step('09:16:12','read',read),step('09:16:15','edit',edit),step('09:16:19','bash',test)];
const SCRIPT = [{t:'09:16:12',name:'codemode',durationMs:663,open:true,actions:[read,edit,test],
  source:"await edit('src/prices.js', text => text.replace('rounding = 1', 'rounding = 0.01'));\nreturn bash('node --test');"}];

/** agents: gives [{id, name, codemode}] of this machine. codemode: whether the agent can work so. stepHtml: draws a step of the chat. */
module.exports = function createCodemodeSettings({source,agents,stepHtml,harnessIcon,esc,toast}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Tools</h2>
    <p>With scripts, an agent reads and changes files and runs commands with the same tool as Pi, and one step can do many things. Its own tools for this are off.</p>
    <ul class="settings-agents settings-codemode"></ul>
    <div class="settings-card codemode-looks"><div class="settings-block"><div data-place="examples"></div></div></div>
    <p class="settings-foot">A change applies the next time an agent starts. An agent that works now keeps its tools. Scripts do not ask for permissions. If they do not work on this machine, the agent gets its own tools, and the chat tells why.</p>
    <p class="nowhere"></p>`;
  const rows = box.querySelector('ul'),place = box.querySelector('.codemode-looks'),nowhere = box.querySelector('.nowhere');
  const steps = (name, list) => `<div class="work-list">${list.map((step,index) => stepHtml(step,'sample-'+name,index)).join('')}</div>`;
  const looks = createExamples({label:'The same work in the chat',place:'chat',width:400,options:() => [
    {value:false,name:'Own tools',html:steps('own',OWN)},
    {value:true,name:'Scripts',html:steps('script',SCRIPT)}
  ]});
  box.querySelector('[data-place]').append(looks.box);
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
    const html = able.map(({id,name}) => `<li><label class="settings-switch settings-agent"><input type="checkbox" data-agent="${esc(id)}"><span class="who">${harnessIcon(id)}<span>${esc(name)}</span></span></label></li>`).join('');
    if (rows.shown !== html) rows.innerHTML = rows.shown = html;
    const on = able.filter(({id}) => chosen.includes(id));
    for (const field of rows.querySelectorAll('input')) field.checked = chosen.includes(field.dataset.agent);
    // With both ways at the same time, neither example is the one in use.
    looks.show(on.length === able.length ? true : on.length ? undefined : false);
  }
  return {id:'codemode',group:'Chat',name:'Tools',icon:'Wrench',box,paint};
};
