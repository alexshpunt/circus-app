// Install this before play() clears storage. Chats share the desktop's private, short-lived storage.
(() => {
  function storage() {
    return Object.create({
      getItem(key) {return Object.hasOwn(this,key) ? this[key] : null},
      setItem(key,value) {this[key] = String(value)},
      removeItem(key) {delete this[key]},
      clear() {for (const key of Object.keys(this)) delete this[key]},
      key(index) {return Object.keys(this)[index] ?? null},
      get length() {return Object.keys(this).length}
    });
  }
  for (const key of ['localStorage','sessionStorage']) {
    Object.defineProperty(window,key,{value:parent.isState ? parent[key] : storage()});
  }
  window.tour = parent.isState ? parent.tour : parent;
  for (const type of ['pointerdown','keydown','wheel','paste']) {
    addEventListener(type,event => {
      if (event.isTrusted) window.tour.takeOver();
    },{capture:true,passive:true});
  }
})();
