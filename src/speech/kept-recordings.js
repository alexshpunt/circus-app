// The recordings of the last day, which the Windows app keeps as files. The page tells it what became of each one.
const voiceText = require('speech/voice-text');
const {toBase64} = require('real/keep-file');

/**
 * recordings: the service of the app, see connectRecordings() in windows.js. Without it nobody keeps recordings. assets: the
 * attachments of the page by their reference. save(file,more): keeps an attachment and returns its reference.
 */
module.exports = function createKeptRecordings({recordings,assets,save}) {
  // The recording is safe without its note, so a failure only leaves the list less clear.
  async function note(asset, about) {
    await asset?.filing;
    // No state: only the console gets a failure.
    if (asset?.recordedAs) recordings.ask('note',{name:asset.recordedAs,about}).catch(error => console.warn('The app did not note it:',error));
  }
  const drop = name => recordings.ask('drop',{name});
  /** Makes a file of what the page heard in a conversation. Resolves with its name, or with nothing if there is none. */
  async function keep(file) {
    if (!recordings) return;
    try { return (await recordings.ask('keep',{data:await toBase64(file),about:{inTalk:true}})).name; }
    // No state: the page still has the sound, and it goes to the agent.
    catch (error) { console.warn('The app did not keep what the user said:',error); }
  }
  async function forget(files) {
    for (const name of await Promise.all(files)) if (name) await drop(name);
  }

  return {
    canList:!!recordings,
    /**
     * The newest one first: [{name, time, seconds, about}]. about has `sent`, `text` and `inTalk`, or is missing. A conversation
     * has very many recordings, and those that the agent got are in its chat.
     */
    list:async () => (await recordings.ask('list')).filter(({about}) => !(about?.inTalk && about.sent)),
    drop,keep,forget,
    /** asset: a message with the sound of these files, which come from keep(). It gets one file in place of several. */
    join(asset, files) {
      asset.filing = (async () => {
        const isWhole = files.length === 1;
        asset.recordedAs = await (isWhole ? files[0] : keep(asset.file));
        if (!isWhole && asset.recordedAs) await forget(files);
      })();
    },
    /** The user does not want it, so its file goes at once and not after a day. */
    async discard(asset) {
      await asset?.filing;
      if (asset?.recordedAs && !asset.isKept) await drop(asset.recordedAs);
    },
    /** The sound as a Blob. */
    async read(name) {
      const file = await fetch(recordings.address(name));
      if (!file.ok) throw new Error('The recording is gone.');
      return file.blob();
    },
    /** An attachment for a message. The cross of the message leaves the file, because the user wanted it before. */
    async bring({name,about}) {
      return save(await this.read(name),{recordedAs:name,words:about?.text,isKept:true});
    },
    /** The agent gets a message with this text. */
    sent(text) {
      for (const address of voiceText.addresses(text)) note(assets.get(address),{sent:true});
    },
    written(asset, text) {note(asset,{text})}
  };
};
