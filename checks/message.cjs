// The user's message hides the path of a picture that it shows, and nothing else.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');

const messageText = new Function(readFileSync('src/message/text.js','utf8')+';return messageText')();
const image = n => `- [image #${n}] /tmp/shot-${n}.png (image/png, 1 KB) — attached as an image`;
const file = '- [file #1] /tmp/notes.txt (text/plain, 1 KB)';
const show = (user,shots) => messageText({user,shots});

assert.equal(show(`Look\n\nAttachments:\n${image(1)}`,[0]),'Look');
assert.equal(show(`Look\n\nAttachments:\n${image(1)}\n${image(2)}\n`,[0,1]),'Look');
assert.equal(show(`Attachments:\n${image(1)}`,[0]),'');
assert.equal(show(`Look\n\nAttachments:\n${image(1)}\n${file}`,[0]),`Look\n\nAttachments:\n${file}`);
// Without the picture, the path is all that is left of it.
for (const shots of [undefined,[]]) assert.equal(show(`Look\n\nAttachments:\n${image(1)}`,shots),`Look\n\nAttachments:\n${image(1)}`);
assert.equal(show(`Look\n\nAttachments:\n${image(1)}\n${image(2)}`,[0]),`Look\n\nAttachments:\n${image(1)}\n${image(2)}`);
console.log('A message shows its pictures without their paths and keeps the other attachments.');
