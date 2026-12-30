// The one field for a number: the user types it, or changes it with the two small buttons, the arrow keys or the wheel.
const {chevron} = require('chevron');

const HOLD_DELAY = 400,HOLD_STEP = 80;

/**
 * change(number): each valid number, also while the user types. A half-typed or wrong text changes nothing,
 * and the field shows the last number again when the user leaves it.
 * Returns {box, show(number)}.
 */
exports.createNumberField = ({label,min,max,unit = '',change}) => {
  const box = document.createElement('div');
  box.className = 'number-field';
  box.innerHTML = `<input type="text" inputmode="decimal" autocomplete="off" role="spinbutton"><span></span>
    <div><button type="button" tabindex="-1">${chevron('up')}</button><button type="button" tabindex="-1">${chevron()}</button></div>`;
  const input = box.querySelector('input'),[more,less] = box.querySelectorAll('button');
  let value = min,timer;
  input.setAttribute('aria-label',label);
  input.setAttribute('aria-valuemin',min);
  input.setAttribute('aria-valuemax',max);
  // As wide as the longest number, such as 31.9.
  input.style.width = String(max).length + 1.5 + 'ch';
  box.querySelector('span').textContent = unit;
  Object.assign(more,{title:'More (Up)'}).setAttribute('aria-label','More');
  Object.assign(less,{title:'Less (Down)'}).setAttribute('aria-label','Less');

  const round = number => Math.round(number * 10) / 10;
  const limit = number => Math.min(max,Math.max(min,number));
  const typed = () => /^\s*\d+([.,]\d*)?\s*$/.test(input.value) ? round(Number(input.value.replace(',','.'))) : NaN;
  function mark() {
    input.setAttribute('aria-valuenow',value);
    more.disabled = value >= max;
    less.disabled = value <= min;
  }
  function show(number) {
    value = round(number);
    // The text under the hands of the user stays as typed.
    if (typed() !== value) input.value = value;
    mark();
  }
  function set(number) {
    const next = round(limit(number));
    input.value = next;
    if (next === value) return;
    show(next);
    change(next);
  }
  // From 11.4 the next numbers are 12 and 11.
  const step = (way, size = 1) => set(way > 0 ? Math.floor(value) + size : Math.ceil(value) - size);

  input.addEventListener('input',() => {
    const number = typed();
    if (!(number >= min && number <= max) || number === value) return;
    value = number;
    mark();
    change(number);
  });
  input.addEventListener('change',() => set(typed() || value));
  input.addEventListener('focus',() => input.select());
  input.addEventListener('keydown',event => {
    const way = {ArrowUp:[1],ArrowDown:[-1],PageUp:[1,5],PageDown:[-1,5]}[event.key];
    if (way) step(...way);
    else if (event.key === 'Enter') set(typed() || value);
    else return;
    event.preventDefault();
    input.select();
  });
  // The page scrolls under the pointer. Only a field in use takes the wheel.
  input.addEventListener('wheel',event => {
    if (document.activeElement !== input) return;
    event.preventDefault();
    step(event.deltaY < 0 ? 1 : -1);
  },{passive:false});
  const release = () => clearTimeout(timer);
  for (const [button,way] of [[more,1],[less,-1]]) {
    button.addEventListener('pointerdown',event => {
      if (event.button) return;
      // The field keeps the focus.
      event.preventDefault();
      input.focus();
      const again = delay => {
        step(way);
        // At the limit the button is off and does not tell that the user let it go.
        if (!button.disabled) timer = setTimeout(again,delay,HOLD_STEP);
      };
      again(HOLD_DELAY);
    });
    for (const name of ['pointerup','pointerleave','pointercancel']) button.addEventListener(name,release);
    // A press without a pointer, as from a screen reader.
    button.addEventListener('click',event => { if (!event.detail) step(way); });
  }
  return {box,show};
};

exports.css = `
.number-field {
  box-sizing:border-box;display:inline-flex;align-items:center;height:32px;padding-left:10px;border-radius:6px;overflow:hidden;
  background:var(--sunken-fill);box-shadow:var(--sunken-edge);color:var(--text);font-size:13px;line-height:20px;cursor:var(--cursor-text);
}
.number-field:focus-within {outline:2px solid var(--row-focus);outline-offset:-1px}
/* The ring goes around the whole field. */
#settings .number-field input:focus-visible,.number-field input:focus-visible {outline:none}
.number-field input {flex:none;min-width:0;height:auto;padding:0;border:0;outline:none;box-shadow:none;background:none;color:inherit;font:inherit;font-variant-numeric:tabular-nums}
.number-field>span {padding:0 8px 0 4px;color:var(--muted)}
.number-field>div {flex:none;align-self:stretch;display:grid;grid-template-rows:1fr 1fr;width:24px;border-left:1px solid var(--divider)}
.number-field button {display:grid;place-items:center;min-height:0;padding:0;border:0;border-radius:0;background:none;cursor:pointer}
.number-field button+button {border-top:1px solid var(--divider)}
.number-field button:hover:enabled {background:var(--raised-hover)}
.number-field button:active:enabled {background:var(--sunken-fill)}
.number-field button .chevron {color:var(--ink-secondary)}
.number-field button:disabled {opacity:.35;cursor:default}
`;
