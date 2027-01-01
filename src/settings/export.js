// Settings → Export: the folder for everything that Circus saves. The app keeps it, because it writes the files.

/** folder: ask('read'), ask('choose') and ask('reset') resolve with {path, chosen}. See windows/ExportFolder.cs. */
module.exports = function createExportSettings({folder}) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Export</h2>
    <p>Everything that you export goes into this folder: chats, turns, messages and answers, the lists of Resources, and pictures that you save.</p>
    <div class="settings-card"><div class="settings-row"><span class="settings-what">Folder<small class="export-path"></small></span><div><button class="minibtn" data-do="reset" title="Save into the folder for downloads again">Use Downloads</button><button class="minibtn" data-do="choose" title="Choose another folder">Choose Folder…</button></div></div></div>
    <p class="settings-error" role="alert"></p>`;
  const find = query => box.querySelector(query),reset = find('[data-do=reset]'),choose = find('[data-do=choose]');
  let asked = 0;

  async function run(action) {
    const own = ++asked;
    try {
      const {path,chosen} = await folder.ask(action);
      if (own !== asked) return;
      find('.export-path').textContent = path;
      reset.disabled = !chosen;
      find('.settings-error').textContent = '';
    } catch (error) {
      if (own === asked) find('.settings-error').textContent = error.message;
    }
  }
  choose.onclick = () => run('choose');
  reset.onclick = () => run('reset');
  return {id:'export',group:'App',name:'Export',icon:'Share',box,known:() => true,paint:() => run('read')};
};
