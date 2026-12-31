// The files of the example project. The code is the one that Changes shows, after the changes.
const changes = require('changes/example').filter(({deleted}) => !deleted);
const text = (...lines) => lines.join('\n') + '\n';

module.exports = picture => [
  {path:'README.md',text:text('# Lantern Checkout','','The checkout of the Lantern Goods shop. It takes an order, charges the card **once** and stores the payment.','',
    '## Start','','```sh','npm install','npm start','```','','The shop opens at `http://localhost:3000`. Use the card `4242 4242 4242 4242` to pay.','',
    '## How a payment works','','1. The checkout sends the order to `charge`.','2. The store looks for a payment of this order.','3. Without one, the gateway charges the card with the order ID as the key.','',
    '> A second request with the same key returns the first payment. The buyer never pays twice.','','See [the payment notes](docs/payments.md) for timeouts and retries.')},
  {path:'package.json',text:text('{','  "name": "lantern-checkout",','  "version": "2.4.0",','  "type": "module",','  "scripts": {','    "start": "node src/server.js",','    "test": "node --test"','  },','  "dependencies": {','    "fastify": "^5.2.0"','  }','}')},
  ...changes.map(({path,after}) => ({path,text:after})),
  ...require('files/samples/scripts'),
  {path:'docs/provider-agreement.docx',unit:'Page',pages:require('files/samples/docx')},
  {path:'docs/refund-policy.pdf',unit:'Page',pages:require('files/samples/pdf')},
  {path:'docs/checkout-review.pptx',unit:'Slide',pages:require('files/samples/pptx')},
  {path:'docs/payment-fees.xlsx',sheet:require('files/sheet-sample')},
  {path:'public/checkout.png',picture},
  {path:'public/checkout.css',text:text('/* The form of the checkout. */','.checkout {','  display: grid;','  gap: 16px;','  max-width: 420px;','}','','.checkout button {','  height: 44px;','  border-radius: 8px;','  background: #2f6db5;','  color: #fff;','}','','.checkout button[disabled] {','  opacity: .5;','}')},
  {path:'test/orders.csv',text:text('id,buyer,total,currency','1041,Ada,48.50,EUR','1042,Ben,120.00,EUR','1043,Chloe,9.99,EUR','1044,Dan,64.25,EUR')}
];
