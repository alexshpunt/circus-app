// The page of a phone never scrolls or grows, only what is in it. An iPhone lays its keyboard over the page and pushes the page up.
// So the page takes the place that is still free, and the message field stands on the keyboard.
module.exports = function keepStill(page) {
  const {body,documentElement} = page.document,seen = page.visualViewport;
  Object.assign(body.style,{position:'fixed',inset:'0 0 auto',width:'100%',overflow:'hidden'});
  documentElement.style.overflow = 'hidden';
  function fit() {
    // Two fingers can still enlarge the page where the phone permits it.
    if (seen.scale > 1.01) return;
    body.style.height = seen.height + 'px';
    body.style.top = seen.offsetTop + 'px';
    if (page.scrollY) page.scrollTo(0,0);
  }
  seen.addEventListener('resize',fit);
  seen.addEventListener('scroll',fit);
  fit();
};
