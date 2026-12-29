// A comment that goes at once needs the network. The message itself does not: the agent can run on this machine.
const core=require('./core');

/** Why a comment cannot go at once, in words for the user. Empty if it can. */
module.exports=function sendBlock(){
  if(core.isRecording())return 'End the recording to send.';
  return core.isOffline()||!navigator.onLine?'No connection. Comment not sent.':'';
};
