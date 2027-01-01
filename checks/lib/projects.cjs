// The row of a project by its name. Its title is the path of its folder or the name.
const projectRow = (tree,name) => tree.locator('.row.group .primary')
  .filter({has:tree.page().locator('.name').getByText(name,{exact:true})});

/** Picks from the menu of the right button on a chat or a project in the sidebar. */
async function chooseIn(row, name) {
  await row.click({button:'right'});
  await row.page().locator('.shell .sidebar-menu.show').getByRole('menuitem',{name,exact:true}).click();
}

// Sample the flat part of the actual cards, away from text, edges and controls.
async function checkNestedColors(tree) {
  const page = tree.page();
  const look = require('node:fs').readFileSync(require.resolve('../../src/themes/look.js'),'utf8');
  await page.addScriptTag({content:'{const module = {};'+look+';window.paintSample = paint;}'});
  const website = tree.locator('.row.topic').filter({hasText:'Website'}).first();
  await website.waitFor();
  const group = name => tree.locator('.row.group').filter({has:page.getByText(name,{exact:true})});
  const rows = [group('Product launch'),group('Development'),website];
  const samples = async () => {
    const points = [];
    for (const row of rows) {
      const {x,y,width,height} = await row.boundingBox();
      points.push([Math.floor(x+width-12),Math.floor(y+height/2)]);
    }
    const png = await page.screenshot();
    return page.evaluate(async ({png,points}) => {
      const image = new Image();
      image.src = 'data:image/png;base64,'+png;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      return points.map(([x,y]) => [...ctx.getImageData(x,y,1,1).data].slice(0,3));
    },{png:png.toString('base64'),points});
  };
  const assert = require('node:assert/strict');
  for (const palette of ['Mist','Paper','Sage']) {
    await page.locator('.shell').evaluate((shell,palette) => window.paintSample(shell,
      {style:'Circus',mode:'Dark',palette,accent:'Auto'}),palette);
    const colors = await samples();
    for (const [level,child] of colors.entries()) {
      if (!level) continue;
      const parent = colors[level-1];
      assert.ok(child.every((channel,i) => channel > parent[i]),palette+': '+JSON.stringify(colors));
      assert.ok(child[2] > child[1],palette+' lost the violet tint: '+child);
    }
  }
  // A deep tree must pass down a computed color, not an ever larger CSS expression.
  assert.ok(await website.evaluate(el => CSS.supports('color',getComputedStyle(el).getPropertyValue('--card-parent'))
    && !getComputedStyle(el).getPropertyValue('--card-parent').includes('color-mix')));
  const project = rows[0].locator('..');
  const violet = await samples();
  await project.evaluate(el => el.style.setProperty('--local-tint','#ff5500'));
  const orange = await samples();
  assert.ok(orange[2][0] > violet[2][0] && orange[2][2] < violet[2][2],
    'A custom project color must reach a neutral chat inside a neutral folder');
  await page.locator('.shell').evaluate(shell => window.paintSample(shell,
    {style:'Minimal',mode:'Dark',palette:'Sage',accent:'Auto'}));
  const flat = await samples();
  assert.deepEqual(flat,[flat[0],flat[0],flat[0]],'Minimal uses branches instead of tinted cards');
  const branch = await website.evaluate(row => {
    const curve = getComputedStyle(row.parentElement,'::before');
    return [curve.borderLeftWidth,curve.borderBottomWidth,curve.borderBottomLeftRadius];
  });
  assert.deepEqual(branch,['1px','1px','8px']);
  const names = await tree.locator('#list .row:is(.s-needs,.s-failed):not(.current)').evaluateAll(rows =>
    rows.map(row => ({
      state:row.matches('.s-needs') ? 'call' : 'error',
      color:getComputedStyle(row.querySelector('.name')).color,
      light:getComputedStyle(row.querySelector('.light')).backgroundColor
    })));
  assert.equal(new Set(names.map(item => item.state)).size,2);
  assert.equal(new Set(names.map(item => item.color)).size,2);
  for (const item of names) assert.equal(item.light,'rgba(0, 0, 0, 0)');
  await page.reload();
  await tree.waitFor();
}

module.exports = {projectRow,chooseIn,checkNestedColors};
