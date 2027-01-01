// A window with the sidebar draws its title bar, sidebar and tabs around the frames of the chats.
// This finds a part by its selector, wherever it lives: in the window or in the visible chat.
const ofWindow = /^(#projects|#titlebar|#sidebarToggle|#kitToggle|#minimize|#maximize|#closeWindow|\.sidebar-head|\.circus-brand|\.back|#sections|#foot|\.sidebar-menu|\[aria-current)/;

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

/** The name, the icon and the color of the chat in use open from the menu of its tab. */
async function openLook(page) {
  await page.locator('.shell .chat-tab.current [role=tab]').click({button:'right'});
  await page.locator('.shell .tab-menu').getByText('Name, Icon and Color').click();
}

/** The guide is in each new list. A check of a list without clowns puts it away first. */
async function putGuideAway(app) {
  const clowns = app.locator('#projects #clowns');
  await clowns.locator('.children .row').filter({hasText:'Ringmaster'}).click({button:'right'});
  await app.locator('.sidebar-menu.show').getByRole('menuitem',{name:'Archive',exact:true}).click();
  await clowns.waitFor({state:'hidden'});
}

module.exports = {appOf,putGuideAway,openLook};
