// The row in the answer for each setting that the agent changed, with Undo. The half in window.js changes the settings.
const ANSWER = 'settings-answer',UNDONE = 'settings-undone';

module.exports = function showChanges(circus) {
  const {chat,kit} = circus,{esc} = kit;
  let undo;
  circus.addStyles(require('./styles'));
  const isUndone = id => chat.entries(UNDONE).some(entry => entry.id === id);
  const view = circus.addToAnswers(ANSWER,(box, {data}) => {
    const {id,changed:{title,from,to}} = data,back = isUndone(id);
    box.classList.add('setting-change');
    box.innerHTML = `<span>${back ? 'Change undone' : 'Setting changed'}: ${esc(title)}, ${esc(back ? to : from)} → ${esc(back ? from : to)}</span>
      ${back ? '' : `<button type="button" class="minibtn" title="Set it to “${esc(from)}” again" ${undo ? '' : 'disabled'}>Undo</button>`}`;
    const button = box.querySelector('button');
    if (button) button.onclick = async () => {
      button.disabled = true;
      try {
        await undo(chat.id,data);
      } catch (error) {
        kit.toast(`The setting was not changed: ${error.message}`);
        button.disabled = false;
      }
    };
  },{shows:({data:{changed}}) => !!changed && changed.from !== changed.to});
  circus.on('entries',view.update);
  circus.fromWindow(given => {
    undo = given.undo;
    view.update();
    return () => {undo = undefined};
  });
};
