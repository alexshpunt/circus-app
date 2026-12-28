// A workbook: a grid with letters and numbers, and a tab for each sheet. A press on a cell comments on it,
// a drag on a range, a press on a chart on the chart.
const {createTab,nameTab,chooseTab,followRow} = require('tabs/look');
const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ROW = 22, NUMBERS = 34;

function format(value,kind) {
  if (typeof value !== 'number') return value ?? '';
  const digits = kind === 'euro' || kind === 'share' ? 2 : 0;
  const text = (kind === 'share' ? value * 100 : value).toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
  return {euro:'€' + text,share:text + '%'}[kind] || text;
}
function chartHtml({title,row,labels,values,width,height},esc) {
  const peak = 2000, floor = height - 26, tall = floor - 34, step = (width - 60) / labels.length;
  const lines = [0,500,1000,1500,2000].map(value => {
    const y = floor - value / peak * tall;
    return `<path d="M48 ${y}H${width - 12}"/><text x="42" y="${y + 4}" text-anchor="end">€${value.toLocaleString('en-US')}</text>`;
  }).join('');
  const bars = labels.map((label,index) => {
    const high = values[index] / peak * tall, x = 48 + step * index;
    return `<rect x="${x + step * .2}" y="${floor - high}" width="${step * .6}" height="${high}"/><text x="${x + step / 2}" y="${height - 9}" text-anchor="middle">${esc(label)}</text>`;
  }).join('');
  return `<div class="sheet-chart" role="img" tabindex="-1" aria-label="Chart: ${esc(title)}" style="left:${NUMBERS + 12}px;top:${ROW * row + 6}px"><svg width="${width}" height="${height}"><text class="chart-title" x="${width / 2}" y="20" text-anchor="middle">${esc(title)}</text>${lines}${bars}</svg></div>`;
}
function sheetHtml({name,columns,rows,chart,count},esc) {
  const head = columns.map((_,index) => `<th scope="col">${letters[index]}</th>`).join('');
  const lines = Array.from({length:count},(_,y) => {
    const cells = columns.map((_,x) => {
      const cell = rows[y]?.[x], {value,kind,formula,look = '',bar} = cell || {};
      const number = typeof value === 'number' ? ' number-cell' : '';
      return `<td data-x="${x}" data-y="${y}" class="${look}${number}" tabindex="-1"${formula ? ` title="${esc(formula)}"` : ''}${bar ? ` style="--bar:${bar * 100}%"` : ''}>${esc(String(format(value,kind)))}</td>`;
    }).join('');
    return `<tr><th scope="row">${y + 1}</th>${cells}</tr>`;
  }).join('');
  return `<div class="sheet-grid" data-sheet="${esc(name)}"><table style="width:${NUMBERS + columns.reduce((sum,size) => sum + size,0)}px"><colgroup><col style="width:${NUMBERS}px">${columns.map(size => `<col style="width:${size}px">`).join('')}</colgroup>
    <thead><tr><th></th>${head}</tr></thead><tbody>${lines}</tbody></table>${chart ? chartHtml(chart,esc) : ''}</div>`;
}

