// A view keeps the same comments object while the annotator comes and goes (src/contents/index.js).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

const createContents = createRequire(import.meta.url)('../src/contents/index.js');

/** An annotator that keeps what the views ask it. */
function createAnnotator() {
  const calls = [],log = name => (...request) => {calls.push([name,...request])};
  const annotate = (content,annotations) => {
    calls.push(['attach',content.name]);
    annotations.push({mark:'kept'});
    return {
      notes:{active:() => 'open',dismissed:() => false,show:log('show'),close:log('close'),refresh:log('refresh'),sync:log('sync'),
        has:mark => mark === 'kept',reveal:log('reveal'),place:log('place'),showGone:log('showGone')},
      drawing:{show:log('drawing.show'),refresh() {},stop() {},reach() {},restore:() => 'restored'},
      passages:{pick:log('pick'),watch:log('watch'),isPicking:() => true},
      tools:'tools',review:'review',documents:{entries:() => ['kept'],commit() {},remove() {},unquote() {}},
      show:log('head'),isBusy:() => true,stop:() => calls.push(['stop',content.name])
    };
  };
  return {annotate,calls};
}

test('a view without an annotator works and has no comments',() => {
  const {notes,drawing,passages,review,isBusy,show,remove} = createContents().add({});
  notes.show({});
  notes.refresh();
  notes.thread.place();
  passages.watch({});
  show();
  assert.equal(notes.active(),null);
  assert.equal(notes.has('kept'),false);
  assert.deepEqual(notes.documents.entries(),[]);
  assert.deepEqual(notes.annotations,[]);
  assert.equal(drawing.tools,null);
  assert.equal(drawing.restore({},{}),null);
  assert.deepEqual(review().documents.entries(),[]);
  assert.equal(isBusy(),false);
  remove();
});

test('the annotator comes and goes under the same object',() => {
  const contents = createContents(),{annotate,calls} = createAnnotator();
  let changes = 0;
  const {notes,drawing,passages,review,isBusy} = contents.add({name:'first',changed:() => {changes++}}),{annotations,show} = notes;

  const takeBack = contents.provide(annotate);
  assert.equal(changes,1);
  assert.deepEqual(annotations,[{mark:'kept'}]);
  show('note',true);
  assert.deepEqual(calls.at(-1),['show','note',true]);
  assert.equal(notes.has('kept'),true);
  assert.deepEqual(notes.documents.entries(),['kept']);
  assert.equal(drawing.tools,'tools');
  assert.equal(drawing.restore({},{}),'restored');
  assert.equal(review(),'review');
  assert.equal(passages.isPicking(),true);
  assert.equal(isBusy(),true);

  contents.add({name:'late'});
  assert.deepEqual(calls.at(-1),['attach','late']);

  takeBack();
  assert.deepEqual(calls.slice(-2),[['stop','first'],['stop','late']]);
  assert.equal(changes,2);
  assert.deepEqual(annotations,[]);
  assert.equal(notes.has('kept'),false);
  assert.equal(isBusy(),false);

  contents.provide(annotate);
  assert.equal(changes,3);
  assert.equal(notes.has('kept'),true);
});

test('a view that is gone gets no annotator, and there is only one annotator',() => {
  const contents = createContents(),{annotate,calls} = createAnnotator();
  const {remove} = contents.add({name:'gone'});
  contents.provide(annotate);
  assert.throws(() => contents.provide(annotate),/annotator already/);
  remove();
  remove();
  assert.deepEqual(calls.filter(([name]) => name === 'stop'),[['stop','gone']]);
});
