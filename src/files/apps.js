// The programs that open a file or a folder, and what the user chose. One choice for all chats.
const ownColors = require('own-colors');
const {pair} = require('action-icons');
const logo = (size,line,color) => pair(color,`<path d="${line}"/>`,'',`transform="scale(${16/size})"`);

// The product looks for installed editors. The prototype has these three.
const logos = {
  'VS Code':logo(128,'M11 1 15 3V13L11 15 1 5 2.5 3.5 11 11V5L2.5 12.5 1 11ZM11 1V15',`<clipPath id="code-shape"><path clip-rule="evenodd" d="M90.767 127.126a7.968 7.968 0 0 0 6.35-.244l26.353-12.681a8 8 0 0 0 4.53-7.209V21.009a8 8 0 0 0-4.53-7.21L97.117 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026L15.6 32.013a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.335 5.335 0 0 0-.006 7.888L20.796 64 1.74 81.387a5.336 5.336 0 0 0 .006 7.887l7.048 6.411a5.327 5.327 0 0 0 6.807.303l21.974-16.68 50.45 46.025a7.96 7.96 0 0 0 2.743 1.793Zm5.252-92.183L57.74 64l38.28 29.058V34.943Z"/></clipPath>
    <g clip-path="url(#code-shape)"><path fill="#0065a9" d="M123.471 13.82 97.097 1.12A7.973 7.973 0 0 0 88 2.668L1.662 81.387a5.333 5.333 0 0 0 .006 7.887l7.052 6.411a5.333 5.333 0 0 0 6.811.303l103.971-78.875c3.488-2.646 8.498-.158 8.498 4.22v-.306a8.001 8.001 0 0 0-4.529-7.208Z"/>
    <path fill="#007acc" d="m123.471 114.181-26.374 12.698A7.973 7.973 0 0 1 88 125.333L1.662 46.613a5.333 5.333 0 0 1 .006-7.887l7.052-6.411a5.333 5.333 0 0 1 6.811-.303l103.971 78.874c3.488 2.647 8.498.159 8.498-4.219v.306a8.001 8.001 0 0 1-4.529 7.208Z"/>
    <path fill="#1f9cf0" d="M97.098 126.882A7.977 7.977 0 0 1 88 125.333c2.952 2.952 8 .861 8-3.314V5.98c0-4.175-5.048-6.266-8-3.313a7.977 7.977 0 0 1 9.098-1.549L123.467 13.8A8 8 0 0 1 128 21.01v85.982a8 8 0 0 1-4.533 7.21l-26.369 12.681Z"/></g>`),
  Cursor:logo(24,'M8 1 14 4.5V11.5L8 15 2 11.5V4.5ZM2 4.5H14L8 15V8L2 4.5','<path fill="currentColor" d="M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23"/>'),
  Zed:logo(24,'M1 11V1H15L1 15H15V5M4 8V4H12M4 12H12V8','<path fill="#084ccf" d="M2.25 1.5a.75.75 0 0 0-.75.75v16.5H0V2.25A2.25 2.25 0 0 1 2.25 0h20.095c1.002 0 1.504 1.212.795 1.92L10.764 14.298h3.486V12.75h1.5v1.922a1.125 1.125 0 0 1-1.125 1.125H9.264l-2.578 2.578h11.689V9h1.5v9.375a1.5 1.5 0 0 1-1.5 1.5H5.185L2.562 22.5H21.75a.75.75 0 0 0 .75-.75V5.25H24v16.5A2.25 2.25 0 0 1 21.75 24H1.655C.653 24 .151 22.788.86 22.08L13.19 9.75H9.75v1.5h-1.5V9.375A1.125 1.125 0 0 1 9.375 8.25h5.314l2.625-2.625H5.625V15h-1.5V5.625a1.5 1.5 0 0 1 1.5-1.5h13.19L21.438 1.5z"/>')
};
const KEY = 'arg-open-with';

module.exports = function createApps() {
  // `added` are the programs of the user, `hidden` the names that the menu leaves out.
  // `code` and `other` are the last choice for code and for all other files.
  let kept = {added:[],hidden:[],code:'VS Code',other:''};
  // A sandboxed page has no storage. Then the choice lives as long as the page.
  function read() {
    try {Object.assign(kept,JSON.parse(localStorage.getItem(KEY)))} catch {}
    return kept;
  }
  function write(change) {
    Object.assign(read(),change);
    try {localStorage.setItem(KEY,JSON.stringify(kept))} catch {}
  }
  const all = () => [...Object.keys(logos),...read().added];
  const shown = () => all().filter(name => !kept.hidden.includes(name));
  return {
    all,shown,
    logo:name => logos[name] && `<span class="ico" aria-hidden="true">${ownColors(logos[name])}</span>`,
    // The program for a kind of files. Without one it is the default app of the system.
    chosen(kind) {
      const editors = shown();
      return editors.includes(kept[kind]) ? kept[kind] : kind === 'code' && kept.code ? editors[0] || '' : '';
    },
    choose:(kind,name) => write({[kind]:name}),
    toggle(name) {
      const {hidden} = read();
      write({hidden:hidden.includes(name) ? hidden.filter(other => other !== name) : [...hidden,name]});
    },
    add(name) {
      const {added,hidden} = read();
      write({added:all().includes(name) ? added : [...added,name],hidden:hidden.filter(other => other !== name)});
    }
  };
};
