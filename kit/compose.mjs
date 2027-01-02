// Compose the UI kit page from the prototype's own styles and code, so that the two cannot drift.
// The editor runtime is most of the page. The window that embeds the kit already has it, so the
// page keeps the slot VENDOR, and the reader fills it.

// Cut a part out of a larger product file. Fail when the product code moves.
export function slice(text,from,to) {
  const start = text.indexOf(from), end = text.indexOf(to,start);
  if (start < 0 || end < 0) throw new Error('UI kit: cannot find the part from "'+from+'" to "'+to+'"');
  return text.slice(start,end);
}

// The runtime of the window does not have the files of extensions. A file brings the files that it needs.
const fileOf = (read,extension,file) => '(module=>{' + read(`built-in/${extension}/${file}`)
  .replace(/require\('\.\/([\w-]+)'\)/g,(_,name) => fileOf(read,extension,name + '.js')) + '\nreturn module.exports})({})';
const fileOfBrowser = (read,file) => fileOf(read,'browser',file);

// read() takes a path from src/. The frame is the assembled window.
export function composeKit(read,frame) {
  const own = file => read('../kit/'+file);
  const chat = read('chat.js');
  const parts = {
    PAGE_CSS:own('page.css'),
    APP_CSS:JSON.stringify(slice(frame,'<style>','</style></head>').slice(7)),
    PANELS_CSS:JSON.stringify(read('panels/panels.css') + read('document-review/review.css')),
    PROPOSALS_CSS:JSON.stringify(own('proposals.css')),
    BROWSER_BAR:fileOfBrowser(read,'bar.js'),
    BROWSER_CSS:fileOfBrowser(read,'styles.js') + '+' + fileOfBrowser(read,'history-styles.js'),
    ANNOTATIONS_CSS:fileOf(read,'annotations','styles.js'),
    ANNOTATION_BUTTONS:fileOf(read,'annotations','bar-buttons.js'),
    SELECTION_TOOLS:fileOf(read,'annotations','toolbar.js'),
    ADDRESS_FIELD:fileOfBrowser(read,'address-field.js'),
    HISTORY_VIEW:fileOfBrowser(read,'history-view.js'),
    KIT_JS:['kit.js','choice-menu.js','models/catalog.js','models/picker.js','models/levels.js'].map(read).join('\n'),
    COMPOSER_ICONS:slice(frame,'function composerIcon(','function icons()'),
    DELIVERY_ICONS:slice(frame,'const deliveryIcons=','function receipt('),
    NATIVE_CHAT:read('native-chat.js'),
    STEP_ROWS:[
      ...['highlight','format','diff','describe','results'].map(name => read('steps/'+name+'.js')),
      slice(chat,'const stampFor=','const localStamp='),
      slice(chat,'function elapsed(','function rowTime('),
      slice(chat,'const stepSigns=','document.head.append('),
      read('notice/rows.js'),
      slice(read('work-group/group.js'),'function workGroupHtml(','const workState='),
      slice(read('work-group/group.js'),'function workPartHtml(','// The steps of one block.'),
      slice(read('work-group/summaries.js'),'function summaryHeading(','// The lines came or went'),
      slice(read('work-group/history.js'),'function workBlockHtml(','function historyHtml('),
      "const {rowHtml:agentMessageHtml}=require('message/from-agent');",
      slice(read('compaction/view.js'),'const compactIcon=','function summaryOf('),
    ].join('\n'),
    SIDEBAR:['icons.js','brands.js','appearance.js','chat-icons.js','icon-words.js','icon-library.js'].map(f => read('sidebar/'+f)).join('\n'),
    PAGE_JS:own('page.js'),
    SECTIONS:JSON.parse(own('sections/order.json')).map(name => '{\n'+own('sections/'+name+'.js')+'\n}').join('\n'),
  };
  let page = own('page.html');
  for (const [name,content] of Object.entries(parts)) {
    const slot = '/*'+name+'*/';
    if (!page.includes(slot)) throw new Error('UI kit: missing slot '+name);
    page = page.replace(slot,() => content.replaceAll('</script','<\\/script'));
  }
  return page;
}
