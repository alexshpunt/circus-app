import assert from 'node:assert/strict';
import {test} from 'node:test';
import {load} from './load-modules.mjs';

const {parse,encode,defaults} = load('themes/model');
const create = load('themes/store');
const {names,colorsOf,contrast} = load('themes/palettes');
const {codeColors,terminalSide} = load('themes/look');
function windowWith(data = new Map()) {
  const page = {localStorage:{getItem:key => data.get(key),setItem:(key,value) => data.set(key,value)},addEventListener(_,run) {this.notify = run}};
  const themes = create(page,() => {});
  const settings = load('settings/catalogue').createCatalogue({own:themes.settings,changed() {}});
  return {themes,settings,page};
}
test('a file overrides only the given fields of a style',() => {
  const file = '{"style":"Minimal","radius":0,"mascots":"Circus"}';
  assert.deepEqual(parse(file),{...defaults,style:'Minimal',radius:0,mascots:'Circus'});
  assert.deepEqual(JSON.parse(encode(parse(file))),JSON.parse(file));
  assert.equal(encode(defaults),'{"style":"Circus"}');
});
test('a named variation survives a restart and an agent can apply it and undo the change',async () => {
  const data = new Map([['circus.text-width','wide']]);
  const {themes,settings,page} = windowWith(data);
  assert.deepEqual(themes.current,defaults);
  const harbor = parse('{"style":"Minimal","mode":"Dark","palette":"Mist","accent":"#70a4ef"}');
  themes.apply(harbor,'Harbor');
  await settings.change('theme.style','Circus');
  assert.deepEqual(themes.current,{...harbor,style:'Circus'});
  const next = windowWith(data);
  const {from} = await next.settings.change('theme.preset','harbor');
  assert.deepEqual(next.themes.current,harbor);
  page.notify({key:[...data.keys()].at(-1)});
  assert.deepEqual(themes.current,harbor);
  await next.settings.change('theme.preset',from);
  assert.deepEqual(next.themes.previous,harbor);
  assert.equal(data.get('circus.text-width'),'wide');
});
test('bad files, names and damaged storage cannot replace the last usable choice',async () => {
  const data = new Map(),{themes,settings} = windowWith(data);
  themes.apply({...defaults,mode:'Dark'},'Night');
  for (const bad of ['{','null','[]','{}','{"style":"None"}','{"style":"Minimal","radius":-1}',
    '{"style":"Minimal","accent":"url(x)"}','{"style":"Circus","css":"*{}"}','{"style":"Circus","__proto__":{}}']) {
    await assert.rejects(settings.change('theme.preset',bad));
    assert.equal(themes.current.mode,'Dark');
  }
  assert.throws(() => themes.apply(defaults,'Night'));
  assert.throws(() => themes.apply(defaults,'Circus'));
  data.set([...data.keys()][0],'{');
  const next = windowWith(data);
  assert.deepEqual(next.themes.current,defaults);
  await next.settings.change('theme.preset','{"style":"Minimal","radius":4}');
  assert.equal(next.themes.current.radius,4);
});
test('code and terminals follow the palette until they get one of their own',async () => {
  const {themes,settings} = windowWith();
  await settings.change('theme.palette','Dracula');
  await settings.change('theme.mode','Dark');
  assert.deepEqual(terminalSide(themes.current),{palette:'Dracula',mode:'Dark'});
  await settings.change('theme.code','Nord');
  await settings.change('theme.terminals','Solarized');
  await settings.change('theme.terminal-mode','Light');
  assert.deepEqual(terminalSide(themes.current),{palette:'Solarized',mode:'Light'});
  assert.notDeepEqual(codeColors(themes.current),codeColors({...themes.current,code:'Auto'}));
  assert.deepEqual(JSON.parse(encode(themes.current)),
    {style:'Circus',mode:'Dark',palette:'Dracula',code:'Nord',terminals:'Solarized',terminalMode:'Light'});
  await assert.rejects(settings.change('theme.code','Lantern'));
});
test('the code of each palette is legible on the page of each other one',() => {
  for (const mode of ['Light','Dark']) for (const palette of names) for (const code of names) {
    const {page} = colorsOf(palette,mode);
    for (const color of codeColors({palette,mode,code})) {
      if (color) assert.ok(contrast(color,page) >= 4.5,[mode,palette,code,color].join(' '));
    }
  }
});
test('the former theme of the terminals moves into the theme once',() => {
  const former = look => {
    const data = new Map([['circus.terminals.look',JSON.stringify({size:15,...look})]]);
    const {terminals,terminalMode} = windowWith(data).themes.current;
    assert.deepEqual(JSON.parse(data.get('circus.terminals.look')),{size:15});
    assert.equal(windowWith(data).themes.current.terminals,terminals,'it stays after a restart');
    return [terminals,terminalMode];
  };
  assert.deepEqual(former({light:'github-light'}),['GitHub','Auto']);
  assert.deepEqual(former({follows:false,always:'dark',dark:'dracula'}),['Dracula','Dark']);
  assert.deepEqual(former({follows:true}),['Auto','Auto']);
});
