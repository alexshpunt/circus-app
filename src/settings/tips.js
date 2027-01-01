// Settings → Tips: on or off, and each tip with what became of it.
const {createExamples} = require('settings/examples');
const {tipHtml} = require('tips/card');
const {find} = require('tips/catalogue');

/** tips: see tips/index.js. textIcon: see tips/card.js. */
module.exports = function createTipSettings({tips,textIcon}) {
  const box = document.createElement('div');
  box.innerHTML = '<h2>Tips</h2><p>When you often do something the long way, Circus shows you a shorter one.</p><div class="settings-card"><div class="settings-block"></div></div>';
  const reply = '<div class="reply"><p>The trial lasts 14 days. The yearly plan saves 20%.</p></div>';
  const choices = createExamples({label:'After you open a comment the long way three times',place:'chat',options:() => [
    {value:'on',name:'Show tips',html:reply + `<div class="tip in-window">${tipHtml(find('comment'),textIcon)}</div>`},
    {value:'off',name:'No tips',html:reply}
  ],choose:value => tips.setOn(value === 'on')});
  box.querySelector('.settings-block').append(choices.box);
  box.insertAdjacentHTML('beforeend',`<div class="settings-head"><h3>All tips</h3><button type="button" class="minibtn" title="Forget what you have seen and show all tips again">Start over</button></div>
    <div class="settings-card tip-list"></div>
    <p class="settings-foot">At most one tip a day, and each one at most three times. A tip that you use already does not come.</p>
    <p class="settings-foot">Circus counts this on this computer only. Nothing is sent.</p>`);
  const list = box.querySelector('.tip-list');
  box.querySelector('.settings-head button').onclick = () => tips.startOver();
  list.onchange = ({target}) => tips.setOff(target.value,!target.checked);
  function paint() {
    const isOn = tips.isOn(),focused = list.contains(document.activeElement) && document.activeElement.value;
    choices.show(isOn ? 'on' : 'off');
    list.innerHTML = tips.list().map(({id,name,act,gain,note,isOff}) => `<label class="settings-switch"><input type="checkbox" value="${id}"${isOff ? '' : ' checked'}${isOn ? '' : ' disabled'}>
      <span class="settings-what"><span>${name}</span><small>${act(textIcon)} ${gain}</small></span><span class="settings-note">${note}</span></label>`).join('');
    if (focused) list.querySelector(`[value="${focused}"]`)?.focus({preventScroll:true});
  }
  tips.watch(paint);
  return {id:'tips',group:'App',name:'Tips',icon:'Lightbulb',known:() => true,box,paint};
};
