// The look of a recording: one row stands in for the controls of its field, with its buttons in the same places. The page
// has it, and the dialogs of the sidebar in their shadow tree.
module.exports = `
.sound-row:not([hidden]){display:flex;align-items:center;gap:8px;margin-left:-11px}
:is(#main,.window-page) .composer.recording.blank{padding-top:8px}
.composer.recording :is(.crow,.draft-layout),.composer.recording.blank :is(#input,.answer-input){display:none}
.sound-row .plate{display:grid;place-items:center;flex:none}
.sound-row .minibtn{height:33px;padding:0 13px;border-radius:7px}
.sound-row .time{min-width:30px;text-align:right;color:var(--muted);font-variant-numeric:tabular-nums}
.sound-row .note{color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sound-row .note:empty{display:none}

/* Four pixels for a moment: a bar of two and a gap of two. Dots stand for the time before the recording. */
.take-wave{flex:1;min-width:24px;height:25px;display:flex;align-items:center;justify-content:flex-end;gap:2px;overflow:hidden;
  color:var(--ink-secondary);transition:opacity .15s}
.take-wave::before{content:'';flex:1 0 0;height:2px;opacity:.35;
  background:repeating-linear-gradient(to left,transparent 0 2px,currentColor 2px 4px)}
.take-wave i{flex:none;width:2px;height:max(2px,calc(var(--level)*100%));border-radius:1px;background:currentColor}
/* The voice of the agent has the color of the chat, like the main button. */
.take-wave .agent{background:oklch(from var(--chat-accent,var(--main-tone)) .6 calc(c*.6/max(l,.6)) h)}

:is(#dictation,.answer-field .sound-row):not([data-phase=failed]) :is(#retryTake,[data-voice=again]),
:is(#dictation,.answer-field .sound-row)[data-phase=failed] :is(#keepTake,#sendTake,[data-voice=keep]){display:none}
:is(#dictation,.answer-field .sound-row):not([data-phase=recording]) .take-wave{opacity:.45}
:is(#dictation,.answer-field .sound-row)[data-phase=failed] .note{color:var(--err)}
/* A field inside a card is as wide as the card, also with a long reason. */
.answer-field .sound-row[data-phase=failed] .note{white-space:normal}
/* In a narrow window the reason stands below the row, with its full text. */
@media(max-width:680px){:is(#dictation,.answer-field .sound-row)[data-phase=failed]{flex-wrap:wrap;.note{order:1;flex-basis:100%;margin-left:11px;white-space:normal}}}
`;
