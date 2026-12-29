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
.attachment-shelf .shelf-arrow:not([hidden]){display:grid;place-items:center;width:24px;height:28px;padding:0;flex:none;font-size:20px;line-height:24px;border-radius:6px;color:var(--muted)}
.attachment-shelf .shelf-arrow[hidden]{display:none}
.attachment-shelf .shelf-arrow:hover{background:var(--hover)}
.attachment-shelf .shelf-arrow:disabled{opacity:.35;cursor:default}
.inline-file{display:inline-block;position:relative;vertical-align:middle;max-width:min(100%,520px)}
.inline-file>img{display:block}
.inline-file button.remove-image:enabled{right:2px;top:7px;opacity:0}
.inline-file .filename{padding-right:30px}
.inline-file .resource~button.remove-image:enabled{right:5px;top:auto;bottom:8px}
`;
