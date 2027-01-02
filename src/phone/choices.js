// The choices below the message field of a phone: two buttons in place of the six plates of a computer.
const {isPhone} = require('phone/index');

/** agent: see agent-sheet.js. place: see place-sheet.js. The rest is for both. Nothing on a computer. */
module.exports = function createPhoneChoices({agent,place,...shared}) {
  if (!isPhone) return;
  document.head.append(Object.assign(document.createElement('style'),{textContent:require('phone/choice-styles')}));
  const parts = [require('phone/agent-sheet')({...shared,...agent}),require('phone/place-sheet')({...shared,...place})];
  return {paint:() => parts.forEach(paint => paint())};
};
