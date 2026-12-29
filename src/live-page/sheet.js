// The place of a web page in the app. The page lies above it: a window of the Windows app or a frame. Under it lies a
// copy of its geometry: an empty sheet of the same size that scrolls with it. The comments and the drawings use this
// sheet as any other document.
// While the user draws, a picture of the page lies on the sheet and the real page gives way. Then the drawings
// go back over the page itself.
const PIN = ['width','height','margin-top','margin-left','padding','border','border-radius','background-color','color','font','box-shadow',
  'box-sizing','text-align','outline','outline-offset','visibility'];
const BADGE = ['position','left','right','top','width','height','border-radius','background-color','box-shadow','font','text-align'];
const INK = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:none;stroke-linecap:round;stroke-linejoin:round';
const ANSWER = 1500; // ms, a page that hangs does not hold the pen
const LINGER = 200; // ms the picture stays until the real page is back above it
const copy = (style,names) => names.map(name => name + ':' + style.getPropertyValue(name)).join(';');

// A drawing as data for the layer inside the page (layer.js).
function lineOf(element) {
  if (element.localName === 'g') return {tag:'g',css:'opacity:' + getComputedStyle(element).opacity,children:linesOf(element)};
  const attributes = Object.fromEntries(['d','stroke','stroke-width','stroke-dasharray'].map(name => [name,element.getAttribute(name)]));
  return {tag:'path',css:'',attributes};
}
const linesOf = parent => [...parent.children].filter(element => !element.matches('.hit,.halo')).map(lineOf);
function pinOf(pin) {
  const badge = getComputedStyle(pin,'::after'),emoji = pin.dataset.emoji;
  return {tag:'button',text:pin.textContent,css:`position:absolute;left:${pin.style.left};top:${pin.style.top};${copy(getComputedStyle(pin),PIN)}`,
    children:emoji ? [{tag:'span',text:emoji,css:copy(badge,BADGE)}] : []};
}
const boxOf = ({style}) => ({x:parseFloat(style.left),y:parseFloat(style.top),width:parseFloat(style.width),height:parseFloat(style.height)});

/**
 * place: the sheets go into it. picture() takes a picture of the page, focus() gives it the keys.
 * lost() runs when the page does not answer. givesWay(value): the picture stands in for the page, or the page is back.
 */
