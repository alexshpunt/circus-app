// Makes what the chat drew into a part of a file: without buttons, and with its pictures, files and pages inside.
const {RANGE} = require('embeds/markup');
const {readPage} = require('embeds/page');
const {disk:givenDisk} = require('embeds/given');
const {formatOf} = require('files/formats');
// A film or a large picture would make a file that no mail takes.
const MOST_BYTES = 20_000_000;
// The frame has no access to the page around it, so it tells its height.
const TELL = "new ResizeObserver(()=>parent.postMessage({height:Math.ceil(document.documentElement.getBoundingClientRect().height)},'*')).observe(document.documentElement)";

const create = (tag, facts) => Object.assign(document.createElement(tag),facts);
const toData = blob => new Promise((resolve,reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});
const codeOf = text => {
  const block = create('pre');
  block.append(create('code',{textContent:text}));
  return block;
};
const figure = (name, content) => {
  const box = create('figure',{className:'file'});
  box.append(create('figcaption',{textContent:name}),content);
  return box;
};
function frameOf({html}, height) {
  html.body.append(Object.assign(html.createElement('script'),{textContent:TELL}));
  const frame = create('iframe',{srcdoc:'<!doctype html>' + html.documentElement.outerHTML,title:html.title || 'Page'});
  // Without its own origin the page cannot reach the text around it.
  frame.setAttribute('sandbox','allow-scripts allow-forms');
  if (height) frame.style.height = height + 'px';
  return frame;
}
function pictureOf(src, {words = '',width}) {
  const picture = create('img',{src,alt:words});
  if (width) picture.style.width = width + 'px';
  return picture;
}

/** What stands in the place of a file. Without its content that is its name, as in a text. */
async function fileOf({embed,path:named,words,frame,width,height}, {disk,project}) {
  const isGiven = embed === 'given',source = isGiven ? givenDisk : disk,name = isGiven ? named.split('/').at(-1) : named.replace(/^\.\//,'');
  const only = () => create('em',{textContent:words && words !== name ? `${words} (${name})` : name});
  if (!source) return only();
  let [,path = isGiven ? named : name,first,last = first] = !isGiven && RANGE.exec(name) || [];
  let found = await source.find(path);
  if (!found && first) [found,path,first] = [await source.find(name),name];
  if (!found || found.folder || found.size > MOST_BYTES) return only();
  const kind = formatOf(path)?.kind;
  if (kind === 'picture') {
    const picture = pictureOf(await toData(await source.blob(found.path)),{words,width});
    return frame === 'none' ? picture : figure(words || name,picture);
  }
  if (!first && /\.html?$/i.test(path)) {
    const page = await readPage({name:found.path,blob:await source.blob(found.path),disk:source,project:() => project});
    return figure(words || name,frameOf(page,height));
  }
  const {text} = await source.load(found.path);
  if (text === undefined) return only();
  const lines = text.split(/\r?\n/),shown = first ? lines.slice(first - 1,Number(last)).join('\n') : text;
  return figure(name,codeOf(shown));
}
async function contentOf(box, files) {
  const {dataset} = box;
  if (!box.matches('.reply-embed')) return codeOf(dataset.source); // A block of an extension lives only in Circus. Its source says the same.
  const {embed,html,path,height} = dataset;
  if (embed === 'data') return pictureOf(path,dataset);
  if (embed === 'page') return frameOf(await readPage({blob:new Blob([html ?? '']),isPart:true,disk:files.disk,project:() => files.project}),height);
  return fileOf(dataset,files);
}

/** root: it changes. files: {disk, project}, or without a disk in a sample. */
module.exports = async function freeze(root, files) {
  for (const button of root.querySelectorAll('button')) button.remove();
  // A path leads to a file of this machine, and its reader is somewhere else.
  for (const link of root.querySelectorAll('a[href]')) if (!/^(?:https?:|mailto:|#)/i.test(link.getAttribute('href'))) link.replaceWith(...link.childNodes);
  await Promise.all([...root.querySelectorAll('.reply-block')].map(async box => {
    const given = await contentOf(box,files).catch(() => create('em',{textContent:box.dataset.words || box.dataset.path || 'Page'}));
    // The chat puts a block into a paragraph, but in a file no paragraph can hold one.
    const line = box.parentElement,isAlone = line.localName === 'p' && line.childNodes.length === 1;
    (isAlone && !given.matches('em,img') ? line : box).replaceWith(given);
  }));
  await Promise.all([...root.querySelectorAll('[src^="blob:"]')].map(async media => {
    const blob = await fetch(media.src).then(answer => answer.blob()).catch(() => null);
    if (blob && blob.size <= MOST_BYTES) media.src = await toData(blob);
    else media.replaceWith(create('em',{textContent:media.alt || media.ariaLabel || 'File'}));
  }));
};
