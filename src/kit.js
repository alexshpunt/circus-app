// Shared parts of the interface: icons, menus and the growing text field.
const actionIcon = require('action-icons');
const {chevron} = require('chevron');
// A line for each: two branches meet only when both add one at the same place.
document.head.append(Object.assign(document.createElement('style'),{textContent:[
  require('chevron').css,
  require('cards').css,
  require('icon-button').css,
  require('tabs/look').css,
  require('number-field').css,
  require('copy-block').css,
  require('embeds/styles'),
  require('dialog-styles'),
  require('folders/styles'),
  require('agents/styles'),
  require('queue/styles'),
  require('suggestions').css,
  require('field-row').css,
  require('breadcrumbs').css
].join('')}));
const ICONS = {
  copy: '<svg viewBox="0.19 0.44 15.26 15.26" fill="none" stroke="black" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><rect x="5.14" y="5.14" width="8" height="8" rx="1.5"/><path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5"/></svg>',
  goto: require('goto-icon'),
  send: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3.5M3.5 7.5 8 3l4.5 4.5"/></svg>',
  attach: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="m13.2 7.4-4.9 4.9a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5a1 1 0 0 1-1.4-1.4l4.6-4.6"/></svg>',
  stop: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="8" height="8" rx="1.4"/></svg>',
  actHide: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
  actShow: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8H3m4-4L3 8l4 4"/></svg>',
  latest: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v9.5M3.5 8.5 8 13l4.5-4.5"/></svg>',
  find: actionIcon('find'),
  history: actionIcon('history'),
  spinner: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.4" stroke-linecap="round"><path d="M8 2a6 6 0 1 1-6 6"/></svg>',
  back: require('back-icon'),
  menu: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.1" stroke-linecap="round"><path d="M3 4.5h10M3 8h10M3 11.5h10"/></svg>',
  window: actionIcon('window'),
  plus: '<svg viewBox="0 0 16 16" fill="none" stroke="black" stroke-width="1.1" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg>',
};
const glyphNames = {actHide:'right',actShow:'back',latest:'down',send:'up'};
for (const name of ['copy','send','attach','stop','actHide','actShow','latest','spinner','menu','plus']) ICONS[name] = require('themes/glyphs').withGlyph(ICONS[name],glyphNames[name] || name);
const PI_LOGO = require('agents/marks').color.pi;
const ico = (name, cls = "ico") => `<span class="${cls}">${ICONS[name]}</span>`;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const harnessLogo = id => id === "pi" ? `<span class="harness-logo">${PI_LOGO}</span>`
  : `<span class="harness-logo" style="display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;border:1px solid var(--muted);border-radius:4px;color:var(--muted)">${{ claude: "C", codex: "X", gemini: "G", opencode: "O" }[id] || "?"}</span>`;
