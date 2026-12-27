// The window of the runner: the caption, the sidebar and the workspace. The styles of the kit come from the chat.
module.exports = `
:host {display:block;overflow:hidden}
:host([hidden]) {display:none}
.shell {
  position:relative;display:flex;flex-direction:column;height:100%;overflow:hidden;
  background:var(--bg);color:var(--text);font:16px/1.5 'Segoe UI',system-ui,sans-serif;
}
.shell-body {position:relative;display:flex;flex:1;min-height:0}
/* The sidebar stays above the workspace: a dragged card and the edge reach over it. */
#projects {position:relative;z-index:4;flex:none;width:clamp(268px,27%,400px);min-height:0}
#projects[hidden] {display:none}
.narrow #projects {position:absolute;inset:0 auto 0 0;width:min(340px,100%);box-shadow:var(--shadow)}
.panes {position:relative;flex:1;min-width:0}

/* The tabs lie over the name in the header of the chat. The header is below them, with its color and its line. */
.chat-bar {position:absolute;z-index:1;display:flex;align-items:center;height:calc(var(--bar-height) - 1px)}
.chat-bar:is([hidden],.covered),.chat-bar>.icon-button[hidden] {display:none}
.chat-strip {
  position:relative;display:flex;align-items:center;min-width:0;height:100%;
  overflow-x:auto;scrollbar-width:none;user-select:none;touch-action:none;
}
.chat-strip::-webkit-scrollbar {display:none}
.chat-tab {
  position:relative;isolation:isolate;display:flex;align-items:center;flex:0 1 auto;min-width:min(112px,100%);max-width:260px;
  height:var(--action-hit);font:14px/20px 'Segoe UI',system-ui,sans-serif;color:var(--ink-secondary);
}
.chat-tab:only-child {min-width:0;max-width:100%}
.chat-tab::before {
  content:'';position:absolute;inset:3px 2px;z-index:-1;border-radius:6px;pointer-events:none;
  background:var(--chat-fill,none) var(--raised-fill);box-shadow:var(--raised-edge);
}
.chat-tab .light {inset:3px 2px;z-index:-1;border-radius:6px}
.chat-tab:hover::before {background:var(--chat-fill,none) var(--raised-hover)}
.chat-tab.shown {color:var(--text);font-weight:600}
.chat-tab:not(.shown)::before {background:var(--chat-fill,none) color-mix(in srgb,var(--sheet-light) 22%,transparent)}
.chat-tab:not(.shown):hover::before {background:var(--chat-fill,none) var(--raised-fill)}
/* The chat in use has the blue of its card in the sidebar. Alone in the window it needs no mark. */
.chat-tab.current:not(:only-child),.grouped .chat-tab.current {color:var(--chosen-ink)}
.grouped .chat-tab.current::before {background:var(--chosen)}
.chat-tab.open::before {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.grouped .chat-tab.open::before {background:linear-gradient(var(--sunken-fill),var(--sunken-fill)) var(--chosen)}
.chat-tab [role=tab] {
  display:flex;align-items:center;gap:8px;flex:1;min-width:0;height:100%;padding:var(--named-padding);cursor:pointer;
}
.chat-tab [role=tab]:disabled {cursor:default;color:inherit}
.chat-tab bdi {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chat-tab .harness {
  flex:none;width:16px;height:16px;fill:none;stroke:currentColor;
  stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round;
}
.chat-tab .dismiss {display:none;place-items:center;flex:none;width:26px;height:100%;margin-left:-8px;padding-right:4px}
.grouped .chat-tab .dismiss {display:grid}
.chat-tab .dismiss svg {width:var(--icon-size);height:var(--icon-size)}
.chat-tab:not(:hover,:focus-within) .dismiss {opacity:.55}
.chat-tab .dismiss:hover {color:var(--err)}
.chat-tab button:focus-visible {outline:2px solid var(--row-focus);outline-offset:-4px;border-radius:9px}
.chat-tab.dragged {opacity:.45}

`;
