// A view keeps the same comments object while the annotator comes and goes (src/contents/index.js).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const createContents = require('../src/contents/index.js');
const placeBeside = require('../src/built-in/annotations/beside.js');

/** The element of a view, with only what the views share. */
function createRoot() {
  const classes = new Set();
  return {classes,classList:{add:name => classes.add(name),remove:(...names) => names.forEach(name => classes.delete(name)),toggle:(name,isOn) => classes[isOn ? 'add' : 'delete'](name)}};
}

/** An annotator that keeps what the views ask it. */
function createAnnotator() {
  const calls = [],log = name => (...request) => {calls.push([name,...request])};
  const annotate = (content,annotations) => {
    calls.push(['attach',content.name]);
    annotations.push({mark:'kept'});
    return {
      notes:{isOn:() => true,active:() => ({target:'pin'}),dismissed:() => false,show:log('show'),close:log('close'),refresh:log('refresh'),sync:log('sync'),
        has:mark => mark === 'kept',reveal:log('reveal'),place:log('place'),showGone:log('showGone')},
      drawing:{show:log('drawing.show'),refresh() {},stop() {},reach() {},restore:() => 'restored'},
      passages:{pick:log('pick'),watch:log('watch'),isPicking:() => true},
      tools:{update:log('update'),history:log('history')},documents:{entries:() => ['kept'],commit() {},remove() {},unquote() {}},
      show:log('head'),isBusy:() => true,stop:() => calls.push(['stop',content.name])
    };
  };
  return {annotate,calls};
}

test('a view without an annotator works and has no comments',() => {
  const root = createRoot(),{notes,drawing,passages,review,isBusy,show,remove} = createContents().add({root});
  assert.ok(root.classes.has('no-comments'));
  assert.equal(notes.isOn(),false);
  notes.show({});
  notes.refresh();
  notes.thread.place();
  passages.watch({});
  show();
  assert.equal(notes.active(),null);
  assert.equal(notes.has('kept'),false);
  assert.deepEqual(notes.documents.entries(),[]);
  assert.deepEqual(notes.annotations,[]);
  drawing.tools.update({},{});
  assert.equal(drawing.restore({},{}),null);
  assert.deepEqual(review.documents.entries(),[]);
  assert.equal(isBusy(),false);
  remove();
});

test('the annotator comes and goes under the same object',() => {
  const contents = createContents(),{annotate,calls} = createAnnotator();
  let changes = 0;
  const {notes,drawing,passages,review,isBusy} = contents.add({name:'first',root:createRoot(),changed:() => {changes++}}),{annotations,show} = notes;

  const takeBack = contents.provide({annotate});
  assert.equal(changes,1);
  assert.deepEqual(annotations,[{mark:'kept'}]);
  show('note',true);
  assert.deepEqual(calls.at(-1),['show','note',true]);
  assert.equal(notes.has('kept'),true);
  assert.deepEqual(notes.documents.entries(),['kept']);
  drawing.tools.history(1,0);
  assert.deepEqual(calls.at(-1),['history',1,0]);
  assert.equal(drawing.restore({},{}),'restored');
  assert.equal(review.isOn(),true);
  assert.equal(review.isActive('pin'),true);
  assert.equal(passages.isPicking(),true);
  assert.equal(isBusy(),true);

  contents.add({name:'late',root:createRoot()});
  assert.deepEqual(calls.at(-1),['attach','late']);

  takeBack();
  assert.deepEqual(calls.slice(-2),[['stop','first'],['stop','late']]);
  assert.equal(changes,2);
  assert.deepEqual(annotations,[]);
  assert.equal(notes.has('kept'),false);
  assert.equal(isBusy(),false);

  contents.provide({annotate});
  assert.equal(changes,3);
  assert.equal(notes.has('kept'),true);
});

