// What the page reads in a command that an agent still writes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {test} from 'node:test';

const read = createRequire(import.meta.url)('../src/built-in/voice/written-speech.js');
const sentences = (command, isWhole = false) => read(command,isWhole).map(({sentences}) => sentences);

test('a sentence is there as soon as the next one begins',() => {
  const whole = 'circus voice say "I found the error. The sum is wrong. I fix it now."';
  assert.deepEqual(sentences('circus voice say "I found the'),[]);
  assert.deepEqual(sentences('circus voice say "I found the error. '),[]);
  assert.deepEqual(sentences('circus voice say "I found the error. T'),[['I found the error.']]);
  assert.deepEqual(sentences(whole.slice(0,-1)),[['I found the error.','The sum is wrong.']]);
  assert.deepEqual(sentences(whole + ' &&'),[['I found the error.','The sum is wrong.','I fix it now.']]);
  assert.deepEqual(read(whole,true),[{sentences:['I found the error.','The sum is wrong.','I fix it now.'],isWhole:true,isNext:true}]);
});

test('the sentences never change while the command grows',() => {
  const whole = `cd shop && circus voice say -- 'Да. Это версия 2.5, т. е. новая! Смотрю "корзину"… Готово.'; npm test && circus voice say "It \\"works\\" now. The price is 5 \\$."`;
  const last = sentences(whole,true);
  assert.deepEqual(last,[['Да. Это версия 2.5, т. е. новая!','Смотрю "корзину"…','Готово.'],['It "works" now.','The price is 5 $.']]);
  for (let end = 0; end < whole.length; end++) {
    for (const [index,said] of sentences(whole.slice(0,end)).entries()) assert.deepEqual(said,last[index].slice(0,said.length),whole.slice(0,end));
  }
});

test('words after real work are not true yet',() => {
  const isNext = command => read(command,true).map(({isNext}) => isNext);
  assert.deepEqual(isNext('npm test && circus voice say "The tests passed."'),[false]);
  assert.deepEqual(isNext('npm test $FLAGS src/*.js > "$LOG" 2>&1 && circus voice say "The tests passed."'),[false]);
  assert.deepEqual(isNext('cd shop; circus voice say "I start the tests." && npm test && circus voice say "The tests passed."'),[true,false]);
  assert.deepEqual(isNext('circus voice say "First." && circus voice say "Second."'),[true,true]);
  assert.deepEqual(isNext('circus voice say "First." || circus voice say "It failed."'),[true,false]);
});

test('only the command itself counts, and nothing that the shell fills in',() => {
  for (const command of ['echo "circus voice say \\"No\\""','git commit -m \'circus voice say "No"\'','cat <<E\ncircus voice say "No"\nE','circus voice speak "No"','X=$(date)\ncircus voice say "No"']) {
    assert.deepEqual(sentences(command,true),[],command);
  }
  const unknown = read('circus voice say "The tests are over. There are $COUNT errors. Look at them."',true);
  assert.deepEqual(unknown,[{sentences:['The tests are over.'],isWhole:false,isNext:true}]);
  assert.deepEqual(read('circus voice say "$(cat answer.txt)"',true),[]);
});
