// Super Whisper, a program that the user has on this computer, as the one who turns recordings into text. Circus Core keeps the
// choice, and the Windows app gives the recording to the program, see windows/SuperWhisper.cs.
const ID = 'super-whisper';
const PROGRAM = {id:ID,name:'Super Whisper',isReady:true,
  about:'Its mode “Circus” has the model, the words and the instructions. Its window shows for a moment with each recording.'};

/**
 * source: see speech/source.js. app: the service of the Windows app, or nothing when Super Whisper is not here. The state
 * gets `programs`, which also has a chosen program that is not here, so that the user sees why there is no text.
 */
module.exports = function withSuperWhisper(source, app) {
  const add = state => ({...state,programs:app || state.used === ID ? [{...PROGRAM,isReady:!!app}] : []});
  return {
    ...source,
    state:() => add(source.state()),
    latest:async () => add(await source.latest()),
    async transcribe(file, by) {
      if ((by?.source ?? source.state().used) !== ID) return source.transcribe(file,by);
      if (!app) throw new Error('Super Whisper is not on this computer. Choose another one in Settings → Voice messages.');
      const {toBase64} = require('real/keep-file');
      return (await app.ask('transcribe',{data:await toBase64(file)})).trim();
    }
  };
};
module.exports.PROGRAM = PROGRAM;
