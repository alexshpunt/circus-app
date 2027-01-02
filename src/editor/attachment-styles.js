// The shelf of attachments is the same in the composer and in a comment. A file in the text has the same cross.
module.exports=`
.attachment-shelf:not([hidden]){display:flex;align-items:center;gap:6px;flex:none}
#shelf:not([hidden]){height:82px;padding:12px 14px 0}
.attachment-shelf .attachments{display:flex;flex:1;gap:8px;align-items:center;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;min-width:0;height:70px;padding:3px 4px;overscroll-behavior-x:contain}
.attachment-shelf .attachments::-webkit-scrollbar{display:none}
.attachment-shelf .thumbnail{display:flex;flex:none;position:relative}
.attachment-shelf .open-image{display:flex;flex:none;height:64px;width:110px;padding:0;border-radius:9px;overflow:hidden;background:var(--bubble);border:1px solid var(--composer-border);cursor:zoom-in}
.attachment-shelf img{display:block;width:100%;height:100%;object-fit:contain;background:var(--bg)}
.attachment-shelf .attachments button.remove-image:enabled{right:2px;top:2px;opacity:0}
:is(.attachment-shelf .thumbnail,.inline-file):is(:hover,:focus-within) button.remove-image:enabled{opacity:1}
.attachment-shelf .attached-file{max-width:100%;border-radius:9px;background:var(--bubble)}
.attachment-shelf .attachments .attached-file button.remove-image:enabled{top:calc(50% - 12px)}
.attachment-shelf .resource{flex:none;margin:0;max-width:100%}
.attachment-shelf .attached-file .resource{padding-right:28px}
.attachment-shelf .shelf-arrow:not([hidden]){display:grid;place-items:center;width:24px;height:28px;padding:0;flex:none;border-radius:6px;color:var(--muted)}
.attachment-shelf .shelf-arrow[hidden]{display:none}
.attachment-shelf .shelf-arrow:hover{background:var(--hover)}
.attachment-shelf .shelf-arrow:disabled{opacity:.35;cursor:default}
.inline-file{display:inline-block;position:relative;vertical-align:middle;max-width:min(100%,520px)}
.inline-file>img{display:block}
.inline-file button.remove-image:enabled{right:2px;top:7px;opacity:0}
.inline-file .filename{padding-right:30px}
.inline-file .resource~button.remove-image:enabled{right:5px;top:auto;bottom:8px}
/* A file in a draft, see file-tile.js. It is as high as a picture on the shelf. */
.file-tile{display:flex;align-items:center;max-width:100%;height:64px;padding:0;overflow:hidden;border:1px solid var(--composer-border);border-radius:9px;background:var(--bubble);color:inherit;font:var(--font-body);text-align:left;cursor:zoom-in}
.file-tile.document-tile{width:auto}
.file-tile.film-tile{position:relative;width:110px;background:#111}
.film-tile video{width:100%;height:100%;object-fit:contain;pointer-events:none}
.film-sign{position:absolute;left:4px;bottom:4px;display:flex;align-items:center;gap:3px;padding:1px 5px 1px 3px;border-radius:5px;background:#111c;color:white}
.film-sign svg{width:14px;height:14px}
.film-sign small{font:inherit;font-variant-numeric:tabular-nums}
.film-sign small:empty{display:none}
.file-sight{position:relative;flex:none;align-self:stretch;width:100px;overflow:hidden;border-right:1px solid var(--hairline);background:var(--bg)}
.attachment-shelf .file-sight img,.file-sight>img{display:block;width:100%;height:100%;max-width:none;margin:0;border-radius:0;object-fit:cover;object-position:top}
/* The text has its usual look, only smaller. */
.small-sheet{position:absolute;inset:0 auto auto 0;width:250px;height:160px;overflow:hidden;transform:scale(.4);transform-origin:0 0}
.document-tile .filename{display:flex;align-items:center;gap:7px;min-width:0;padding:7px 32px 7px 10px}
.document-tile .filename>svg{display:none}
.document-tile .filename span{max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.document-tile .filename small{font:inherit;font-variant-numeric:tabular-nums;color:var(--muted);white-space:nowrap}
.resource.sound-tile{flex-direction:row;align-items:center;max-width:100%}
.sound-tile .filename{flex:0 1 auto;padding-right:4px}
.resource.sound-tile audio{flex:0 1 240px;min-width:90px;width:240px;height:40px;margin-right:28px}
.attachment-shelf .attached-file .sound-tile{padding-right:0}
.attachment-shelf .attachments .attached-file:has(>.film-tile) button.remove-image:enabled{top:2px}
.draft-file,.small-file{display:inline-flex;max-width:100%}
.inline-file .small-file .file-tile{margin-block:5px}
.inline-file:has(.small-file :is(.document-tile,.resource)) button.remove-image:enabled{right:5px;top:calc(50% - 12px)}
body.editing .inline-file:has(.large-file) button.remove-image:enabled{top:auto;bottom:8px}
.page-studio{position:fixed;inset:0 auto auto 0;z-index:-1;width:880px;height:563px;visibility:hidden}
.page-studio iframe{width:100%;height:100%;border:0;background:white;color-scheme:light}
#imageViewer>.photo-stage>[hidden]{display:none}
#imageViewer>.photo-stage>video{margin:auto;max-width:100%;max-height:100%;border-radius:5px;background:#111}
#imageViewer .file-sheet{box-sizing:border-box;width:min(100%,900px);height:fit-content;max-height:100%;margin:auto;padding:12px;overflow:auto;border-radius:8px;background:var(--bg);color:var(--text);font:var(--font-body)}
#imageViewer .page-sheet{width:100%;height:100%;padding:0;overflow:hidden;background:white}
.page-sheet iframe{display:block;width:100%;height:100%;border:0;color-scheme:light}
`;
