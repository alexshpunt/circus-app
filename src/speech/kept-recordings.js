// The recordings of the last day, which the Windows app keeps as files. The page tells it what became of each one.
const voiceText = require('speech/voice-text');

/**
 * recordings: the service of the app, see connectRecordings() in windows.js. Without it nobody keeps recordings. assets: the
 * attachments of the page by their reference. save(file,more): keeps an attachment and returns its reference.
 */
module.exports = function createKeptRecordings({recordings,assets,save}) {
  // The recording is safe without its note, so a failure only leaves the list less clear.
  function note(asset, about) {
    // No state: only the console gets a failure.
    if (asset?.recordedAs) recordings.ask('note',{name:asset.recordedAs,about}).catch(error => console.warn('The app did not note it:',error));
  }

  return {
    canList:!!recordings,
    /** The newest one first: [{name, time, seconds, about}]. about has `sent` and `text`, or is missing. */
    list:() => recordings.ask('list'),
    drop:name => recordings.ask('drop',{name}),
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
