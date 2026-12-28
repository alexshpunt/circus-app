// Pictures between the chat and the agent. The text of a message names an attachment, and the protocol
// wants the picture itself in a block of its own.
const REFERENCE = /!\[[^\]]*\]\((attachment:[a-f0-9-]+)\)/g;
const fit = require('fit-picture');
async function toBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** assets: the attachments of the page by their reference. save(reference, asset) adds one. */
module.exports = function createPictures({assets,save}) {
  // The same picture comes again in the journal and in a replay.
  const known = new Map();

  async function toBlock(reference) {
    const item = assets.get(reference);
    if (!item) throw new Error('The attachment is not in this window any more. Attach it again.');
    const file = item.file ?? (item.url && await (await fetch(item.url)).blob());
    if (!file?.type.startsWith('image/')) throw new Error(`Only pictures can go to an agent so far, and ${item.name} is none.`);
    const fitted = await fit(file),data = await toBase64(fitted);
    known.set(data,reference);
    return {type:'image',data,mimeType:fitted.type};
  }

  return {
    /** The picture behind a reference as {data, mimeType}. */
    async read(reference) {
      const {data,mimeType} = await toBlock(reference);
      return {data,mimeType};
    },
    /** The text of the composer as the content of a prompt. */
    async toContent(text) {
      const content = [];
      let from = 0;
      const addText = to => {
        const part = text.slice(from,to).trim();
        if (part) content.push({type:'text',text:part});
      };
      for (const match of text.matchAll(REFERENCE)) {
        addText(match.index);
        content.push(await toBlock(match[1]));
        from = match.index + match[0].length;
      }
      if (!content.length) return [{type:'text',text}];
      addText();
      return content;
    },
    /** A picture of a message as the reference that the chat draws. */
    show({data,mimeType}) {
      let reference = known.get(data);
      if (!reference) {
        reference = 'attachment:' + crypto.randomUUID();
        const file = new Blob([Uint8Array.from(atob(data),character => character.charCodeAt(0))],{type:mimeType});
        save(reference,{file,name:'Picture',type:mimeType,size:file.size});
        known.set(data,reference);
      }
      return `![Attachment](${reference})`;
    }
  };
};
