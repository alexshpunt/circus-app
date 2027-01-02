// Recordings that belong to something smaller than a message, such as a comment. Each one is an attachment, so it goes to the
// agent in the same way as a voice message: as sound, or as its text if the agent does not hear.
const {startRecorder} = require('speech/sample-recorder');
const voiceText = require('speech/voice-text');

/**
 * assets: the attachments of the page by their reference. save(file,more): keeps a recording and returns its reference. discard(src):
 * the user does not want it. recordings: the recorder of the Windows app, if there is one.
 * canRecord(): somebody hears recordings or writes them down, and no conversation runs. isTaken(): the message field or a call has the microphone.
 * isDeaf(): the agent gets only the text. prepare(src): makes the text. changed(): the microphone went on or off.
 * drawSound, reasonOf: see sound-row.js. microphone: an object that all notes of a page share, because only one can record.
 */
module.exports = function createVoiceNotes({assets,save,discard,recordings,canRecord,isTaken,isDeaf,prepare,drawSound,clock,reasonOf,changed,microphone = {}}) {
  const isVoice = src => assets.get(src)?.name === voiceText.NAME;
  const write = src => isVoice(src) ? voiceText.write(src) : `![Attachment](${src})`;

  return {
    canRecord,isVoice,discard,
    isRecording:() => !!microphone.running,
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
     * Records and draws the sound in `row`. left(): the chat leaves the screen, so the recording must end. Resolves with false when it got lost. started(): the
     * microphone is there. failed(reason): it did not open. Returns {stop(), cancel()}, or nothing while something else has the microphone. stop()
     * resolves with the reference.
     */
    start({row,left,started,failed}) {
      if (microphone.running || isTaken()) return;
      const own = microphone.running = {left},opening = startRecorder(recordings);
      let recorder;
      const timer = drawSound(row,() => recorder && [recorder.level()]);
      changed();
      function end() {
        clock.cancel(timer);
        if (microphone.running !== own) return;
        microphone.running = null;
        changed();
      }
      opening.then(opened => {
        recorder = opened;
        if (microphone.running === own) started();
      },error => {
        if (microphone.running !== own) return;
        end();
        failed(reasonOf(error));
      });
      return {
        async stop() {
          end();
          try {
            const opened = await opening;
            return save(await opened.stop(),{recordedAs:opened.name});
          } catch (error) { throw new Error(reasonOf(error)); }
        },
        cancel() {
          end();
          opening.then(opened => opened.cancel(),() => {});
        }
      };
    },
    /** The chat leaves the screen. No microphone stays open. */
    leave:() => microphone.running?.left(),
    /** Something with this recording goes to the agent. It ends and stays in its field. Resolves with false when it got lost. */
    finish:async () => microphone.running ? microphone.running.left() : true
  };
};
