module.exports=require('./popup-styles')+`
.bubble.md>.annotation-quote{margin-bottom:4px;border-left-color:var(--muted);color:color-mix(in srgb,var(--muted) 80%,var(--text))}
.bubble.md>.annotation-quote strong{color:var(--text);font-weight:700}
.bubble.md>.annotation-quote>:last-child{margin-bottom:0}
.bubble.md>:is(p,ul,ol):has(+.annotation-quote){margin-bottom:12px}
.ProseMirror .reply-quote{cursor:pointer;user-select:none}
.ProseMirror .reply-quote:hover{background:var(--hover)}
.ProseMirror .reply-quote.ProseMirror-selectednode{outline:none;background:var(--selected);border-left-color:var(--accent)}
.ProseMirror .reply-quote strong{color:var(--text);font-weight:700}
.ProseMirror .reply-quote>:last-child{margin-bottom:0}
::highlight(feedback-draft){background:color-mix(in srgb,#ffbf1b 34%,transparent)}
::highlight(feedback-jump){background:color-mix(in srgb,#ffbf1b 80%,transparent)}
::highlight(feedback-sent){background:color-mix(in srgb,var(--accent) 15%,transparent)}
::highlight(feedback-active){background:color-mix(in srgb,var(--accent) 27%,transparent)}
:is(.reply,.bubble) .quote-tag{display:inline-flex;align-items:center;vertical-align:-2px;gap:2px;line-height:1;height:15px;min-width:16px;margin:0 2px;user-select:none;border-radius:4px;color:var(--text);font:13px/1 'Segoe UI Emoji',sans-serif}
.quote-tag[data-emoji]:not([data-emoji=""])::before{content:attr(data-emoji)}
[data-icons=Line] .quote-tag::before{font-family:'Noto Emoji',sans-serif;filter:grayscale(1)}
.quote-tag[data-emoji=""]{vertical-align:-4px}
.quote-tag.sent{opacity:.79}
:is(.reply,.bubble) .quote-tag:hover{background:var(--selected)}
.quote-tag svg,.annotations button>.ico svg,.annotations button.remove-note .ico svg{width:16px;height:16px;display:block}
.quote-tag:focus-visible,.annotations button:focus-visible{outline:1px solid var(--accent);outline-offset:-2px}
.annotations header,.annotations header button,.feedback-item{display:flex;align-items:center}
.remove-note{color:var(--muted)}
.annotations{margin:0 12px;border-bottom:1px solid var(--hairline);padding-block:5px;font:var(--font-body)}
.annotations header{justify-content:space-between;flex-wrap:wrap}
.annotations header button{gap:6px;padding:4px 6px}
.annotations button{border-radius:6px;min-height:26px}
.annotations button:hover{background:var(--hover)}
.annotations [role=status]{display:flex;align-items:center;gap:6px;color:var(--muted)}
.annotations [role=status] span,.annotations .remove-note:hover{color:var(--err)}
.annotations [role=status] button{color:var(--text);font-weight:var(--strong,600)}
.feedback-list{margin-top:4px;padding:4px;border-radius:6.6px;background:var(--sunken-fill);box-shadow:var(--sunken-edge);max-height:min(160px,24vh);overflow-y:auto;overscroll-behavior:contain}
.feedback-item .jump-note{display:flex;align-items:center;gap:8px;min-width:0;flex:1;padding:5px 6px;text-align:left}
.feedback-item .jump-note span{width:16px;flex-shrink:0;text-align:center}
.jump-note bdi{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.jump-note bdi:first-of-type:not(:last-child){color:var(--muted)}
.jump-note bdi:has(+bdi:not(:empty)){max-width:42%}
.remove-note{width:26px;flex:none;display:grid;place-items:center;padding:0}
`;
