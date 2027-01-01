// Settings → Updates: which build runs, which one waits, what went wrong, and the way to look for a new one now.
const TIME = {dateStyle:'medium',timeStyle:'short'};
const WORK = {
  checking:'Looking for a new version…',
  building:'Building a new version…',
  downloading:'Preparing the new version…'
};
const nameOf = ({version,commit,isPage}) => isPage ? `New interface (${commit.slice(0,7)})` : commit ? `${version} (${commit.slice(0,7)})` : version;

module.exports = function createUpdateSettings({updates}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Updates</h2>
    <p>Circus looks for new versions by itself. It installs one only when you press Update, or when you start Circus the next time.</p>
    <div class="settings-card">
      <div class="settings-row"><span>Installed</span><div data-fact="installed"></div></div>
      <div class="settings-row"><span>Ready to install</span><div data-fact="ready"></div></div>
      <div class="settings-row"><span class="settings-what">Last check <small data-fact="checked"></small></span><div><button class="minibtn" data-do="check">Check now</button></div></div>
      <div class="settings-row"><span class="settings-what"><span role="status"></span></span><div><button class="mainbtn" data-do="install">Restart and update</button></div></div>
    </div>
    <p class="settings-error" role="alert"></p>`;
  const find = query => box.querySelector(query),fact = name => find(`[data-fact=${name}]`);
  const check = find('[data-do=check]'),install = find('[data-do=install]');
  check.onclick = () => updates.check();
  install.onclick = () => updates.install();

  function describe({work,ready,error,restarting}) {
    if (restarting) return ready?.isPage ? 'Circus loads the new interface…' : 'Circus restarts…';
    if (work) return WORK[work];
    if (ready) return 'The new version is ready.';
    return error ? '' : 'Circus is up to date.';
  }
  function paint() {
    const state = updates.state();
    if (!state) return;
    const {ready,checkedAt,error,work,restarting} = state;
    fact('installed').textContent = nameOf(state);
    fact('ready').textContent = ready ? nameOf(ready) : 'None';
    fact('checked').textContent = checkedAt ? new Date(checkedAt).toLocaleString('en',TIME) : 'Not yet';
    find('[role=status]').textContent = describe(state);
    find('.settings-error').textContent = error ?? '';
    check.disabled = !!work || !!restarting;
    install.disabled = !ready || !!restarting;
    install.textContent = ready?.isPage ? 'Update' : 'Restart and update';
    install.title = ready ? '' : 'No new version is ready';
  }
  // The host of the agents can be the very part that needs the update, so this section opens without it.
  return {id:'updates',group:'App',last:true,name:'Updates',icon:'Cloud',box,paint,known:() => !!updates.state()};
};
