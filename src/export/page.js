// A chat or a part of it as one HTML file, with the look of the chat. It needs no network and no other file: the styles, the
// pictures and the pages of the answers are inside.
const {senderName,dayAndTime} = require('chat-export');
const stylesOf = require('export/used-styles');
const freeze = require('export/freeze');

// The page scrolls as a whole. In the window only the chat does. A page in an answer tells its height, see freeze.js.
const CSS = `html{color-scheme:light;background:#fbf7ef}
body{margin:0;font:13.2px/18.7px "Segoe UI",system-ui,sans-serif;color:var(--text)}
#main,#chat{display:block;position:static;width:auto;height:auto;min-height:0;padding:0;overflow:visible;background:none}
#chat{max-width:800px;margin:0 auto;padding:32px 20px 64px}
#chat h1.title{margin:0 0 24px;font-size:20px;line-height:28px}
#chat .turn{margin:0 0 24px;padding:0} #chat .reply{margin:0 0 12px}
#chat .from{margin:0 0 4px;font-weight:600} #chat .when{color:var(--muted);font-size:12px;text-align:right}
#chat .steps{margin:0 0 12px;padding:0;list-style:none;color:var(--muted)} #chat .steps li{overflow-wrap:anywhere}
#chat .end{margin:0 0 12px;color:var(--muted)}
#chat img{max-width:100%;height:auto} #chat iframe{display:block;width:100%;height:120px;border:0}
#chat .file iframe{background:#fff} #chat .response>iframe{margin:12px 0}
#chat .u-wrap{margin-right:0;padding-right:0}
#chat .file{margin:12px 0} #chat .file figcaption{margin-bottom:4px;color:var(--muted);overflow-wrap:anywhere}
@media print{html{background:none}}`;
const FIT = `addEventListener('message',({source,data})=>{for(const frame of document.querySelectorAll('iframe'))if(frame.contentWindow===source&&data?.height>0)frame.style.height=Math.min(data.height,8000)+'px'})`;
// Nothing in the file may call a server: it can go to other people, and an answer can hold a page from anywhere.
const RULES = "default-src 'none'; img-src data:; media-src data:; font-src data:; style-src 'unsafe-inline' data:; script-src 'unsafe-inline' data:";

const create = (tag, className, ...inside) => {
  const element = Object.assign(document.createElement(tag),{className});
  element.append(...inside);
  return element;
};
const drawn = (className, html) => Object.assign(create('div',className),{innerHTML:html});

function lineOf({type,action,target,details,state,name,count,words,fact}) {
  const isStep = type === 'step',row = create('li','',create('strong','',isStep ? action : name + (count ? ' ×' + count : '')));
  const subject = isStep ? target : words;
  if (subject) row.append(' ',subject.replace(/\s+/g,' '));
  for (const more of isStep ? [details,state] : [fact]) if (more) row.append(' · ',more);
  return row;
}

/**
 * drawMessage(text, turn), drawAnswer(text): the HTML that the chat shows. files(): {disk, project}, where the files of the
 * answers are. Returns write({title, parts, isOne}), which resolves with the text of the file.
 */
module.exports = function createPage({drawMessage,drawAnswer,files}) {
  function draw({type,from,at,text,turn,...part}) {
    if (type === 'answer') return create('div','reply md',drawn('response',drawAnswer(text)));
    if (type === 'end') return create('p','end',text);
    if (from !== 'user') return create('div','reply md',create('p','from',senderName({from,...part})),drawn('response',drawAnswer(text)));
    const time = at ? [create('div','when',dayAndTime(at))] : [];
    return create('div','turn',...time,create('div','u-wrap',drawn('bubble md',drawMessage(text,turn))));
  }
  return async function write({title,parts,isOne}) {
    const chat = Object.assign(create('div',''),{id:'chat'}),main = Object.assign(create('main','flat',chat),{id:'main'});
    if (!isOne) chat.append(create('h1','title',title));
    let steps;
    for (const part of parts) {
      if (part.type === 'step' || part.type === 'notice') {
        if (!steps) chat.append(steps = create('ul','steps'));
        steps.append(lineOf(part));
        continue;
      }
      steps = undefined;
      chat.append(draw(part));
    }
    await freeze(chat,files());
    // A template keeps the text of a style from ending it.
    const page = document.implementation.createHTMLDocument(title),{head,body} = page;
    head.innerHTML = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${RULES}"><meta name="viewport" content="width=device-width"><title></title>`;
    page.title = title;
    page.documentElement.lang = 'en';
    head.append(Object.assign(page.createElement('style'),{textContent:stylesOf(main) + '\n' + CSS}));
    body.append(main);
    if (body.querySelector('iframe')) body.append(Object.assign(page.createElement('script'),{textContent:FIT}));
    return '<!doctype html>\n' + page.documentElement.outerHTML + '\n';
  };
};
