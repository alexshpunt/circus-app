// Settings → Limits: whether the chats of Pi and OpenCode ask the providers of their models for the limits of the account.
const {createExamples} = require('settings/examples');
const SAMPLE = [{poolId:'sample',meterId:'hours',name:'5 hours',percent:42},{poolId:'sample',meterId:'week',name:'Week',percent:61}];

/** meterHtml: see limits/section.js. */
module.exports = function createLimitSettings({source,meterHtml,toast}) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>Limits</h2><p>Pi and OpenCode can ask the provider of the model how much of your plan is used. This works for Claude, Codex, GitHub Copilot and OpenCode Go.</p>';
  const section = content => `<div class="usage-limits">${content}</div>`;
  const choices = createExamples({label:'The tab Usage in a chat of Pi or OpenCode',place:'chat',options:() => [
    {value:true,name:'Show the limits',html:section(`<h3>Limits <small>Claude, for all chats</small></h3>${SAMPLE.map(meterHtml).join('')}`)},
    {value:false,name:'Do not ask',html:section('<h3>Limits</h3><p>This agent does not report its limits.</p>')}
  ],choose:value => source.changeSettings({...structuredClone(source.settings()),provider_limits:value})
    .catch(error => toast(`The settings were not saved: ${error.message}`))});
  box.insertAdjacentHTML('beforeend','<div class="settings-card"><div class="settings-block"></div></div>');
  box.querySelector('.settings-block').append(choices.box);
  box.insertAdjacentHTML('beforeend',`<p class="settings-foot">All chats together ask a provider at most once in five minutes. The question costs no tokens. The login stays on this computer and goes only to the provider itself.</p>
    <p class="needs-core">This needs a newer Circus Core.</p>`);
  function paint() {
    const {provider_limits:isOn} = source.settings(),isOld = isOn === undefined;
    box.querySelector('.settings-card').hidden = isOld;
    box.querySelector('.needs-core').hidden = !isOld;
    if (!isOld) choices.show(isOn);
  }
  return {id:'limits',group:'Chat',name:'Limits',icon:'Clock',box,paint};
};
