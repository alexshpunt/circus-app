// The pack with the marks of the agents: its list fits its files, and each drawing keeps the rules of its set.
// Run: node --test checks/agent-marks.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { load } from './load-modules.mjs';

const pack = new URL('../src/agents/marks/',import.meta.url);
const names = JSON.parse(readFileSync(new URL('pack.json',pack),'utf8'));
const drawn = Object.entries(names).filter(([,{same}]) => !same);
const svgOf = (set, name) => readFileSync(new URL(`${set}/${name}.svg`,pack),'utf8');

test('pack.json lists each file of the pack and nothing else',() => {
  for (const set of ['color','flat','line']) {
    assert.deepEqual(readdirSync(new URL(set,pack)).sort(),drawn.filter(([,sources]) => sources[set]).map(([name]) => name + '.svg').sort(),set);
  }
  for (const [name,{same}] of Object.entries(names)) if (same) assert.ok(names[same] && !names[same].same,name);
});

test('each mark has a line drawing in the color of the text',() => {
  for (const [name] of drawn) {
    const svg = svgOf('line',name);
    assert.match(svg,/currentColor/,name);
    assert.doesNotMatch(svg,/ id=|url\(|<(style|text|image|mask|title|script)|(fill|stroke)="(?!none|currentColor)/,name);
  }
});

test('a color drawing does not take the color of the text, and a flat one has no gradient',() => {
  for (const [name,{color,flat}] of drawn) {
    if (color) assert.doesNotMatch(svgOf('color',name),/currentColor|<text|<script/,name);
    if (flat) assert.ok(color && !/Gradient|currentColor/.test(svgOf('flat',name)),name);
  }
});

test('each drawing has a square box',() => {
  for (const [name,sources] of drawn) for (const set of Object.keys(sources)) {
    const [,,width,height] = svgOf(set,name).match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    assert.equal(width,height,`${set}/${name}`);
  }
});

test('an agent shows its own mark, and an unknown one the shape that it came with',() => {
  const {harnessIcon,setAgents} = load('agents/icon'),shape = 'data:image/svg+xml;base64,AAAA';
  setAgents({harnesses:[{id:'kilo',name:'Kilo',shape},{id:'my-agent',name:'My agent',shape}]});
  assert.ok(!harnessIcon('kilo').includes(shape));
  assert.ok(harnessIcon('my-agent').includes(shape));
  assert.ok(harnessIcon('gemini').includes('--flat-drawing'));
});
