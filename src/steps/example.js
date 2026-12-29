// A turn with every kind of step: reads, a search, a script with four edits of which one failed,
// a test run that fails, the fix, a run that passes and a tool without a kind, with a picture. All of it is invented.
const code=(...lines)=>lines.join('\n')+'\n';
const charge=code(
  "import { gateway } from './gateway.js';",
  "import { log } from '../log.js';",
  '',
  'const RETRIES = 3;',
  '',
  '/** Charge the card of an order. */',
  'export async function charge(order) {',
  '  for (let attempt = 1; attempt <= RETRIES; attempt++) {',
  '    try {',
  '      const payment = await gateway.charge(order.total, order.card);',
  '      return payment;',
  '    } catch (error) {',
  '      log.warn(`Charge failed, attempt ${attempt}`, error);',
  '      if (attempt === RETRIES) throw error;',
  '    }',
  '  }',
  '}',
  '',
  'export function refund(payment) {',
  '  return gateway.refund(payment.id);',
  '}',
  '',
  'export function receipt(payment) {',
  '  return {',
  '    id: payment.id,',
  '    total: payment.total,',
  '    date: payment.createdAt,',
  '  };',
  '}');
const chargeAfter=charge
  .replace("import { log } from '../log.js';","import { log } from '../log.js';\nimport { findPayment, savePayment } from './store.js';")
  .replace('  for (let',"  const known = await findPayment(order.id);\n  if (known) return known;\n\n  for (let")
  .replace('order.total, order.card);','order.total, order.card, { key: order.id });\n      await savePayment(order.id, payment);');
const store=code(
  "import { db } from '../db.js';",
  '',
  'export function findPayment(orderId) {',
  "  return db.get('payments', orderId);",
  '}',
  '',
  'export function savePayment(orderId, payment) {',
  "  return db.insert('payments', orderId, payment);",
  '}');
const gateway=code(
  '  async charge(total, card) {',
  "    return post('/charges', { total, card });",
  '  },');
const gatewayAfter=code(
  '  async charge(total, card, { key }) {',
  "    return post('/charges', { total, card }, { 'Idempotency-Key': key });",
  '  },');
const missing='Not applied: the text to replace is not in the file.';
const script="// Reuse the stored payment on a retry\nconst dir='src/payments/';const failed=[];const edit=async(file,from,to)=>{try{await tools.replace({path:dir+file,at:from,text:to})}catch(error){failed.push(`${file}: ${error.message}`)}};\n"+
  "await tools.write({path:dir+'store.js',content:storeSource});await edit('charge.js','for (let attempt',`const known = await findPayment(order.id);\n  if (known) return known;\n\n  for (let attempt`);await edit('charge.js','order.total, order.card','order.total, order.card, { key: order.id }');"+
  "await edit('gateway.js','async charge(total, card)','async charge(total, card, { key })');\nawait edit('webhook.js','onCharge(event)','onCharge(event, key)');if(failed.length)text(failed.join('\\n'));return {changed:4-failed.length,failed};";
const passed=n=>`✔ ${['keeps the total','rejects an expired card','rounds to cents','returns a receipt','refunds a payment','logs a failed attempt'][n%6]}${n<6?'':' ('+['yearly','trial','coupon'][Math.floor(n/6)-1]+')'} (${(n*7)%5+1} ms)`;
const checks=Array.from({length:22},(_,n)=>passed(n));
const page=code(...Array.from({length:40},(_,n)=>`- row ${n+1} of the page`));
const receipt='<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120"><rect width="320" height="120" fill="#f4f1ea"/><text x="24" y="52" font-family="sans-serif" font-size="20" fill="#333">Payment received</text><text x="24" y="84" font-family="sans-serif" font-size="15" fill="#666">1 charge, 42.00</text></svg>';
module.exports={
  t:'09:16:10',user:'Do it, and prove that a retry does not charge twice.',summaries:{user:'Made retries reuse the stored payment'},
  tools:[
    {t:'09:16:12',name:'codemode',durationMs:41,source:"const files=['src/payments/charge.js','package.json'];return Promise.all(files.map(path=>tools.read({path})));",actions:[
      {kind:'read',path:'src/payments/charge.js',text:charge,ms:12},
      {kind:'read',path:'package.json',text:code('{','  "name": "api",','  "scripts": { "test": "node --test" }','}'),ms:7}]},
    {t:'09:16:14',name:'search',query:'charge(',args:'charge(',durationMs:64,matches:[
      {path:'src/payments/charge.js',lines:[[7,'export async function charge(order) {'],[10,'      const payment = await gateway.charge(order.total, order.card);']]},
      {path:'src/payments/gateway.js',lines:[[18,'  async charge(total, card) {']]},
      {path:'src/orders/checkout.js',lines:[[42,'  const payment = await charge(order);'],[57,'  retry(() => charge(order)); // The gateway can time out after it took the money']]}]},
    {t:'09:16:31',name:'codemode',durationMs:212,source:script,actions:[
      {kind:'edit',path:'src/payments/store.js',before:'',after:store,ms:21},
      {kind:'edit',path:'src/payments/charge.js',before:charge,after:chargeAfter,ms:34},
      {kind:'edit',path:'src/payments/gateway.js',before:gateway,after:gatewayAfter,line:18,ms:18},
      {kind:'edit',path:'src/payments/webhook.js',error:missing,ms:9,
        before:'export function onCharge(event) {\n',after:'export function onCharge(event, key) {\n'}]},
    {t:'09:16:35',name:'bash',cmd:'npm test -- --test-name-pattern "payment|charge"',durationMs:3420,exit:1,fail:true,output:code(...checks,
      '✖ charges once when the first answer is lost (12 ms)','  AssertionError: expected 1 charge, got 2','      at test/charge.test.js:31:10','','tests 23, passed 22, failed 1')},
    {t:'09:16:48',name:'edit',path:'src/payments/charge.js',args:'src/payments/charge.js',durationMs:16,line:13,
      before:code('      const payment = await gateway.charge(order.total, order.card, { key: order.id });','      await savePayment(order.id, payment);','      return payment;'),
      after:code('      const payment = await gateway.charge(order.total, order.card, { key: `order-${order.id}` });','      await savePayment(order.id, payment);','      return payment;')},
    {t:'09:16:52',name:'bash',cmd:'npm test -- --test-name-pattern "payment|charge"',durationMs:3310,exit:0,output:code(...checks,
      '✔ charges once when the first answer is lost (9 ms)','','tests 23, passed 23, failed 0')},
    {t:'09:16:56',name:'computer_click',durationMs:380,actions:[
      {kind:'other',name:'computer_click',words:['Clicked','Clicking'],path:'button “Pay again” · Shop',input:{window:'w1',target:"getByRole('button',{name:'Pay again'})"},
        output:'The page shows the receipt.\n'+page,pictures:[{mimeType:'image/svg+xml',data:btoa(receipt)}]}]}
  ],
  responses:[{rt:'09:16:58',text:'A retry now finds the stored payment and returns it. The gateway also gets one key per order, so it charges once even if its answer is lost. The new test covers that case, and all 23 pass.\n\nOne edit did not apply: `webhook.js` has no `onCharge` any more. The webhook does not charge, so nothing is missing there.'}]
};
