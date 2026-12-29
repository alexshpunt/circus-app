/**
 * Resolves with a function that waits until the page has the answers to all its questions about the voice. Call it before
 * the page opens. The page asks for the settings of the voice once at a time: a question from before a change gets the old
 * answer, and the page uses it for the next one too. So a check waits here before it changes the settings.
 */
module.exports = async function watchVoiceAnswers(page) {
  await page.addInitScript(() => {
    if (window !== top) return;
    window.answered = new Set();
    let give;
    Object.defineProperty(window,'fromApp',{configurable:true,get:() => give,set(run) {
      give = async data => {
        await run(data);
        if (['done','error'].includes(data.message?.op)) answered.add(data.message.id);
      };
    }});
  });
  return () => page.waitForFunction(() => messages.every(({message}) =>
    message?.op !== 'command' || message.argv[0] !== 'voice' || answered.has(message.id)));
};
