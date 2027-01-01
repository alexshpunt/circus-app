const {said} = require('world');
const block = (...lines) => ['```question' + lines[0],...lines.slice(1),'```'].join('\n');
const PAY = block('','Which way to pay?','Context: README.md','- Ledger | keeps each entry (recommended)','- Webhook | faster'),PLANS = block('','Which plans get it?','- [ ] Start','- [ ] Team','- [ ] Pair');
const FREE = block('','What do we call the shop?'),LATER = block(' background','What do we call the third plan?','For now: I write Team'),SOON = block(' background','May I delete the old site?','Urgent: the lease ends tonight','- Yes | nothing links to it','- No');
const asks = (name, blocks, open) => ({name,open,world:{talks:{retry:[said(5,true,'Plan the payments'),said(4,false,['There are two ways. The ledger is safer.',...blocks].join('\n\n'))]}}});
const yesNo = [{optionId:'no',name:'Deny',kind:'reject_once'},{optionId:'yes',name:'Allow',kind:'allow_once'}],always = [...yesNo,{optionId:'all',name:'Always allow',kind:'allow_always'}];
const request = (name, method, params, last) => ({name,async open(stage) {
  stage.work('retry','Clean up');
  stage.host.ask('retry',{id:'r1',method,params:{sessionId:'retry',...params}});
  await stage.pause(300);
  await last?.(stage);
}});
const form = (properties, message = 'Tell me more', required) => ({mode:'form',message,requestedSchema:{type:'object',properties,required}});

module.exports = {place:'Questions',states:[
  asks('One question with options',[PAY]),
  asks('Several questions together',[PAY,PLANS,FREE]),
  asks('Question with several choices',[PLANS]),
  asks('Question without options',[FREE]),
  asks('Question that does not stop the work',[LATER]),
  asks('Urgent question',[SOON]),
  asks('Open questions listed above the message field',[PAY,PLANS,FREE],({press}) => press('.ask-call summary')),
  asks('A question is closed with its cross',[PAY],({press}) => press('.ask .ask-close')),
  asks('An option is chosen',[PAY],({press}) => press(['label,button,[role=radio]','Webhook'])),
  asks('Own answer is typed',[FREE],({type}) => type('#chat textarea, #chat input[type=text]','The Oven')),
  {name:'Questions are answered',world:{talks:{retry:[said(5,true,'Plan the payments'),said(4,false,'There are two ways.\n\n' + PAY),said(3,true,'**Which way to pay?** Ledger'),said(2,false,'Then I take the ledger.')]}}},
  asks('Broken question',[block('')]),
  request('Permission for a command','session/request_permission',{title:'Allow this command?',description:'It clears the old build.',options:yesNo,subject:{type:'command',command:'rm -rf dist',cwd:'/srv/shop'}}),
  request('Permission with more than two answers','session/request_permission',{title:'Allow this command?',options:always,subject:{type:'command',command:'npm install left-pad',cwd:'/home/ada/shop'}}),
  request('Permission for a change of a file','session/request_permission',{title:'Change src/pay.js?',options:yesNo,subject:{type:'tool_call',toolCall:{toolCallId:'c1',title:'Edit src/pay.js',kind:'edit',content:[{type:'diff',path:'/home/ada/shop/src/pay.js',oldText:'charge(total)',newText:'charge(total, id)'}]}}}),
  request('Permission without a command','session/request_permission',{title:'Use the network?',options:yesNo}),
  request('Agent asks to open a page','elicitation/create',{mode:'url',elicitationId:'sign-in',message:'Sign in to the shop',url:'https://example.com/in'}),
  request('Agent asks yes or no','elicitation/create',form({answer:{type:'boolean'}},'Go on?')),
  request('Agent asks for a text','elicitation/create',form({answer:{type:'string'}},'What is the name of the release?')),
  request('Agent asks for a long text','elicitation/create',form({answer:{type:'string',default:'New: mugs\nFixed: cups',_meta:{'app.circus/multiline':true}}},'Notes of the release')),
  request('Agent asks for a choice','elicitation/create',form({answer:{type:'string',oneOf:[{const:'a',title:'Ledger'},{const:'b',title:'Webhook'}]}},'Which way?')),
  request('Agent asks for several choices','elicitation/create',form({answer:{type:'array',items:{anyOf:[{const:'a',title:'Start'},{const:'b',title:'Team'}]}}},'Which plans?')),
  request('Agent asks for several fields','elicitation/create',form({name:{type:'string',title:'Name'},count:{type:'integer',title:'Loaves'},gift:{type:'boolean',title:'It is a gift'}},'The order',['name'])),
  {name:'Permission in another chat',async open({host,see,pause}) {
    // The other chats connect after the open one.
    await pause(3000);
    host.ask('budget',{id:'r2',method:'session/request_permission',params:{sessionId:'budget',title:'Allow this command?',options:yesNo,subject:{type:'command',command:'npm test'}}});
    await see(['.row .word','Needs you']);
  }}
]};
