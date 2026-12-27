// The lines between the panes of a window or of a side panel. Drag one to share the room anew. A double click makes the panes equal.
const share = value => value*100+'%';
module.exports = function createSashes({area,least,place,zoom = () => 1}) {
function paint(sashes) {
  const old = [...area.querySelectorAll('.sash')];
  sashes.forEach((sash,index) => {
    const line = old[index] ?? createSash();
    const row = sash.split.dir === 'row';
    line.sash = sash;
    line.classList.toggle('row',row);
    line.classList.toggle('column',!row);
    Object.assign(line.style,{left:share(sash.x),top:share(sash.y),width:row ? '' : share(sash.length),
      height:row ? share(sash.length) : ''});
    line.setAttribute('aria-orientation',row ? 'vertical' : 'horizontal');
    line.setAttribute('aria-valuenow',Math.round(100*sash.split.sizes[sash.index-1]));
  });
  for (const line of old.slice(sashes.length)) line.remove();
}
function createSash() {
  const line = document.createElement('div');
  line.className = 'sash';
  line.tabIndex = 0;
  line.title = 'Drag to resize · Double-click for equal sizes';
  line.setAttribute('role','separator');
  line.setAttribute('aria-label','Size of the panes');
  let start;
  const at = event => line.sash.split.dir === 'row' ? event.clientX : event.clientY;
  line.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    line.setPointerCapture(event.pointerId);
    line.classList.add('resizing');
    start = {at:at(event),sizes:[...line.sash.split.sizes]};
  };
  line.onpointermove = event => {if (start) resizePanes(line.sash,(at(event)-start.at)/zoom(),start.sizes)};
  line.onlostpointercapture = () => {
    start = null;
    line.classList.remove('resizing');
  };
  line.ondblclick = () => {
    const {split} = line.sash;
    split.sizes = split.sizes.map(() => 1/split.sizes.length);
    place();
  };
  line.onkeydown = event => {
    const row = line.sash.split.dir === 'row';
    const step = {[row ? 'ArrowLeft' : 'ArrowUp']:-16,[row ? 'ArrowRight' : 'ArrowDown']:16}[event.key];
    if (event.key === 'Enter') line.ondblclick();
    else if (step) resizePanes(line.sash,step,[...line.sash.split.sizes]);
    else return;
    event.preventDefault();
  };
  area.append(line);
  return line;
}
function resizePanes({split,index,room}, delta, sizes) {
  const whole = room*(split.dir === 'row' ? area.clientWidth : area.clientHeight);
  const both = sizes[index-1]+sizes[index],min = Math.min(both/2,least[split.dir]/whole);
  const first = Math.max(min,Math.min(both-min,sizes[index-1]+delta/whole));
  split.sizes[index-1] = first;
  split.sizes[index] = both-first;
  place();
}
return {paint};
};
