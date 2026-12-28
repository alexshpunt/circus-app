// How the terminals look. One set of choices for all terminals of the window.
const NORMAL = {layout:'one',colors:'circus',font:'fira',size:13,typing:'free'};
const FAMILIES = {fira:'TermFira',jetbrains:'TermJetBrains'};

/** Returns {get(), set(changes), watch(run), ready()}. ready() resolves when the font can be measured. */
module.exports = function createLook() {
  const fonts = require('./fonts'),watchers = new Set();
  const faces = Object.entries(fonts).map(([id,url]) => new FontFace(FAMILIES[id],`url(${url})`,{weight:'300 700'}));
  faces.forEach(face => document.fonts.add(face));
  let look = {...NORMAL};
  // The review bar of the mockup changes the same choices.
  const bar = 'BroadcastChannel' in window ? new BroadcastChannel('circus-terminal-look') : null;
  function set(changes) {
    look = {...look,...changes};
    watchers.forEach(run => run(look));
  }
  bar?.addEventListener('message',({data}) => data.look && set(data.look));
  bar?.postMessage({ask:true});
  return {
    get:() => look,
    set(changes) {
      set(changes);
      bar?.postMessage({chosen:look});
    },
    watch(run) { watchers.add(run); },
    ready:() => Promise.all(faces.map(face => face.load())),
    familyOf:({font}) => FAMILIES[font]
  };
};
