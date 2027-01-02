// The quiet sound of a conversation: a part of what the user said went to the agent. The user does not look at the chat then.
const chime = require('chime');

module.exports = () => chime({notes:[{hertz:587,at:0},{hertz:880,at:.07}],loudness:.035,fade:.16});
