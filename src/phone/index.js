// Circus on a phone shows one panel on the screen: the chats, one chat, or its work. Tablets and a narrow window of a computer keep
// the window with its sidebar.
const SHORT_SIDE = 600; // px, the smallest tablets have more

// The chats are frames of the page that the phone opened.
const page = exports.page = (() => {
  try {
    return parent.document ? parent : window;
  }
  // No state: a review in a sandbox hides the page around it, and a tool that only reads the modules has no page.
  catch {
    return globalThis;
  }
})();

// ?phone in the address shows a phone on a computer, see tools/phone-sizes.html. A state says it itself.
exports.isPhone = page.isPhone ?? (!!page.document && (new URLSearchParams(page.location.search).has('phone')
  // No state: a state says it itself.
  || page.matchMedia('(pointer:coarse) and (hover:none)').matches && Math.min(page.screen.width,page.screen.height) < SHORT_SIDE));

// The text of the interface has 13.2px. An iPhone zooms into each field with less than 16px, and people read a phone at that size.
exports.scale = exports.isPhone ? 1.22 : 1;
