// Draws the sample documents with the viewers that the product would use and saves their pages for the prototype:
// a picture, the text with its place, and the figures. The prototype does not carry the viewers, about 3 MB each.
// Usage: node pages.mjs FOLDER FONTS
//   FOLDER has the files of documents.py and node_modules with @silurus/ooxml, pdfjs-dist and playwright-core.
//   FONTS has segoeui.ttf, segoeuib.ttf and segoeuii.ttf.
import {createRequire} from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const [folder,fonts] = process.argv.slice(2).map(name => path.resolve(name));
const {chromium} = createRequire(path.join(folder,'package.json'))('playwright-core');
const WIDTH = 1400;

const policy = `<!doctype html><style>
  @page {size:A4;margin:22mm 24mm} body {font:10.5pt/1.55 'Segoe UI';color:#1b2a3a;margin:0} h1 {font-size:24pt;margin:0 0 4pt}
  h2 {font-size:14pt;margin:20pt 0 6pt} .date {color:#5b6b7b;margin:0 0 18pt} td,th {text-align:left;padding:6pt 10pt;border-bottom:1px solid #d0d7de}
  table {border-collapse:collapse;width:100%} th {background:#e8f1ee} li {margin:4pt 0}
</style><h1>Refund policy</h1><p class="date">Lantern Goods · valid from 1 February 2027</p>
<p>You can return anything you bought in our shop within 30 days. We send the money back to the card or the account you paid with.</p>
<h2>How long it takes</h2><table><tr><th>You paid by</th><th>The money is back after</th></tr><tr><td>Card</td><td>5 working days</td></tr>
<tr><td>Bank transfer</td><td>3 working days</td></tr><tr><td>Gift card</td><td>At once, on the same card</td></tr></table>
<h2>If you were charged twice</h2><p>You do not need to ask. We compare all payments with the orders every night and return the second charge on the next working day. You get an email with the amount and the date.</p>
<h2>What we cannot take back</h2><ul><li>Gift cards that were used in part</li><li>Goods made to your order</li><li>Opened software and games</li></ul>
<h2>Questions</h2><p>Write to support@lantern.example and name the number of your order. We answer within one working day.</p>`;

const types = {'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm'};
const server = http.createServer((request,response) => {
  const name = decodeURIComponent(request.url.split('?')[0]);
  if (name === '/') return response.setHeader('content-type','text/html').end('<!doctype html>');
  const file = name.startsWith('/fonts/') ? path.join(fonts,name.slice(7)) : path.join(folder,name);
  if (!fs.existsSync(file)) return response.writeHead(404).end();
  response.setHeader('content-type',types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
}).listen(0);
const address = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();

async function open() {
  const page = await browser.newPage();
  page.on('pageerror',error => {throw error});
  await page.goto(address);
  await page.evaluate(async () => {
    for (const [file,options] of [['segoeui',{}],['segoeuib',{weight:'700'}],['segoeuii',{style:'italic'}]]) {
      document.fonts.add(await new FontFace('Segoe UI',`url(/fonts/${file}.ttf)`,options).load());
    }
    // One unit is the width of the page, so the text follows any size of the picture.
    window.pageOf = (canvas,width,height,runs,figures) => ({
      ratio:height / width,image:canvas.toDataURL('image/webp',.82),
      runs:runs.filter(run => run.text.trim()).map(run => [run.text,...[run.x,run.y,run.w,run.h].map(value => +(value / width).toFixed(5))]),
      figures:figures.map(({name,x,y,w,h}) => [name,...[x,y,w,h].map(value => +(value / width).toFixed(5))])
    });
  });
  return page;
}

const draw = {
  async docx(width) {
    const {DocxDocument} = await import('/node_modules/@silurus/ooxml/dist/docx.mjs');
    const file = await DocxDocument.load('/provider-agreement.docx'), pages = [];
    for (let index = 0; index < file.pageCount; index++) {
      const canvas = document.createElement('canvas');
      await file.renderPage(canvas,index,{width,dpr:1});
      const runs = await file.collectPageRuns(index,{width});
      pages.push(pageOf(canvas,canvas.width,canvas.height,runs,[]));
    }
    return pages;
  },
  async pptx(width) {
    const {PptxPresentation} = await import('/node_modules/@silurus/ooxml/dist/pptx.mjs');
    const file = await PptxPresentation.load('/checkout-review.pptx'), pages = [];
    for (let index = 0; index < file.slideCount; index++) {
      const canvas = document.createElement('canvas');
      await file.renderSlide(canvas,index,{width,dpr:1});
      const runs = (await file.collectSlideRuns(index,width)).map(run => ({...run,x:run.shapeX + run.inShapeX,y:run.shapeY + run.inShapeY}));
      const elements = await file.collectSlideElements(index), scale = width / (33.867 * 360000);
      const figures = elements.filter(item => item.elementType === 'chart' || item.geometry === 'roundRect').map(({elementType,text,bounds}) => ({
        name:elementType === 'chart' ? 'Chart: Orders charged twice' : 'Shape: ' + text.trim(),
        x:bounds.x * scale,y:bounds.y * scale,w:bounds.width * scale,h:bounds.height * scale}));
      pages.push(pageOf(canvas,canvas.width,canvas.height,runs,figures));
    }
    return pages;
  },
  async pdf(width) {
    const pdf = await import('/node_modules/pdfjs-dist/build/pdf.mjs');
    pdf.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/build/pdf.worker.mjs';
    const file = await pdf.getDocument({url:'/refund-policy.pdf'}).promise, pages = [];
    for (let number = 1; number <= file.numPages; number++) {
      const page = await file.getPage(number), scale = width / page.getViewport({scale:1}).width, viewport = page.getViewport({scale});
      const canvas = document.createElement('canvas');
      Object.assign(canvas,{width:viewport.width,height:viewport.height});
      await page.render({canvas,viewport}).promise;
      const {items} = await page.getTextContent();
      const runs = items.map(item => {
        const [x,base] = viewport.convertToViewportPoint(item.transform[4],item.transform[5]), h = item.height * scale * 1.33;
        return {text:item.str,x,y:base - h * .8,w:item.width * scale,h};
      });
      pages.push(pageOf(canvas,canvas.width,canvas.height,runs,[]));
    }
    return pages;
  }
};

const page = await open();
await page.setContent(policy);
await page.pdf({path:path.join(folder,'refund-policy.pdf'),preferCSSPageSize:true,printBackground:true});
await page.close();
for (const [kind,run] of Object.entries(draw)) {
  const page = await open(), pages = await page.evaluate(run,WIDTH);
  await page.close();
  const lines = pages.map(({ratio,image,runs,figures}) => [
    `  {ratio:${ratio.toFixed(4)},figures:${JSON.stringify(figures)},runs:[`,
    runs.map(run => '    ' + JSON.stringify(run)).join(',\n'),
    '  ],image:[',
    image.match(/.{1,2000}/g).map(part => `    '${part}'`).join(',\n'),
    "  ].join('')}"
  ].join('\n'));
  const target = new URL(`./${kind}.js`,import.meta.url);
  fs.writeFileSync(target,`// Made by pages.mjs. Do not edit.\nmodule.exports = [\n${lines.join(',\n')}\n];\n`);
  console.log(kind,pages.length,'pages',Math.round(fs.statSync(target).size / 1024) + ' KB');
}
await browser.close();
server.close();
