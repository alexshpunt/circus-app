// The list of the work has only finished steps, and the line below shows what runs. A compaction stands
// where it happened.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('./lib/browser.cjs');

const START = Date.parse('2026-01-01T10:00:00Z');
const at = second => START + 1000 * second;

(async () => {
  const browser = await chromium.launch();
  try {
    const errors = [];
    const start = async scene => {
      const page = await browser.newPage({viewport:{width:1280,height:900}});
      page.on('pageerror',error => errors.push(error.message));
      await page.goto(pathToFileURL('prototype.html').href + scene);
      const app = page.frameLocator('iframe:visible');
      await app.locator('#modelChip').waitFor();
      return {page,app};
    };

    // Simulated work: a step is in the line first and in the list after it.
    {
      const {page,app} = await start('#work');
      const ran = [];
      for (let i = 0; i < 6; i++) {
        assert.equal(await app.locator('.work-list time.pending').count(),0,'a running step is in the list');
        if (await app.locator('.now').count()) ran.push(await app.locator('.now .doing').innerText());
        await page.getByRole('button',{name:/^Step/}).first().click();
        await page.waitForTimeout(100);
      }
      assert.ok(ran.some(text => /^(Reading|Running|Editing|Searching)/.test(text)),'the line shows a running step: ' + ran);
      await page.close();
    }

    const {page,app} = await start('#work');
    const frame = await (await page.locator('iframe:visible').elementHandle()).contentFrame();
    const change = code => frame.evaluate(`{const {turn} = document.querySelector('#chat .turn:last-child'),at = second => ${START} + 1000 * second;${code};demo.render()}`);
    const last = app.locator('#chat .turn').last();
    const steps = () => last.locator('.work-list .argument').allTextContents();
    const line = () => last.locator('.now .doing').innerText();

    await change(`Object.assign(turn,{t:'10:00:00',tools:[],thoughts:[],responses:[],working:true})`);
    const step = (second,name,args) => `turn.tools.push({at:at(${second}),t:'10:00:0${second}',name:'${name}',args:'${args}',live:true})`;
    const end = (index,second) => `Object.assign(turn.tools[${index}],{live:false,end:at(${second}),durationMs:1000,result:'Done.'})`;

    // The first step alone leaves no empty group.
    await change(step(1,'read','long.md'));
    assert.equal(await last.locator('.work-group').count(),0);
    assert.equal(await line(),'Reading long.md');

    // Steps at the same time: the line counts them, and the end of one leaves the other there.
    await change(step(2,'read','short.md'));
    assert.equal(await line(),'2 steps · Reading short.md');
    await change(end(1,3));
    assert.deepEqual(await steps(),['short.md']);
    assert.equal(await line(),'Reading long.md');

    // A thought comes when it is over. The end of the long step above it leaves it open.
    await change(`turn.thinking = true;turn.thoughts.push({at:at(4),text:'Compare the two files.'})`);
    assert.equal(await last.locator('.thought').count(),0);
    await change('turn.thinking = false');
    await last.locator('.thought > summary').click({position:{x:4,y:8}});
    await change(end(0,5));
    assert.deepEqual(await steps(),['long.md','short.md','Compare the two files.']);
    assert.ok(await last.locator('.thought').evaluate(({open}) => open),'the open thought closed');

    // The current step writes below the line: a thought, then a command of many lines and its output.
    // The end stays in view without a scroll bar, and a step that ends at once does not move the chat.
    const text = last.locator('.now-text');
    await change(`turn.thinking = true;turn.thoughts.push({at:at(5),text:'**Next** check'})`);
    assert.equal(await text.textContent(),'Next check');
    // Drawn again and measured in one go, so that a slow machine gives the same answer.
    const height = await frame.evaluate(() => {
      document.querySelector('.now-text').remove();
      demo.render();
      return document.querySelector('.now-text').offsetHeight;
    });
    assert.equal(height,0,'the text of a new step moves the chat at once');
    const appeared = height => frame.waitForFunction(least => document.querySelector('.now-text')?.offsetHeight >= least,height);
    await appeared(20);
    await change(`turn.thoughts.at(-1).text += ' the tests.'`);
    assert.equal(await text.textContent(),'Next check the tests.');
    await change(`turn.thinking = false;turn.thoughts.pop();turn.tools.push({at:at(5),t:'10:00:05',name:'bash',cmd:'npm test',live:true})`);
    assert.equal(await line(),'Running npm test');
    assert.equal(await text.count(),0,'the line already has the command');
    await change(`turn.tools.at(-1).result = Array.from({length:40},(_,i) => 'test ' + i).join('\\n')`);
    await appeared(100);
    const shown = await text.evaluate(el => {
      const range = document.createRange(),chat = document.querySelector('#chat');
      range.selectNodeContents(el);
      return {below:range.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom,height:el.offsetHeight,
        hidden:chat.scrollHeight - chat.scrollTop - chat.clientHeight};
    });
    assert.ok(shown.below <= 0 && shown.height < 140,'the end of the output is out of view: ' + JSON.stringify(shown));
    assert.ok(shown.hidden <= 1,'the chat does not follow the text: ' + JSON.stringify(shown));
    if (process.env.SHOT_TEXT) await page.screenshot({path:process.env.SHOT_TEXT});
    await change(`turn.tools.at(-1).cmd = 'npm test\\nnpm run lint';turn.tools.at(-1).result = 'ok'`);
    assert.equal(await text.textContent(),'npm test\nnpm run lint\nok');
    await change('turn.tools.pop()');
    assert.equal(await text.count(),0);

    // A script shows only the call that it makes now. However long the command is, the line stays one line.
    const oneLine = (await last.locator('.now').boundingBox()).height;
    await change(`turn.tools.push({at:at(5),t:'10:00:05',name:'codemode',source:'await go()',live:true,actions:[
      {kind:'read',path:'a.js',ms:3},{kind:'run',command:'first command',output:'old',ms:9},{kind:'run',command:'npm test ' + 'word '.repeat(300) + 'end'}]})`);
    assert.match(await line(),/^3 calls · Running npm test word/);
    assert.equal((await last.locator('.now').boundingBox()).height,oneLine);
    assert.match(await text.textContent(),/word end$/);
    await change(`Object.assign(turn.tools.at(-1).actions[2],{command:'npm test',output:'ok 1'})`);
    assert.equal(await line(),'3 calls · Running npm test');
    assert.equal(await text.textContent(),'ok 1');
    await change('turn.tools.pop()');

    // A question of the agent takes the line away, so the step that waits for the answer is in the list.
    await change(step(6,'read','secret.md') + `;turn.working = false;turn.waits = {text:'Read secret.md?',command:'secret.md'}`);
    assert.equal((await steps()).at(-1),'secret.md');
    await change(`delete turn.waits;turn.working = true`);
    assert.equal((await steps()).length,3);
    await change(end(2,7));
    // A turn can have hundreds of steps and is drawn many times in a second. Only the changed step is read again.
    await frame.evaluate(() => {
      const {set,get} = Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
      window.read = '';
      window.kept = [...document.querySelectorAll('.turn:last-child .work-list > *')];
      Object.defineProperty(Element.prototype,'innerHTML',{configurable:true,get,set(html) {window.read += html;set.call(this,html)}});
    });
    const spent = () => last.locator('.work-list .call').first().locator('time').nth(1).textContent(),before = await spent();
    await change('turn.tools[0].durationMs = 47000');
    assert.notEqual(await spent(),before);
    const {read,same} = await frame.evaluate(() => ({read:window.read,
      same:window.kept.every((step,i) => step === document.querySelectorAll('.turn:last-child .work-list > *')[i])}));
    assert.match(read,/long\.md/);
    assert.doesNotMatch(read,/short\.md|Compare the two files|secret\.md/,'a step without a change is read again');
    assert.ok(same,'a step was replaced');
    assert.ok(await last.locator('.thought').evaluate(({open}) => open),'the open thought closed');

    // A compaction in the middle of the work.
    const order = () => last.evaluate(el => [...el.querySelectorAll('.work-group,.compact,.response,.now')].map(part => part.classList[0]));
    await change(`turn.compactions = [{summary:'## Goal',at:at(8),time:'10:00:08'}]`);
    assert.deepEqual(await order(),['work-group','compact','now']);
    await last.locator('.compact > summary').click();
    await change(step(9,'read','after.md') + ';' + end(3,10));
    assert.deepEqual(await order(),['work-group','compact','work-group','now']);
    assert.ok(await last.locator('.compact').evaluate(({open}) => open),'the open summary closed');
    await change(`turn.responses.push({at:at(11),rt:'10:00:11',text:'All good.'});turn.streaming = true`);
    assert.deepEqual(await order(),['work-group','compact','work-group','response']);
    if (process.env.SHOT) await page.screenshot({path:process.env.SHOT});

    // One after the reply stands below the buttons of the reply.
    await change(`turn.working = turn.streaming = false;turn.compactions.push({summary:'## Goal',at:at(12),time:'10:00:12'})`);
    assert.equal(await last.locator('.reply-wrap + .compact').count(),1);
    assert.deepEqual(await steps(),['long.md','short.md','Compare the two files.','secret.md','after.md']);

    assert.deepEqual(errors,[]);
    console.log('The list of the work has the finished steps, and a compaction stands where it happened.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