module.exports = function drawSheet(doc,{notes,esc}) {
  const {annotations,show,refresh,close} = notes, {page} = doc, {sheet:sheets} = doc.file;
  page.classList.add('sheet-page');
  page.innerHTML = sheets.map(sheet => sheetHtml(sheet,esc)).join('') +
    `<div class="review-bar tab-bar hanging sheet-bar"><div class="sheet-tabs tab-row" role="tablist" aria-label="Sheets"></div></div>`;
  const grids = [...page.querySelectorAll('.sheet-grid')], row = page.querySelector('.sheet-tabs');
  row.append(...sheets.map(({name}) => {
    const tab = createTab({closes:false});
    nameTab(tab,name);
    return tab;
  }));
  followRow(row);
  const tabs = [...row.children], buttons = tabs.map(tab => tab.firstElementChild);
  let current;
  function turn(name) {
    current = name;
    grids.forEach((grid,index) => {
      grid.hidden = grid.dataset.sheet !== name;
      chooseTab(tabs[index],!grid.hidden);
    });
    const first = page.querySelector('.sheet-grid:not([hidden]) td');
    first.tabIndex = 0;
  }
  const change = name => {
    if (name === current) return;
    close();
    turn(name);
    refresh();
  };
  turn(sheets[0].name);
  buttons.forEach((button,index) => button.onclick = () => change(sheets[index].name));
  row.onkeydown = event => {
    const step = {ArrowLeft:-1,ArrowRight:1}[event.key], next = step && buttons.indexOf(event.target) + step;
    if (!buttons[next]) return;
    event.preventDefault();
    change(sheets[next].name);
    buttons[next].focus();
  };

  // A place is a chart, or a range of cells from its first corner to the last.
  function noteAt(place) {
    const grid = grids.find(({dataset}) => dataset.sheet === place.sheet);
    const make = values => ({doc,place,messages:[],text:'',source:doc.placeOf(values.scope),...values});
    if (place.chart) {
      const target = grid.querySelector('.sheet-chart');
      return make({target,quote:target.getAttribute('aria-label'),scope:place.sheet});
    }
    const [left,top,right,bottom] = place.cells, lines = [];
    for (let y = top; y <= bottom; y++) lines.push([...grid.querySelectorAll(`td[data-y="${y}"]`)].slice(left,right + 1));
    const cells = lines.flat(), corner = (x,y) => letters[x] + (y + 1);
    const text = lines.map(line => line.map(cell => cell.textContent).join(' | ')).join('\n');
    return make({target:cells[0],rows:cells,quote:/[^\s|]/.test(text) ? text : 'Empty cells',
      scope:`${place.sheet}!${corner(left,top)}${cells.length > 1 ? ':' + corner(right,bottom) : ''}`});
  }
  const between = (from,to) => {
    const [xs,ys] = ['x','y'].map(key => [from,to].map(cell => Number(cell.dataset[key])).sort((a,b) => a - b));
    return [xs[0],ys[0],xs[1],ys[1]];
  };
  const own = () => annotations.filter(note => note.doc === doc && note.place.sheet === current);
  function comment(from,to = from) {
    if (!notes.isOn()) return;
    const cells = between(from,to);
    show(own().find(note => note.place.cells?.join() === cells.join()) || from === to && own().find(note => note.rows?.includes(from)) || noteAt({file:true,sheet:current,cells}));
  }

  page.onpointerdown = event => {
    const from = event.target.closest('td');
    // Without comments a drag selects the text, as on any page.
    if (!notes.isOn() || event.button !== 0 || !from) return;
    let to = from;
    const mark = () => {
      const [left,top,right,bottom] = between(from,to);
      for (const cell of page.querySelectorAll('.sheet-grid:not([hidden]) td')) {
        const {x,y} = cell.dataset;
        cell.classList.toggle('picked',x >= left && x <= right && y >= top && y <= bottom);
      }
    };
    const move = moved => {
      const cell = document.elementFromPoint(moved.clientX,moved.clientY)?.closest('.sheet-grid td');
      if (cell && cell !== to && page.contains(cell)) {to = cell;mark()}
    };
    const stop = done => {
      page.removeEventListener('pointermove',move);
      page.onpointerup = page.onpointercancel = null;
      page.querySelectorAll('.picked').forEach(cell => cell.classList.remove('picked'));
      if (done) comment(from,to);
    };
    event.preventDefault();
    page.setPointerCapture(event.pointerId);
    page.addEventListener('pointermove',move);
    page.onpointerup = () => stop(true);
    page.onpointercancel = () => stop(false);
    mark();
  };
  page.onclick = event => {
    if (notes.isOn() && event.target.closest('.sheet-chart')) show(own().find(note => note.place.chart) || noteAt({file:true,sheet:current,chart:true}));
  };
  page.onkeydown = event => {
    const cell = event.target.closest('td');
    if (!cell) return;
    const [x,y] = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key] || [];
    if (event.key === 'Enter') comment(cell);
    else if (x === undefined) return;
    else {
      const next = cell.closest('table').querySelector(`td[data-x="${Number(cell.dataset.x) + x}"][data-y="${Number(cell.dataset.y) + y}"]`);
      if (next) {
        cell.tabIndex = -1;
        next.tabIndex = 0;
        next.focus();
      }
    }
    event.preventDefault();
    event.stopPropagation();
  };
  // A drawing is on the picture of one sheet.
  const sheetOf = note => note.doc.shot?.part || note.place.sheet;
  doc.places = {
    find:mark => mark.anchor.sheet ? noteAt(mark.anchor) : null,
    shows:note => sheetOf(note) === current,
    reach(note) {if (sheetOf(note) !== current) turn(sheetOf(note))},
    surface:(name = current) => grids.find(({dataset}) => dataset.sheet === name),
    part:() => current
  };
};