const sheet = require('phone/sheet'), {isPhone} = require('phone/index');
// Popup list with optional filter, keyboard navigation and anchored placement. On a phone it is a sheet.
const popup = {
  el: null, items: [], sel: 0, onPick: null, filter: false, anchor: null, onClose: null,
  open({ anchor, items = [], onPick, filter = false, placeholder = "Filter", desktop = false, back = null, width, onClose, align = "left", view, point, none, fit = false }) {
    this.close();
    if (!this.el) { this.el = document.createElement("div"); this.el.className = "pop"; document.body.appendChild(this.el); }
    Object.assign(this, { items, onPick, filter, anchor, onClose, back, sel: Math.max(0, items.findIndex(i => i.current && !i.off && !i.sep && !i.head)) });
    this.view=view;
    // none(text) gives the rows for a filter that finds nothing.
    this.none=none;
    this.el.className=desktop?"pop desktop":"pop";
    this.el.style.cssText="";
    this.desktop=desktop;
    this.align=align;
    // A menu of the right button opens at the pointer {x, y}. The anchor only says what it belongs to.
    this.point=point;
    if(view){
      this.el.classList.add(view.className,"show");
      this.el.style.width=view.width+"px";
      anchor.classList.add("open");
      view.mount(this.el);
      this.position();
      // On a phone a filter gets the focus only from a press, because it brings the keyboard.
      if (isPhone) this.el.tabIndex = -1, this.el.focus();
      else view.focus();
      return;
    }
    this.el.innerHTML = (filter ? `<input class="pop-filter" placeholder="${esc(placeholder)}">` : "") + `<div class="pop-list"></div>`;
    if(back){
      const row=document.createElement('div');
      row.className='picker-search';
      const button=document.createElement('button');
      button.type='button';button.title='Back to attachments (Esc)';button.setAttribute('aria-label','Back to attachments');
      button.innerHTML=ICONS.back;
      button.onclick=back;
      row.append(button,this.el.querySelector('.pop-filter'));this.el.prepend(row);
    }
    if (items[this.sel]?.sep || items[this.sel]?.head || items[this.sel]?.off) this.sel = this.nextIdx(-1, 1);
    this.el.style.width = width ? width + "px" : "";
    this.el.style.minWidth = fit ? anchor.offsetWidth + "px" : "";
    this.el.classList.add("show");
    anchor?.classList?.add("open");
    this.render();
    // As wide as its longest row. The filter then hides rows without a change of the width.
    if (fit) this.el.style.width = this.el.offsetWidth + 1 + "px";
    this.position();
    if (filter) { const f = this.el.querySelector(".pop-filter"); f.oninput = () => { this.sel = 0; this.render(); this.sel = this.nextIdx(-1, 1); this.render(); }; if (!isPhone) f.focus(); }
    if (!filter || isPhone) this.el.tabIndex = -1, this.el.focus();
  },
  position() {
    if (isPhone) return sheet.open(this.el, () => Pop.close());
    const el=this.el, anchor=this.anchor.getBoundingClientRect();
    const scale=Number(getComputedStyle(document.body).zoom)||1;
    const edge=8, gap=el.classList.contains('desktop')?0:4;
    const list=el.querySelector('.pop-list');
    el.style.maxWidth=(innerWidth-2*edge)/scale+'px';
    if(this.view)el.style.height=el.style.maxHeight='';else list.style.maxHeight='';
    let box=el.getBoundingClientRect();
    if(this.point){
      const spare=box.height-(innerHeight-2*edge);
      if(spare>0)list.style.maxHeight=Math.floor((list.getBoundingClientRect().height-spare)/scale)+'px';
      require('at-pointer')(el,this.point);
      return this.positionChild();
    }
    const below=innerHeight-anchor.bottom-gap-edge;
    const above=anchor.top-gap-edge;
    const up=box.height>below && above>below;
    const space=up?above:below;
    if(this.view){
      // The height stays, so that nothing moves while the content changes.
      el.style.maxHeight=Math.floor(space/scale)+'px';
      box=el.getBoundingClientRect();
      el.style.height=box.height/scale+'px';
    }else if(box.height>space){
      const chrome=box.height-list.getBoundingClientRect().height;
      list.style.maxHeight=Math.max(0,Math.floor((space-chrome)/scale))+'px';
    }
    const left=this.align==='right'?anchor.right-box.width:this.align==='center'?(innerWidth-box.width)/2:anchor.left;
    el.style.left=Math.max(edge,Math.min(left,innerWidth-box.width-edge))/scale+'px';
    el.style.top=up?'auto':(anchor.bottom+gap)/scale+'px';
    el.style.bottom=up?(innerHeight-anchor.top+gap)/scale+'px':'auto';
    const selected=list?.querySelector('.sel');
    if(selected)selected.scrollIntoView({block:'nearest'});
    this.positionChild();
  },
  positionChild() {
    if (!this.child || isPhone) return;
    const {el, anchor} = this.child;
    const scale = Number(getComputedStyle(document.body).zoom) || 1;
    const parent = this.el.getBoundingClientRect();
    const right = innerWidth - parent.right - 8, left = parent.left - 8;
    const stack = Math.max(left, right) < 220 * scale;
    const space = stack ? innerWidth - 16 : Math.max(left, right);
    el.style.maxWidth = Math.min(380, space / scale) + "px";
    const list = el.querySelector(".pop-list");
    const inset = list.getBoundingClientRect().top - el.getBoundingClientRect().top;
    const trigger = anchor.getBoundingClientRect();
    // In a short, narrow window let the submenu cover the rows below its trigger.
    const bottom = innerHeight - 8;
    const stackedTop = bottom - parent.bottom >= trigger.height * 2 + inset * 2
      ? parent.bottom : Math.min(trigger.bottom, bottom - trigger.height - inset * 2);
    const start = stack ? Math.max(8, stackedTop) : 8;
    list.style.maxHeight = Math.max(0, (innerHeight - start - 8 - inset * 2) / scale) + "px";
    const box = el.getBoundingClientRect();
    const x = stack ? Math.min(parent.left, innerWidth - box.width - 8)
      : right >= left ? parent.right : parent.left - box.width;
    const y = stack ? start : Math.min(trigger.top - inset, bottom - box.height);
    el.style.left = x / scale + "px";
    el.style.top = Math.max(start, y) / scale + "px";
    list.querySelector(".sel")?.scrollIntoView({block:"nearest"});
  },
  showChild(index, keyboard = false) {
    clearTimeout(this.switchTimer);
    this.highlight(index);
    if (this.child?.index !== index) {
      this.hideChild();
      const anchor = this.el.querySelector(`[data-n="${index}"]`);
      anchor.setAttribute("aria-expanded", "true");
      const el = document.createElement("div");
      el.className = "pop desktop submenu show";
      el.innerHTML = '<div class="pop-list"></div>';
      if (isPhone) anchor.after(el);
      else this.el.append(el);
      this.child = Object.assign(Object.create(popup), {
        el, anchor, index, desktop:true, items:this.items[index].submenu(), sel:-1
      });
      this.child.render();
      this.positionChild();
    }
    if (keyboard) this.child.highlight(this.child.nextIdx(-1, 1));
  },
  hideChild() {
    clearTimeout(this.switchTimer);
    if (!this.child) return;
    this.child.anchor.setAttribute("aria-expanded", "false");
    this.child.el.remove();
    this.child = null;
  },
  highlight(index) {
    if (index === this.sel) return;
    const list = this.el.querySelector(".pop-list");
    list.querySelector(".sel")?.classList.remove("sel");
    this.sel = index;
    const row = list.querySelector(`[data-n="${index}"]`);
    row?.classList.add("sel");
    row?.scrollIntoView({block:"nearest"});
  },
  visible() {
    const q = this.filter ? this.el.querySelector(".pop-filter").value.trim().toLowerCase() : "";
    if (!q) return this.items;
    const found = this.items.filter(i => !i.sep && !i.head && `${i.name} ${i.desc || ""}`.toLowerCase().includes(q));
    return found.length || !this.none ? found : this.none(this.el.querySelector(".pop-filter").value.trim());
  },
  nextIdx(from, d) {
    const v = this.visible();
    for (let i = from + d; i >= 0 && i < v.length; i += d) if (!v[i].sep && !v[i].head && !v[i].off) return i;
    return from;
  },
  render() {
    this.hideChild();
    const v = this.visible();
    const list = this.el.querySelector(".pop-list");
    list.innerHTML = v.length ? v.map((i, n) => i.sep ? `<div class="pop-sep"></div>` : i.head ? `<div class="pop-head">${esc(i.head)}</div>` :
      `<div class="pop-row${n === this.sel ? " sel" : ""}${!this.desktop && (i.check || i.current) ? " chosen" : ""}${i.off ? " off" : ""}" data-n="${n}"${this.desktop && i.submenu ? ' aria-haspopup="menu" aria-expanded="false"' : ""}>
        ${this.desktop && i.check !== undefined ? `<span class="check">${i.check ? "✓" : ""}</span>` : ""}${i.lead || ""}
        <div class="main"><div class="name">${i.html || esc(i.name)}</div>${i.desc ? `<div class="desc">${esc(i.desc)}</div>` : ""}</div>
        ${this.desktop && i.submenu ? chevron("right") : i.key ? `<span class="key">${esc(i.key)}</span>` : ""}</div>`).join("") : `<div class="pop-empty">No matching items.</div>`;
    list.querySelectorAll(".pop-row").forEach(row => {
      row.onmousedown = e => e.preventDefault();
      const index = +row.dataset.n, entry = v[index];
      const branch = this.desktop && entry.submenu;
      if (!entry.off) row.onclick = () => branch ? this.showChild(index, true) : Pop.pick(entry);
      if (this.desktop) row.onpointermove = () => {
        clearTimeout(Pop.switchTimer);
        if (this === Pop) this.child?.highlight(-1);
        else Pop.highlight(this.index);
        if (!branch) {
          if (!entry.off) this.highlight(index);
          return;
        }
        // Let the pointer cross other branches on its way to a side or stacked submenu.
        if (this.child && this.child.index !== index) {
          this.switchTimer = setTimeout(() => this.showChild(index), 250);
        } else this.showChild(index);
      };
      else if (!entry.off) row.onpointermove = () => this.highlight(index);
      if (branch) row.onpointerleave = () => clearTimeout(this.switchTimer);
    });
    list.onpointerover = e => {
      const row = e.target.closest(".pop-row");
      const label = row?.querySelector(".name");
      if (label && label.scrollWidth > label.clientWidth) row.title = label.textContent;
    };
    list.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  },
  pick(item) { const f = this.onPick; this.close(true); f?.(item); },
  close(picked) {
    if (!this.el?.classList.contains("show")) return;
    this.hideChild();
    sheet.close(this.el);
    this.el.classList.remove("show");this.anchor?.removeAttribute("aria-expanded"); this.anchor?.classList?.remove("open");
    const a = this.anchor, cb = this.onClose; this.anchor = null;
    if (!picked) cb?.(); a?.focus?.();
  },
  isOpen() { return this.el?.classList.contains("show"); },
};
const Pop = Object.create(popup);
require('tooltip')();
window.addEventListener('resize',()=>{if(Pop.isOpen()&&!Pop.el.classList.contains('commands'))Pop.position()});
document.addEventListener("keydown", e => {
  if (!Pop.isOpen()) return;
  if (Pop.back && (e.key==='Escape'||(e.key==='ArrowLeft'&&e.target.matches('.pop-filter')&&!e.target.value)||(e.target.closest('.picker-search button')&&e.key==='Enter'))) {
    e.preventDefault();e.stopPropagation();Pop.back();return;
  }
  if (Pop.view) {
    if (!Pop.view.key(e)) {
      if (e.key !== "Escape") return;
      Pop.close();
    }
    e.preventDefault();e.stopPropagation();return;
  }
  const active = Pop.child?.sel >= 0 ? Pop.child : Pop;
  const entry = active.visible()[active.sel];
  if (Pop.child && (e.key === "Escape" || e.key === "ArrowLeft")) {
    Pop.highlight(Pop.child.index);
    Pop.hideChild();
  } else if (e.key === "Escape") Pop.close();
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (active === Pop) Pop.hideChild();
    active.highlight(active.nextIdx(active.sel, e.key === "ArrowDown" ? 1 : -1));
  } else if (active.desktop && entry?.submenu && (e.key === "ArrowRight" || e.key === "Enter")) {
    active.showChild(active.sel, true);
  } else if (e.key === "Enter") {
    if (entry && !entry.off && !entry.sep && !entry.head) Pop.pick(entry);
  } else return;
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener("mousedown", e => { if (Pop.isOpen() && !Pop.el.contains(e.target) && (Pop.point || !Pop.anchor?.contains(e.target))) Pop.close(); });

// Auto-growing textarea.
function autoGrow(ta) {
  if(document.body.classList.contains('editing')||document.body.classList.contains('markdown'))return;
  const scroll=ta.scrollTop;
  ta.style.height='auto';
  const height=ta.scrollHeight;
  ta.style.height=height+'px';
  ta.scrollTop=scroll;
}
