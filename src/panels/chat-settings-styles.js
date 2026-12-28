module.exports=`${require('look-choices')}${require('icon-picker').css}
#chatHeader {position:relative}
#paneTitle {
  display:flex;align-items:center;gap:8px;min-width:0;min-height:var(--action-hit);
  margin:0 auto 0 -7px;padding:var(--named-padding);border-radius:6px;cursor:pointer;color:inherit;
}
#paneTitle:disabled {cursor:default;opacity:1;color:inherit}
#paneTitle bdi {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#chatMark {display:contents}
:is(#chatMark,#chatLook) .harness {
  flex:none;width:16px;height:16px;fill:none;stroke:currentColor;
  stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round;
}

#chatLook {
  zoom:calc(1 / var(--caption-scale,1));
  position:absolute;z-index:50;top:calc(100% + 4px);left:8px;
  width:min(352px,calc(100% - 16px));max-height:calc(100vh - 96px);overflow:auto;padding:12px;border-radius:11px;
  background:linear-gradient(var(--rim),transparent 48px) var(--composer);
  box-shadow:var(--composer-shadow),var(--shadow);
  font:13.2px/19px 'Segoe UI',system-ui,sans-serif;color:var(--text);
}
#chatLook:not([hidden]) {display:grid;gap:12px;--look-columns:10}
#chatLook [hidden] {display:none}
#chatLook fieldset {border:0;margin:0;padding:0;min-width:0}
#chatLook :is(label,legend) {color:var(--ink-secondary)}
#chatLook legend {padding:0;margin-bottom:4px}
.look-name {display:grid;grid-template-columns:1fr auto;align-items:end;gap:4px}
#resetName {--plate-x:0px}
#chatLook #chatName {
  width:100%;height:32px;margin-top:4px;padding:0 8px;border:0;border-radius:6px;
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:var(--text);font:inherit;outline:none;
}
.look-choices .look-none {
  border:1.35px solid var(--ink-secondary);
  background:linear-gradient(135deg,transparent calc(50% - .7px),var(--ink-secondary) 0 calc(50% + .7px),transparent 0);
}
#customColor span {background:var(--rainbow)}
#customColor.chosen {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
#customColor.chosen span {
  background:radial-gradient(circle,var(--custom) 4px,var(--composer) 4.5px 5.5px,transparent 6px),
    var(--rainbow);
}
#exportChat {justify-self:start;height:32px;padding:0 12px;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge);cursor:pointer}
#exportChat:hover {background:var(--raised-hover)}
#exportChat:active {background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
`;
