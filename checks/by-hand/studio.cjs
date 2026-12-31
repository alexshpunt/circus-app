// Creative Studio in the real Circus: its watcher, Circus Core that downloads the studio, Pi with a model that has fixed
// answers, and real viewers. The works are the samples of the studio. Neither CI nor run.mjs runs it, see "Creative Studio" in docs/extensions.md.
const assert = require('node:assert/strict');
const path = require('node:path');
const {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {chromium} = require('../lib/browser.cjs');
const {startApp} = require('../lib/real-app.cjs');

const SERVERS = path.join(__dirname,'../../src/built-in/creative-studio/server/'),WORKS = mkdtempSync(path.join(tmpdir(),'studio-works-')),project = kind => path.join(WORKS,kind);
process.once('exit',() => rmSync(WORKS,{recursive:true,force:true}));
const CHAT_WIDTH = 420;
const DOWNLOAD_MS = 120000;
/** The build machine draws without a graphics card. */
const DRAW_MS = 90000;
/** An empty viewer has only its background there. */
const LEAST_SHARE = .005;

const pause = ms => new Promise(done => setTimeout(done,ms));

/** The programs of this Circus that run now: [{script, words, env}]. */
function processesOf(home) {
  return readdirSync('/proc').filter(name => /^\d+$/.test(name)).flatMap(pid => {
    try {
      const [cmdline,environ] = ['cmdline','environ'].map(name => readFileSync(`/proc/${pid}/${name}`,'utf8').split('\0'));
      return environ.includes('HOME=' + home) ? [{script:cmdline[1] ?? '',words:cmdline.slice(2),env:environ}] : [];
    } catch {
      // It ended meanwhile.
      return [];
    }
  });
}
/** Returns the folder of the studio when the agent host has downloaded it. It does so without a project or a chat. */
async function findStudio(home) {
  const folder = path.join(home,'state/herdr-core/check/agents/packages/creative-studio/studio/current');
  for (const end = Date.now() + DOWNLOAD_MS; Date.now() < end; await pause(250)) if (existsSync(folder)) return folder;
  throw new Error('Circus did not get the studio');
}

let circus;
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:[
    // Chrome on Linux draws on the processor: with less than these flags a viewer stays empty without an error.
    '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--use-angle=vulkan',
    // A viewer draws less for a program than for a person.
    '--disable-blink-features=AutomationControlled',
    // WebView2 lets the page of the app reach this computer, and this browser asks first.
    '--disable-features=LocalNetworkAccessChecks']});
  circus = await startApp(browser);
  const {page,app,model,chat} = circus,eye = await browser.newPage();
  page.setDefaultTimeout(12000);
  const VIEWERS = path.join(await findStudio(circus.home),'viewers');
  for (const kind of ['anim','3d','2d','sound','motion']) cpSync(path.join(VIEWERS,kind,'tests/project'),project(kind),{recursive:true});
  mkdirSync(project('game'));
  const programs = () => processesOf(circus.home).flatMap(({script,words}) => script.startsWith(SERVERS) ? [[script.slice(SERVERS.length),...words].join(' ').trim()] :
    script.startsWith(VIEWERS) ? ['a viewer'] : []);
  const viewers = () => programs().filter(name => name.startsWith('viewer.mjs')).length;

  let count = 0;
  const failures = [];
  const shot = name => process.env.SHOTS && page.screenshot({path:`${process.env.SHOTS}/${String(++count).padStart(2,'0')}-${name}.png`});
  // The steps after a failed one still show the interface.
  async function step(name, run) {
    try {
      await run();
      console.log('ok  ',name);
    } catch (error) {
      failures.push(name);
      console.error('FAIL',name,error);
      await shot('failed-' + name.replaceAll(' ','-'));
      if (name === 'page') throw error;
      await page.keyboard.press('Escape');
    }
  }
  page.on('console',message => message.type() === 'error' && console.log('page:',message.text().slice(0,300),message.location().url.slice(0,200)));
  page.on('pageerror',error => console.log('page:',error.stack.slice(0,600)));

  const rows = page.locator('#sections'),row = name => rows.getByRole('button',{name,exact:true});
  const filter = page.getByPlaceholder('Filter assets…'),views = app.locator('.studio-view').filter({visible:true});
  // The side panel can show a file beside the page.
  const onPage = app.locator('.studio-page .studio-view').filter({visible:true});
  const middle = async (locator, x = .5, y = .5) => {
    const box = await locator.boundingBox();
    return [box.x + box.width * x,box.y + box.height * y];
  };
  const drag = async (from, to) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to,{steps:8});
  };
  const find = async name => {
    await filter.fill(name);
    await row(name).first().click();
    await filter.fill('');
  };
  /** The share of the middle of a frame that does not have its most common color. */
  const drawnShare = async frame => eye.evaluate(async data => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()),{width,height} = image;
    const brush = new OffscreenCanvas(width,height).getContext('2d'),count = new Map();
    brush.drawImage(image,0,0);
    const pixels = new Uint32Array(brush.getImageData(width / 4 | 0,height / 4 | 0,width / 2 | 0,height / 2 | 0).data.buffer);
    for (const pixel of pixels) count.set(pixel & 0xf8f8f8,(count.get(pixel & 0xf8f8f8) ?? 0) + 1);
    return 1 - Math.max(...count.values()) / pixels.length;
  },(await frame.screenshot()).toString('base64'));
  const drawn = async view => {
    const frame = view.locator('iframe');
    await frame.contentFrame().locator('canvas, #stage > svg').first().waitFor();
    let share = 0;
    for (const end = Date.now() + DRAW_MS; Date.now() < end && share < LEAST_SHARE; await pause(500)) share = await drawnShare(frame);
    assert.ok(share >= LEAST_SHARE,'the viewer draws nothing');
    assert.equal(await view.locator('.card-empty').count(),0,'the view shows a fault');
  };
  const menu = async name => {
    await app.locator('#chatOptions').click();
    if (name) await app.getByText(name).click();
  };
  const popup = app.locator('.review-thread:visible');
  const comment = async (view, text) => {
    const at = await middle(view,.5,.45);
    await page.mouse.click(...at);
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await shot('comment');
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  };
  const asked = async (text, pictures = 1) => {
    for (let i = 0; i < 40 && !model.asked.some(message => message.includes(text)); i++) await page.waitForTimeout(250);
    const message = model.asked.find(message => message.includes(text));
    assert.ok(message,'the agent did not get: ' + text);
    assert.equal(message.split('[picture]').length - 1,pictures,'wrong count of pictures with: ' + text);
    console.log('asked:',JSON.stringify(message));
    return message;
  };
  const goBack = async () => {
    await page.getByRole('button',{name:'Back',exact:true}).click();
    await rows.waitFor({state:'hidden'});
  };

  await step('chat',async () => {
    model.answer('Make a walk','I changed animations/hop.js. See [the walk](animations/steps/slip.js).');
    await page.waitForFunction(() => runner.agents?.on().agents().length);
    await page.evaluate(([title,folder]) => runner.openStored(document.querySelector('iframe').contentWindow,{title,state:{harness:'pi',folder}}),['Walk',project('anim')]);
    await app.locator('#input:visible').waitFor();
    await chat.send('Make a walk');
    await chat.answered('I changed');
  });
  await step('projects',async () => {
    // As the dialog for a new project adds them.
    await page.evaluate(projects => {
      const state = captureSession();
      state.projects.root.children.push(...projects.map(([name,path], at) => ({type:'group',id:'n9' + at,name,path,expanded:true,children:[]})));
      window.captureSession = () => state;
    },[['Animations','anim'],['Models','3d'],['Pictures','2d'],['Sounds','sound'],['Game','game'],['Motion','motion']].map(([name,kind]) => [name,project(kind)]));
    await circus.reload();
    await page.getByText('Models',{exact:true}).first().waitFor();
    await shot('projects');
  });
  await step('page',async () => {
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    await rows.getByText('Models').first().waitFor();
    await shot('page');
  });
  await step('viewer that fails',async () => {
    assert.equal(viewers(),0,'a viewer runs before the user opens a file');
    const server = path.join(VIEWERS,'sound/server.mjs'),source = readFileSync(server);
    writeFileSync(server,"console.error('No sounds here');process.exit(1);");
    try {
      await find('bell');
      await app.locator('.studio-stage .card-empty',{hasText:'No sounds here'}).waitFor();
      await shot('viewer-failed');
    } finally { writeFileSync(server,source); }
    await app.locator('.tab-panes .dismiss').first().click();
    for (let i = 0; i < 40 && viewers(); i++) await page.waitForTimeout(500);
    assert.equal(viewers(),0,'a viewer runs after its tab closed');
  });
  await step('kinds',async () => {
    for (const name of ['stool','hut','bell','hop']) {
      await find(name);
      await drawn(views.first());
      await shot(name);
    }
    assert.equal(viewers(),4);
    // A viewer with a fault of its own shows it.
    await page.waitForTimeout(6000);
    assert.equal(await app.locator('.studio-stage .card-empty').count(),0,'Circus complains about a viewer that answers');
  });
  await step('split',async () => {
    const box = await app.locator('.tab-panes').boundingBox();
    await filter.fill('slip');
    await drag(await middle(row('slip').first()),[box.x + box.width - 40,box.y + box.height / 2]);
    await shot('drag');
    await page.mouse.up();
    await filter.fill('');
    assert.equal(await views.count(),2);
    await drawn(views.last());
    await shot('split');
  });
  await step('draft',async () => {
    await comment(views.last(),'Lift the knee');
    await app.getByRole('button',{name:'Send 1 comment'}).waitFor();
    await shot('draft');
  });
  // The chat that gets the comments can open only now.
  const refuse = isOn => page.evaluate(isOn => {
    const each = run => {for (const {contentWindow:{demo}} of document.querySelectorAll('iframe')) if (demo) run(demo)};
    if (isOn) window.refusing = setInterval(() => each(demo => {
      demo.realWrite ??= demo.write;
      demo.write = () => Promise.reject(new Error('The agent is not there.'));
    }),10);
    else {
      clearInterval(window.refusing);
      each(demo => {if (demo.realWrite) demo.write = demo.realWrite});
    }
  },isOn);
  await step('not sent',async () => {
    await refuse(true);
    await app.getByRole('button',{name:'Send 1 comment'}).click();
    await app.getByRole('button',{name:'Not sent. Try again'}).waitFor();
    await shot('not-sent');
    await refuse(false);
  });
  await step('send',async () => {
    model.answer('Lift the knee','The knee is higher.');
    await app.getByRole('button',{name:'Not sent. Try again'}).click();
    await app.getByRole('button',{name:/^Sent to/}).waitFor();
    await shot('sent');
    await asked('Lift the knee');
  });
  await step('work in a chat',async () => {
    await comment(views.last(),'Slower');
    await app.getByRole('button',{name:'Work in a chat'}).click();
    await shot('chats');
    await app.locator('.pop.show').getByText('Make a walk').click();
    await drawn(views.first());
    await shot('mode');
    const {width} = await app.locator('#chat').boundingBox();
    assert.ok(Math.abs(width - CHAT_WIDTH) < 3,`the chat is ${width} px wide`);
    assert.equal(await rows.getByText('Models').count(),0,'the mode shows another project');
    assert.equal(await views.first().locator('.picture-pin:not(.sent)').count(),1,'the comment did not come along');
  });
  await step('menu of the chat',async () => {
    await menu();
    await shot('menu');
    await app.getByText('Open File in Creative Studio…').click();
    await page.waitForTimeout(500);
    assert.ok(await filter.evaluate(field => field.getRootNode().activeElement === field),'the filter has no cursor');
    // Only Back and the menu end the mode.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    assert.ok(await rows.isVisible(),'Esc ended the mode');
  });
  let restarted;
  await step('restart',async () => {
    await circus.reload();
    restarted = Date.now();
    await rows.getByText('hop').first().waitFor({state:'attached'});
    await drawn(views.first());
    assert.equal(await views.first().locator('.picture-pin:not(.sent)').count(),1,'the comment did not come back');
    await shot('restart');
  });
  await step('go to a comment',async () => {
    // From the message, also when its file has no tab.
    await app.locator('.pane-tab',{hasText:'slip'}).locator('.dismiss').click();
    await views.first().waitFor({state:'hidden'});
    await app.locator('.annotations [data-click=toggle]').click();
    await app.locator('.annotations .jump-note').first().click();
    await popup.waitFor();
    await shot('go-to-comment');
    await page.keyboard.press('Escape');
    await app.locator('.annotations [data-click=toggle]').click();
  });
  await step('comment in the mode',async () => {
    model.answer('Slower','It is slower now.');
    await comment(views.first(),'Higher');
    await shot('message');
    await app.locator('#input').fill('And this');
    await app.locator('#input').press('Enter');
    await asked('Higher',2);
    await asked('Slower',2);
    await chat.answered('It is slower now.');
    assert.equal(await views.first().locator('.picture-pin:not(.sent)').count(),0,'a sent comment looks as if it waits');
    await shot('answered');
  });
  await step('leave',async () => {
    await menu('Leave Creative Studio');
    await rows.waitFor({state:'hidden'});
    await page.waitForTimeout(500);
    await shot('left');
  });
  await step('menu of a chat in the sidebar',async () => {
    await page.locator('.row[data-id]').filter({hasText:'Make a walk'}).first().click({button:'right'});
    await shot('sidebar-menu');
    await page.getByRole('menuitem',{name:'Work in Creative Studio'}).click();
    await drawn(views.first());
    await goBack();
  });
  await step('menu of a link',async () => {
    await app.locator('#chat .reply').getByText('the walk').first().click({button:'right'});
    await shot('link-menu');
    await app.getByText('Open in Creative Studio').click();
    await drawn(views.first());
    await shot('from-link');
    await goBack();
  });
  await step('file',async () => {
    await app.locator('#chat .reply').getByText('the walk').first().click();
    await drawn(app.locator('#docFiles .studio-view'));
    await comment(app.locator('#docFiles .studio-view'),'Longer steps');
    await app.locator('#docFiles .review-count',{hasText:'1'}).waitFor();
    await shot('file');
  });
  await step('new chat in a project',async () => {
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    await find('stool');
    await app.getByRole('button',{name:'Work in a chat'}).click();
    await shot('new-chat-menu');
    await app.locator('.pop.show').getByText('New chat in Models').click();
    await app.getByText('What are we working on?').waitFor();
    await drawn(views.first());
    await shot('new-chat');
  });
  await step('several chats',async () => {
    model.answer('Make a run','It runs.');
    await goBack();
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    await find('hop');
    await app.getByRole('button',{name:'Work in a chat'}).click();
    await app.locator('.pop.show').getByText('New chat in Animations').click();
    await app.getByText('What are we working on?').waitFor();
    await chat.send('Make a run');
    await chat.answered('It runs.');
    await goBack();
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    // The panel of the new chat shows the other file, and a comment there belongs to this chat.
    await find('wave');
    await drawn(onPage);
    await comment(onPage,'Breathe slower');
    // A comment stays when its tab closes.
    await app.locator('.tab-panes .tab',{hasText:'wave'}).locator('.dismiss').click();
    await find('wave');
    await drawn(onPage);
    assert.equal(await onPage.locator('.picture-pin').count(),1,'the comment went away with its tab');
    await app.getByRole('button',{name:'Send 1 comment'}).click();
    await shot('which-chat');
    model.answer('Breathe slower','It breathes slower.');
    await app.locator('.pop.show').getByText('Make a run').click();
    await app.getByRole('button',{name:'Sent to Make a run'}).waitFor();
    await asked('Breathe slower');
  });
  await step('agent host ends during a send',async () => {
    model.answer('Raise the head','The head is up.');
    await comment(onPage,'Raise the head');
    circus.killHost();
    await app.getByRole('button',{name:'Send 1 comment'}).click();
    await app.locator('.pop.show').getByText('Make a run').click();
    const sent = app.getByRole('button',{name:/^Sent to/}),again = app.getByRole('button',{name:'Not sent. Try again'});
    for (let i = 0; i < 5; i++) {
      await sent.or(again).waitFor({timeout:40000});
      await shot('host-ended');
      if (await sent.isVisible()) break;
      console.log('not sent, once more');
      await page.waitForTimeout(3000);
      await again.click();
      await app.locator('.pop.show').getByText('Make a run').click();
    }
    await asked('Raise the head');
    await sent.click();
    await chat.answered('The head is up.');
    assert.equal(await app.locator('#chat .bubble',{hasText:'Raise the head'}).count(),1,'the message is there twice');
  });
  await step('side panel',async () => {
    if (await rows.isVisible()) await goBack();
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    if (!await app.locator('#paneTabs').isVisible()) await app.locator('#actToggle').click();
    await shot('beside');
    const box = await app.locator('#paneTabs').boundingBox();
    await filter.fill('bow');
    await drag(await middle(row('bow').first()),[box.x + box.width / 2,box.y + 20]);
    await shot('drag-to-panel');
    await page.mouse.up();
    await filter.fill('');
    await drawn(app.locator('.studio-tab .studio-view:visible').filter({has:page.locator('iframe[title=bow]')}));
    await shot('in-panel');
    await goBack();
  });
  await step('SVG animation',async () => {
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    await find('flight');
    await app.getByRole('button',{name:'Work in a chat'}).click();
    await app.locator('.pop.show').getByText('New chat in Motion').click();
    await app.getByText('What are we working on?').waitFor();
    // Start the chat with a request. A comment alone can go to an active chat.
    model.answer('Show the flight','Here is the flight.');
    await chat.send('Show the flight');
    await chat.answered('Here is the flight.');
    const flight = views.filter({has:page.locator('iframe[title=flight]')});
    await drawn(flight);
    const frame = flight.locator('iframe').contentFrame(),time = frame.locator('#time'),plane = frame.locator('#plane');
    await time.press('Home');
    await frame.locator('#play').click();
    await frame.locator('#clock').filter({hasNotText:'0.00 /'}).waitFor();
    await time.press('Space');
    await time.press('Home');
    await time.press('ArrowRight');
    const pose = await plane.getAttribute('transform');
    await time.press('ArrowLeft');
    assert.notEqual(await plane.getAttribute('transform'),pose);
    await time.press('ArrowRight');
    assert.equal(await plane.getAttribute('transform'),pose);
    await shot('flight');
    model.answer('Move the plane','The plane moved.');
    await comment(flight,'Move the plane');
    await frame.locator('#marks button').waitFor();
    await time.press('End');
    await flight.locator('.picture-pin').waitFor({state:'hidden'});
    await frame.locator('#marks button').click();
    await flight.locator('.picture-pin').waitFor();
    await app.locator('#input').press('Enter');
    assert.match(await asked('Move the plane'),/0\.017 s, x \d+, y \d+ in the 760 × 278 animation/);
    await chat.answered('The plane moved.');
    await goBack();
  });
  await step('projects in subfolders',async () => {
    for (const [folder,name] of [['parts/deep/audio','coin'],['other','gong']]) {
      const home = path.join(project('game'),folder);
      cpSync(path.join(VIEWERS,'sound/tests/project'),home,{recursive:true});
      renameSync(path.join(home,'sounds/effects/bell.js'),path.join(home,`sounds/effects/${name}.js`));
    }
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    await rows.getByText('Game/parts/deep/audio').waitFor({timeout:60000});
    const coin = app.locator('.studio-view:visible').filter({has:page.locator('iframe[title=coin]')});
    await find('coin');
    await drawn(coin);
    await shot('subfolder');
    // No chat is in the project, so the project of the sidebar around it gets the new one.
    await app.getByRole('button',{name:'Work in a chat'}).click();
    await app.locator('.pop.show').getByText('New chat in Game').click();
    await app.getByText('What are we working on?').waitFor();
    model.answer('Make it brighter','It is brighter.');
    await chat.send('Make it brighter');
    await chat.answered('It is brighter.');
    await drawn(coin);
    // The folder of this chat has two projects.
    await circus.reload();
    restarted = Date.now();
    await rows.getByText('coin').first().waitFor({state:'attached',timeout:60000});
    await drawn(coin);
    assert.equal(await rows.getByText('gong').count(),0,'the chat came back with another project');
    await shot('subfolder-restart');
    await goBack();
    await page.getByRole('button',{name:'Creative Studio'}).first().click();
    await find('gong');
    await app.getByRole('button',{name:'Work in a chat'}).click();
    await app.locator('.pop.show').getByText('Make it brighter').waitFor();
    await shot('subfolder-chats');
    await page.keyboard.press('Escape');
    await goBack();
  });
  await step('off',async () => {
    // The window from before the restart said nothing, so Circus keeps its servers for five minutes.
    await page.waitForTimeout(Math.max(0,restarted + 315000 - Date.now()));
    assert.ok(viewers() > 0,'no viewer runs for the open files');
    await page.keyboard.press('Control+,');
    await rows.getByRole('button',{name:'Extensions'}).click();
    await app.locator('[data-extension=creative-studio]').uncheck();
    await page.getByRole('button',{name:'Creative Studio'}).waitFor({state:'detached'});
    await shot('off');
    await goBack();
    await shot('after-off');
    assert.equal(await app.locator('.studio-view').count(),0);
    // A program waits some seconds for the next user.
    for (let i = 0; i < 40 && programs().length; i++) await page.waitForTimeout(500);
    assert.deepEqual(programs(),[],'a program still runs');
  });
  if (failures.length) throw new Error('Failed: ' + failures.join(', '));
  console.log('PASS Creative Studio in Circus');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await circus?.close();
  process.exit();
});
