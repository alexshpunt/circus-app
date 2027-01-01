const {fileState} = require('side-panel');
// The user took the long way twice before, so the next time the tip comes.
const before = (id, more) => ({'circus.tips':{of:{[id]:{slow:2}},...more}});
const WORDS = 'Store the result of the payment';
const comment = (name, last, id = 'comment', act = 'comment', about) => ({name,about,stored:before(id),async open(stage) {
  await stage.select('#chat .reply',WORDS);
  await stage.press(`.feedback-popup [data-act=${act}]`);
  await stage.see(['.tip','Tip:']);
  await last?.(stage);
}});
const forgets = async ({press,see}) => {
  await press('.tip [data-tip=never]');
  await see(['.tip','This tip will not come again']);
};
const openPage = async ({key,press,see,pause}) => {
  await see('#input');
  await pause(200);
  await key('Control+,');
  await press(['#sections button','Tips']);
  await see(['.settings-page h2','Tips']);
};

module.exports = {place:'Tips',states:[
  comment('Comment with one click',undefined,undefined,undefined,'It comes when the user opened a comment with the button for the third time.'),
  comment('Tip is turned off',forgets),
  comment('Tip is turned on again',async stage => {
    await forgets(stage);
    await stage.press('.tip [data-tip=undo]');
    await stage.gone('.tip');
  }),
  comment('All tips from a comment',async stage => {
    await forgets(stage);
    await stage.press('.tip [data-tip=all]');
    await stage.see(['.settings-page h2','Tips']);
  }),
  {name:'Side panel without the mouse',stored:before('panel'),async open({press,see}) {
    await press('#actToggle');
    await see(['.tip','Tip: side panel']);
  }},
  {name:'Models without the mouse',about:'It waits until the list is closed.',stored:before('model'),async open({press,key,see}) {
    await press('#modelChip');
    await see('.pop');
    await key('Escape');
    await see(['.tip','Tip: models']);
  }},
  {name:'Let the agent finish first',stored:before('follow'),async open({work,type,key,see}) {
    work('retry','Find the slow query');
    await see(['#chat','Find the slow query']);
    await type('#input','Then the plates');
    await key('Enter','#input');
    await see(['.tip','Tip: let the agent']);
  }},
  {...fileState('Draw on the page','index.html',undefined,{sees:['.tip','Tip: show the agent']}),stored:{'circus.tips':{}}},
  {name:'Settings',stored:{'circus.tips':{of:{comment:{shown:1},panel:{isOff:true},model:{used:Date.now()}}}},open:openPage},
  {name:'Settings, all tips are off',stored:{'circus.tips':{isOn:false}},open:openPage}
]};
