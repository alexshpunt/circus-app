// Files and pages in the text of the agent.
module.exports = `
.reply-embed.reply-embed {display:block;max-width:100%}
/* An empty place has a height, so that it can come near the screen. */
.reply-block.reply-embed:empty {display:block;min-height:20px}
.reply-embed img {display:block;width:auto;height:auto;max-width:100%;max-height:480px;border-radius:6.6px;box-shadow:0 0 0 1px var(--hairline);cursor:zoom-in}
.reply-embed video {display:block;max-width:100%;max-height:480px;border-radius:6.6px}
.reply-embed audio {display:block;width:min(100%,420px)}
.embed-page iframe {display:block;width:100%;border:0}
.embed-page {position:relative}
.embed-page iframe.starting {position:absolute;visibility:hidden}
.reply-embed>.embed-page {overflow:hidden;border-radius:6.6px;background:#fff;box-shadow:0 0 0 1px var(--hairline)}
.embed-head {display:flex;align-items:baseline;gap:8px;margin-bottom:4px;min-width:0}
.embed-head a {flex:none;max-width:100%}
.embed-head small,.embed-note {color:var(--ink-secondary)}
.embed-head small {font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.reply-embed>.embed-text {max-height:320px;overflow:auto;border-radius:6.6px;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
.reply-embed>.embed-text.md {padding:6px 12px}
/* A fold that the agent wrote is a part of its text. */
#main .response details:not([class])>summary {display:list-item;list-style:disclosure-closed inside;cursor:pointer}
#main .response details:not([class])[open]>summary {list-style-type:disclosure-open}
.response mark {border-radius:3.3px;background:color-mix(in srgb,var(--accent) 24%,transparent);color:inherit}
`;
