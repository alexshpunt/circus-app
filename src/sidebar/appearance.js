const projectIcons = {
  Folder: shapes.folder,
  Rocket: 'M4.5 9.5C6 5 10 1.5 14.5 1.5c0 4.5-3.5 8.5-8 10ZM5.5 7H1.5L4 4.5l4-.8M9 10.5v4l2.5-2.5.8-4M3.5 11Q1.5 11.5 1.5 14.5 4.5 14.5 5 12.5M11 5.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0',
  Code: 'M5 4.5 1.5 8 5 11.5M11 4.5 14.5 8 11 11.5M9.5 2 6.5 14',
  Megaphone: 'M1.5 6H5l8-4v12l-8-4H1.5ZM5 6v4M3 10l1 4h2.5l-1-3.5M15 7v2',
  House: 'M1 7.5 8 1.5l7 6M3 6v8h3V9.5h4V14h3V6',
  Coffee: 'M2 6h10v4a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4ZM12 6h.7a2.3 2.3 0 0 1 0 4.6H12M4 1.5v2m3-2v2m3-2v2',
  Star: 'M8 1l2.2 4.5 4.8.7-3.5 3.4.8 4.9L8 12.2l-4.3 2.3.8-4.9L1 6.2l4.8-.7Z',
  Layers: 'M1 5 8 1.5 15 5 8 8.5ZM1 8l7 3.5L15 8M1 11l7 3.5 7-3.5'
};
const projectColors = {
  Slate: 'light-dark(#66697b,#c0becf)',
  Violet: 'light-dark(#7959b9,#bd9bf6)',
  Blue: 'light-dark(#3e72bc,#86b7fa)',
  Teal: 'light-dark(#208579,#6cd2bb)',
  Olive: 'light-dark(#728037,#b4c97a)',
  Amber: 'light-dark(#b37317,#f3c269)',
  Coral: 'light-dark(#c45936,#fc9c7d)',
  Rose: 'light-dark(#ba5076,#f096b0)'
};
const defaultAppearance = {icon:'Folder',color:'Blue',tint:false};
function projectAppearance({appearance}) {
  return {...defaultAppearance,...appearance};
}
function projectIcon({icon,color}) {
  return `<svg class="project-icon${icon === 'Code' ? '' : ' solid'}" style="color:${projectColors[color]}" viewBox="0 0 16 16" aria-hidden="true"><path d="${projectIcons[icon] ?? icon}"/></svg>`;
}
function projectStyle({color,tint}) {
  return tint ? `style="--surface:color-mix(in srgb,${projectColors[color]} 14%,var(--sheet))"` : '';
}
function lookChoices(label, name, options, chosen, draw) {
  const inputs = Object.keys(options).map(value => `<label title="${value}">
    <input type="radio" name="${name}" value="${value}" aria-label="${value}" ${value === chosen ? 'checked' : ''}>
    ${draw(value)}</label>`);
  return `<fieldset><legend>${label}</legend><div class="swatches">${inputs.join('')}</div></fieldset>`;
}
// A new project has all choices in one window. The menu of a project opens them one at a time.
const iconChoices = ({icon,color}) => lookChoices('Icon','icon',projectIcons,icon,name => projectIcon({icon:name,color}));
const colorChoices = ({color}) => lookChoices('Color','color',projectColors,color,
  name => `<span style="background:${projectColors[name]}"></span>`);
const tintChoice = ({tint}) => `<label><input id="tint" name="tint" type="checkbox" ${tint ? 'checked' : ''}>Tint project background</label>`;
function appearanceControls(project) {
  const look = projectAppearance(project);
  return `<div id="appearance"><div id="preview"></div>${iconChoices(look)}${colorChoices(look)}${tintChoice(look)}</div>`;
}
function readAppearance() {
  return {custom:true,icon:$('[name=icon]:checked').value,color:$('[name=color]:checked').value,tint:$('#tint').checked};
}
function previewAppearance(project) {
  const nameInput = $('#new-name');
  const preview = $('#preview');
  // Stack the same translucent backgrounds under the preview as under the card.
  const layers = ancestors(project).reverse().filter(p => p.type === 'group').map(p => {
    const card = tree.querySelector(`[data-id="${p.id}"]`).closest('.project');
    const fill = view().getComputedStyle(card).backgroundColor;
    return `linear-gradient(${fill},${fill})`;
  });
  preview.classList.toggle('nested',layers.length > 0);
  preview.style.backgroundImage = layers.join(',');
  function update() {
    const appearance = readAppearance();
    const name = nameInput.value.trim() || 'New project';
    preview.innerHTML = `<div class="row group project" ${projectStyle(appearance)}>${projectIcon(appearance)}${text('name',name)}</div>`;
    for (const mark of dialog.querySelectorAll('.swatches svg')) mark.style.color = projectColors[appearance.color];
  }
  $('#appearance').oninput = update;
  nameInput.oninput = update;
  update();
}
