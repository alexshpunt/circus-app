// The popup for a comment, over the text of the chat and over the views of the side panel.
// It is a floating plate, as the menus are. Its buttons are raised, its field is a recess, and Send is the main button.
module.exports=`
.feedback-popup{inset:auto;margin:0;color:inherit;scrollbar-width:thin;width:max-content;max-width:calc(100vw - 12px);max-height:calc(100vh - 12px);overflow:auto;display:block;padding:calc(var(--edge-gap) - 2px);border:0;border-radius:9px;background:var(--composer);box-shadow:var(--raised-edge),0 8px 26px var(--lift),0 2px 6px var(--lift)}
/* The field grows with its text until the popup is as high as the window. Then the field scrolls. */
.feedback-popup.wide:not([hidden]){display:flex;flex-direction:column;width:var(--comment-width,330px);padding:var(--edge-gap)}
.feedback-popup.wide>*{flex-shrink:0}
.feedback-popup .comment-tools{display:contents}
.comment-tools>*,.comment-edit>:not(textarea){flex-shrink:0}
.feedback-popup .comment-edit{display:flex;flex-direction:column;flex-shrink:1;min-height:0}
.feedback-popup [hidden]{display:none}
.feedback-popup button:focus-visible{outline:1px solid var(--row-focus);outline-offset:-2px}
.feedback-popup svg{width:16px;height:16px;display:block}
.feedback-popup .tools,.feedback-popup .group,.feedback-popup header,.edit-actions{display:flex;align-items:center}
/* The plates are 2px smaller than their boxes on each side, so they stand 4px apart. */
.feedback-popup.wide .tools{margin:-2px -2px 2px}
.feedback-popup .tool{position:relative;isolation:isolate;width:var(--action-hit);height:var(--action-hit);justify-content:center;padding:0;gap:0;flex-shrink:0;font:14px/1 'Segoe UI Emoji','Segoe UI',sans-serif}
.feedback-popup .tool:is(:hover,:focus-visible,.chosen):not(:disabled){background:none}
.feedback-popup .tool::before{content:"";position:absolute;inset:2px;z-index:-1;border-radius:6px;background:var(--raised-fill);box-shadow:var(--raised-edge)}
.feedback-popup .tool:hover::before{background:var(--raised-hover)}
.feedback-popup .tool:is(:active,[aria-pressed=true])::before{background:var(--sunken-fill);box-shadow:var(--sunken-edge)}
.feedback-popup .group{margin-inline:2px}
.feedback-popup .group .tool{width:30px}
.feedback-popup .group .tool[data-act=more]{width:36px}
.feedback-popup .tool .ico,.feedback-popup .tool svg,.reaction-icon{width:16px;height:16px;display:block}
.reaction-icon img{display:block;width:100%;height:100%}
[data-icons=Line] .reaction-icon img{display:none}
[data-icons=Line] .reaction-icon::before{content:attr(data-glyph);display:grid;place-items:center;height:100%;font-family:'Noto Emoji',sans-serif;filter:grayscale(1)}
.feedback-popup .tool[data-act=more] .ico,.feedback-popup .tool[data-act=more] svg{width:10px;height:10px}
.feedback-popup .tool[data-act=more] .ico{align-self:flex-start;margin-top:8px}
.feedback-popup .tool[data-act=close]{color:var(--muted)}
.feedback-popup .tool[data-act=close]:hover{color:var(--text)}
.feedback-popup.wide .tools [data-act=close]{margin-left:auto}
.feedback-popup .emoji-grid{position:fixed;inset:auto;margin:0;border:0;padding:calc(var(--edge-gap) - 2px);color:inherit;border-radius:9px;background:var(--composer);box-shadow:var(--raised-edge),0 8px 26px var(--lift),0 2px 6px var(--lift)}
.feedback-popup .emoji-grid:popover-open{display:grid;grid-template-columns:repeat(6,32px);justify-items:center}
.feedback-popup .emoji-grid .reaction-icon{width:18px;height:18px}
.feedback-popup textarea{display:block;width:100%;min-height:min(var(--comment-field,51.4px),60vh);margin:0;resize:none;field-sizing:content;overflow-wrap:anywhere;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--muted) 35%,transparent) transparent;font:var(--font-body);color:var(--text);background:var(--sunken-fill);border:0;box-shadow:var(--sunken-edge);border-radius:6px;padding:7px 9px;outline:none}
.comment-edit.without-field textarea{display:none}
.feedback-popup:focus{outline:0}
.feedback-popup textarea::placeholder{color:var(--muted)}
.feedback-popup :is(.minibtn,.mainbtn){width:auto;height:28px;padding:0 10px;justify-content:center}
.feedback-popup .minibtn:is(:hover,:focus-visible):not(:disabled){background:var(--raised-hover)}
.feedback-popup .minibtn:active:not(:disabled){background:var(--sunken-fill)}
.feedback-popup .mainbtn:is(:hover,:focus-visible):not(:disabled){background:var(--fill-hover)}
.feedback-popup .mainbtn:active:not(:disabled){background:color-mix(in srgb,var(--fill) 90%,black)}
.feedback-popup .mainbtn:disabled{opacity:1;background:color-mix(in srgb,var(--ink-secondary) 12%,var(--composer));box-shadow:none;color:var(--muted)}
.feedback-popup .attachment-shelf{margin-bottom:4px}
.feedback-popup .attachments{padding-inline:0}
/* Names of files need no room for a picture. */
.feedback-popup .attachments:not(:has(img,video)){height:auto}
.feedback-popup.receiving{outline:2px solid var(--accent);outline-offset:-2px}
.feedback-popup.wide :is(.tools,header){cursor:grab}
.feedback-popup.wide:active :is(.tools,header):active{cursor:grabbing}
/* Two thin lines in the corner, as on other small windows. They stay clear of the last button. */
.feedback-popup .popup-grip{display:none;position:absolute;right:0;bottom:0;width:9px;height:9px;min-height:0;padding:0;border:0;background:none;box-shadow:none;cursor:var(--cursor-corner);touch-action:none}
.feedback-popup.wide .popup-grip{display:block}
.popup-grip::after{content:"";position:absolute;right:1px;bottom:1px;width:7px;height:7px;clip-path:polygon(100% 0,100% 100%,0 100%);background:repeating-linear-gradient(135deg,transparent 0 2px,var(--muted) 2px 3.2px)}
.popup-grip:hover::after{background:repeating-linear-gradient(135deg,transparent 0 2px,var(--text) 2px 3.2px)}
.thread-body{max-height:25vh;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.thread-body p{white-space:pre-wrap;overflow-wrap:anywhere;margin:0;padding:3px 9px}
.thread-body b{font-weight:var(--strong,600);margin-right:4px}
.thread-body:not(:empty){margin-bottom:4px}
.thread-status:not(:empty){display:flex;align-items:center;justify-content:space-between;gap:8px;padding-left:9px;color:var(--muted)}
.thread-status:not(:empty):has(+textarea:not([hidden])){margin-bottom:4px}
.thread-status button{color:var(--text);margin-left:auto}
/* The recording stands between the field and the buttons. The parts of the row are in speech/row-styles.js. */
.feedback-popup .sound-row:not([hidden]){margin:6px 0 2px}
.feedback-popup .sound-row .minibtn{height:28px;padding:0 10px}
.feedback-popup .sound-row:not([data-phase=failed]) .minibtn,.feedback-popup .sound-row[data-phase=failed] :is(.take-wave,.time){display:none}
.feedback-popup .sound-row[data-phase=working] .take-wave{opacity:.45}
.feedback-popup .sound-row[data-phase=failed] .note{flex:1;color:var(--err);white-space:normal}
.edit-actions{gap:4px;margin-top:4px;flex-wrap:wrap}
/* The first button stands apart: it asks here or removes. The others put the comment into the chat. */
.edit-actions>:nth-last-child(2):not(:first-child),.edit-actions>:only-child,.edit-actions>[data-act=save]{margin-left:auto}
.feedback-popup [data-act=remove]:hover{color:var(--err)}
.feedback-popup header{justify-content:space-between;color:var(--muted);padding-left:6px}
.sent-body{white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;padding:4px 6px 8px}
/* On a phone the buttons for a selection stand at the lower edge, away from the menu of the phone. The field is a sheet, see phone/sheet.js. */
.phone .feedback-popup:not(.phone-sheet){position:fixed;inset:auto 0 0;width:auto;max-width:none;padding:6px 8px 12px;border-radius:14px 14px 0 0;animation:comment-bar .2s}
@keyframes comment-bar{from{translate:0 100%}}
.phone .feedback-popup{--action-hit:39px;display:flex;flex-direction:column;align-items:stretch;gap:0;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.phone .feedback-popup .popup-grip,.phone .feedback-popup.format-bar [data-act=close],.phone .comment-tools:has(+.comment-edit:not(.without-field)) [data-act=comment]{display:none}
.phone .feedback-popup .tools{justify-content:space-between;margin:0;overflow-x:auto;scrollbar-width:none}
.phone .feedback-popup .group{display:contents}
.phone .feedback-popup .tool.tool{flex:1 0 33px!important;width:auto;max-width:48px;height:39px}
.phone .feedback-popup .emoji-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(39px,1fr));position:static;width:auto;padding:4px 0;border-radius:0;background:none;box-shadow:none;justify-items:stretch}
.phone .feedback-popup.format-bar .emoji-grid{order:-1}
.phone .feedback-popup .comment-edit{margin-top:6px}
.phone .feedback-popup textarea{min-height:80px;user-select:text;-webkit-user-select:text}
.phone .feedback-popup :is(.minibtn,.mainbtn){height:39px}
@media(max-width:290px){.feedback-popup .tools{flex-wrap:wrap}}
`;
