// The page with the real watcher, the real Circus Core and a real Pi, whose model has fixed answers. All other browser checks play
// the agent, so only this one sees a fault between the parts.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {copyFileSync,chmodSync,mkdirSync,mkdtempSync,readdirSync,rmSync,writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {chromium} = require('./lib/browser.cjs');
const playScenarios = require('./lib/scenarios.cjs');
const {chooseIn} = require('./lib/projects.cjs');
const {startSpeech} = require('./lib/speech-server.cjs');
const giveVoice = require('./lib/user-voice.cjs');
const {phrase,silence,microphone} = require('./lib/wav.cjs');

const QUESTION = 'Which color do the mugs get?';

/** The project reaches Circus Core a moment after the window made it. */
async function untilThere(ask) {
  for (let left = 20;;) {
    try {
      return await ask();
    } catch (error) {
      if (!--left) throw error;
      await new Promise(resolve => setTimeout(resolve,250));
    }
  }
}

/** Pi, OpenCode and Pi again in one chat. begin(): asks Pi to count the mugs. needsLogin: OpenCode has no login at first. */
async function goThroughAgents({page,app,chat,model,home,reload,killHost}, begin, {needsLogin} = {}) {
  // The last message to Pi has the first one in it too, and the first answer that fits is the one that comes.
  model.answer('And spoons?','There are thirty spoons.');
  model.answer('Count the mugs','There are twelve mugs.');
  const program = path.join(home,'bin/opencode'),noLogin = program + '.no-login',button = app.locator('#agent');
  copyFileSync(path.join(__dirname,'lib/second-agent.mjs'),program);
  chmodSync(program,0o755);
  if (needsLogin) writeFileSync(noLogin,'');
  // The host looks for the agents when it starts.
  killHost();
  await reload();
  const choose = async name => {
    await app.locator('#agent:enabled').click();
    await app.locator('.pop.show').getByText(name,{exact:true}).click();
    await button.getByText(name,{exact:true}).waitFor();
  };
  await begin();
  await chat.answered('There are twelve mugs.');

  await choose('OpenCode');
  const asked = ['Count the mugs','There are twelve mugs.'];
  if (needsLogin) {
    await chat.send('What do you know?');
    await app.locator('#status',{hasText:'OpenCode did not start'}).waitFor();
    await untilThere(async () => assert.equal(await app.locator('#input').inputValue(),'What do you know?'));
    assert.deepEqual(await chat.texts(),asked);
    rmSync(noLogin);
    await page.keyboard.press('Control+A');
  }
  await chat.send('What do you know?');
  await chat.answered('I know of the twelve mugs.');
  const both = [...asked,'What do you know?','I know of the twelve mugs.'];
  assert.deepEqual(await chat.texts(),both);
  await app.locator('.new-agent',{hasText:'OpenCode goes on from here'}).waitFor();
  // A change with only the session would open the former agent with it in the other windows.
  const moves = () => page.evaluate(() => messages.flatMap(({message}) => message?.op === 'list' ? message.request.body?.changes ?? [] : [])
    .filter(({op,fields}) => op === 'set' && fields.former).map(({fields}) => fields.harness));
  await untilThere(async () => assert.deepEqual(await moves(),['opencode'],'the list gets the agent and its session together'));

  // Pi goes on in its own session and gets only what it missed.
  await choose('Pi');
  await chat.send('And spoons?');
  await chat.answered('There are thirty spoons.');
  const last = JSON.stringify(model.asked.at(-1));
  assert.ok(last.includes('I know of the twelve mugs.'),'the first agent hears what the other one said');
  assert.ok(!last.includes('There are twelve mugs.'),'and nothing that it knows already');
  const all = [...both,'And spoons?','There are thirty spoons.'];
  assert.deepEqual(await chat.texts(),all);
  await reload();
  await chat.answered('There are thirty spoons.');
  await app.locator('#chat').hover();
  for (let tries = 0; (await chat.texts()).length < all.length && tries < 20; tries++) {
    await page.mouse.wheel(0,-2000);
    await page.waitForTimeout(300);
  }
  assert.deepEqual(await chat.texts(),all);
  if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + (needsLogin ? '/real-two-agents.png' : '/real-clown-two-agents.png')});
}
const scenarios = {
  async 'a message gets its answer'({chat,model}) {
    model.answer('How many mugs?','There are ','twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    assert.deepEqual(await chat.texts(),['How many mugs?','There are twelve mugs.']);
  },

  async 'a new chat continues a session of Pi from a terminal'({app,chat,model,hc,home,folder}) {
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('And plates?','I count nine plates.');
    await hc('--json','run','--no-parent','--cwd',folder,'--','pi','-p','How many mugs?');
    const [file] = readdirSync(path.join(home,'.pi/agent/sessions'),{recursive:true}).filter(name => name.endsWith('.jsonl'));
    const session = file.match(/_([^_]+)\.jsonl$/)[1];
    await hc('--json','run','--bg','--no-parent','--cwd',folder,'--label','herdr.pi='+JSON.stringify({session}),'--','pi','--session',session);
    await chat.open();
    await app.locator('#input').fill('And plates?');
    await app.locator('#openSession').click();
    await app.locator('.pop-row',{hasText:'How many mugs?'}).filter({hasText:/Open in t/}).click();
    await app.getByRole('button',{name:'Open Anyway'}).click();
    await chat.answered('There are twelve mugs.');
    await app.locator('#input').press('Enter');
    await chat.answered('I count nine plates.');
    assert.deepEqual(await chat.texts(),['How many mugs?','There are twelve mugs.','And plates?','I count nine plates.']);
  },

  async 'the chat is complete after a restart of the host'({chat,model,killHost}) {
    const rest = Promise.withResolvers();
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('And plates?','I count ',rest.promise,'nine plates.');
    model.answer('And spoons?','There are thirty spoons.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    await chat.send('And plates?');
    await chat.answered('I count');
    killHost();
    // The agent goes on while no host listens, or just after the next one starts.
    rest.resolve();
    await chat.answered('I count nine plates.');
    await chat.send('And spoons?');
    await chat.answered('There are thirty spoons.');
    assert.deepEqual(await chat.texts(),['How many mugs?','There are twelve mugs.','And plates?','I count nine plates.','And spoons?','There are thirty spoons.']);
  },

  async 'a picture in an answer shows'({app,chat,model,folder}) {
    execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc=size=320x240','-frames:v','1',path.join(folder,'mug.png')]);
    model.answer('Show the mug','Here it is:\n\n![The mug](mug.png)');
    await chat.open();
    await chat.send('Show the mug');
    const picture = app.locator('#chat .reply img').first();
    await picture.waitFor();
    // The browser drew the picture of the disk, not a sign for a missing one.
    assert.deepEqual(await picture.evaluate(async img => {
      await img.decode();
      return [img.naturalWidth,img.naturalHeight];
    }),[320,240]);
  },

  async 'a message does not end a question, and the agent gets the answer'({app,chat,model}) {
    model.answer(QUESTION,'Then they are red.');
    model.answer('Plan the mugs',['One thing is open.','','```question',QUESTION,'- Red | as the tent','- Blue','```'].join('\n'));
    model.answer('Order the boxes too','The boxes are on their way.');
    await chat.open();
    await chat.send('Plan the mugs');
    const question = app.locator('#chat .ask',{hasText:QUESTION});
    await question.waitFor();
    await chat.send('Order the boxes too');
    await chat.answered('The boxes are on their way.');
    await question.getByRole('radio',{name:/Red/}).click();
    await app.locator('#chat').getByRole('button',{name:'Send answer'}).click();
    await chat.answered('Then they are red.');
    assert.ok(model.asked.some(prompt => prompt.includes(QUESTION) && prompt.includes('Red')),'the model did not get the answer');
  },

  async 'a message of another agent is no bubble of the user'({app,chat,model,hc,reload,agent}) {
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('The boxes are here','I pack the mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const address = await agent();
    await hc('send','--from','boxes',address,'The boxes are here');
    await chat.answered('I pack the mugs.');
    const looks = async () => {
      assert.deepEqual(await app.locator('#chat .bubble:visible').allInnerTexts(),['How many mugs?']);
      assert.equal(await app.locator('#chat .hc',{hasText:'The boxes are here'}).count(),1);
    };
    await looks();
    await reload();
    await chat.answered('I pack the mugs.');
    await looks();
  },

  async 'reactions reach the other side and stay after a restart'({app,chat,model,hcIn,reload,killHost,agent}) {
    model.answer('How many mugs?','There are twelve mugs. Do I order them?');
    model.answer('reacted with 👍','They are on their way.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('Do I order them?');
    const theirs = app.locator('#chat .acts:not(.left) .reaction').first(),own = app.locator('#chat .acts.left .reaction').first();
    const address = await agent();
    const {messages} = await hcIn(address,'emoji','messages');
    assert.deepEqual(messages.map(({text}) => text),['How many mugs?']);
    await hcIn(address,'emoji','react','🎉');
    await theirs.filter({hasText:'🎉'}).waitFor();

    await app.locator('#chat .acts.left').getByRole('button',{name:'React',exact:true}).click();
    await app.locator('.emoji-picker .find-field input').fill('thumbs up');
    await app.locator('.emoji-picker .find-field input').press('Enter');
    await chat.answered('They are on their way.');
    assert.ok(model.asked.some(prompt => prompt.includes('reacted with 👍') && prompt.includes('Do I order them?')),'the agent does not know the message');
    const looks = async () => {
      await theirs.filter({hasText:'🎉'}).waitFor();
      await own.filter({hasText:'👍'}).waitFor();
      assert.deepEqual(await app.locator('#chat .bubble:visible').allInnerTexts(),['How many mugs?']);
    };
    await looks();
    killHost();
    await reload();
    await chat.answered('They are on their way.');
    await looks();
    // The commands do not wait for a window.
    assert.equal((await hcIn(address,'emoji','messages')).messages[0].reaction,'🎉');
  },

  async 'an agent that stops without a word gets one reminder'({page,app,chat,model,hcIn,agent}) {
    model.answer('Keep the cart.','I changed the code.');
    model.answer('And the sums?','I changed the sums.');
    model.answer('does not know what this chat works on',{run:['circus work "Cart" --goal "Two cups after a reload"']});
    model.answer('still open',{run:['circus work done']});
    // The model gets a reminder again after the command that it runs.
    const reminders = () => model.reminders.filter((prompt, index, all) => prompt !== all[index - 1]).length;
    const untilWork = async isRight => {
      const address = await agent();
      for (let tries = 1; !isRight(await hcIn(address,'work').catch(() => ({}))); tries++) {
        assert.ok(tries < 40,'the work of the chat did not change');
        await page.waitForTimeout(250);
      }
    };
    await chat.open();
    await chat.send('Keep the cart.');
    await untilWork(({goal}) => goal === 'Two cups after a reload');
    await app.locator('#paneTitle').filter({hasText:'Cart'}).waitFor();
    await chat.answered('Done');
    await page.waitForTimeout(1500);
    assert.equal(reminders(),1,'the stop after a reminder brings no other one');
    await chat.send('And the sums?');
    await untilWork(({title,goal}) => title === 'Cart' && goal === null);
    assert.equal(reminders(),2);
    assert.equal(await app.locator('#chat .bubble:visible').count(),2,'a reminder is no message of the user');
  },

  async 'an agent changes a setting, and the user takes it back'({page,app,chat,model,hcIn,agent}) {
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const address = await agent();
    const valueOf = async () => (await hcIn(address,'settings','archive')).settings[0].value;
    // The core can learn some moments after the first answer whose chat this is.
    for (let tries = 1; await valueOf().catch(error => {if (tries > 5) throw error}) !== 'on'; tries++) await page.waitForTimeout(500);
    assert.equal((await hcIn(address,'settings','set','archive','off')).to,'off');
    assert.equal(await valueOf(),'off');
    await app.locator('#chat .setting-change').getByRole('button',{name:'Undo'}).click();
    await app.locator('#chat .setting-change',{hasText:'Change undone'}).waitFor();
    assert.equal(await valueOf(),'on');
  },

  async 'an agent changes the instructions of its project for the next chat, and the user takes it back'({page,app,chat,model,hcIn,agent}) {
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    const tree = app.locator('#projects');
    // The clown of Circus comes from the core a little later and moves the list down, away from the pointer.
    await tree.locator('#clowns').waitFor();
    await tree.getByTitle('New project',{exact:true}).click();
    await tree.locator('#new-name').fill('Garden');
    await page.keyboard.press('Enter');
    await tree.locator('.row',{hasText:'Garden'}).first().hover();
    await tree.getByTitle('New chat in Garden',{exact:true}).click();
    await app.locator('body.home #folder').filter({hasText:/^\s*~\s*$/}).waitFor();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const address = await agent(),rule = 'Water the plants first.';
    const shown = async () => JSON.stringify(await hcIn(address,'instructions','show'));
    await untilThere(() => hcIn(address,'instructions','edit','--version','0','--text',rule));
    assert.ok((await shown()).includes(rule));
    const row = app.locator('#chat .change-row');
    await row.getByText('Changed the instructions').click();
    await row.getByText(rule).waitFor();

    // Circus Core has the place of a chat only after its first message, and this message must have the text already.
    model.answer('How many plates?','There are nine plates.');
    await tree.locator('.row',{hasText:'Garden'}).first().hover();
    await tree.getByTitle('New chat in Garden',{exact:true}).click();
    await app.locator('body.home #folder').filter({hasText:/^\s*~\s*$/}).waitFor();
    const before = model.systems.length;
    await chat.send('How many plates?');
    await chat.answered('There are nine plates.');
    assert.ok(model.systems[before].includes(rule),'the first message of the next chat comes with the instructions');
    await tree.locator('.row',{hasText:'How many mugs?'}).click();

    await row.getByRole('button',{name:'Undo'}).click();
    await row.filter({hasText:'Instructions not changed'}).waitFor();
    assert.ok(!(await shown()).includes(rule));
  },

  async 'a chat on another machine has the instructions of its project and hears a change'({page,app,chat,model,reload,addMachine}) {
    const far = await addMachine('far');
    await reload();
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('How many plates?','There are nine plates.');
    await chat.open();
    const tree = app.locator('#projects'),garden = tree.locator('.row',{hasText:'Garden'}).first();
    await tree.locator('#clowns').waitFor();
    await tree.getByTitle('New project',{exact:true}).click();
    await tree.locator('#new-name').fill('Garden');
    await page.keyboard.press('Enter');
    const write = async text => {
      await chooseIn(garden,'Instructions…');
      const row = app.locator('.settings-page li',{hasText:'Garden'});
      await row.locator('textarea').fill(text);
      await row.getByRole('button',{name:'Save',exact:true}).click();
      await row.locator('[data-cancel]:disabled').waitFor();
      await page.keyboard.press('Escape');
    };
    await write('Count the blue ones twice.');
    await garden.hover();
    await tree.getByTitle('New chat in Garden',{exact:true}).click();
    await app.locator('body.home #folder').filter({hasText:/^\s*~\s*$/}).waitFor();
    await app.locator('#machine').click();
    await app.locator('.pop.show').getByText('far',{exact:true}).click();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    assert.ok(model.systems.at(-1).includes('Count the blue ones twice.'),'the first message on the machine comes with the instructions');
    const {terminals} = await far.hc('ls');
    assert.ok(terminals.some(({agent}) => agent === 'pi'),'the agent works on the other machine');

    await write('Count the red ones twice.');
    await chat.send('How many plates?');
    await chat.answered('There are nine plates.');
    assert.ok(model.systems.at(-1).includes('Count the red ones twice.') && !model.systems.at(-1).includes('blue'),'and the next one has the change');
  },

  async 'a clown moves its figure with a command'({page,app,chat,model,hcIn,reload,agent}) {
    model.answer('Count the mugs','There are twelve mugs.');
    const panel = app.locator('#projects #clowns'),dialog = app.locator('#projects dialog');
    await panel.locator('.group').hover();
    await panel.getByRole('button',{name:'New clown',exact:true}).click();
    await dialog.locator('#new-name').fill('Pip');
    await dialog.locator('.clown-agents label',{has:page.locator('[value=pi]')}).click();
    await dialog.locator('#new-task').fill('Count the mugs');
    await dialog.getByRole('button',{name:'Create'}).click();
    await chat.answered('There are twelve mugs.');
    const address = await agent(),pose = name => app.locator(`.clown-figure[data-pose=${name}]`);
    await pose('rest').waitFor();
    const move = () => hcIn(address,'clown','move','bow').catch(() => {});
    // The core can learn some moments after the first answer whose chat this is.
    for (let tries = 1; !await move() && tries < 6; tries++) await page.waitForTimeout(500);
    await pose('bow').waitFor();
    await pose('rest').waitFor();
    await assert.rejects(hcIn(address,'clown','move','fly'),/bow, juggle, glad/);
    // An update of Circus loads the window again.
    await reload();
    await chat.answered('There are twelve mugs.');
    await pose('rest').waitFor();
  },

  async 'a clown goes on with another agent in one feed'({page,app,...rest}) {
    await goThroughAgents({page,app,...rest},async () => {
      const panel = app.locator('#projects #clowns'),dialog = app.locator('#projects dialog');
      await panel.locator('.group').hover();
      await panel.getByRole('button',{name:'New clown',exact:true}).click();
      await dialog.locator('#new-name').fill('Pip');
      await dialog.locator('.clown-agents label',{has:page.locator('[value=pi]')}).click();
      await dialog.locator('#new-task').fill('Count the mugs');
      await dialog.getByRole('button',{name:'Create'}).click();
    });
  },

  async 'a chat goes on with another agent and comes back to the first one'({app,chat,...rest}) {
    await goThroughAgents({app,chat,...rest},async () => {
      await chat.open();
      await chat.send('Count the mugs');
    },{needsLogin:true});
    assert.equal(await app.locator('#projects #list .row.topic').filter({hasText:'Count the mugs'}).count(),1,'the chat keeps its name and its row');
  },

  async 'a chat becomes a clown and keeps its history'({page,app,chat,model,hc,hcIn,reload}) {
    // The last request has the first message in it too, and the first answer that fits is the one that comes.
    model.answer('And spoons?','There are thirty spoons.');
    model.answer('Count the mugs','There are twelve mugs.');
    const tree = app.locator('#projects'),dialog = tree.locator('dialog'),panel = tree.locator('#clowns');
    const item = page.getByRole('menuitem',{name:'Make Clown',exact:true});
    // The reminder of `circus work` brings one more turn after the answer, and an agent at work cannot become a clown.
    const make = async (row, name, reminders) => {
      for (let tries = 0; model.reminders.length < reminders; tries++) {
        assert.ok(tries < 100,'no reminder came');
        await page.waitForTimeout(100);
      }
      for (let tries = 0; ; tries++) {
        await row.click({button:'right'});
        if (await item.isEnabled()) break;
        assert.ok(tries < 50,'the agent works on');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
      }
      await item.click();
      await dialog.locator('#new-name').fill(name);
      await dialog.getByRole('button',{name:'Make Clown',exact:true}).click();
      await dialog.waitFor({state:'hidden'});
    };
    await panel.waitFor();
    await chat.open();
    await chat.send('Count the mugs');
    await chat.answered('There are twelve mugs.');
    await make(tree.locator('#list .row.topic',{hasText:'Count the mugs'}),'Pip',1);
    await panel.locator('.row.topic',{hasText:'Pip'}).waitFor();
    await chat.answered('There are twelve mugs.');
    await chat.send('And spoons?');
    await chat.answered('There are thirty spoons.');
    // Pi takes the instructions of a clown into its system prompt.
    const told = model.systems.at(-1);
    assert.ok(told.includes('Your name is Pip.') && told.includes('You work in the folder'),'the agent learns that it is a clown');
    await reload();
    await chat.answered('There are thirty spoons.');
    assert.deepEqual(await chat.texts(),['Count the mugs','There are twelve mugs.','And spoons?','There are thirty spoons.']);
    assert.equal(await tree.locator('.row.topic',{hasText:'Pip'}).count(),1);
    assert.equal(await tree.locator('#list .row.topic',{hasText:'Count the mugs'}).count(),0);

    // A chat of a project leaves it, and the clown is bound to it. What was closed in a private project stays closed.
    const pip = (await hc('ls')).terminals.find(({turn}) => turn > 0).address;
    const garden = tree.locator('.row.group',{hasText:'Garden'});
    await tree.getByTitle('New project',{exact:true}).click();
    await tree.locator('#new-name').fill('Garden');
    await page.keyboard.press('Enter');
    await garden.click({button:'right'});
    await page.getByRole('menuitem',{name:/^Private/}).click();
    await page.keyboard.press('Escape');
    await garden.hover();
    await tree.getByTitle('New chat in Garden',{exact:true}).click();
    // Before that, the field of the chat on the screen would get the text.
    await app.locator('body.home #folder').filter({hasText:/^\s*~\s*$/}).waitFor();
    await chat.send('Count the mugs');
    await chat.answered('There are twelve mugs.');
    await make(tree.locator('#list .row.topic',{hasText:'Count the mugs'}),'Bob',2);
    const bob = panel.locator('.row.topic',{hasText:'Bob'});
    await bob.waitFor();
    assert.equal(await bob.locator('.of').innerText(),'Garden');
    assert.equal(await tree.locator('#list .row.topic').count(),0,'no clown stands a second time in the list, and Garden is empty');
    await reload();
    await bob.waitFor();
    const isClosedToPip = async () => {
      const found = JSON.stringify(await hcIn(pip,'history','search','mugs'));
      assert.ok(found.includes('Pip') && !found.includes('Bob'),'the chat from the private project stays closed: ' + found);
    };
    await isClosedToPip();

    await garden.click({button:'right'});
    // Its only chat is a clown now, so the project is empty and closes without a question.
    await page.getByRole('menuitem',{name:'Close Project',exact:true}).click();
    await garden.waitFor({state:'detached'});
    await bob.waitFor();
    assert.equal(await bob.locator('.of').innerText(),'Garden','a closed project keeps its clown');
    await isClosedToPip();

    await tree.getByRole('button',{name:'Settings',exact:true}).click();
    await app.locator('#sections button').filter({hasText:/^\s*Projects\s*$/}).click();
    const kept = app.locator('.settings-projects'),remove = kept.getByTitle('Delete Garden',{exact:true});
    await remove.click();
    await kept.getByRole('button',{name:'Delete project'}).click();
    await remove.waitFor({state:'detached'});
    await page.keyboard.press('Escape');
    await bob.waitFor();
    assert.equal(await bob.locator('.of').count(),0,'the clown stays and is bound to no project');
    await reload();
    await bob.waitFor();
    assert.equal(await bob.locator('.of').count(),0);
    await isClosedToPip();
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/real-make-clown.png'});
  },

  async 'the user and an agent make clowns in a project'({page,app,chat,model,hc,hcIn,reload}) {
    model.answer('Count the mugs','There are twelve mugs.');
    model.answer('made you just now','I sweep the hall.');
    const tree = app.locator('#projects'),dialog = tree.locator('dialog'),garden = tree.locator('.row.group',{hasText:'Garden'});
    const named = name => tree.locator('#clowns .row.topic').filter({has:page.locator('.name').getByText(name,{exact:true})});
    const placeOf = name => named(name).locator('.of').innerText();
    await tree.locator('#clowns').waitFor();
    await tree.getByTitle('New project',{exact:true}).click();
    await tree.locator('#new-name').fill('Garden');
    await page.keyboard.press('Enter');
    await garden.click({button:'right'});
    await page.getByRole('menuitem',{name:'New Clown',exact:true}).click();
    await dialog.locator('#new-name').fill('Pip');
    await dialog.locator('.clown-agents label',{has:page.locator('[value=pi]')}).click();
    await dialog.locator('#new-task').fill('Count the mugs');
    await dialog.getByRole('button',{name:'Create'}).click();
    await chat.answered('There are twelve mugs.');
    assert.equal(await placeOf('Pip'),'Garden');

    // It reads the memory of the project as each other agent there, and it can make a clown for it.
    const {address} = (await hc('ls')).terminals.find(({turn}) => turn > 0);
    await untilThere(() => hcIn(address,'memory','add','Mugs','--catalog','kitchen','--about','What is in the kitchen','--summary','The mugs are blue'));
    await hcIn(address,'clowns','new','Bob','Sweep the hall');
    await named('Bob').waitFor();
    assert.equal(await placeOf('Bob'),'Garden');
    await named('Bob').locator('.primary').click();
    await chat.answered('I sweep the hall.');
    await reload();
    await named('Bob').waitFor();
    assert.deepEqual([await placeOf('Pip'),await placeOf('Bob')],['Garden','Garden']);
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/real-clowns-in-project.png'});
  },

  async 'an agent speaks, and the sound stays in the chat'({page,app,chat,model,hc,hcIn,reload,agent}) {
    // The first message must still sound when the second one comes, also on a slow machine. So its sound is long.
    const speech = await startSpeech('Look at the mugs',{'The mugs are packed.':60});
    /** The user begins a conversation. Returns say(): words into its microphone. */
    const converse = async () => {
      const speak = await giveVoice(app);
      await app.locator('#send[data-action=wave]').click();
      await app.locator('#call .note').getByText('Listening').waitFor({state:'attached'});
      return speak;
    };
    try {
      model.answer('How many mugs?','There are twelve mugs.');
      await chat.open();
      await chat.send('How many mugs?');
      await chat.answered('There are twelve mugs.');
      const address = await agent();
      const say = async text => (await hcIn(address,'voice','say','--',text)).state;
      const spoken = text => app.locator('#chat .spoken',{hasText:text});
      assert.equal(await say('Nobody asked me.'),'off');
      assert.deepEqual(speech.asked,[],'a text left the computer without a choice of the user');
      await hc('voice','connect','server','--address',speech.address,'--model','stt','--speech-model','tts','--voices','ada');
      await hc('voice','use','server');
      await hc('voice','speech','--on','--speed','1.75');
      // The window looks for changed settings with each message.
      assert.equal(await say('Nobody talks with me.'),'idle');
      // The wave needs both services, and a new page reads them.
      await reload();
      await chat.answered('There are twelve mugs.');
      await page.context().grantPermissions(['microphone']);
      await converse();
      assert.equal(await say('The mugs are packed.'),'speaking');
      assert.deepEqual(speech.asked,['The mugs are packed.']);
      assert.equal(await spoken('The mugs are packed.').locator('audio').evaluate(audio => audio.playbackRate),1.75);
      assert.equal(await say('-1 mug is left.'),'waits');
      await reload();
      await chat.answered('There are twelve mugs.');
      const kept = spoken('The mugs are packed.').locator('audio');
      await kept.and(app.locator('[src]')).waitFor();
      await page.waitForTimeout(1500);
      assert.ok(await kept.evaluate(audio => audio.paused),'an old message speaks again');
      assert.equal(speech.asked.filter(text => text === 'The mugs are packed.').length,1,'a kept sound costs again');
      // The next message must not wait for the end of this long sound.
      await kept.evaluate(async audio => {await audio.play(); audio.pause()});
      // The voice begins before the agent has written the end of its command.
      const end = Promise.withResolvers(),before = speech.asked.length;
      model.answer('Look at the mugs',{run:['circus voice say "I look at them. ','One mug',end.promise]});
      const speak = await converse();
      await speak();
      await app.locator('#chat').getByText('I look at them.').first().waitFor();
      for (let tries = 0; speech.asked.length === before && tries < 50; tries++) await page.waitForTimeout(100);
      assert.deepEqual(speech.asked.slice(before),['I look at them.'],'the voice waits for the end of the command');
      end.resolve(' is broken."');
      await spoken('I look at them. One mug is broken.').locator('audio[src]').waitFor();
      await chat.answered('Done');
      assert.deepEqual(speech.asked.slice(before),['I look at them.','One mug is broken.']);
    } finally {
      speech.close();
    }
  },

  async 'the user marks something while speaking'({page,app,chat,model,hc,reload}) {
    const said = 'Let me finish what I was saying',speech = await startSpeech(said),rest = Promise.withResolvers();
    // A mark can come before the first request for the words before it. Then one request has both, so asked does not have
    // the words.
    // The chat shows a message before the model gets it, so wait for it.
    const conversation = async isComplete => {
      for (const end = Date.now() + 10_000; !isComplete(model.known.at(-1)) && Date.now() < end;) await page.waitForTimeout(50);
      return model.known.at(-1);
    };
    const has = async (what, ...words) => {
      const hasWords = texts => texts.some(text => words.every(word => text.includes(word)));
      assert.ok(hasWords(await conversation(hasWords)),`${what}: no message has ${words}`);
    };
    const mark = async () => {
      await app.locator('#send[data-action=wave]').click();
      await app.locator('#call .note').getByText('Listening').waitFor({state:'attached'});
      await app.locator('#chat').getByText('There are twelve mugs.',{exact:true}).click({clickCount:3});
      // The user is in the middle of the first sentence.
      await app.locator('#call').evaluate(async row => {while (!(Number(row.style.getPropertyValue('--voice')) > .3)) await new Promise(requestAnimationFrame)});
      await page.waitForTimeout(1000);
      await app.locator('.feedback-popup:visible [data-act="👍"]').click();
      await app.locator('#chat .bubble:visible',{hasText:'There are twelve mugs.'}).last().waitFor();
    };
    try {
      model.answer('How many mugs?','There are twelve mugs.');
      model.answer(said,'');
      model.answer('👍','');
      model.answer('And plates?','Nine plates.');
      await hc('voice','connect','server','--address',speech.address,'--model','stt','--speech-model','tts','--voices','ada');
      await hc('voice','use','server');
      await hc('voice','speech','--on');
      await reload();
      await chat.open();
      await chat.send('How many mugs?');
      await chat.answered('There are twelve mugs.');
      await page.context().grantPermissions(['microphone']);
      await mark();
      // The words before the mark, the mark, and the words after it are one message, with one player.
      const joined = app.locator('#chat .bubble:visible',{hasText:'👍'}).first();
      const isInOrder = async () => {
        const [before,after = ''] = (await joined.innerText()).split('👍');
        return before.trim().startsWith(said) && before.includes('There are twelve mugs.') && after.includes(said);
      };
      const inOrder = async what => {
        for (const end = Date.now() + 30_000; !await isInOrder();) {
          assert.ok(Date.now() < end,`${what}: the mark does not stand between the words: ${await joined.innerText()}`);
          await page.waitForTimeout(100);
        }
        await joined.locator('.joined-sound audio').waitFor();
      };
      await inOrder('in the talk');
      assert.equal(await app.locator('#chat .bubble:visible').count(),2,'the parts are messages of their own');
      const marksAndWords = texts => texts.filter(text => text.includes('👍') || text.includes(said)).map(text => text.includes('👍') ? 'mark' : 'words');
      const known = await conversation(texts => marksAndWords(texts).length >= 3);
      assert.deepEqual(marksAndWords(known),['words','mark','words'],'the agent got another order');
      await has('the mark','piece=','👍','There are twelve mugs.');
      assert.equal(known.join('\n').split('<voice-conversation-rules>').length,2,'the rules did not come once');
      await app.locator('#endCall').click();
      await app.locator('#call').waitFor({state:'hidden'});
      // The agent rests, so it hears of the end with the next message.
      await chat.send('And plates?');
      await chat.answered('Nine plates.');
      await has('the end','And plates?','<voice-conversation-ended>');
      // An agent that works hears it at once.
      model.answer('👎','I look.',rest.promise);
      await app.locator('#send[data-action=wave]').click();
      await app.locator('#chat .reply').getByText('Nine plates.',{exact:true}).click({clickCount:3});
      await app.locator('.feedback-popup:visible [data-act="👎"]').click();
      await chat.answered('I look.');
      await app.locator('#endCall').click();
      await app.locator('#call').waitFor({state:'hidden'});
      await page.waitForTimeout(500);
      // Pi takes the message after this step.
      rest.resolve(' All is fine.');
      await app.locator('#chat').getByText('The user ended the voice conversation').first().waitFor();
      await has('the end during the work','<circus from="Voice conversation">');
      assert.equal(await app.locator('#chat').getByText('voice-conversation').count(),0,'the user sees the lines for the agent');
      // The chat opens again from what Pi and the agent host kept.
      const shown = await app.locator('#chat .bubble:visible').count();
      await chat.answered('I look. All is fine.');
      await reload();
      await chat.answered('I look. All is fine.');
      await inOrder('after a restart');
      assert.equal(await app.locator('#chat .bubble:visible').count(),shown,'the messages part after a restart');
    } finally {
      rest.resolve('');
      speech.close();
    }
  },
  async 'the user talks with an agent without buttons'({page,app,chat,model,hc,hcIn,reload,agent}) {
    const said = 'Let me finish what I was saying',speech = await startSpeech(said);
    try {
      model.answer('How many mugs?','There are twelve mugs.');
      // An agent that waits for the rest of a thought ends its turn without a text.
      model.answer(said,'');
      await hc('voice','connect','server','--address',speech.address,'--model','stt','--speech-model','tts','--voices','ada');
      await hc('voice','use','server');
      await hc('voice','speech','--on');
      // The window reads the settings at its start and when it gets the focus.
      await reload();
      await chat.open();
      await chat.send('How many mugs?');
      await chat.answered('There are twelve mugs.');
      await page.context().grantPermissions(['microphone']);
      await app.locator('#send[data-action=wave]').click();
      // The agent is silent, so the next piece joins the first one.
      await app.locator('#chat .joined-sound audio').waitFor({timeout:30_000});
      await app.locator('#call .note').getByText('Listening').waitFor({state:'attached'});
      assert.ok(model.asked.some(prompt => prompt.includes('piece=') && prompt.includes(said)),'the agent does not know that the user listens');
      const address = await agent();
      assert.equal((await hcIn(address,'voice','say','--','I listen.')).state,'speaking');
      await app.locator('#call .note').getByText('Speaking').waitFor({state:'attached'});
      const looks = async () => {
        await app.locator('#chat .joined-sound audio').first().waitFor();
        assert.equal(await app.locator('#chat').getByText('voice-conversation').count(),0,'the user sees the line for the agent');
        assert.equal(await page.getByText('voice-conversation').count(),0,'the name of the chat has the line for the agent');
      };
      await looks();
      await app.locator('#endCall').click();
      await reload();
      await app.locator('#chat .spoken',{hasText:'I listen.'}).waitFor();
      await looks();
    } finally {
      speech.close();
    }
  },

  async 'a fork from an earlier answer knows nothing of what came after it'({page,app,chat,model,reload}) {
    const rest = Promise.withResolvers();
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('And plates?','I count ',rest.promise,'nine plates.');
    model.answer('And cups?','There are six cups.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    await app.locator('[data-fork]:enabled').waitFor();
    await chat.send('And plates?');
    await chat.answered('I count');
    assert.ok(await app.locator('[data-fork]').last().isDisabled(),'the answer goes on');
    // The source works on meanwhile.
    await app.locator('[data-fork]').first().click();
    await app.locator('#paneTitle').filter({hasText:'Fork: '}).waitFor();
    const start = ['How many mugs?','There are twelve mugs.'];
    // The name comes before the messages.
    await chat.answered('There are twelve mugs.');
    assert.deepEqual(await chat.texts(),start);
    await reload();
    await chat.answered('There are twelve mugs.');
    assert.deepEqual(await chat.texts(),start,'the fork survives a reload');
    await chat.send('And cups?');
    await chat.answered('There are six cups.');
    assert.deepEqual(await chat.texts(),[...start,'And cups?','There are six cups.']);
    assert.deepEqual(model.known.at(-1),[...start,'And cups?']);
    rest.resolve();
    await reload();
    await chat.answered('There are six cups.');
    assert.deepEqual(await chat.texts(),[...start,'And cups?','There are six cups.']);
    await app.locator('#projects .row:not(.group)').filter({hasNotText:'Fork: '}).filter({hasText:'mugs'}).locator('.primary').click();
    await chat.answered('I count nine plates.');
  },

  async 'an edited message takes the agent back to before it, also during its work'({app,chat,model,reload}) {
    const rest = Promise.withResolvers();
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('And plates?','I count ',rest.promise,'nine plates.');
    model.answer('And cups?','There are six cups.');
    model.answer('And bowls?','There are two bowls.');
    const change = async (n, text) => {
      await app.locator('.turn>.acts [data-edit]:enabled').nth(n).click();
      const field = app.locator('.message-edit textarea');
      await field.fill(text);
      await field.press('Enter');
    };
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    await chat.send('And plates?');
    await chat.answered('I count');
    await change(1,'And cups?');
    await chat.answered('There are six cups.');
    rest.resolve();
    const start = ['How many mugs?','There are twelve mugs.'];
    assert.deepEqual(await chat.texts(),[...start,'And cups?','There are six cups.']);
    assert.deepEqual(model.known.at(-1),[...start,'And cups?']);
    await reload();
    await chat.answered('There are six cups.');
    assert.deepEqual(await chat.texts(),[...start,'And cups?','There are six cups.']);
    // The first message of the session, and an agent that starts again for it.
    await change(0,'And bowls?');
    await chat.answered('There are two bowls.');
    assert.deepEqual(await chat.texts(),['And bowls?','There are two bowls.']);
    assert.deepEqual(model.known.at(-1),['And bowls?']);
  },

  async 'the messages that wait can change, leave and go now'({app,chat,model,reload}) {
    const rest = Promise.withResolvers();
    model.answer('How many mugs?','I count ',rest.promise,'twelve mugs.');
    model.answer('And plates?','I count nine plates.');
    model.answer('And spoons?','There are thirty spoons.');
    const row = words => app.locator('.queue-row',{hasText:words}),said = () => app.locator('.queue-say').allTextContents();
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('I count');
    for (const words of ['And plats?','And forks?','And spoons?']) {
      await app.locator('#input').fill(words);
      await app.locator('#input').press('Alt+Enter');
      await row(words).getByRole('button',{name:'Edit'}).waitFor();
    }
    await row('And plats?').getByRole('button',{name:'Edit'}).click();
    await app.locator('#queued textarea').fill('And plates?');
    await app.locator('#queued textarea').press('Enter');
    await row('And plates?').getByRole('button',{name:'Edit'}).waitFor();
    await row('And forks?').getByRole('button',{name:'Remove'}).click();
    await app.locator('#queued .gone').waitFor();
    await reload();
    await row('And spoons?').getByRole('button',{name:'Send now'}).waitFor();
    assert.deepEqual(await said(),['And plates?','And spoons?']);
    await row('And spoons?').getByRole('button',{name:'Send now'}).click();
    await chat.answered('There are thirty spoons.');
    await chat.answered('I count nine plates.');
    rest.resolve();
    assert.equal(await app.locator('.queue-row').count(),0);
    assert.deepEqual((await chat.texts()).filter(words => words !== 'I count'),
      ['How many mugs?','And spoons?','There are thirty spoons.','And plates?','I count nine plates.']);
    assert.deepEqual(model.asked,['How many mugs?','And spoons?','And plates?']);
  },

  async 'the work goes on after a failure of the model'({app,chat,model,reload}) {
    const failure = app.locator('#chat .launch-error'),again = failure.getByRole('button',{name:'Try again'});
    const failedRow = app.locator('#projects .row.s-failed').filter({hasText:'Failed'});
    model.answer('How many mugs?',{refuse:'The mugs are too hot for this model.'});
    model.answer('from="Circus"','There are twelve mugs.');
    const looks = async () => {
      await failure.filter({hasText:'The mugs are too hot for this model.'}).waitFor();
      await failedRow.waitFor();
      assert.equal(await failure.count(),1);
    };
    await chat.open();
    await chat.send('How many mugs?');
    await looks();
    await reload();
    await looks();
    if (process.env.SHOTS) await app.locator('body').page().screenshot({path:process.env.SHOTS + '/model-failed.png'});
    // A new process of the agent does not finish the work.
    await app.locator('body').evaluate(() => window.demo.restart());
    await failure.waitFor({state:'detached'});
    await looks();
    await again.focus();
    await again.press('Enter');
    await chat.answered('There are twelve mugs.');
    assert.equal(await failure.count(),0);
    await failedRow.waitFor({state:'detached'});
    if (process.env.SHOTS) await app.locator('body').page().screenshot({path:process.env.SHOTS + '/model-went-on.png'});
    assert.deepEqual(await app.locator('#chat .bubble:visible').allInnerTexts(),['How many mugs?']);
    // The agent has the message one time, and the same session.
    const known = model.known.at(-1);
    assert.deepEqual([known.filter(text => text.includes('How many mugs?')).length,known.at(-1).includes('from="Circus"'),model.asked.length],[1,true,2]);
  },

  async 'a stop leaves the messages that wait'({app,chat,model}) {
    const rest = Promise.withResolvers();
    model.answer('How many mugs?','I count ',rest.promise,'twelve mugs.');
    model.answer('And plates?','I count nine plates.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('I count');
    await app.locator('#input').fill('And plates?');
    await app.locator('#input').press('Alt+Enter');
    await app.locator('#queued').getByRole('button',{name:'Send now'}).waitFor();
    await app.locator('#input').press('Escape');
    await app.locator('.queue-when',{hasText:'Waits for you'}).waitFor();
    rest.resolve();
    // It must not go by itself after the end of the work.
    await app.locator('body').page().waitForTimeout(1000);
    assert.deepEqual(model.asked,['How many mugs?']);
    await app.locator('#queued').getByRole('button',{name:'Send now'}).click();
    await chat.answered('I count nine plates.');
    assert.deepEqual(model.asked,['How many mugs?','And plates?']);
  },

  async 'the lines of an extension stay after a reload, and a removed one does not come back'({page,app,chat,model,home,reload}) {
    const place = path.join(home,'.pi/agent/extensions');
    mkdirSync(place,{recursive:true});
    writeFileSync(path.join(place,'lines.ts'),`export default pi => {
      pi.on('session_start',(event, {ui}) => {
        ui.setStatus('stock','Stock: 12 mugs');
        ui.setStatus('door','Door: open');
        ui.setWidget('boxes',['Boxes · 2 found','  the red one']);
        ui.setWidget('labels',['Labels']);
      });
      pi.on('agent_end',(event, {ui}) => {
        ui.setStatus('door',undefined);
        ui.setWidget('labels',undefined);
        ui.setStatus('stock','Stock: 11 mugs');
      });
    };`);
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const looks = async () => {
      await app.locator('.extension-status button',{hasText:'Stock: 11 mugs'}).waitFor();
      await app.locator('.extension-widget',{hasText:'the red one'}).waitFor();
      assert.equal(await app.locator('.extension-status button',{hasText:'Door'}).count(),0);
      assert.equal(await app.locator('.extension-widget').count(),1);
    };
    await looks();
    if (process.env.SHOTS) await page.screenshot({path:process.env.SHOTS + '/real-lines.png'});
    await reload();
    await chat.answered('There are twelve mugs.');
    await looks();
  },

  async 'a free task of a private project gets a chat with one press, and the next chat goes on'({page,app,chat,model,hc,hcIn}) {
    model.answer('How many mugs?','There are twelve mugs.');
    await chat.open();
    const tree = app.locator('#projects'),tab = app.locator('.tasks-view');
    // The clown of Circus comes from the core a little later and moves the list down, away from the pointer.
    await tree.locator('#clowns').waitFor();
    await tree.getByTitle('New project',{exact:true}).click();
    await tree.locator('#new-name').fill('Garden');
    await page.keyboard.press('Enter');
    // The button shows under the pointer. The focus of the new row can be gone already.
    await tree.locator('.row',{hasText:'Garden'}).first().hover();
    await tree.getByTitle('New chat in Garden',{exact:true}).click();
    // Before that, the field of the chat on the screen would get the text.
    await app.locator('body.home #folder').filter({hasText:/^\s*~\s*$/}).waitFor();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    const number = await untilThere(async () => (await hc('tasks','new','Count the plates','--project','Garden')).number);
    await tree.locator('.row',{hasText:'Garden'}).first().click({button:'right'});
    await page.getByRole('menuitem',{name:/^Private/}).click();
    await page.keyboard.press('Escape');

    await app.locator('#actToggle').click();
    await app.locator('#docNew').getByText('Tasks',{exact:true}).click();
    await tab.getByRole('radio',{name:'All tasks'}).click();
    model.answer('Work on the task ' + number,'I count the plates.');
    const start = async () => {
      await tab.getByText(number + ': Count the plates').waitFor({state:'detached'});
      // The window hears a moment later that the agent left the task, and the menu shows what it knows at the press.
      await tab.locator(`.chat-line:not(:has(.chat-button)) > [data-key="row-${number}"]`).click({button:'right'});
      await app.getByRole('menuitem',{name:'Start work'}).click();
      await app.locator('#paneTitle').filter({hasText:number + ': Count the plates'}).waitFor();
      await chat.answered('I count the plates.');
      await app.locator('#plans .plan-task').filter({hasText:number}).waitFor();
    };
    /** The agent that has the task now: its address and what it reads. */
    const holder = async () => {
      for (const {address,turn} of (await hc('ls')).terminals) {
        // An agent without a turn belongs to an empty chat, and it can end at any moment.
        const task = turn > 0 && (await hcIn(address,'tasks','show')).task;
        if (task?.number === number) return {address,task};
      }
    };
    await start();
    const first = await holder();
    assert.equal(first.task.status,'working');
    await hcIn(first.address,'tasks','edit',number,'--state','Nine plates so far.','--version',String(first.task.version));
    await hcIn(first.address,'tasks','leave');

    await tree.locator('.row.topic',{hasText:'How many mugs?'}).locator('.primary').click();
    await start();
    const second = await holder();
    assert.notEqual(second.address,first.address);
    assert.equal(second.task.state,'Nine plates so far.');
    await hcIn(second.address,'tasks','leave');
    const taken = await hcIn(second.address,'work','--task',number);
    assert.deepEqual([taken.task,taken.whole_task?.state],[number,'Nine plates so far.'],'the agent reads all of its task');
    await hcIn(second.address,'work','done','--verification','I counted them twice');
    assert.equal((await hcIn(second.address,'tasks','show',number)).status,'done');
  },

  async 'a reload of the window during a turn loses nothing'({app,chat,model,reload}) {
    const rest = Promise.withResolvers();
    model.answer('How many mugs?','There are twelve mugs.');
    model.answer('And plates?','I count ',rest.promise,'nine plates.');
    await chat.open();
    await chat.send('How many mugs?');
    await chat.answered('There are twelve mugs.');
    await chat.send('And plates?');
    await chat.answered('I count');
    await app.locator('#input').fill('And spoons?');
    await reload();
    await chat.answered('There are twelve mugs.');
    rest.resolve();
    await chat.answered('I count nine plates.');
    assert.deepEqual(await chat.texts(),['How many mugs?','There are twelve mugs.','And plates?','I count nine plates.']);
    assert.equal(await app.locator('#input').inputValue(),'And spoons?');
  }
};

(async () => {
  const folder = mkdtempSync(path.join(tmpdir(),'microphone-')),sound = path.join(folder,'microphone.wav');
  // The file plays in real time from the press on the button of the conversation. A scenario must be at work before the first
  // phrase: one that came after it marked in the second phrase or after it, on a busy machine (CIR-37).
  writeFileSync(sound,microphone(silence(8),phrase(),silence(3),phrase(),silence(60)));
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required',
    '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',`--use-file-for-fake-audio-capture=${sound}%noloop`]});
  // The release of Circus Core that the app asks for can be from before the clowns in projects. Then the app does not offer them.
  const {VERSION} = await import('../src/real/core.mjs');
  if (Number(VERSION.split('-fork.')[1].split('.')[0]) <= 1384) delete scenarios['the user and an agent make clowns in a project'];
  await playScenarios(browser,scenarios,{name:'real-agents',atOnce:3});
  await browser.close();
  rmSync(folder,{recursive:true});
})().catch(error => {console.error(error);process.exitCode = 1;process.exit()});
