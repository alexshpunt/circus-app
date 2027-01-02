// The window of the runner: the caption, the sidebar and the workspace. The styles of the kit come from the chat.
module.exports = `${require('themes/old-monitor')('.shell')}
:host {display:block;overflow:hidden}
:host([hidden]) {display:none}
.shell {
  position:relative;display:flex;flex-direction:column;height:100%;overflow:hidden;
  background:var(--bg);color:var(--text);font:var(--font-body);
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
/* A chat alone is a tab too. It has nothing to go back to, so it has no cross. */
.shell:not(.grouped) .chat-tab .dismiss.dismiss {display:none}
/* Without the cross, the name keeps the same room on both sides. */
.shell:not(.grouped) .chat-tab [role=tab][role=tab] {padding-right:8px}
`;