module.exports = function createSheet({place,tell,focus,picture,lost,givesWay = () => {}}) {
  let doc = null,picking = false,wanted = false,aside = false,shooting = false,again = false,serial = 0,settled = null,waiting = 0;

  /** Gives the document a sheet and what the pen needs. `entry` has its name. */
  function addSheet(entry) {
    const page = document.createElement('div');
    page.className = 'review-page site-page';
    page.tabIndex = 0;
    page.hidden = true;
    page.setAttribute('aria-label',entry.name);
    page.innerHTML = '<div class="site-size"></div><img class="site-picture" alt="Web page" draggable="false" hidden>';
    Object.assign(entry,{sheet:page,frozen:null,view:null,contents:new Map(),shown:''});
    entry.real = {
      box() {const {x,y,width,height} = entry.frozen.view;return {x,y,width,height}},
      picture:() => entry.frozen.url,
      contentOf:shot => entry.contents.get(shot.id) ?? shot.content ?? entry.frozen.content
    };
    page.onfocus = () => {if (!aside) focus()};
    page.addEventListener('wheel',event => {
      // A page in a text shows all of itself, so there the wheel moves the text.
      if (!aside || event.ctrlKey || entry.flows && page.scrollHeight <= page.clientHeight + 1) return;
      event.preventDefault();
      const box = page.getBoundingClientRect(),scale = box.width / page.offsetWidth || 1,line = event.deltaMode ? 40 : 1;
      tell({scroll:[(event.clientX - box.left) / scale,(event.clientY - box.top) / scale,event.deltaX * line,event.deltaY * line]});
    },{passive:false});
    // A comment that comes into view on the sheet does so on the page.
    page.addEventListener('scroll',() => {
      const {view} = entry;
      if (entry === doc && view && Math.hypot(page.scrollLeft - view.x,page.scrollTop - view.y) > 2) tell({scrollTo:[page.scrollLeft,page.scrollTop]});
    });
    changes.observe(page,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','d']});
    place.append(page);
    return entry;
  }
  const changes = new MutationObserver(() => {waiting ||= requestAnimationFrame(follow)});

  function setView(view) {
    if (!doc) return;
    const {sheet:page} = doc,scale = place.clientWidth / view.width;
    doc.view = view;
    if (scale) page.style.zoom = Math.abs(scale - 1) < .005 ? '' : scale;
    Object.assign(page.querySelector('.site-size').style,{width:view.full[0] + 'px',height:view.full[1] + 'px'});
    page.scrollTo({left:view.x,top:view.y,behavior:'instant'});
    const {frozen} = doc;
    if (wanted && frozen && ['x','y','width','height'].some(side => frozen.view[side] !== view[side])) shoot();
  }

  async function shoot() {
    again = true;
    if (shooting) return;
    shooting = true;
    while (again && wanted) {
      again = false;
      const own = doc,answer = new Promise(resolve => {
        settled = {number:++serial,resolve};
        setTimeout(resolve,ANSWER);
      });
      tell({settle:serial});
      const still = await answer,url = still && await picture();
      if (!url) {
        lost();
        break;
      }
      const image = own.sheet.querySelector('.site-picture'),{x,y,width,height} = still.view;
      const next = new Image();
      next.src = url;
      await next.decode().catch(() => {});
      own.frozen = {...still,url};
      image.src = url;
      Object.assign(image.style,{left:x + 'px',top:y + 'px',width:width + 'px',height:height + 'px'});
      image.hidden = false;
      if (own === doc) setView(still.view);
      setAside(wanted);
    }
    shooting = false;
  }
  function setAside(value) {
    aside = value;
    givesWay(value);
  }
  const mode = () => wanted ? 'draw' : picking ? 'pick' : '';
  const layers = () => [...doc.sheet.querySelectorAll('.snapshot')];
  const shownLayers = () => layers().filter(layer => !layer.matches('.gone,.still'));

  // What changed on the sheet goes over the page.
  function follow() {
    waiting = 0;
    if (!doc) return;
    const {sheet:page} = doc,next = page.matches('.drawing') || !!page.querySelector('.snapshot.still:not(.gone)');
    if (next !== wanted) {
      wanted = next;
      tell({mode:mode()});
      if (wanted) shoot();
      else {
        setAside(false);
        setTimeout(() => {if (!wanted) page.querySelector('.site-picture').hidden = true},LINGER);
      }
    }
    const boxes = layers().map(layer => ({id:layer.dataset.shot,box:boxOf(layer)}));
    const drawings = shownLayers().map(layer => ({box:boxOf(layer),parts:[
      {tag:'svg',css:INK,attributes:{viewBox:layer.querySelector('.picture-frame>svg').getAttribute('viewBox')},children:linesOf(layer.querySelector('.picture-frame>svg'))},
      ...[...layer.querySelectorAll('.picture-pin')].map(pinOf)]}));
    const text = JSON.stringify({boxes,drawings});
    if (text === doc.shown) return;
    doc.shown = text;
    tell({boxes,drawings});
  }

  return {
    addSheet,setView,follow,
    aside:() => aside,
    pick(value) {
      picking = value;
      tell({mode:mode()});
    },
    show(entry) {
      if (entry === doc) return;
      if (doc) doc.sheet.hidden = true;
      doc = entry;
      wanted = false;
      setAside(false);
      if (doc) doc.sheet.hidden = false;
    },
    // The page has started again and knows nothing.
    restart() {
      if (doc) doc.shown = '';
      tell({mode:mode()});
      follow();
    },
    settled({number,...still}) {if (settled?.number === number) settled.resolve(still)},
    contents(list) {for (const [id,content] of Object.entries(list)) doc?.contents.set(id,content)},
    pressNumber:({layer,at}) => shownLayers()[layer]?.querySelectorAll('.picture-pin')[at]?.click()
  };
};
