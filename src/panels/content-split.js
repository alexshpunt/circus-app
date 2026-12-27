// Two parts of a view with a line between them. The lower part is as low as its content, and the upper part takes the rest.
// Drag the line to give the lower part more room. A double click takes it back.
const STEP = 16;
const MOST = .75;

/** size: {value}, the height that the user chose, or 0. It lives as long as the caller keeps it. */
module.exports = function createContentSplit({top,bottom,label,size,zoom}) {
  const element = document.createElement('div'),line = document.createElement('div');
  element.className = 'content-split';
  line.className = 'sash column';
  line.tabIndex = 0;
  line.title = 'Drag to resize · Double-click to reset';
  line.setAttribute('role','separator');
  line.setAttribute('aria-orientation','horizontal');
  line.setAttribute('aria-label',label);
  element.append(top,line,bottom);

  function resize(height) {
    bottom.style.height = '';
    size.value = height <= bottom.offsetHeight ? 0 : Math.min(height,element.offsetHeight*MOST);
    if (size.value) bottom.style.height = size.value + 'px';
  }
  line.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0) return;
    const from = event.clientY,height = bottom.offsetHeight;
    line.setPointerCapture(event.pointerId);
    line.classList.add('resizing');
    line.onpointermove = move => resize(height + (from - move.clientY)/zoom());
    line.onlostpointercapture = () => {
      line.onpointermove = null;
      line.classList.remove('resizing');
    };
  });
  line.addEventListener('dblclick',() => resize(0));
  line.addEventListener('keydown',event => {
    const step = {ArrowUp:STEP,ArrowDown:-STEP}[event.key];
    if (event.key === 'Enter') resize(0);
    else if (step) resize(bottom.offsetHeight + step);
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  if (size.value) bottom.style.height = size.value + 'px';
  return element;
};
module.exports.styles = `
.content-split {position:relative;display:flex;flex:1;flex-direction:column;min-height:0}
.content-split>:first-child {flex:1;min-height:0;overflow:auto}
.content-split>:last-child {flex:none;max-height:75%;overflow:auto}
.content-split>.sash {position:relative;flex:none;margin-block:calc(var(--grip-room) * -1) calc(var(--grip-room) * -1 - 1px)}
`;
