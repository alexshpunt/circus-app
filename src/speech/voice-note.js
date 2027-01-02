// Recordings that belong to something smaller than a message, such as a comment. Each one is an attachment, so it goes to the
// agent in the same way as a voice message: as sound, or as its text if the agent does not hear.
const {startRecorder} = require('speech/sample-recorder');
const voiceText = require('speech/voice-text');

/**
 * assets: the attachments of the page by their reference. save(file): keeps a recording and returns its reference.
 * canRecord(): somebody hears recordings or writes them down, and no conversation runs. isTaken(): the message field or a call has the microphone.
 * isDeaf(): the agent gets only the text. prepare(src): makes the text. changed(): the microphone went on or off.
 * drawSound, reasonOf: see sound-row.js.
 */
module.exports = function createVoiceNotes({assets,save,canRecord,isTaken,isDeaf,prepare,drawSound,clock,reasonOf,changed}) {
  // The recording that has the microphone.
  let running;
  const isVoice = src => assets.get(src)?.name === voiceText.NAME;
  const write = src => isVoice(src) ? voiceText.write(src) : `![Attachment](${src})`;

  return {
    canRecord,isVoice,
    isRecording:() => !!running,
    /** An attachment as Markdown for the message. */
    write,
    /** The files of a field at the start of a message, as Markdown. */
    writeAll:files => files.map(write).join(' '),
    /** The agent cannot take this recording before makeText(). */
    needsText:src => isVoice(src) && isDeaf() && !assets.get(src).words,
    /** Fails with the reason for the user. */
    async makeText(src) {
      try { await prepare(src); } catch (error) { throw new Error(reasonOf(error)); }
    },
    /**
     * Records and draws the sound in `row`. left(): the chat leaves the screen, so the recording must end. Resolves with false when it got lost. failed(reason):
     * the microphone did not open. Returns {stop(), cancel()}, or nothing while something else has the microphone. stop()
     * resolves with the reference.
     */
    start({row,left,failed}) {
      if (running || isTaken()) return;
      const own = running = {left},opening = startRecorder();
      let recorder;
      const timer = drawSound(row,() => [recorder?.level() ?? 0]);
      changed();
      function end() {
        clock.cancel(timer);
        if (running !== own) return;
        running = null;
        changed();
      }
      opening.then(started => {recorder = started},error => {
        if (running !== own) return;
        end();
        failed(reasonOf(error));
      });
      return {
        async stop() {
          end();
          try { return save(await (await opening).stop()); } catch (error) { throw new Error(reasonOf(error)); }
        },
        cancel() {
          end();
          opening.then(started => started.cancel(),() => {});
        }
      };
    },
    /** The chat leaves the screen. No microphone stays open. */
    leave:() => running?.left(),
    /** Something with this recording goes to the agent. It ends and stays in its field. Resolves with false when it got lost. */
    finish:async () => running ? running.left() : true
  };
};
