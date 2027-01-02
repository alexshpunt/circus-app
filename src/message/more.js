// The three dots below a message of the user and below an answer: the exports of this place.
const createRowMenu = require('row-menu');
const atPointer = require('at-pointer');
const {isPhone} = require('phone/index');
const exportIcon = require('action-icons')('export');

// A phone has room only for Copy below a message, so the other buttons are rows of the menu. See phone/chat-styles.js.
const isHidden = button => !button.matches('[data-more],[title=Copy],.reaction,.no-steps .acts > :first-child');
const buttonsAs = (acts, row) => [...acts.querySelectorAll('.iconbtn')].filter(isHidden)
  .map(button => ({...row(button.title,() => button.click(),button.disabled),icon:button.innerHTML}));

/**
 * answers(row): the texts of the last answer in a reply. turnsOf(row): the turns whose messages stand in the row of a turn.
 * exports: see export/index.js.
 */
module.exports = function createMore({turnsOf,textsOf,exports}) {
  let menu,opened;
  const row = (name, run, off) => ({name,icon:exportIcon,run,off});
  return {
    /** texts: the places of the last answer among the texts of the turn, such as r3. A message has none. */
    markup:texts => `<button class="iconbtn" data-more${texts ? `="${texts.join(' ')}"` : ''} title="More actions" aria-haspopup="menu" aria-expanded="false">${require('more-icon')}</button>`,
    press(button) {
      menu ??= createRowMenu({root:document.body,name:'message-menu'});
      if (menu.isOpen() && opened === button) return menu.close();
      opened = button;
      const turns = turnsOf(button.closest('.turn')),isAnswer = !!button.closest('.reply-wrap');
      const texts = isAnswer ? textsOf(button.closest('.turn').turn,button.dataset.more.split(' ').filter(Boolean)) : [];
      menu.open([
        ...isPhone ? [...buttonsAs(button.closest('.acts'),row),{}] : [],
        isAnswer ? row('Export Answer…',() => exports.answer(texts),!texts.length) : row('Export Message…',() => exports.message(turns)),
        row('Export Full Turn…',() => exports.turn(turns)),
        row('Export Whole Chat…',() => exports.chat())
      ],box => {
        const {left,bottom} = button.getBoundingClientRect();
        atPointer(box,{x:left,y:bottom + 4});
      },button);
    }
  };
};
