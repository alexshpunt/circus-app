// Settings → Notifications: what tells the user about an agent or a program in a terminal while another window is in front.
const {createExample} = require('settings/examples');
// Windows draws the real one.
const EXAMPLE = `<style>.news {display:grid;gap:2px;margin:4px;padding:10px 14px 12px;border-radius:8px;background:var(--raised-fill);box-shadow:var(--raised-edge)}
  .news small {display:flex;align-items:center;gap:6px} .news small svg {width:16px;height:16px} .news span {color:var(--muted)}</style>
  <div class="news"><small>${require('circus').logo}Circus</small><strong>Website</strong><span>Needs your answer</span></div>`;

/** sidebar: gives the sidebar of the window, which keeps the choices. */
module.exports = function createNotificationSettings(sidebar) {
  const box = document.createElement('div');
  box.innerHTML = `<h2>Notifications</h2><p>While another window is in front, Circus tells you when an agent needs you or failed, and when a program in your terminal has a notification for you.</p>
    <div class="settings-with-examples settings-card">
      <label class="settings-switch" data-of="notification"><input type="checkbox"><span>Show a notification of Windows</span></label>
      <label class="settings-switch" data-of="sound"><input type="checkbox"><span>Play a sound</span><button class="minibtn" title="Hear the sound">Listen</button></label></div>
    <div class="settings-card"><label class="settings-switch" data-of="finished"><input type="checkbox"><span>Tell also when an agent finished its task</span></label></div>
    <p data-of="quiet">“Do not disturb” of Windows holds the notifications back, but not the sound.</p>`;
  const part = name => box.querySelector(`[data-of=${name}]`),[notification,sound,finished] = ['notification','sound','finished'].map(name => part(name).querySelector('input'));
  notification.onchange = () => sidebar().setNotifies(notification.checked);
  sound.onchange = () => sidebar().setSounds(sound.checked);
  finished.onchange = () => sidebar().setTellsFinished(finished.checked);
  part('sound').querySelector('button').onclick = () => sidebar().playNotification();
  return {id:'notifications',group:'App',name:'Notifications',icon:'Alert',box,known:() => true,paint() {
    const {canNotify,notifies,sounds,tellsFinished} = sidebar();
    // A window in the browser has only the sound.
    for (const name of ['notification','quiet']) part(name).hidden = !canNotify();
    if (!box.querySelector('.example')) part('notification').append(createExample('chat',EXAMPLE));
    notification.checked = notifies();
    sound.checked = sounds();
    finished.checked = tellsFinished();
  }};
};
