// Tells the half in Circus Core about a voice conversation. The agent ends its turn there without a word while the user still
// speaks, and a reminder would come between the parts of one sentence.
const RETRY_MS = 1000;

module.exports = function startWork(circus) {
  let told = false,retry;
  async function tell() {
    clearTimeout(retry);
    const isTalking = circus.message.isTalking();
    if (isTalking === told) return;
    try {
      await circus.chat.addEntry('work',{event:'talk',isTalking});
      told = isTalking;
    } catch {
      // A chat that begins with a conversation has no history before the first words.
      retry = setTimeout(tell,RETRY_MS);
    }
  }
  circus.on('conversation',tell);
};
