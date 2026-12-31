// The way to a place: the names of what it belongs to, the outermost first. A press on a name goes there.
const {chevron} = require('chevron'),actionIcon = require('action-icons');
// A name that is cut below this width tells nothing.
const SHORTEST = 64;

exports.css = `
.breadcrumbs {display:flex;align-items:center;min-width:0;color:var(--ink-secondary);font:var(--font-body);white-space:nowrap;user-select:none}
.breadcrumbs[hidden],.breadcrumbs>[hidden] {display:none}
.breadcrumbs.breadcrumbs>button {
  flex:0 1 auto;min-width:0;height:26px;min-height:0;margin:0;padding:0 6px;border:0;border-radius:6px;overflow:hidden;
  background:none;box-shadow:none;color:inherit;font:inherit;text-overflow:ellipsis;white-space:nowrap;cursor:pointer;
}
.breadcrumbs.breadcrumbs>button:is(:hover,[aria-expanded=true]) {background:color-mix(in srgb,var(--text) 7%,transparent);color:var(--text)}
.breadcrumbs.breadcrumbs>button:focus-visible {outline:2px solid var(--focus,var(--accent));outline-offset:-2px}
.breadcrumbs>span {flex:none;display:grid;place-items:center;min-width:8px;height:26px}
.breadcrumbs>.is-copy {width:20px}
.breadcrumbs>.is-copy svg {display:block;width:16px;height:16px}
.breadcrumbs.is-folded {flex:none}
`;

/**
 * Pop: the list of the names without room. leads: the name of the place itself stands right after the element.
 * show(parts): [{name, title, open(), copy}]. copy: what comes after this part is a copy of it, and the words that say so.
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
    Pop.open({anchor:more,width:240,items:parts.slice(0,folded),onPick:({open}) => open(),onClose:() => more.removeAttribute('aria-expanded')});
  };
  const markAfter = ({copy}) => {
    const mark = document.createElement('span');
    mark.innerHTML = copy ? actionIcon('branch') : chevron('right');
    if (copy) Object.assign(mark,{className:'is-copy',title:copy});
    return mark;
  };
  function fold(count) {
    folded = count;
    // The mark after the last name in the list stays, next to the dots.
    buttons.forEach((button, at) => {button.hidden = at < count});
    marks.forEach((mark, at) => {mark.hidden = at < count - 1});
    more.hidden = !count;
    more.title = more.ariaLabel = count ? 'Show ' + parts.slice(0,count).map(({name}) => name).join(', ') : '';
    element.classList.toggle('is-folded',count === parts.length);
  }
  const isTight = () => buttons.some(button => !button.hidden && button.clientWidth < Math.min(SHORTEST,button.scrollWidth));
  return {
    element,
    show(next) {
      parts = next;
      element.hidden = !parts.length;
      const key = JSON.stringify(parts.map(({name,title,copy}) => [name,title,copy]));
      if (key === drawn) return;
      drawn = key;
      buttons = parts.map(({name,title}, at) => Object.assign(document.createElement('button'),{type:'button',textContent:name,title,onclick:() => parts[at].open()}));
      marks = (leads ? parts : parts.slice(0,-1)).map(markAfter);
      element.replaceChildren(more,...parts.flatMap((_, at) => [buttons[at],marks[at]].filter(Boolean)));
      fold(0);
    },
    /** The names get shorter first. Then the outermost ones go into the list. */
    fit() {
      if (!element.clientWidth && !more.clientWidth) return;
      for (let count = 0; count <= parts.length; count++) {
        fold(count);
        if (!isTight()) return;
      }
    }
  };
};
