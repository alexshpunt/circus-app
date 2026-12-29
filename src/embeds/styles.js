// Files and pages in the text of the agent.
module.exports = `
.reply-embed.reply-embed {display:block;max-width:100%}
/* An empty place has a height, so that it can come near the screen. */
.reply-block.reply-embed:empty {display:block;min-height:20px}
/* The header and the content are one block. The box is a container, so the bar gets smaller with it. */
.reply-embed.framed {container-type:inline-size;margin-bottom:.65em;border-radius:6.6px;background:var(--quiet-fill);box-shadow:var(--quiet-edge)}
/* As far from the next text as the empty place before it, so an old answer does not move when its files arrive. */
.reply-block.reply-embed.framed {margin-bottom:12px}
:is(.reply-embed.framed,.reply-block.reply-embed):last-child {margin-bottom:0}
/* The bar is the one of Files, and the words stand 12px from its edge, as the text below them. */
.embed-head.embed-head {--open-gap:2px;padding-left:12px;border-radius:6.6px 6.6px 0 0;font:13.2px/18.7px 'Segoe UI',system-ui,sans-serif;color:var(--text)}
.embed-head:last-child {border-bottom:0;border-radius:6.6px}
/* The way back stays in view while the user reads a long content. */
.is-open>.embed-head {position:sticky;top:0;z-index:2;background:linear-gradient(var(--quiet-fill) 0 0),var(--ground,var(--bg))}
.ask .reply-embed {--ground:color-mix(in srgb,var(--call) 13%,var(--bg))}
.ask .embed-text pre {max-height:none}
.embed-name.embed-name {flex:none;max-width:60%;overflow:hidden;text-overflow:ellipsis;color:var(--text);font-weight:600}
a.embed-name:not(:hover) {text-decoration:none}
.embed-range {flex:none;margin-left:8px;color:var(--ink-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.embed-head small {flex:1 1 0;min-width:0;margin-inline:8px;color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis}
.embed-note {color:var(--ink-secondary)}
.embed-body {border-radius:0 0 6.6px 6.6px;overflow:hidden}
.embed-body:has(>.embed-text) {max-height:320px;overflow:auto}
.is-open>.embed-body:has(>.embed-text) {max-height:none;overflow:hidden}
.embed-body:focus-visible {outline:2px solid var(--accent);outline-offset:-2px}
.embed-text.md {padding:6px 12px}
:is(#main,.window-page) .embed-text.code-rows {background:none}
.embed-rows {content-visibility:auto;contain-intrinsic-height:auto calc(var(--rows) * 1lh)}
.framed .embed-media {padding:8px 12px 12px}
.reply-embed .embed-media :is(img,video) {display:block;width:auto;height:auto;max-width:100%;max-height:480px;margin:0;border-radius:6.6px}
.reply-embed.is-open .embed-media :is(img,video) {max-height:none}
.reply-embed .embed-media img {box-shadow:0 0 0 1px var(--hairline);cursor:zoom-in}
.reply-embed audio {display:block;width:min(100%,420px)}
/* A bubble is as wide as its content, so a part of its width would be nothing. */
.bubble .embed-sound {width:420px;margin:0}
/* A cell is as wide as its content too, and a container counts there as nothing. */
:is(td,th)>.reply-embed.framed {min-width:min(240px,45vw)}
/* A file of the user stands as it did when it went. */
.reply-embed.reply-embed.attached {display:inline-block;vertical-align:middle}
.reply-embed.attached>:is(img,.resource) {margin-block:0}
.embed-page {position:relative}
.embed-page iframe {display:block;width:100%;border:0}
.embed-page iframe.starting {position:absolute;visibility:hidden}
/* The edge of the box stays visible around the white page. */
.embed-page.from-file {background:#fff}
.framed .embed-page.from-file {margin:0 1px 1px}
/* A page of the answer itself has the colors of the text, and stands as the text does. */
.framed .embed-page:not(.from-file) {padding:8px 12px 12px}
/* A fold that the agent wrote is a part of its text. */
#main .response details:not([class])>summary {display:list-item;list-style:disclosure-closed inside;cursor:pointer}
#main .response details:not([class])[open]>summary {list-style-type:disclosure-open}
.response mark {border-radius:3.3px;background:color-mix(in srgb,var(--accent) 24%,transparent);color:inherit}
`;
