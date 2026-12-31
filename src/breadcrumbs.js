// The way to a place: the names of what it belongs to, the outermost first. Each one is a button with the icon of its kind,
// and a press goes there.
const {chevron} = require('chevron'),actionIcon = require('action-icons');
// A name that is cut below this width tells nothing.
const SHORTEST = 44;

exports.css = `
.breadcrumbs {display:flex;align-items:center;min-width:0;color:var(--ink-secondary);font:var(--font-body);white-space:nowrap;user-select:none}
.breadcrumbs[hidden],.breadcrumbs.breadcrumbs>[hidden][hidden] {display:none}
.breadcrumbs.breadcrumbs>button {
  display:flex;align-items:center;gap:6px;flex:0 1 auto;min-width:0;height:26px;min-height:0;margin:0;padding:0 8px;border:0;border-radius:6px;
  background:var(--raised-fill);box-shadow:var(--raised-edge);color:var(--text);font:inherit;white-space:nowrap;cursor:pointer;
}
.breadcrumbs.breadcrumbs>button:hover {background:var(--raised-hover)}
.breadcrumbs.breadcrumbs>button:is(:active,[aria-expanded=true]) {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.breadcrumbs>button>span {min-width:0;overflow:hidden;text-overflow:ellipsis}
.breadcrumbs.breadcrumbs>.is-bare {flex:none;width:26px;padding:0;justify-content:center}
.breadcrumbs>.is-bare>span {display:none}
/* The tooltip of the button has the name, and an icon has one of its own. */
.breadcrumbs>button>:is(svg,img,.harness,.ico) {pointer-events:none;display:block;flex:none;width:16px;height:16px}
.breadcrumbs.breadcrumbs>button:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-2px}
.breadcrumbs>span {flex:none;display:grid;place-items:center;min-width:16px;height:26px}
.breadcrumbs>.is-copy {width:24px}
.breadcrumbs>.is-copy svg {display:block;width:16px;height:16px}
.breadcrumbs.is-folded {flex:none}
`;

/**
 * Pop: the list of the names without room. leads: the name of the place itself stands right after the element.
 * show(parts): [{name, icon, title, open(), copy}]. icon: HTML. copy: what comes after this part is a copy of it, and the words that say so.
 */
exports.createBreadcrumbs = ({Pop,leads = false} = {}) => {
  const element = document.createElement('nav'),more = document.createElement('button');
  element.className = 'breadcrumbs';
  element.setAttribute('aria-label','Belongs to');
  Object.assign(more,{type:'button',textContent:'…',hidden:true});
  more.setAttribute('aria-haspopup','menu');
  let parts = [],buttons = [],marks = [],folded = 0,drawn = '';
  more.onclick = () => {
    more.setAttribute('aria-expanded','true');
    Pop.open({anchor:more,width:240,items:parts.slice(0,folded).map(part => ({...part,lead:part.icon})),onPick:({open}) => open(),onClose:() => more.removeAttribute('aria-expanded')});
  };
  function buttonOf({name,icon = '',title}, at) {
    const button = Object.assign(document.createElement('button'),{type:'button',innerHTML:icon + '<span></span>',title,onclick:() => parts[at].open()});
    button.lastChild.textContent = name;
    return button;
  }
  const markAfter = ({copy}) => {
    const mark = document.createElement('span');
    mark.innerHTML = copy ? actionIcon('branch') : chevron('right');
    if (copy) Object.assign(mark,{className:'is-copy',title:copy});
    return mark;
  };
  /** count: the names in the list. bare: the names after them that show only their icon. */
  function fold(count, bare = 0) {
    folded = count;
    // The mark after the last name in the list stays, next to the dots.
    buttons.forEach((button, at) => {button.hidden = at < count;button.classList.toggle('is-bare',at < count + bare)});
    marks.forEach((mark, at) => {mark.hidden = at < count - 1});
    more.hidden = !count;
    more.title = more.ariaLabel = count ? 'Show ' + parts.slice(0,count).map(({name}) => name).join(', ') : '';
    element.classList.toggle('is-folded',count === parts.length);
  }
  const isTight = () => buttons.some(button => !button.hidden && !button.classList.contains('is-bare') && button.lastChild.clientWidth < Math.min(SHORTEST,button.lastChild.scrollWidth));
  return {
    element,
    show(next) {
      parts = next;
      element.hidden = !parts.length;
      const key = JSON.stringify(parts.map(({name,icon,title,copy}) => [name,icon,title,copy]));
      if (key === drawn) return;
      drawn = key;
      buttons = parts.map(buttonOf);
      marks = (leads ? parts : parts.slice(0,-1)).map(markAfter);
      element.replaceChildren(more,...parts.flatMap((_, at) => [buttons[at],marks[at]].filter(Boolean)));
      fold(0);
    },
    /** The names get shorter first. Then the outermost ones show only their icon. At last they go into the list. */
    fit() {
      if (!element.getClientRects().length) return;
      for (let bare = 0; bare < parts.length && parts.slice(0,bare).every(({icon}) => icon); bare++) {
        fold(0,bare);
        if (!isTight()) return;
      }
      for (let count = 1; count <= parts.length; count++) {
        fold(count);
        if (!isTight()) return;
      }
    }
  };
};
