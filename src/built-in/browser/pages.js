// The web of the prototype: a few pages drawn in place. The product shows real pages in a web view.
const esc = text => String(text).replace(/[&<>"]/g,sign => '&#' + sign.charCodeAt(0) + ';');
const SEARCH = 'search.example.com/?q=';

const lamp = (color,height) => `<svg viewBox="0 0 120 90" aria-hidden="true"><path d="M60 ${height}v${78 - height}M44 80h32" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M48 ${height - 22}h24l12 26H36Z" fill="${color}"/></svg>`;
const goods = [
  ['Harbor lamp','$48','Brass, for a desk',lamp('#d99a2b',38)],
  ['Orchard lamp','$64','Linen shade, for a bedside',lamp('#7d9b76',42)],
  ['Signal lamp','$39','Steel, clips to a shelf',lamp('#c65f46',34)]
];
const shopHead = `<header class="site-head"><a class="brand" href="localhost:3000">Lantern Goods</a><a href="localhost:3000/checkout">Cart · 2</a></header>`;

const shop = `<div class="site" data-scope="Shop">${shopHead}
  <h1>Light for small rooms</h1>
  <p>Lamps that we repair for as long as you keep them.</p>
  <div class="goods">${goods.map(([name,price,text,picture]) => `<section data-scope="${name}"><figure data-quote="Picture of ${name}">${picture}</figure>
    <h2>${name}</h2><p>${text}</p><p class="price">${price}</p><button>Add to cart</button></section>`).join('')}</div>
</div>`;

const checkout = `<div class="site narrow" data-scope="Checkout">${shopHead}
  <h1>Checkout</h1>
  <ul class="order" data-scope="Order"><li><span>Harbor lamp</span><span>$48.00</span></li><li><span>Signal lamp</span><span>$39.00</span></li>
    <li class="total"><span>Total</span><span>$87.00</span></li></ul>
  <form data-scope="Payment" novalidate>
    <label>Email<input name="email" type="email" value="ada@example.com" data-quote="Field Email"></label>
    <label>Card number<input name="card" inputmode="numeric" placeholder="1234 1234 1234 1234" data-quote="Field Card number"></label>
    <button class="main">Pay $87.00</button>
    <p class="answer" role="status"></p>
  </form>
</div>`;

const article = `<div class="site narrow" data-scope="Idempotent requests">
  <header class="site-head"><span class="brand">Payments API</span><span>Guides</span></header>
  <h1>Idempotent requests</h1>
  <p>A network can fail after the provider took a payment. Send the same key with the retry, and the provider returns the first result instead of a second charge.</p>
  <h2>Send a key</h2>
  <p>Create one key for each payment, not for each request. An order number works well.</p>
  <pre>POST /v1/charges
Idempotency-Key: order-1042

{"amount": 8700, "currency": "usd"}</pre>
  <h2>When to retry</h2>
  <ul><li>Retry a timeout and the codes 502, 503 and 504.</li><li>Do not retry a declined card. The answer stays the same.</li><li>Wait longer before each next try, up to three tries.</li></ul>
  <h2>How long a key lives</h2>
  <p>The provider keeps a key for 24 hours. After that the same key starts a new payment.</p>
</div>`;

// The first payment fails, as in the work of the chat. The second one goes through.
function startCheckout(page) {
  const form = page.querySelector('form'),answer = page.querySelector('.answer'),card = form.elements.card;
  let tries = 0;
  form.onsubmit = event => {
    event.preventDefault();
    const missing = !card.value.trim();
    answer.classList.toggle('wrong',missing || !tries);
    if (missing) {
      answer.textContent = 'Enter a card number.';
      return card.focus();
    }
    answer.textContent = tries++ ? 'Paid. The order is on its way.' : 'The provider did not answer. Your card was not charged. Try again.';
  };
}
function startShop(page) {
  const cart = page.querySelector('.site-head a:last-child');
  let count = 2;
  for (const button of page.querySelectorAll('.goods button')) button.onclick = () => {
    cart.textContent = 'Cart · ' + ++count;
    button.textContent = 'In the cart';
  };
}

const known = {
  'localhost:3000':{title:'Lantern Goods',words:'shop lamps home',html:shop,start:startShop},
  'localhost:3000/checkout':{title:'Checkout',words:'payment order card cart',html:checkout,start:startCheckout},
  'developer.example.com/idempotency':{title:'Idempotent requests',words:'payments api retry key guide',html:article}
};
const links = addresses => `<div class="site-links">${addresses.map(address => `<p><a href="${address}">${known[address].title}</a><br><small>${address}</small></p>`).join('')}</div>`;

function searchPage(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = Object.keys(known).filter(address => words.some(word => `${address} ${known[address].title} ${known[address].words}`.toLowerCase().includes(word)));
  return {title:query + ' · Search',html:`<div class="site narrow" data-scope="Search"><h1>${esc(query)}</h1>${found.length ? links(found) :
    `<p>Nothing found. The prototype knows these pages:</p>${links(Object.keys(known))}`}</div>`};
}
const missingPage = address => ({title:address,failed:true,html:`<div class="site narrow" data-scope="No network"><h1>${esc(address)}</h1>
  <p>The prototype has no network, so this page cannot open here. These pages can:</p>${links(Object.keys(known))}</div>`});

const searchUrl = text => SEARCH + encodeURIComponent(text.trim());
// Words without a dot are a search, everything else is an address.
function addressOf(text) {
  const plain = text.trim().replace(/^https?:\/\//i,'').replace(/\/$/,'');
  const address = !/\s/.test(plain) && /^(localhost|[^/]+\.[^/.]+|[^/]+:\d+)([:/?#]|$)/i.test(plain);
  return !plain || address ? plain : searchUrl(plain);
}
function pageAt(address) {
  if (Object.hasOwn(known,address)) return known[address];
  return address.startsWith(SEARCH) ? searchPage(decodeURIComponent(address.slice(SEARCH.length))) : missingPage(address);
}
module.exports = {known,addressOf,searchUrl,pageAt};
