// The files that the agent of the Backend chat changed, as a whole. They go with the steps in steps/example.js.
const code = (...lines) => lines.join('\n') + '\n';
const {actions} = require('steps/example').tools.find(call => call.actions?.some(action => action.kind === 'edit'));
const edit = name => actions.find(action => action.path === 'src/payments/' + name);

const gateway = code(
  "import { config } from '../config.js';",
  '',
  'const TIMEOUT = 10_000;',
  '',
  'async function post(path, body, headers = {}) {',
  '  const response = await fetch(config.gatewayUrl + path, {',
  "    method: 'POST',",
  "    headers: { 'Content-Type': 'application/json', ...headers },",
  '    body: JSON.stringify(body),',
  '    signal: AbortSignal.timeout(TIMEOUT),',
  '  });',
  '  if (!response.ok) throw new Error(`Gateway answered ${response.status}`);',
  '  return response.json();',
  '}',
  '',
  'export const gateway = {',
  '  /** Take the money from the card. */',
  '  async charge(total, card) {',
  "    return post('/charges', { total, card });",
  '  },',
  '',
  '  async refund(id) {',
  "    return post('/refunds', { id });",
  '  },',
  '',
  '  async status(id) {',
  "    return post('/status', { id });",
  '  },',
  '};');
const test = code(
  "import { test } from 'node:test';",
  "import assert from 'node:assert/strict';",
  "import { charge } from '../src/payments/charge.js';",
  "import { fakeGateway } from './fake-gateway.js';",
  '',
  "const order = { id: 'A-17', total: 2500, card: 'tok_visa' };",
  '',
  "test('keeps the total', async () => {",
  '  const gateway = fakeGateway();',
  '  const payment = await charge(order);',
  '  assert.equal(payment.total, 2500);',
  '  assert.equal(gateway.charges.length, 1);',
  '});');
const newTest = code(
  '',
  "test('charges once when the first answer is lost', async () => {",
  '  const gateway = fakeGateway({ loseAnswers: 1 });',
  '  await charge(order);',
  '  assert.equal(gateway.charges.length, 1);',
  '});');
const notes = code(
  '# Retries',
  '',
  'The API charges a card up to three times if the gateway does not answer.',
  '',
  'Support refunds a double charge by hand.');

function answer({doc},question) {
  if (/error|fail|catch|ошиб|упад/i.test(question)) return 'The error still goes to the caller after the third attempt. Nothing is stored in that case, so the next request starts again.';
  if (doc.name.endsWith('charge.js')) return 'The function first looks for a stored payment of this order. If the answer of the gateway got lost, the gateway knows the order by its key and does not charge again.';
  if (doc.name.endsWith('gateway.js')) return 'The gateway keeps the key for 24 hours and returns the first result for the same key.';
  if (doc.name.endsWith('store.js')) return 'The table has one row per order. A second insert for the same order fails, so two requests at once cannot store two payments.';
  return 'This follows from the change in charge.js. It has no effect on the other callers.';
}

module.exports = [
  {path:'src/payments/charge.js',before:edit('charge.js').before,after:edit('charge.js').after.replace('{ key: order.id }','{ key: `order-${order.id}` }')},
  {path:'src/payments/gateway.js',before:gateway,after:gateway.replace('charge(total, card) {','charge(total, card, { key }) {').replace("{ total, card });","{ total, card }, { 'Idempotency-Key': key });")},
  {path:'src/payments/store.js',before:'',after:edit('store.js').after},
  {path:'src/payments/pending.js',deleted:true,before:code('// Orders that wait for an answer of the gateway.','export const pending = new Map();'),after:''},
  {path:'test/charge.test.js',before:test,after:test + newTest},
  {path:'docs/payments.md',from:'retries.md',before:notes,after:notes.replace('# Retries','# Payments')
    .replace('charges a card up to three times if','asks up to three times and charges the card once if').replace('\nSupport refunds a double charge by hand.\n','')}
].map(file => ({...file,answer}));
