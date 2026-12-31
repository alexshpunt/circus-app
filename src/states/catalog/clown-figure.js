const {core} = require('sidebar'),{chat,project,newChat} = require('world');
const record = {id:'mail',version:1,name:'Post clown',folder:'/home/ada/.circus/clowns/mail',agent:'pi',session:'mail',model:null,level:null,archived:false,icon:null,color:null,closed:[]};
const SAID = [{from_user:true,text:'Which letters came today?',time:Date.now() - 600_000},{from_user:false,text:'Three letters. One is from the tax office.',time:Date.now() - 590_000}];
const look = icon => ({icon,color:'Coral'});
const world = appearance => ({selected:'mail',talks:{mail:SAID},list:[newChat(),project('Family',[],{private:true}),
  chat('mail','Post clown','pi',{clown:'mail',folder:record.folder,appearance})],host:{answerCore:core({clowns:[{...record,...appearance}]}),told:{helpers:[],closed:[],done:[]}}});
const pose = name => '.clown-figure[data-pose=' + name + ']';
/** The figure in the chat of a clown. does: what happens in the chat. until: the pose at the end. */
const figure = (name, until, does, {icon = 'Mail',...more} = {}) => ({name,world:() => world(look(icon)),...more,async open(stage) {
  await stage.see(pose('rest'));
  await does?.(stage);
  await stage.see(pose(until));
}});
const READS = {toolCallId:'c1',name:'bash',kind:'execute',rawInput:{command:'ls letters'},status:'in_progress'};
const fails = ({work,host}) => {
  work('mail');
  host.tell('mail',{sessionUpdate:'state_update',state:'idle',stopReason:'error',error:{code:-32603,message:'The model is overloaded.'}});
};
/** The figure takes a movement when it stands in the open chat for a moment. */
const moves = name => async ({host,pause}) => {
  await pause(1300);
  host.addEntry('mail','clown-move',{name,time:Date.now()});
};
const PICTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

module.exports = {place:'Figure of a clown',states:[
  figure('Waits','rest'),
  figure('Thinks','think',({work}) => work('mail')),
  figure('Works with a tool','work',({work,step}) => {work('mail');step('mail',READS)}),
  figure('Writes','talk',({work,host}) => {
    work('mail');
    host.tell('mail',{sessionUpdate:'agent_message_chunk',messageId:'said',content:{type:'text',text:'I read the letters'}});
  }),
  figure('Asks','ask',({host}) => host.ask('mail',{id:'r1',method:'session/request_permission',params:{sessionId:'mail',title:'Delete the old letters?',
    options:[{optionId:'yes',name:'Yes',kind:'allow_once'},{optionId:'no',name:'No',kind:'reject_once'}],subject:{type:'command',command:'rm old/*'}}})),
  figure('Is done','glad',async ({work,see,write,rest}) => {
    work('mail');
    await see(pose('think'));
    write('mail','No new letters.');
    rest('mail');
  }),
  figure('Falls after a failure','down',fails),
  figure('Gets up for the next message','work',async stage => {
    fails(stage);
    await stage.see(pose('down'));
    stage.work('mail','Try again');
    stage.step('mail',READS);
  }),
  figure('Bows by a command','bow',moves('bow')),
  figure('Juggles by a command','juggle',async stage => {await moves('juggle')(stage);await stage.pause(700)}),
  figure('Has a picture of the user','rest',undefined,{icon:PICTURE}),
  {...figure('Stands beside the text','rest',undefined,{stored:{'circus.text-width':'narrow'}}),about:'There is room on the right.'},
  {...figure('Stands on the message field','rest',undefined,{width:700}),about:'There is no room beside the text.'},
  {name:'Is off',world:() => world(look('Mail')),stored:{'circus.clown-figure':'off'},async open({see,gone}) {await see(['#chat','Three letters.']);await gone('.clown-figure')}}
]};
