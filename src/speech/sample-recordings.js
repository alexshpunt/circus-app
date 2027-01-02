// The recordings of the prototype. The app has the real ones of the Windows app in this place.
const {startRecorder} = require('speech/sample-recorder');
const MINUTE = 60000;
let list = [
  {minutes:4,seconds:9.2,about:null},
  {minutes:26,seconds:21.7,about:{sent:true,text:'Look at the errors of the payment page first, and then tell me which of them a customer can see.'}},
  {minutes:95,seconds:74,about:{text:'The report can wait until tomorrow.'}}
].map(({minutes,...one}) => ({name:`sample-${minutes}`,time:Date.now() - minutes * MINUTE,...one}));
let sound;

module.exports = {
  async ask(op, {name} = {}) {
    if (op === 'drop') list = list.filter(one => one.name !== name);
    return op === 'list' ? list : null;
  },
  /** Every recording is the same short hum. */
  address:() => sound,
  async prepare() {sound ??= URL.createObjectURL(await (await startRecorder()).stop())}
};
module.exports.prepare();
