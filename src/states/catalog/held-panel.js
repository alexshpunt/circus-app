// The tab Tasks that goes along from chat to chat.
const {openView,addView} = require('side-panel');
const {minutesAgo} = require('world');
const task = (number, title, status, chat) => ({id:number,number,title,status,priority:'medium',chat,changed:minutesAgo(50),steps:[0,0],waits_for:[],labels:[],project:'Shop',project_id:'project-Shop',shared_in:null});
const TASKS = [
  task('SHOP-4','A retry never charges a card twice','working',{name:'Payment retries',agent:'pi',session:'retry'}),
  task('SHOP-8','Split the budget of the launch','working',{name:'Budget',agent:'claude',session:'budget'}),
  task('SHOP-7','Search orders by the last four digits','next',null)
];
const full = brief => ({...brief,description:'',state:'',findings:'',deviations:'',verification:'',version:1,todo:[],blocks:[],blocked_by:[],related:[],log:[],is_yours:false});
const world = {host:{taskAnswer:{steps:[],status:200,tasks:TASKS,milestones:[]},fullTasks:Object.fromEntries(TASKS.map(one => [one.number,full(one)]))}};
const goTo = async ({press,see}, name) => {
  await press(['.tasks-view button','Go to the chat ' + name]);
  await see(['.chat-tab.current',name]);
};
const HELD = '.pane-tab .held-mark',CLOSE = ['.pane-tab .dismiss','Close Tasks and show the panel of this chat'];
const along = (name, about, last, fields) => ({name,about,world,...fields,async open(stage) {
  await openView(stage,'Tasks');
  await stage.press('.tasks-view [data-key=view-all]');
  await goTo(stage,'Budget');
  await last(stage);
}});

module.exports = {place:'Tasks from chat to chat',states:[
  along('list came along','The pin says that the tab is held.',({see}) => see(HELD)),
  along('another tab next to the list','It belongs to the chat that is open now.',async stage => {
    await stage.see(HELD);
    await addView(stage,'Files');
    await stage.see(['.pane-tab [aria-selected=true]','Files']);
    await stage.see(HELD);
  }),
  along('list is closed','The chat had no panel of its own.',async ({press,gone}) => {
    await press(CLOSE);
    await gone('.tasks-view');
  }),
  along('list came home','It is an own tab of its first chat again, without the pin.',async stage => {
    await stage.see(HELD);
    await goTo(stage,'Payment retries');
    await stage.see('.tasks-view .chat-button[aria-current=true]');
    await stage.gone(HELD);
  }),
  along('narrow window','The panel would cover the chat, so it does not come along.',({gone}) => gone('.tasks-view'),{width:640})
]};
