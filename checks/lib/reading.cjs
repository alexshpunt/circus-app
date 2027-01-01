// The Backend sample has an earlier answer followed by a turn with many steps.
async function commentAbove(page,app,{withDraft = false,text = 'Why this order?'} = {}) {
  const chat = app.locator('#chat'),first = chat.locator('.reply .response p').first();
  await chat.hover({position:{x:120,y:25}});
  await page.mouse.wheel(0,-5000);
  await app.locator('#jump').waitFor();
  await first.dblclick({position:{x:14,y:10}});
  const popup = app.locator('.feedback-popup');
  await popup.locator('[data-act=comment]').click();
  const field = popup.locator('textarea');
  await field.fill(text);
  const top = (await first.boundingBox()).y;
  if (withDraft) {
    await field.press('Enter');
    await app.locator('#input').fill('Check the retry too.');
    await app.locator('#input').press('Enter');
  } else await field.press('Control+Enter');
  return {first,top};
}
module.exports = commentAbove;
