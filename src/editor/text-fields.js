// The fields of this page that hold only text, such as those of the settings. Some parts of the page are there before the
// microphone and the extensions, so their fields get the tools as soon as these exist.
module.exports = function createTextFields() {
  const waiting = [];
  let make;
  return {
    /** Gives a textarea the tools of the message field, see text-field.js. Returns {finish()}: call it before the text goes. */
    add(field, options) {
      let own;
      const begin = () => {own = make(field,options)};
      if (make) begin();
      else waiting.push(begin);
      return {finish:async () => !own || own.finish()};
    },
    /** create(field, options): makes a field from the textarea. */
    start(create) {
      make = create;
      for (const begin of waiting.splice(0)) begin();
    }
  };
};
