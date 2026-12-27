// The keys of tabs, as in browsers and VS Code. The answer is a command for tabs/index, or nothing.
const PLAIN = {
  w:{name:'close',once:true},f4:{name:'close',once:true},t:{name:'open',once:true},
  tab:{name:'step',by:1},pagedown:{name:'step',by:1},pageup:{name:'step',by:-1}
};
const SHIFTED = {
  t:{name:'reopen',once:true},tab:{name:'step',by:-1},pagedown:{name:'move',by:1},pageup:{name:'move',by:-1}
};

module.exports = function tabCommand({ctrlKey,altKey,metaKey,shiftKey,key,code}) {
  if (!ctrlKey || altKey || metaKey || !key) return;
  // The place of the key counts where the layout has no Latin letters. A key from a web page has no place.
  const name = (/^[a-z0-9]$/i.test(key) ? key : /^(?:Key|Digit)(.)$/.exec(code)?.[1] ?? key).toLowerCase();
  if (!shiftKey && /^[1-9]$/.test(name)) return {name:'go',index:name - 1};
  return (shiftKey ? SHIFTED : PLAIN)[name];
};
