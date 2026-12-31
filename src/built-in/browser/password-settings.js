// Settings → Passwords: the accounts that Circus can fill in, and the import from another browser.
const {siteOf,nameOf,count} = require('./password-names');
const SKIPPED = {withoutAddress:'without an HTTPS address',withoutPassword:'without a password',unreadable:'not readable'};

module.exports = function createPasswordSettings({source,menu,esc,settingsStep}) {
  const box = document.createElement('div');
  box.className = 'passwords';
  box.innerHTML = `<h2>Passwords</h2>
    <p>The key in the bar of a web page fills in an account that you choose. Circus never sends the form. The passwords stay on this computer, encrypted for your Windows user.</p>
    <div class="password-import">
      <p>To import, export the passwords from your browser or password manager to a CSV file.</p>
      <div class="settings-actions"><button class="mainbtn" data-do="choose">Import passwords…</button></div>
    </div>
    <div class="password-review" hidden>
      <h3></h3>
      <label class="settings-switch"><input type="checkbox" data-all><span></span></label>
      <ul class="password-list" aria-label="Accounts to import"></ul>
      <p data-skipped></p>
      <div class="settings-actions"><button class="minibtn" data-do="cancel">Cancel</button><button class="mainbtn" data-do="import"></button></div>
    </div>
    <p role="status"></p>
    <p class="settings-error" role="alert"></p>
    <div class="password-saved"><h3>Saved accounts</h3><p></p><ul class="password-list" aria-label="Saved accounts"></ul></div>`;
  const find = query => box.querySelector(query);
  const action = name => find(`[data-do=${name}]`);
  const [offer,saved] = box.querySelectorAll('.password-list');
  // accounts: null until the app answers. review: the file that the user looks through, chosen: its marked accounts.
  let finish,accounts = null,review = null,chosen = new Set(),busy = false,listed = '';

  const skippedIn = file => Object.keys(SKIPPED).reduce((sum,reason) => sum + file[reason],0);
  function describeSkipped(file) {
    const reasons = Object.entries(SKIPPED).filter(([reason]) => file[reason]).map(([reason,words]) => `${file[reason]} ${words}`);
    return [file.duplicates && count(file.duplicates,'duplicate'),skippedIn(file) && `${skippedIn(file)} invalid (${reasons.join(', ')})`].filter(Boolean).join(', ');
  }
  const report = (imported,file) => `${[`${imported} imported`,describeSkipped(file)].filter(Boolean).join(', ')}.
${file.file} still has its passwords as plain text. Delete it when you no longer need it.`;
  const about = ({origin,username},note = '') =>
    `<span class="account"><span class="origin">${esc(siteOf(origin))}</span><span>${esc(nameOf(username))}${note}</span></span>`;

  function draw() {
    find('.password-import').hidden = !!review;
    find('.password-review').hidden = !review;
    find('.password-saved').hidden = !!review;
    for (const button of box.querySelectorAll('[data-do]')) button.disabled = busy;
    drawSaved();
    if (review) drawChoice();
  }
  function drawSaved() {
    find('.password-saved p').textContent = accounts?.length === 0 ? 'No accounts yet.' : '';
    const next = (accounts ?? []).map(account => `<li>${about(account)}
      <button class="minibtn" data-remove="${account.id}" aria-label="Remove ${esc(nameOf(account.username))} from ${esc(siteOf(account.origin))}">Remove</button></li>`).join('');
    if (next !== listed) saved.innerHTML = listed = next;
    saved.hidden = !accounts?.length;
  }
  function drawReview() {
    find('.password-review h3').textContent = review.file;
    find('.password-review label span').textContent = `All ${count(review.logins.length,'account')}`;
    offer.innerHTML = review.logins.map((login,index) => `<li><label class="settings-switch"><input type="checkbox" data-login="${index}">
      ${about(login,login.replaces ? ' · replaces the saved password' : '')}</label></li>`).join('');
    offer.scrollTop = 0;
    const skipped = describeSkipped(review);
    find('[data-skipped]').textContent = skipped && `Not imported: ${skipped}.`;
  }
  function drawChoice() {
    const all = find('[data-all]');
    all.checked = chosen.size === review.logins.length;
    all.indeterminate = chosen.size > 0 && !all.checked;
    for (const input of offer.querySelectorAll('input')) input.checked = chosen.has(Number(input.dataset.login));
    action('import').textContent = `Import ${count(chosen.size,'account')}`;
    action('import').disabled = busy || !chosen.size;
  }

  const say = (text,error = '') => {
    find('[role=status]').textContent = text;
    find('.settings-error').textContent = error;
  };
  async function run(op,data,done) {
    if (busy) return;
    busy = true;
    say('');
    draw();
    try {
      const result = await source.ask(op,data);
      busy = false;
      done(result);
    } catch (error) {
      busy = false;
      say('',error.message);
    }
    draw();
  }
  const choose = () => run('choose',{},file => {
    if (!file) return;
    if (!file.logins.length) return say(report(0,file));
    finish = settingsStep(box,'Import passwords',cancel);
    review = file;
    chosen = new Set(file.logins.keys());
    drawReview();
    draw();
    find('[data-all]').focus();
  });
  function leaveReview() {
    review = null;
    draw();
    action('choose').focus();
    finish();
  }
  function importChosen() {
    // The user can still change the marks while the app imports.
    const logins = [...chosen];
    return run('import',{offer:review.offer,logins},list => {
      accounts = list;
      say(report(logins.length,review));
      leaveReview();
    });
  }
  const cancel = () => run('cancel',{offer:review.offer},leaveReview);
  function remove(button) {
    const {id,origin,username} = accounts.find(({id}) => id === Number(button.dataset.remove));
    menu({anchor:button,align:'right',items:[{head:`${nameOf(username)}, ${siteOf(origin)}`},{name:'Remove the saved password'}],
      onPick:() => run('remove',{account:id},list => {
        const place = accounts.findIndex(account => account.id === id);
        accounts = list;
        draw();
        // The next account takes the place of the removed one.
        (saved.querySelectorAll('button')[Math.min(place,list.length - 1)] ?? action('choose')).focus({preventScroll:true});
      })});
  }

  box.onclick = event => {
    const button = event.target.closest('button');
    if (button?.dataset.remove) remove(button);
    ({choose,import:importChosen,cancel})[button?.dataset.do]?.();
  };
  box.onchange = ({target}) => {
    if ('all' in target.dataset) chosen = new Set(target.checked ? review.logins.keys() : []);
    else if (target.checked) chosen.add(Number(target.dataset.login));
    else chosen.delete(Number(target.dataset.login));
    drawChoice();
  };

  // Another window can have changed the accounts.
  async function refresh() {
    try {
      const list = await source.ask('list');
      if (busy) return;
      accounts = list;
      draw();
    } catch (error) {
      if (!busy) say('',error.message);
    }
  }
  function paint() {
    draw();
    refresh();
  }
  return {name:'Passwords',icon:'Lock',box,paint};
};
