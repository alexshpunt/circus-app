// The export of a chat, of one turn, of a message or of an answer. All of them take the same dialog: a name and a format.
const {partsOf,markdownOf,jsonOf,readAll,fileNameOf} = require('chat-export');
const saveFile = require('save-file');

const FORMATS = [
  {id:'md',name:'Markdown',type:'text/markdown',write:markdownOf},
  {id:'html',name:'HTML',type:'text/html'},
  {id:'json',name:'JSON',type:'application/json',write:jsonOf}
];
const formatIn = name => FORMATS.find(({id}) => name.toLowerCase().endsWith('.' + id));

/**
 * ask(title, name, save, more): the dialog. Below its field it shows the element `more`.
 * chat(): {title, agent}. read: what partsOf wants without the turns. shown(): {turns, before}, what the chat has loaded.
 * readOlder(before): see readAll. writePage(given): resolves with the HTML, see export/page.js.
 */
module.exports = function createExport({ask,toast,chat,read,shown,readOlder,writePage}) {
  // The next export begins with the format of the last one.
  let last = FORMATS[0];

  /** what: 'chat', 'turn', 'message' or 'answer'. find(): resolves with its parts. */
  function open(what, find) {
    const field = document.createElement('div');
    let format = last;
    field.className = 'button-plate export-formats';
    field.setAttribute('role','group');
    field.setAttribute('aria-label','Format');
    const input = () => field.parentElement.querySelector('input');
    const paint = () => {for (const button of field.children) button.setAttribute('aria-pressed',button.dataset.format === format.id)};
    field.append(...FORMATS.map(({id,name}) => Object.assign(document.createElement('button'),{type:'button',title:'Save as ' + name,textContent:name})));
    for (const [n,button] of [...field.children].entries()) {
      button.dataset.format = FORMATS[n].id;
      button.onclick = () => {
        const known = formatIn(input().value);
        format = FORMATS[n];
        input().value = (known ? input().value.slice(0,-known.id.length - 1) : input().value) + '.' + format.id;
        paint();
      };
    }
    paint();
    const {title} = chat(),name = fileNameOf(title) + (what === 'chat' ? '' : ' - ' + what);
    ask('Export ' + what,name + '.' + format.id,async typed => {
      // An ending that the user typed is a choice too.
      const known = formatIn(typed);
      last = known ?? format;
      try {
        await save(known ? typed : typed + '.' + last.id,last,what,await find());
      } catch (error) {
        toast(error.message);
      }
    },field);
  }
  async function save(name, {type,write = writePage}, what, parts) {
    const text = await write({...chat(),parts,isOne:what === 'message' || what === 'answer'});
    saveFile(name,new Blob([text],{type}));
    toast('Saved ' + name);
  }
  const partsIn = turns => partsOf({...read,turns});
  return {
    chat() {
      if (!shown().turns.length) return toast('This chat has no messages yet');
      open('chat',async () => {
        const {turns,before} = shown();
        if (before) toast('Reading the earlier part of the chat…');
        return partsIn(await readAll({shown:turns,before,readOlder}).catch(() => {throw new Error('The earlier part of the chat did not come')}));
      });
    },
    /** turns: several of them can stand in the chat as one message, see speech/pieces.js. */
    turn:turns => open('turn',async () => partsIn(turns)),
    message:turns => open('message',async () => partsIn(turns).filter(({from}) => from === 'user')),
    answer:texts => open('answer',async () => texts.map(text => ({type:'answer',text})))
  };
};
module.exports.css = `
.export-formats {--plate-gap:0px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
.export-formats>button {height:32px}
.export-formats>[aria-pressed=true] {font-weight:600}
`;
