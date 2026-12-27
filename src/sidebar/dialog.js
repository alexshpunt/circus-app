const dialog = $('dialog');
const showDialog = require('prompt-dialog')(dialog);
// The cards of a project use the same fields, so a closed window leaves none behind.
dialog.addEventListener('close',() => {if (!dialog.open) dialog.replaceChildren()});
const cancel = '<button type="button" value="cancel">Cancel</button>';
