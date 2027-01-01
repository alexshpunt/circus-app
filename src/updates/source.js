// Where the updates come from. The Windows app gives them. Without it the chats of a page share a sample that finds
// one update, so that the prototype shows every step.
const SAMPLE_STEP_MS = 900;
const SAMPLE_LOSS = 'The draft in “Website” is lost, including logo.svg.';

function createSample() {
  let installed = {version:'0.1.412',commit:'1c2a5170b9d4'},ready = null;
  const next = {version:'0.1.413',commit:'d9f21f2a7c35'};
  const wait = () => new Promise(resolve => setTimeout(resolve,SAMPLE_STEP_MS));
  const tell = (work = null) => updates.receive({type:'update',...installed,ready,work,error:null,checkedAt:new Date().toISOString()});
  async function check() {
    await wait();
    if (ready || installed === next) return tell();
    tell('downloading');
    await wait();
    ready = next;
    tell();
  }
  async function install(confirmed) {
    if (!confirmed) return updates.receive({type:'update_losses',losses:[SAMPLE_LOSS]});
    await wait();
    installed = next;
    ready = null;
    tell();
  }
  const updates = connectUpdates(request => request.do === 'check' ? check() : install(request.confirmed));
  tell();
  return updates;
}

module.exports = host => host.updates ?? (host.sampleUpdates ??= createSample());
