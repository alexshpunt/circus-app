// Files opens any file of the project, and its comments go to the agent as those of Changes.
const assert = require('node:assert/strict');
const {openView} = require('./lib/panel.cjs');
const {chromium} = require('./lib/browser.cjs');
const {appOf} = require('./lib/app.cjs');
const {openNative,reloadNative} = require('./lib/native.cjs');

const shots = process.env.SHOTS;

async function main() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true});
  const page = await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});
  const errors = [];
  page.on('pageerror',error => {errors.push(error.message);if (shots) console.log(error.stack)});
  await openNative(page);
  const app = appOf(page), at = selector => app.locator(selector), files = selector => at('#docFiles ' + selector);
  const shot = async name => {if (shots) await page.screenshot({path:`${shots}/files-${name}.png`})};
  const row = name => files('.tree-row').filter({has:page.locator(`bdi:text-is("${name}")`)});
  const popup = files('.review-thread'), count = files('.review-count'), sheetPage = files('.review-page:not([hidden])');
  const openFiles = async () => {
    await at('#chat .bubble').first().waitFor();
    await openView(app,'Files');
    await at('#docFiles').waitFor();
  };
  const openFile = async name => {
    if (!await files('.file-tree').isVisible()) await files('.files-toggle').click();
    if (!await row(name).isVisible()) {
      await files('.file-tree input').fill(name);
      await row(name).click();
      if (await files('.file-tree').isVisible()) await files('.file-tree input').fill('');
    } else await row(name).click();
    assert.equal((await files('.file-path>span').innerText()).trim(),name);
  };
  const comment = async text => {
    await popup.waitFor();
    await popup.locator('[data-act=comment]').click();
    await popup.locator('textarea').fill(text);
    await popup.locator('textarea').press('Enter');
    await popup.waitFor({state:'hidden'});
  };
  const select = async (from,to) => {
    const [a,b] = [await from.boundingBox(),await to.boundingBox()];
    await page.mouse.move(a.x + 1,a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width - 1,b.y + b.height / 2,{steps:6});
    await page.mouse.up();
  };
  const lastNote = () => files('.review-list .jump-note').last().evaluate(button => [button.children[0].textContent,button.children[1].textContent]);

  // Without a file the project fills the panel, with its folders folded.
  await at('#projects').getByTitle('Open Backend',{exact:true}).click();
  await openFiles();
  assert.deepEqual(await files('.tree-row:visible bdi').allInnerTexts(),['assets','docs','public','src/payments','test','package.json','README.md']);
  assert(await files('.files-toggle').isHidden());
  await shot('tree');
  await row('docs').click();
  await row('payments.md').click();
  assert(await files('.file-tree').isHidden(),'A choice closes the floating tree');
  await count.click();

  // Markdown is a text to read, not its source.
  await openFile('README.md');
  assert.equal(await sheetPage.locator('.md h1').innerText(),'Lantern Checkout');
  await shot('markdown');
  await files('.inspect').click();
  await sheetPage.locator('li').nth(1).click();
  await comment('Name the store.');
  assert.deepEqual(await lastNote(),['README.md · How a payment works','The store looks for a payment of this order.']);

  await sheetPage.getByText('the payment notes').click();
  assert.equal((await files('.file-path>span').innerText()).trim(),'payments.md','A link opens the file');

  // Code has the comments of Changes.
  await openFile('gateway.js');
  // The names above the file lead to its folders in the tree.
  assert.deepEqual(await files('.file-path .breadcrumbs button:visible').allInnerTexts(),['api','src','payments']);
  await files('.file-path').getByRole('button',{name:'payments'}).click();
  assert(await files('.tree-row:focus').filter({hasText:'src/payments'}).isVisible());
  assert.equal(await files('.file-path>span').innerText(),'gateway.js','The file stays');
  await files('.files-toggle').click();
  assert(await files('.file-tree').isHidden());
  await sheetPage.locator('.code-row .number').nth(2).click();
  await comment('Why here?');
  assert.match((await lastNote())[0],/^gateway\.js · line 3$/);
  await shot('code');

  // The text of a Word document lies on its page.
  await openFile('provider-agreement.docx');
  assert.equal(await sheetPage.locator('.paper').count(),2);
  await shot('docx');
  await select(sheetPage.locator('.page-part span:text-is("The ")').first(),sheetPage.locator('.page-part span:text-is("again.")'));
  await popup.waitFor();
  await shot('docx-text');
  await comment('For how long?');
  assert.deepEqual(await lastNote(),['provider-agreement.docx · Page 1','The provider charges a card once for each order. A repeated request with the same idempotency key returns the first result and does not charge the card again.']);
  // The transparent words are as wide as the drawn ones.
  const widths = await sheetPage.locator('.page-part').evaluateAll(parts => parts.map(part => {
    const box = part.getBoundingClientRect(), last = part.lastElementChild.getBoundingClientRect();
    return [...part.children].every(run => run.getBoundingClientRect().right <= box.right + 3) && last.width > 0;
  }));
  assert(widths.every(Boolean));

  await openFile('refund-policy.pdf');
  await shot('pdf');
  await files('.inspect').click();
  await sheetPage.locator('.page-part').filter({hasText:'You do not need to ask'}).click();
  await comment('Good.');
  assert.match((await lastNote())[1],/^You do not need to ask\. .* the date\.$/);

  // A slide has figures too.
  await openFile('checkout-review.pptx');
  await files('.inspect').click();
  await sheetPage.locator('.page-figure[aria-label^=Chart]').click();
  await comment('Start at July.');
  assert.deepEqual(await lastNote(),['checkout-review.pptx · Slide 3','Chart: Orders charged twice']);
  await shot('pptx');

  // Cells, one or a range.
  await openFile('payment-fees.xlsx');
  const cell = (x,y) => sheetPage.locator(`.sheet-grid:visible td[data-x="${x}"][data-y="${y}"]`);
  await select(cell(1,4),cell(3,5));
  await popup.waitFor();
  await shot('xlsx');
  await comment('Check these fees.');
  assert.deepEqual(await lastNote(),['payment-fees.xlsx · Fees!B5:D6','1,242 | €51,904.00 | €1,037.16\n1,391 | €58,716.25 | €1,169.78']);
  await files('.sheet-tabs button').last().click();
  assert(await cell(0,1).isVisible());
  await cell(1,1).click();
  await comment('Is it 1.5% now?');
  assert.deepEqual(await lastNote(),['payment-fees.xlsx · Rates!B2','1.40%']);
  await shot('xlsx-rates');

  // A picture has tools for drawing.
  await openFile('checkout.png');
  await files('.picture-bar').waitFor();
  assert(await sheetPage.locator('img,canvas').first().isVisible());
  assert.equal(await files('.review-page:visible').count(),1);
  await shot('picture');
  await openFile('orders.csv');
  assert(await files('.picture-bar').isHidden());

  // A row of the list opens the file and the sheet of its comment.
  await files('.review-list button').filter({hasText:'Fees!B5:D6'}).click();
  await popup.waitFor();
  assert(await cell(3,5).isVisible());
  await page.keyboard.press('Escape');

  // The comments stay after a restart. The draft of the message has them all.
  assert.equal(await count.innerText(),'7');
  await reloadNative(page);
  await at('#projects').waitFor();
  if (!await at('#docFiles').isVisible()) await openFiles();
  assert.equal(await count.innerText(),'7');
  if (!await files('.review-list').isVisible()) await count.click();
  await files('.review-list button').filter({hasText:'Page 1'}).filter({hasText:'agreement'}).click();
  await popup.waitFor();
  await shot('restored');
  await page.keyboard.press('Escape');
  await at('#input').press('Enter');
  const message = at('#chat .u-wrap .bubble').last();
  await message.getByText('Check these fees.').waitFor();
  const sent = await message.innerText();
  for (const place of ['docs/payment-fees.xlsx · Fees!B5:D6','docs/checkout-review.pptx · Slide 3','src/payments/gateway.js · line 3','README.md · How a payment works']) assert(sent.includes(place),place);
  await shot('sent');

  // A wide panel has the tree next to the file, a narrow window fits the bar.
  await at('#expandPanel, [title^="Expand"]').first().click().catch(() => {});
  await shot('wide');
  await page.setViewportSize({width:700,height:700});
  await shot('narrow');
  const overflow = await at('#docFiles').evaluate(element => element.querySelector('.review-bar').scrollWidth - element.clientWidth);
  assert(overflow <= 0,'The bar fits');
  // The documents of the agent stand above the project. A link in the chat opens them here too.
  await page.setViewportSize({width:1600,height:900});
  await at('#projects').getByTitle('Open Website',{exact:true}).click();
  await files('.pricing').first().waitFor();
  await files('.files-toggle').click();
  assert.deepEqual(await files('.tree-row:visible bdi').allInnerTexts(),['Artifacts','Pricing.html','Brief.md','Mobile.png','Switch.mp4','Saving.gif','Welcome.wav','Camera.glb',
    'assets','docs','public','src/payments','test','package.json','README.md']);
  await row('README.md').click();
  assert.equal(await sheetPage.locator('.md h1').innerText(),'Lantern Checkout');
  await at('#chat a[href="#pricing-gif"]').click();
  await files('.film-bar').waitFor();
  assert.equal((await files('.file-path>span').innerText()).trim(),'Saving.gif');
  assert.deepEqual(await at('#paneTabs [role=tab]').allInnerTexts(),['Files']);
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Files opens code, Markdown, pictures, pages and sheets, and their comments reach the agent.');
}
main().catch(error => {console.error(error);process.exit(1)});
