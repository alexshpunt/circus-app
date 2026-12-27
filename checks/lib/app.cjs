// A window with the sidebar draws its title bar, sidebar and tabs around the frames of the chats.
// This finds a part by its selector, wherever it lives: in the window or in the visible chat.
const ofWindow = /^(#projects|#titlebar|#sidebarToggle|#kitToggle|#minimize|#maximize|#closeWindow|\.sidebar-head|\.circus-brand|\.back|#sections|\.brand-menu|\.sidebar-menu|\[aria-current)/;

function appOf(page) {
  const chat = page.frameLocator('iframe:visible');
  const parts = {
    locator(selector, options) {
      // The name of the chat in use is its tab.
      if (selector.startsWith('#paneTitle')) return page.locator('.shell .chat-tab.current [role=tab]'+selector.slice('#paneTitle'.length));
      return ofWindow.test(selector) ? page.locator('.shell '+selector,options) : chat.locator(selector,options);
    }
  };
  return new Proxy(chat,{get: (frame,name) => parts[name] ?? (typeof frame[name] === 'function' ? frame[name].bind(frame) : frame[name])});
}

module.exports = {appOf};