test('the pages with text of a view get the next annotator too',() => {
  const contents = createContents(),{annotate,calls} = createAnnotator();
  const root = createRoot(),{passages} = contents.add({root,canPick:doc => doc.kind === 'text'});
  const text = {kind:'text',page:{}},renewed = {kind:'text',page:{}},sheet = {kind:'text',page:{}};
  for (const doc of [text,renewed,sheet]) passages.watch(doc);
  // Both show something else now: one in a new page, one as another kind.
  renewed.page = {};
  sheet.kind = 'sheet';
  contents.provide({annotate});
  assert.deepEqual(calls.filter(([name]) => name === 'watch'),[['watch',text]]);
  assert.equal(root.classes.has('no-comments'),false);
});

test('a view that is gone gets no annotator, and there is only one annotator',() => {
  const contents = createContents(),{annotate,calls} = createAnnotator();
  const {remove} = contents.add({name:'gone',root:createRoot()});
  contents.provide({annotate});
  assert.throws(() => contents.provide({annotate}),/annotator already/);
  remove();
  remove();
  assert.deepEqual(calls.filter(([name]) => name === 'stop'),[['stop','gone']]);
});

test('a view asks again where its comments can go',() => {
  const contents = createContents(),{annotate,calls} = createAnnotator(),targets = [],changes = [];
  const answer = {name:'answer'};
  let target;
  contents.provide({annotate(content,annotations) {
    targets.push(content.beside);
    return annotate(content,annotations);
  }});
  contents.add({name:'page',root:createRoot(),beside:() => contents.targetAt('page'),changed:() => changes.push(targets.length)});
  const end = contents.addRoute(element => element === 'page' ? target : undefined);
  assert.deepEqual(targets,[undefined],'nothing changes while no answer can take the comments');
  target = answer;
  contents.reroute();
  contents.reroute();
  assert.deepEqual(targets,[undefined,answer]);
  assert.deepEqual(changes,[2],'the view puts its comments back once');
  end();
  assert.deepEqual(targets,[undefined,answer,undefined]);
  assert.equal(calls.filter(([name]) => name === 'stop').length,2);
});

test('a comment goes with the message until the user puts it into the answer',() => {
  const createPlace = name => {
    const marks = [];
    return {name,entries:() => [...marks],commit(mark) {if (!marks.includes(mark)) marks.push(mark)},remove:mark => marks.splice(marks.indexOf(mark),1)};
  };
  const message = createPlace('draft'),answer = createPlace('answer'),both = placeBeside(message,answer);
  const places = () => [message.entries(),answer.entries()];
  const mark = {comment:'Why?',sent:false};
  both.commit(mark);
  assert.deepEqual(places(),[[mark],[]]);
  both.move(mark);
  assert.deepEqual(places(),[[],[mark]]);
  assert.equal(both.homeOf(mark).name,'answer');
  both.commit(mark);
  assert.deepEqual(places(),[[],[mark]],'an edit moved the comment');
  both.move(mark);
  assert.deepEqual(places(),[[mark],[]]);
  both.move(mark);
  mark.sent = true;
  both.commit(mark);
  assert.deepEqual(places(),[[mark],[]],'a comment that goes at once is no answer');
  both.remove(mark);
  assert.deepEqual(both.entries(),[]);
  // A new one can go into the answer directly.
  const next = {comment:'And how?',sent:false};
  both.move(next);
  assert.deepEqual(places(),[[],[next]]);
});

test('unsent comments leave the places outside the message as text',() => {
  const contents = createContents();
  function createTarget(...marks) {
    return {marks:() => [...marks],text:() => contents.format(marks),documents:{follow() {}},remove:mark => marks.splice(marks.indexOf(mark),1)};
  }
  const answer = createTarget('one','two'),empty = createTarget(),closed = createTarget('three');
  contents.collect(answer);
  contents.collect(empty);
  contents.collect(closed)();
  assert.equal(answer.text(),'');
  contents.provide({format:marks => marks.join(' and ')});
  assert.deepEqual(contents.takeUnsent(),['one and two']);
  assert.deepEqual(answer.marks(),[]);
  assert.deepEqual(closed.marks(),['three']);
});
