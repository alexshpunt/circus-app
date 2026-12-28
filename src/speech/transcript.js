// The text of a voice message, below its player. Only the user reads it there: what the agent gets is a matter of the message.
const NOTES = {working:'Transcribing…',empty:'No words in this recording.'};

module.exports = {
  /** state: working, done, empty or failed. text: the words, or the reason of the failure. */
  markup({state,text = ''}, escape) {
    if (state === 'done') return `<p class="transcript"><em>${escape(text)}</em></p>`;
    if (state === 'failed') return `<p class="transcript failed" role="alert"><span>${escape(text)}</span>
      <button class="minibtn" data-transcribe title="Write the text again. The message does not go to the agent again.">Try again</button></p>`;
    return `<p class="transcript note" role="status">${NOTES[state]}</p>`;
  },
  styles:`
.bubble .transcript {margin:8px 0 0;max-width:420px;white-space:pre-line;overflow-wrap:anywhere}
.bubble .transcript.note {color:var(--muted)}
.bubble .transcript.failed {display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}
.bubble .transcript.failed>span {color:var(--err)}
`
};
