// What the user typed and chose in the views of extensions and did not send. It stays when a view draws again, and
// it is kept with the draft of the message. An extension only has to give each field a name.
const NAMED = ':is(input,textarea,select)[name]';
const isChoice = field => ['checkbox','radio'].includes(field.type);

const keyOf = (extension, {name}) => extension + '/' + name;

function readValues(extension, box, values = {}) {
  for (const field of box.querySelectorAll(NAMED)) {
    const key = keyOf(extension,field);
    if (isChoice(field)) {
      if (field.checked) (values[key] ??= []).push(field.value);
    } else if (field.value) values[key] = field.value;
  }
  return values;
}
function writeValues(extension, box, values) {
  for (const field of box.querySelectorAll(NAMED)) {
    const value = values[keyOf(extension,field)];
    if (value === undefined) continue;
    if (isChoice(field)) field.checked = value.includes(field.value);
    else field.value = value;
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }
}
function findFocused(box) {
  const field = document.activeElement;
  if (!box.contains(field) || !field.name) return;
  return {name:field.name,value:isChoice(field) ? field.value : undefined,start:field.selectionStart,end:field.selectionEnd};
}
function focusAgain(box, {name,value,start,end}) {
  const field = [...box.querySelectorAll(NAMED)].find(field => field.name === name && (value === undefined || field.value === value));
  // The view can have a scroll of its own, which the new content starts at the top.
  field?.focus();
  if (start != null) field?.setSelectionRange(start,end);
}

module.exports = function createFields() {
  // Restored values wait here for their fields.
  let waiting = {};
  function fill(extension, box, values) {
    writeValues(extension,box,values);
    for (const field of box.querySelectorAll(NAMED)) delete waiting[keyOf(extension,field)];
  }
  return {
    /** Puts the content of next into the box and keeps what the user has in it. */
    swap(extension, box, next) {
      // Nothing changed, so a text that the user writes now is not disturbed.
      if (box.childNodes.length && box.isEqualNode(next)) return;
      const values = {...waiting,...readValues(extension,box)},focused = findFocused(box);
      box.replaceChildren(...next.childNodes);
      fill(extension,box,values);
      if (focused) focusAgain(box,focused);
    },
    /** Returns the texts that the user typed in these boxes. */
    take(boxes) {
      return boxes.flatMap(box => [...box.querySelectorAll(NAMED)])
        .filter(field => !isChoice(field) && field.tagName !== 'SELECT').map(({value}) => value.trim()).filter(Boolean);
    },
    /** boxes: [[extension, box]] */
    snapshot(boxes) {
      const values = {...waiting};
      for (const [extension,box] of boxes) readValues(extension,box,values);
      return values;
    },
    restore(values = {}, boxes) {
      waiting = {...values};
      for (const [extension,box] of boxes) fill(extension,box,values);
    }
  };
};
