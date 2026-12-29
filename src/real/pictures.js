// Pictures, recordings and files between the chat and the agent. The text of a message names an attachment. The protocol
// wants a picture or a recording in a block of its own, and any other file goes to the machine of the agent.
const REFERENCE = /!\[[^\]]*\]\((attachment:[a-f0-9-]+)\)/g;
const fit = require('fit-picture');
const {toBase64} = require('real/keep-file');
const {formatOf} = require('files/formats');
const attachedFile = require('message/attached-file');
const voiceText = require('speech/voice-text');
// A model takes a GIF as one still picture, and an SVG not at all. As files they stay whole.
const isStill = type => /^image\/(?!gif|svg)/.test(type);
const UNKNOWN = 'application/octet-stream';
const TYPE = /^[\w.+-]+\/[\w.+-]+$/;

/**
 * assets: the attachments of the page by their reference. save(reference, asset) adds one. takesAudio(): the agent hears
 * recordings. toText(reference): the words of a recording for an agent that does not hear, see speech/transcripts.js.
 * keepFile({file, name, told}): brings a file to the machine of the agent and resolves with its path.
 */
module.exports = function createPictures({assets,save,takesAudio = () => false,toText,keepFile}) {
  // The same picture comes again in the journal and in a replay.
  const known = new Map();
  // The attachments that are files on the machine of the agent, by their path.
  const kept = new Map();

  async function fileOf(reference) {
    const item = assets.get(reference);
    if (!item) throw new Error('The attachment is not in this window any more. Attach it again.');
    return item.file ?? (await fetch(item.url)).blob();
  }
  async function toBlock(reference, told) {
    const file = await fileOf(reference),{name} = assets.get(reference),toLine = () => toFileLine(reference,file,name,told);
    const isRecording = file.type === 'audio/wav' && name === voiceText.NAME;
    if (isRecording && !takesAudio()) return {type:'text',text:await toText(reference)};
    if (file.type === 'audio/wav' && takesAudio()) {
      const data = await toBase64(file);
      known.set(data,reference);
      return {type:'audio',data,mimeType:file.type};
    }
    // The browser cannot draw each kind of picture, such as HEIC.
    return isStill(file.type) ? toPicture(reference,file).catch(toLine) : toLine();
  }
  async function toPicture(reference, file) {
    const fitted = await fit(file),data = await toBase64(fitted);
    known.set(data,reference);
    return {type:'image',data,mimeType:fitted.type};
  }
  async function toFileLine(reference, file, name, told) {
    const path = await keepFile({file,name,told:share => told({name,share})});
    kept.set(path,reference);
    const type = [file.type,formatOf(name)?.type].find(type => TYPE.test(type)) ?? UNKNOWN;
    return {type:'text',text:attachedFile.write({path,type})};
  }

  return {
    /** The picture behind a reference as {data, mimeType}. */
    async read(reference) {
      const {data,mimeType} = await toPicture(reference,await fileOf(reference));
      return {data,mimeType};
    },
    /** The text of the composer as the content of a prompt. told({name, share}) hears how a file gets to the machine. */
    async toContent(text, told = () => {}) {
      // An edited message can name a file that the machine of the agent has already.
      text = attachedFile.toLines(text,path => formatOf(path.split('/').at(-1))?.type ?? UNKNOWN);
      const content = [];
      let from = 0;
      // The lines of files stand in one text with the words: not every agent puts a break between two texts.
      const add = block => {
        const before = content.at(-1);
        if (block.type === 'text' && before?.type === 'text') before.text += '\n\n' + block.text;
        else content.push(block);
      };
      const addText = to => {
        const part = text.slice(from,to).trim();
        if (part) add({type:'text',text:part});
      };
      for (const match of text.matchAll(REFERENCE)) {
        addText(match.index);
        const {mark} = assets.get(match[1]) ?? {};
        if (mark) add({type:'text',text:mark});
        add(await toBlock(match[1],told));
        from = match.index + match[0].length;
      }
      if (!content.length) return [{type:'text',text}];
      addText();
      return content;
    },
    /** A file on the machine of the agent, as the chat draws it. */
    showFile:path => kept.has(path) ? `![Attachment](${kept.get(path)})` : attachedFile.place(path),
    /** A picture or a recording of a message as the reference that the chat draws. */
    show({data,mimeType}) {
      const isSound = mimeType.startsWith('audio/');
      let reference = known.get(data);
      if (!reference) {
        reference = 'attachment:' + crypto.randomUUID();
        const file = new Blob([Uint8Array.from(atob(data),character => character.charCodeAt(0))],{type:mimeType});
        save(reference,{file,name:isSound ? voiceText.NAME : 'Picture',type:mimeType,size:file.size});
        known.set(data,reference);
      }
      return isSound ? voiceText.write(reference) : `![Attachment](${reference})`;
    }
  };
};
