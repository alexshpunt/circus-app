// Runs inside a web page. The layer of the app over the page: marks, drawings and the frame of the pointed element.
// It lies in the top layer of the page, takes no clicks and scrolls with the page. The styles go through the
// style objects, because the rules of a site can forbid inline styles and HTML from text.
module.exports = function createLayer() {
  const SVG = 'http://www.w3.org/2000/svg';
  const host = document.createElement('div'),root = host.attachShadow({mode:'closed'});
  const bare = {all:'initial',position:'absolute',inset:'0 auto auto 0',width:'0',height:'0',overflow:'clip','pointer-events':'none','z-index':'2147483647'};
  for (const [name,value] of Object.entries(bare)) host.style.setProperty(name,value,'important');
  host.setAttribute('aria-hidden','true');
  host.popover = 'manual';
  const box = css => {
    const element = document.createElement('div');
    element.style.cssText = css;
    root.append(element);
    return element;
  };
  const marks = box(''),drawings = box(''),pointed = box('');
  // Takes every press while the user chooses an element, also over a frame of another site and a disabled button.
  const shield = box('position:fixed;inset:0;cursor:crosshair;pointer-events:auto');
  shield.hidden = true;
  let above = '',size = [0,0];
  const resize = (...sides) => ['width','height'].forEach((side,i) => host.style.setProperty(side,sides[i],'important'));
  // As large as the page, so that a mark at its edge does not make it scroll further.
  function fit() {
    const page = document.scrollingElement || document.documentElement;
    resize('0','0');
    // The page rounds its size up. On a screen with a scale of 150% that is enough for a needless scrollbar.
    size = [page.scrollWidth - 1,page.scrollHeight - 1];
    // A side that does not scroll follows the window. In pixels, the layer would be too wide as soon as the page
    // grows and its scrollbar takes some of the width, and the page would then scroll sideways because of the layer.
    resize(...[page.clientWidth,page.clientHeight].map((room,i) => size[i] > room ? size[i] + 'px' : '100%'));
  }

  const place = (element,{x,y,width,height}) => Object.assign(element.style,{position:'absolute',left:x + 'px',top:y + 'px',width:width + 'px',height:height + 'px'});
  function framed(css,rect) {
    const element = document.createElement('div');
    element.style.cssText = css;
    place(element,rect);
    return element;
  }
  function copyOf({tag,css,attributes = {},text,children = []}) {
    const element = document.createElementNS(tag === 'svg' || tag === 'path' ? SVG : 'http://www.w3.org/1999/xhtml',tag);
    for (const [name,value] of Object.entries(attributes)) element.setAttribute(name,value);
    element.style.cssText = css;
    if (text) element.textContent = text;
    element.append(...children.map(copyOf));
    return element;
  }
  return {
    host,shield,fit,
    // The site can redraw its whole document, and its own dialog can come above.
    raise() {
      const tops = [...document.querySelectorAll('dialog:modal,:popover-open')].filter(element => element !== host).length;
      const lost = !host.isConnected;
      if (lost) document.documentElement.append(host);
      if (!lost && String(tops) === above && host.matches(':popover-open')) return;
      above = String(tops);
      if (host.matches(':popover-open')) host.hidePopover();
      host.showPopover();
    },
    show(value) {host.style.setProperty('visibility',value ? 'visible' : 'hidden','important')},
    mark:list => marks.replaceChildren(...list.flatMap(({css,rects}) => rects.map(rect => framed(css,rect)))),
    point(css,rect) {
      if (rect && (rect.x + rect.width > size[0] || rect.y + rect.height > size[1])) fit();
      pointed.replaceChildren(...(rect ? [framed(css,rect)] : []));
    },
    draw(list) {
      drawings.replaceChildren(...list.map(({box,parts}) => {
        const element = framed('overflow:hidden',box);
        element.append(...parts.map(copyOf));
        return element;
      }));
    },
    // The number of a drawing at this point of the window.
    numberAt(x,y) {
      for (const [layer,element] of [...drawings.children].entries()) {
        const pins = [...element.querySelectorAll('button')];
        const at = pins.findIndex(pin => {
          const {left,top,right,bottom} = pin.getBoundingClientRect();
          return x >= left && x <= right && y >= top && y <= bottom;
        });
        if (at >= 0) return {layer,at};
      }
      return null;
    }
  };
};
