// The updates of the app, as a page sees them. The Windows app finds and prepares them, and it installs one only when
// the user asks, or at its start. The page shows the state and asks. post: sends {do:'check'} or {do:'install',confirmed} to the app.
function connectUpdates(post) {
  const watchers = new Set();
  // {version,commit,checkedAt,work,ready,error} from the app, and what the page waits for: restarting and losses.
  // ready: {version,commit,isPage}. isPage says that only the interface is new, so Circus shows it without a restart.
  let state = null;
  function change(part) {
    state = {...state,...part};
    for (const watcher of watchers) watcher();
  }
  return {
    // Nothing until the app tells about it.
    state:() => state,
    check() {
      change({work:'checking',error:null});
      post({do:'check'});
    },
    // The app restarts at once, or it tells what a restart loses. Then it waits for a confirmed request.
    install(confirmed = false) {
      change({restarting:true,losses:null});
      post({do:'install',confirmed});
    },
    keepRunning() { change({losses:null}); },
    receive({type,losses,...told}) {
      change(type === 'update_losses' ? {restarting:false,losses} : {...told,restarting:false});
    },
    watch(watcher) {
      watchers.add(watcher);
      return () => watchers.delete(watcher);
    }
  };
}
