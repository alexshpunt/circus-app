// The text of a voice message, below its player. Only the user reads it there: what the agent gets is a matter of the message.
const NOTES = {working:'Transcribing…',empty:'No words in this recording.',none:'Voice message'};

module.exports = {
  /** state: working, done, empty, failed or none, which holds the place of a recording that nobody writes down. text: the words, or the reason of the failure. */
  markup({state,text = ''}, escape) {
    if (state === 'done') return `<p class="transcript"><em>${escape(text)}</em></p>`;
    if (state === 'failed') return `<p class="transcript failed" role="alert"><span>${escape(text)}</span>
      <button class="minibtn" data-transcribe title="Write the text again. The message does not go to the agent again.">Try again</button></p>`;
    return `<p class="transcript note" role="status">${NOTES[state]}</p>`;
  }
};
