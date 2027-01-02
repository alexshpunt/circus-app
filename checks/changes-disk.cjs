// Changes of a real chat: Git tells them from a real repository, the view follows them, and the comments go along.
const assert = require('node:assert/strict');
const {chmodSync,mkdtempSync,renameSync,rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {basename,join} = require('node:path');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {reloadNative} = require('./lib/native.cjs');
const {openWithDisks,openChat} = require('./lib/disk-app.cjs');

const shots = process.env.SHOTS;
const linesOf = (count,word = 'line') => Array.from({length:count},(_,index) => word + (index + 1) + ';\n').join('');
const PAY = linesOf(120);

async function main() {
  const {createGitFolder,look,read} = await import('./lib/git-folder.mjs');
  const own = createGitFolder({'src/pay.js':PAY,'src/old-name.js':linesOf(12,'same'),'gone.js':'last words;\n','run.sh':'echo\n','logo.png':Buffer.from([1,0,2]),'long.txt':'start\n','keep.js':'kept;\n'});
  const other = createGitFolder({'far.js':'far;\n'}),clean = createGitFolder({'a.js':'a;\n'}),plain = mkdtempSync(join(tmpdir(),'circus-plain-'));
  let problem;
  own.answers = own.changes;
  // Every folder of a machine, with what the host answers for it.
  const diskOf = changes => ({answer({action,...request}) {
    if (action === 'changes') {
      if (problem) throw new Error(problem);
      return changes(request);
    }
    if (action === 'names') return {names:[],cut:false};
    if (action === 'read') return read(request);
    const found = ['look','find'].includes(action) ? look({folder:request.folder,path:request.path ?? request.name}) : null;
    return action === 'find' && found ? {...found,project:request.folder} : found;
  }});
  own.write('src/pay.js',PAY.replace('line60;','changed60;').replace('line61;\n','').replace('line100;','changed100;'));
  own.write('src/new.js','one;\ntwo;\n');
  renameSync(join(own.folder,'src/old-name.js'),join(own.folder,'src/new-name.js'));
  rmSync(join(own.folder,'gone.js'));
  chmodSync(join(own.folder,'run.sh'),0o755);
  own.write('logo.png',Buffer.from([1,0,3,4]));
  own.write('new-logo.png',Buffer.from([1,0,3,4]));
  own.write('empty.txt','');
  own.write('long.txt',linesOf(4000));
  own.write('huge.txt',linesOf(30_000));
  other.write('far.js','from far away;\n');

  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'}),errors = [];
  page.setDefaultTimeout(10_000);
  page.on('pageerror',error => errors.push(error.stack));
  await openWithDisks(page,{disks:{'':diskOf(request => own.answers(request)),far:diskOf(other.changes)},reply:'Done.',talks:{work:[{from_user:true,text:'Change it'},{from_user:false,text:'Done.'}]}});
  const app = appOf(page),changes = selector => app.locator('#docChanges ' + selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/changes-disk-${name}.png`})};
  const file = name => changes('.changed-file').filter({has:page.locator(`strong:text-is("${name}")`)});
  const line = (name,text) => file(name).locator('.code-row').filter({hasText:text});
  const row = name => changes('.tree-row').filter({has:page.locator(`bdi:text-is("${name}")`)});
  const popup = changes('.review-thread'),count = changes('.review-count'),gone = changes('.gone-text'),empty = changes('.no-changes');
  const comment = async (target,text) => {
    await target.locator('.number').last().click();
    await popup.waitFor();
    if (!await popup.locator('textarea').isVisible()) await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  };
  const open = async (title,folder,machine) => {
    await openChat(page,{title,session:title === 'Work' ? 'work' : title.toLowerCase(),folder,machine});
    await openView(app,'Changes');
  };

  // All kinds of files, each with its sign.
  await open('Work',own.folder);
  await file('pay.js').waitFor();
  await changes('.files-toggle').click();
  const signOf = name => row(name).locator('.file-sign').getAttribute('aria-label');
  assert.deepEqual(await Promise.all(['new.js','gone.js','new-name.js','empty.txt'].map(signOf)),['New','Deleted','Renamed','New']);
  await shot('tree');
  await page.keyboard.press('Escape');
  assert.equal(await file('keep.js').count(),0);
  assert.equal(await line('pay.js','changed60;').count(),1);
  assert.equal(await line('gone.js','last words;').count(),1);
  const noteOf = name => file(name).locator('.file-note').innerText();
  assert.match(await noteOf('logo.png'),/^This is a binary file\./);
  assert.match(await noteOf('new-logo.png'),/^This is a binary file of 4 bytes\./);
  assert.equal(await noteOf('new-name.js'),'Only the name of the file changed.');
  assert.equal(await noteOf('run.sh'),'Only the permissions of the file changed.');
  assert.equal(await noteOf('empty.txt'),'The file is empty.');
  assert.equal(await noteOf('huge.txt'),'This change is too long to show here.');
  assert.match(await file('huge.txt').locator('summary').innerText(),/\+30[,. ]?000/);
  await file('logo.png').scrollIntoViewIfNeeded();
  await shot('kinds');
  // A long diff waits for the user, and the keyboard reaches its button.
  const more = file('long.txt').getByRole('button',{name:'Show the lines'});
  await more.focus();
  await page.keyboard.press('Enter');
  await line('long.txt','line3999;').waitFor();

  // The agent writes on. What the user reads stays at its place, and the unfolded lines stay open.
  const gap = file('pay.js').locator('.code-gap').first();
  await gap.locator('summary').click();
  await line('pay.js','changed100;').scrollIntoViewIfNeeded();
  const topOf = target => target.evaluate(element => element.getBoundingClientRect().top),before = await topOf(line('pay.js','changed100;'));
  own.write('src/pay.js','first;\nsecond;\n' + PAY.replace('line60;','changed60;').replace('line61;\n','').replace('line100;','changed100;'));
  own.write('another.js','just came;\n');
  await line('another.js','just came;').waitFor();
  await line('pay.js','second;').waitFor({state:'attached'});
  assert.ok(Math.abs(await topOf(line('pay.js','changed100;')) - before) < 2,'The lines jump');
  assert.ok(await file('pay.js').locator('.code-gap[open]').count() > 0,'The unfolded lines close');

  // One comment follows its line, one loses it.
  await comment(line('pay.js','changed60;'),'Why sixty?');
  await comment(line('pay.js','changed100;'),'Why a hundred?');
  await comment(line('new.js','two;'),'Why two?');
  assert.equal(await count.innerText(),'3');
  await shot('comments');
  own.write('src/pay.js','zero;\nfirst;\nsecond;\n' + PAY.replace('line60;','changed60;').replace('line61;\n','').replace('line100;\n',''));
  await line('pay.js','zero;').waitFor({state:'attached'});
  assert.equal(await line('pay.js','changed100;').count(),0);
  assert.match(await file('pay.js').locator('.code-row.review-target').allInnerTexts().then(texts => texts.join()),/^\s*63[\s+]+changed60;\s*$/);
  const note = text => changes('.review-list .jump-note').filter({hasText:text});
  const showLost = async () => {
    if (!await changes('.review-list').isVisible()) await count.click();
    await note('changed100;').click();
    await popup.waitFor();
    assert.equal((await gone.innerText()).replace(/^\+/,''),'changed100;');
  };
  await showLost();
  await shot('lost');
  await page.keyboard.press('Escape');

  // While the user writes, nothing moves below the comment.
  await line('new.js','one;').locator('.number').last().click();
  await popup.locator('[data-act=comment]').click();
  await popup.locator('textarea').fill('Half a thou');
  own.write('src/new.js','one;\ntwo;\nthree;\n');
  await page.waitForTimeout(5000);
  assert.equal(await popup.locator('textarea').inputValue(),'Half a thou');
  assert.equal(await line('new.js','three;').count(),0);
  await popup.locator('textarea').press('Enter');
  await line('new.js','three;').waitFor();
  assert.equal(await count.innerText(),'4');

  // The comments outlive a restart. Then they go to the agent with the file and the line of now.
  await reloadNative(page);
  await openView(app,'Changes');
  await line('pay.js','changed60;').waitFor();
  assert.equal(await count.innerText(),'4');
  assert.match(await file('pay.js').locator('.code-row.review-target').innerText(),/changed60;/);
  await showLost();
  await page.keyboard.press('Escape');
  await app.locator('#input').press('Enter');
  await page.waitForFunction(() => window.prompts.length === 1);
  const [prompt] = await page.evaluate(() => window.prompts);
  if (shots) console.log(prompt);
  assert.match(prompt,/src\/pay\.js[^\n]*63/);
  assert.match(prompt,/changed60;[^]*Why sixty\?/);
  assert.match(prompt,/src\/new\.js[^\n]*2/);
  assert.match(prompt,/Why two\?/);
  assert.match(prompt,/Why a hundred\?/);

  // A failure keeps the files, and the next look goes on.
  problem = 'The machine is away';
  own.write('late.js','late;\n');
  await page.waitForTimeout(3000);
  assert.ok(await file('pay.js').count());
  problem = '';
  await line('late.js','late;').waitFor();
  await page.setViewportSize({width:760,height:800});
  await shot('narrow');
  await page.setViewportSize({width:1600,height:900});

  // The chat works in a worktree of its own, and the bar names it. Its end brings the folder of the chat back.
  let worktree = clean.folder;
  own.answers = request => worktree ? clean.changes({...request,folder:worktree}).then(found => ({...found,worktree})) : own.changes(request);
  await empty.getByText(`The folder ${basename(worktree)} has no uncommitted changes.`).waitFor();
  clean.write('fix.js','fixed;\n');
  await line('fix.js','fixed;').waitFor();
  assert.equal(await changes('.files-count').innerText(),`1 file in ${basename(worktree)}`);
  await shot('worktree');
  worktree = '';
  await line('late.js','late;').waitFor();
  assert.equal(await file('fix.js').count(),0);
  rmSync(join(clean.folder,'fix.js'));

  // Another machine, and the folders without changes.
  await open('Far',other.folder,'far');
  await line('far.js','from far away;').waitFor();
  assert.equal(await file('pay.js').count(),0);
  await open('Clean',clean.folder);
  await empty.getByText('This folder has no uncommitted changes.').waitFor();
  await shot('no-changes');
  clean.write('a.js','b;\n');
  await line('a.js','b;').waitFor();
  clean.commit();
  await empty.getByText('This folder has no uncommitted changes.').waitFor();
  await open('Plain',plain);
  await empty.getByText('This folder is not in a Git repository').waitFor();
  assert.equal((await changes('.files-count').innerText()).trim(),'Changes');
  await shot('no-git');
  problem = 'The machine is away';
  await open('Broken',clean.folder);
  await empty.getByText('The machine is away').waitFor();
  await shot('failure');
  problem = '';
  await empty.getByText('This folder has no uncommitted changes.').waitFor();

  assert.deepEqual(errors,[]);
  await browser.close();
  for (const {remove} of [own,other,clean]) remove();
  rmSync(plain,{recursive:true});
  console.log('Changes disk: Git tells all kinds of files on each machine, the view and the comments follow them');
}
main().catch(error => {
  console.error(error);
  process.exit(1);
});
