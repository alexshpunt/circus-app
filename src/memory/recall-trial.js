// Try it: which records an agent would get for a message, how sure the model is, and how long each step takes.
const {create} = require('memory/dom');
const {choiceFor} = require('memory/recall-scope');
const pickValue = require('settings/pick');

const NO_PROJECT = 'No project';
const STEPS = {meaning:'Meaning of the message',search:'Search',decision:'Decision model',extension:'Extension',nearest:'Nearest records'};
const secondsOf = ms => ms < 100 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;

/** projects(): those of this computer. run({message, project}): resolves with what Circus Core found. openRecord(): what shows a
 * record, open(number), or nothing if this page cannot show one. textField: see editor/text-fields.js. */
module.exports = function createRecallTrial({projects,run,openRecord,textField,Pop,esc}) {
  const box = create('div',{className:'recall-trial'});
  box.innerHTML = `<h3>Try it</h3>
    <p>Write a message and see which records an agent would get with it, as the first message of a new chat. No agent gets it.</p>
    <div class="settings-card">
      <div class="settings-row"><span id="recallTrial">Chat in</span><div><button type="button" class="minibtn settings-pick" aria-labelledby="recallTrial" title="The project of the chat"></button></div></div>
      <form class="settings-block"><label class="settings-field"><span>Message</span><textarea rows="2" placeholder="For example: Which price do we show for a year?"></textarea></label>
        <p class="settings-foot" data-note></p>
        <p class="settings-error" role="alert"></p>
        <div class="settings-actions"><button class="mainbtn" title="Show the records for this message">Try</button></div></form>
      <div class="settings-block recall-found" aria-live="polite" hidden></div>
    </div>`;
  const find = query => box.querySelector(query),field = find('textarea'),pick = find('.settings-pick'),button = find('.mainbtn'),found = find('.recall-found');
  const tools = textField(field),say = text => {find('.settings-error').textContent = text};
  let told,scope,place,isBusy = false;
  const nameOf = place => projects().find(project => project.place === place)?.name;

  function draw() {
    const all = projects();
    if (!nameOf(place)) place = undefined;
    const {chosen} = choiceFor(told,all,place),model = told.models.find(({id}) => id === chosen);
    pick.closest('.settings-row').hidden = !all.length;
    pick.innerHTML = pickValue(esc(nameOf(place) ?? NO_PROJECT),[NO_PROJECT,...all.map(({name}) => name)].map(esc));
    find('[data-note]').textContent = !chosen ? 'Nobody picks records for this chat.'
      : chosen === 'local' ? 'No text leaves the computer.'
      : `The message and up to 100 summaries go to ${model ? model.by : 'the model'}, as with a real message.`;
    button.disabled = isBusy || !chosen;
    pick.disabled = isBusy;
    button.textContent = isBusy ? 'Searching…' : 'Try';
  }
  function show({records,isUnchecked,reason,wordsOnly,steps}) {
    const who = steps?.extension == null ? 'model' : 'extension',unsure = isUnchecked ? 'Not checked' : '';
    const notes = [isUnchecked && records.length && (reason ? `The ${who} did not check them: ${reason}.` : 'Nothing checked these records, so some may not fit.'),
      isUnchecked && !records.length && reason && `The ${who} did not answer: ${reason}.`,wordsOnly && `The search used only words: ${wordsOnly}.`].filter(Boolean);
    const times = Object.entries(STEPS).filter(([key]) => steps?.[key] != null).map(([key,name]) => `${name} ${secondsOf(steps[key])}`);
    found.innerHTML = `<p data-stale hidden>This was before your last change. Try again.</p>
      <p>${records.length ? `The agent would get ${records.length === 1 ? '1 record' : records.length + ' records'}:` : 'The agent would get no records with this message.'}</p>
      ${records.length ? `<ol>${records.map(({number,name,summary,score}) => `<li><span class="settings-what"><span>${openRecord() ? `<button type="button" class="memory-link" data-record="${number}" title="Show what the memory has in this record">${esc(name)}</button>` : esc(name)}</span><small>${esc(summary)}</small></span><span class="settings-note" title="Record m${number}">${score == null ? unsure : `${Math.round(score * 100)}% sure`}</span></li>`).join('')}</ol>` : ''}
      ${notes.map(note => `<p>${esc(note)}</p>`).join('')}
      ${times.length ? `<p class="settings-foot">${times.join(' · ')}</p>` : ''}`;
    found.hidden = false;
  }
  found.onclick = event => {
    const {record} = event.target.closest('button')?.dataset ?? {};
    if (record) openRecord()(Number(record));
  };
  /** What the user sees does not fit the settings any more. */
  const outdated = () => {
    const note = found.querySelector('[data-stale]');
    if (note) note.hidden = false;
  };
  const choose = next => {
    if (next !== place) outdated();
    place = next;
    draw();
  };
  pick.onclick = () => Pop.open({anchor:pick,width:260,filter:projects().length > 8,onPick:item => item.run(),items:[{name:NO_PROJECT,desc:'It reads only the global memory',current:!place,run:() => choose()},
    ...projects().map(project => ({name:project.name,current:project.place === place,run:() => choose(project.place)}))]});
  find('form').onsubmit = async event => {
    event.preventDefault();
    if (isBusy || !await tools.finish()) return;
    const message = field.value.trim();
    say(message ? '' : 'Write a message.');
    if (!message) return field.focus();
    isBusy = true;
    draw();
    try {
      show(await run({message,...place && {project:place}}));
    } catch (error) {
      found.hidden = true;
      say('The search failed: ' + error.message);
    } finally {
      isBusy = false;
      draw();
    }
  };
  return {
    box,outdated,
    /** The chat is in the project that the settings are for, until the user takes another one. For all projects it is in the first one. */
    paint(now, next) {
      const isFirst = !told;
      told = now;
      if (isFirst || next !== scope) {
        scope = next;
        choose(next ?? projects()[0]?.place);
      } else draw();
    }
  };
};
module.exports.css = `
.recall-trial {display:grid;gap:8px}
.recall-found ol {display:grid;gap:8px;margin:0;padding:0;list-style:none}
.recall-found li {display:flex;align-items:baseline;gap:12px}
.recall-found .settings-what {flex:1}
.recall-found .settings-note {flex:none}
`;
