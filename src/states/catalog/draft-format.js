const FIELD = '#rich .ProseMirror',BAR = '.format-menu:not([hidden])';
const DRAFT = '# Plan\n\nRead the payment before the bank answers.\n\n- Test a retry';
/** The draft has the look of its Markdown. */
const draft = (name, last, more) => ({name,...more,async open(stage) {
  await stage.type('#input',DRAFT);
  await stage.see(FIELD);
  await last(stage);
}});
/** The user selected two words of the draft with the mouse. */
async function choose({select,see,key,until,find}) {
  (await see(FIELD)).focus();
  await select(FIELD,'the payment');
  // The editor hears of the selection a moment later. The end of Shift with an arrow shows the bar too.
  await until(async () => {
    await key('Shift+ArrowRight',FIELD);
    return find(BAR)[0];
  },'the bar over the words');
}
const link = async (stage, address) => {
  await choose(stage);
  await stage.press([BAR + ' button','Link']);
  await stage.type(BAR + ' input',address);
};

module.exports = {place:'Text of the draft',states:[
  draft('Selected words of the draft',choose),
  draft('More formats for the selected words',async stage => {
    await choose(stage);
    await stage.press(BAR + ' [data-id=more]');
    await stage.see(BAR + ' [data-id]');
  }),
  draft('Link for the selected words',stage => link(stage,'https://www.example.org/pay')),
  draft('Address of the link is wrong',async stage => {
    await link(stage,'the bank');
    await stage.press([BAR + ' button','Apply']);
    await stage.see([BAR,'Use an HTTP, HTTPS or mailto link.']);
  }),
  draft('Menu of the draft',async ({pressRight,see}) => {
    await pressRight(FIELD);
    await see(BAR);
  }),
  draft('Menu of the draft with the formats',async ({pressRight,hover,see}) => {
    await pressRight(FIELD);
    await hover(BAR + ' [data-id=formats]');
    await see('.format-menu [data-id=code_block]');
  }),
  {name:'Menu of an empty field',async open({pressRight,see}) {
    await pressRight('#input');
    await see(BAR);
  }}
]};
