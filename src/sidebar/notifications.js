// What tells the user about an agent, or about a program in a terminal, while another window is in front: a notification and a sound. All windows, also those
// of another Circus app, have the same chats, so the first one that gets the lock tells it for all of them.
const chime = require('chime');
const [notificationLook,setNotificationLook] = createLook('circus.notifications',['on','off']);
const [soundLook,setSoundLook] = createLook('circus.notification-sound',['on','off']);
const notifies = () => notificationLook() === 'on',setNotifies = value => setNotificationLook(value ? 'on' : 'off');
const sounds = () => soundLook() === 'on',setSounds = value => setSoundLook(value ? 'on' : 'off');
// An agent that only finished does not need the user, and with many agents this comes often. So the user turns it on.
const [finishedLook,setFinishedLook] = createLook('circus.notification-finished',['off','on']);
const tellsFinished = () => finishedLook() === 'on',setTellsFinished = value => setFinishedLook(value ? 'on' : 'off');
// What waited before the start of the window, such as an old question, is no news. The other windows get the same news within
// a moment, and several agents at once need only one sound.
const START_MS = 10_000,SAME_MS = 5000,SOUND_MS = 2000;
const canNotify = () => !!shell.notifications;
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
const playNotification = () => chime({notes:[{hertz:659,at:0},{hertz:988,at:.12}],loudness:.12,fade:.5});

/** news: {id, name, text, open()}, id: of the chat. */
async function tellNews(news) {
  if (shell.agents && performance.now() < START_MS || !notifies() && !sounds()) return;
  const locks = require('machine-locks')({own:navigator.locks,service:shell.locks}),{notifications} = shell;
  const key = coreIdOf(news.id) + '.' + news.text;
  await locks.request('circus.notification.' + key,{ifAvailable:true},async lock => {
    // In another window of Circus the user sees the same sidebar.
    if (!lock || await notifications?.isCircusInFront()) return;
    // No state: Windows draws it, see checks/notifications.cjs.
    if (notifies()) notifications?.show({...news,key}).catch(error => console.warn('Windows did not show the notification:',error));
    if (sounds()) locks.request('circus.notification-sound',{ifAvailable:true},async free => {
      if (!free) return;
      playNotification();
      await pause(SOUND_MS);
    });
    await pause(SAME_MS);
  });
}
const windowStart = Date.now();
/** The chat has a result that the user did not read. Its time, if there is one, tells whether it is from before this window. */
function tellFinished(item, time) {
  // The result of a helper goes to its owner.
  if (!away || !tellsFinished() || isHelper(item) || time && Date.parse(time) < windowStart) return;
  // No state: Windows draws it, see checks/notifications.cjs.
  tellNews({id:item.id,name:item.name,text:'Finished its task',open:() => requestTopic(item)});
}
