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
.embed-head.embed-head {--open-gap:2px;padding-left:12px;border-radius:6.6px 6.6px 0 0;font:var(--font-body);color:var(--text)}
/* A button must still stand out on the file surface when pressed or under the pointer. */
:is([data-style=Minimal],[data-theme=ink]) .embed-head button:enabled:hover {color:var(--strong-ink)}
[data-theme=ink][data-style=Circus] .embed-head {
  --raised-hover:color-mix(in srgb,var(--sheet-light) 68%,transparent);
  --sunken-fill:color-mix(in srgb,var(--well) 63%,transparent);
}
[data-style=Minimal] .embed-head {
  --raised-hover:light-dark(var(--hover),color-mix(in srgb,var(--well) 45%,transparent));
  --sunken-fill:light-dark(color-mix(in srgb,var(--well) 7%,transparent),color-mix(in srgb,var(--well) 32%,transparent));
}
.embed-top:last-child>.embed-head {border-bottom:0;border-radius:6.6px}
/* The way back stays in view while the user reads a long content. */
.is-open>.embed-top {position:sticky;top:0;z-index:4;border-radius:6.6px 6.6px 0 0;background:linear-gradient(var(--quiet-fill) 0 0),var(--ground,var(--paper-fill,var(--bg)))}
.ask .reply-embed {--ground:color-mix(in srgb,var(--call) 13%,var(--bg))}
.ask .embed-text pre {max-height:none}
.embed-name.embed-name {flex:0 1 auto;min-width:40px;max-width:60%;overflow:hidden;text-overflow:ellipsis;color:var(--text);font-weight:var(--strong,600)}
a.embed-name:not(:hover) {text-decoration:none}
.embed-range {flex:none;margin-left:8px;color:var(--ink-secondary);font-variant-numeric:tabular-nums}
.embed-head small {flex:1 1 0;min-width:0;margin-inline:8px;color:var(--muted);overflow:hidden;text-overflow:ellipsis}
.embed-note {color:var(--ink-secondary)}
.embed-body {border-radius:0 0 6.6px 6.6px;overflow:hidden}
.embed-body:has(>.embed-text) {max-height:320px;overflow:auto}
.is-open>.embed-body:has(>.embed-text) {max-height:none;overflow:hidden}
/* A place in a text can be lower than the tools of the pen, so they move the content and do not cover it. */
.embed-top>.picture-bar.over {position:relative;inset:auto;background:none;box-shadow:none;clip-path:none}
.embed-top.review-head:has(>.picture-bar.over:not([hidden]))+.review-list {padding-top:5px}
/* The comments of Files (document-review/review.css), in a place that is as high as its content. */
.reply-embed>.review-list {max-height:160px}
.embed-body.review-page {position:relative;height:auto;scrollbar-gutter:auto;overscroll-behavior:auto}
.embed-body.review-page>.embed-text.md {max-width:none;margin:0;padding:6px 12px;line-height:inherit}
#main .embed-body.diff-page {padding:0}
.embed-body>.review-stage {flex:none}
.embed-body:has(>.review-stage) {border-radius:0 0 6.6px 6.6px}
@container (max-width:620px) {
  .embed-head .inspect-name {display:none}
}
@container (max-width:420px) {
  .embed-head .embed-comment-name {display:none}
}
.embed-body:focus-visible {outline:1px solid var(--accent);outline-offset:-2px}
.embed-text.md {padding:6px 12px}
/* A code sample sits on the file, not on the chat paper. */
[data-theme=paper][data-palette]:not([data-palette=Paper]) .embed-text.md {--card-inner:color-mix(in srgb,var(--text) 5%,var(--chrome))}
[data-theme=paper][data-style=Minimal] .embed-text.md {--bubble:var(--bg)}
[data-theme=ink][data-style=Circus] .embed-text.md {--bubble:var(--raised-fill)}
:is(#main,.window-page) .embed-text.code-rows {background:none}
.embed-rows {content-visibility:auto;contain-intrinsic-height:auto calc(var(--rows) * 1lh)}
.framed .embed-media {padding:8px 12px 12px}
.reply-embed .embed-media :is(img,video) {display:block;width:auto;height:auto;max-width:100%;max-height:480px;margin:0;border-radius:6.6px}
.reply-embed.is-open .embed-media :is(img,video) {max-height:none}
.reply-embed .embed-media img {box-shadow:0 0 0 1px var(--hairline);cursor:zoom-in}
/* A picture without a frame is a part of the text, so a press does nothing. */
.reply-embed[data-frame=none] {margin-bottom:.65em}
.reply-embed[data-frame=none]:last-child {margin-bottom:0}
.reply-embed[data-frame=none] .embed-media {width:fit-content;max-width:100%}
.reply-embed[data-frame=none] .embed-media img {box-shadow:none;cursor:auto}
.reply-embed audio {display:block;width:min(100%,420px)}
/* A bubble is as wide as its content, so a part of its width would be nothing. */
.bubble .embed-sound {width:420px;margin:0}
/* A cell is as wide as its content too, and a container counts there as nothing. */
:is(td,th)>.reply-embed.framed {min-width:min(240px,45vw)}
/* A file of the user stands as it did when it went. */
.reply-embed.reply-embed.attached {display:inline-block;vertical-align:middle}
.reply-embed.attached>:is(img,.resource) {margin-block:0}
.embed-page {position:relative}
.embed-page>.review-page {scrollbar-gutter:auto;overscroll-behavior:auto}
.embed-page>.review-page.starting {position:absolute;width:100%;visibility:hidden}
/* It has the size of the page, and not of a picture in a text. */
.reply-embed .embed-page .site-picture {max-width:none;max-height:none;margin:0;border-radius:0}
/* Keep the edge of the box visible around a page with its own background. */
.framed .embed-page.from-file {margin:0 1px 1px}
/* A page of the answer itself has the colors of the text, and stands as the text does. */
.framed .embed-page:not(.from-file) {padding:8px 12px 12px}
/* A fold that the agent wrote is a part of its text. */
#main .response details:not([class])>summary {display:list-item;list-style:disclosure-closed inside;cursor:pointer}
#main .response details:not([class])[open]>summary {list-style-type:disclosure-open}
.response mark {border-radius:3.3px;background:color-mix(in srgb,var(--accent) 24%,transparent);color:inherit}
`;
