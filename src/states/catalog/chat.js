module.exports = {place:'Chat',states:[
  {name:'Conversation'},
  {name:'Agent works',async open({work,step,write,see}) {
    work('retry');
    write('retry','I look at the payment first.');
    step('retry',{toolCallId:'c1',name:'bash',kind:'execute',status:'in_progress',rawInput:{command:'npm test'}});
    await see(['#chat','npm test']);
  }}
]};
