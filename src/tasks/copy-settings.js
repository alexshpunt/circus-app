// Settings → Linear: how often the changes of the tasks go to Linear, how the last round went and what waits for the next one.
// Circus Core makes the rounds. The section is there only while a project has one in Linear.
const pickValue = require('settings/pick');
const {timeOf} = require('tasks/words');

const HOUR = 60,DAY = 24 * HOUR,MINUTES = [15,30,HOUR,4 * HOUR,DAY];
const counted = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const everyOf = minutes => {
  const [size,word] = minutes % DAY === 0 ? [DAY,'day'] : minutes % HOUR === 0 ? [HOUR,'hour'] : [1,'minute'];
  return minutes === size ? `Every ${word}` : `Every ${counted(minutes / size,word)}`;
};
// Circus Core gives the words of the program or of Linear.
const REASONS = [
  [/rate.?limit|too many requests|\b429\b/i,'Linear takes no more requests for now.'],
  [/not installed/i,'The program that talks to Linear is not installed yet.'],
  [/log.?in|unauthor|authenticat|\b401\b/i,'Circus is not logged in to Linear. Ask an agent to connect it.'],
  [/in time|timed? ?out|connect|network|resolve|\bdns\b/i,'Linear did not answer.']
];
const reasonOf = fault => REASONS.find(([pattern]) => pattern.test(fault))?.[1] ?? 'Linear did not take all changes.';

/**
 * ask and watch: see tasks/client.js. add(section): puts it into the settings and returns the function that takes it away.
 * Returns the function that ends the work.
 */
function startCopySettings({ask,watch,add,Pop,esc,toast}) {
  const box = document.createElement('div');
  box.className = 'settings-linear';
  box.innerHTML = `<h2>Linear</h2>
    <p>Circus sends the changes of your tasks to Linear in rounds. A change that you make to such a task in Linear does not come back.</p>
    <div class="settings-card"><div class="settings-row"><span id="linearRounds">Send changes</span><div><button class="minibtn settings-pick" data-do="pick" aria-labelledby="linearRounds" aria-haspopup="menu" title="How often the changes go to Linear"></button><button class="minibtn" data-do="send"></button></div></div></div>
    <div class="settings-card linear-state"></div>
    <div role="alert"></div>
    <div class="refused"></div>`;
  const find = query => box.querySelector(query),pick = find('[data-do=pick]'),send = find('[data-do=send]');
  const section = {id:'linear',group:'Chat',name:'Linear',icon:'Send',box,paint,known:() => true,shown:read};
  let copies = [],remove,isSending = false,failure = '',round = 0;

  async function request(wanted) {
    const {status,body} = await ask(wanted ? {method:'POST',path:'/tasks/copy',body:{wanted:{project:copies[0].project_id,...wanted}}} : {method:'GET',path:'/tasks/copy'});
    // A Circus Core from before the copy.
    if (status === 404 && !wanted) return {copies:[]};
    if (status >= 400) throw new Error(body?.error ?? `Circus Core answered ${status}`);
    return body;
  }
  async function read() {
    const mine = ++round;
    try {
      const found = (await request()).copies.filter(({linear}) => linear);
      if (mine !== round) return;
      copies = found;
    } catch {
      // It comes back with a change of the tasks, and watch() tells it.
      return;
    }
    if (copies.length) remove ??= add(section);
    else {
      remove?.();
      remove = undefined;
    }
    paint();
  }
  function paint() {
    if (!copies.length) return;
    const {minutes,ended,fault} = copies[0].rounds,names = [...new Set([...MINUTES,minutes])].map(everyOf);
    pick.innerHTML = pickValue(everyOf(minutes),names);
    const waits = ({copies:isOn,waits:count}) => !isOn ? 'The copy is off' : count ? `${counted(count,'task')} ${count === 1 ? 'waits' : 'wait'}` : 'Nothing waits';
    find('.linear-state').innerHTML = [['Last round',ended ? timeOf(ended) : 'Not yet'],...copies.map(copy => [esc(copy.project),waits(copy)])]
      .map(([label,value]) => `<div class="settings-row"><span>${label}</span><div>${value}</div></div>`).join('');
    const alert = failure ? `<p class="settings-error">${esc(failure)}</p>`
      : fault ? `<p class="settings-error">The last round stopped early. ${reasonOf(fault)} The next round goes on.</p><p class="message">${esc(fault)}</p>` : '';
    // A new alert is read aloud, also when it says the same.
    if (find('[role=alert]').dataset.shown !== alert) {
      find('[role=alert]').dataset.shown = alert;
      find('[role=alert]').innerHTML = alert;
    }
    const refused = copies.flatMap(copy => copy.refused);
    find('.refused').innerHTML = refused.length ? `<h3>Not as in Circus</h3><ul>${refused.map(text => `<li>${esc(text)}</li>`).join('')}</ul>` : '';
    send.disabled = isSending || !copies.some(({copies:isOn}) => isOn);
    send.textContent = isSending ? 'Sending…' : 'Send now';
    send.title = isSending ? 'Circus sends the changes to Linear' : 'Send all changes to Linear now';
  }
  async function choose(minutes) {
    pick.focus();
    try {
      await request({minutes});
    } catch (error) {
      toast('The interval was not saved: ' + error.message);
    }
    await read();
  }
  pick.onclick = () => {
    const {minutes:now} = copies[0].rounds;
    Pop.open({anchor:pick,width:200,onPick:row => row.run(),
      items:[...new Set([...MINUTES,now])].sort((a, b) => a - b).map(minutes => ({name:everyOf(minutes),current:minutes === now,run:() => choose(minutes)}))});
  };
  send.onclick = async () => {
    [isSending,failure] = [true,''];
    paint();
    try {
      await request({now:true});
    } catch (error) {
      failure = 'The changes were not sent: ' + error.message;
    }
    isSending = false;
    await read();
    paint();
    // A disabled button loses the focus.
    if (document.activeElement === document.body && box.checkVisibility()) send.focus();
  };
  const stop = watch(() => {
    // The tasks change all the time, and only an open page shows it.
    if (!remove || box.checkVisibility()) read();
  });
  read();
  return stop;
}
module.exports = Object.assign(startCopySettings,{everyOf,reasonOf});
module.exports.css = `
#settings .settings-linear :is(p,h3,li,.settings-row,.minibtn) {font:var(--font-body)}
#settings .settings-linear h2 {font:var(--font-title)}
#settings .settings-linear .refused h3 {margin:0 0 4px;font-weight:var(--strong,600)}
#settings .settings-linear ul {margin:0;padding-left:20px}
#settings .settings-linear :is([role=alert],.refused):empty {display:none}
#settings .settings-linear :is(li,.message) {overflow-wrap:anywhere;user-select:text}
#settings .settings-linear .message {color:var(--muted)}
`;
