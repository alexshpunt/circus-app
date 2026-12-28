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
.chat-strip {position:absolute;z-index:1;height:var(--bar-height);touch-action:none}
.chat-strip:is([hidden],.covered) {display:none}
.chat-tab .light {inset:var(--plate-top) 2px auto;height:var(--plate-height);z-index:-1;border-radius:6px}
.chat-tab .harness {fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}
/* A chat alone has only its name, on the plate of a button: a press opens its settings. */
.shell:not(.grouped) .chat-tab {
  align-self:center;height:var(--action-hit);max-width:100%;margin-bottom:1px;padding:0;border:0;background:none;box-shadow:none;color:var(--text);font-size:14px;
}
.shell:not(.grouped) .chat-tab::before {
  content:'';position:absolute;inset:3px 2px;height:auto;z-index:-1;border-radius:6px;pointer-events:none;
  background:var(--tab-fill,none) var(--raised-fill);box-shadow:var(--raised-edge);
}
.shell:not(.grouped) .chat-tab .light {inset:3px 2px;height:auto}
.shell:not(.grouped) .chat-tab:hover::before {background:var(--tab-fill,none) var(--raised-hover)}
.shell:not(.grouped) .chat-tab.open::before {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.shell:not(.grouped) .chat-tab [role=tab][role=tab] {gap:8px;padding:var(--named-padding)}
.shell:not(.grouped) .chat-tab .dismiss.dismiss {display:none}
`;
