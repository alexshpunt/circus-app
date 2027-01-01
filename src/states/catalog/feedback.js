const feedback = (name,kind,after,width) => ({
  name,width,world:{start:{outside:true},services:{outside:() => false}},
  async open(stage) {
    const {host,press,see} = stage;
    host.fromApp({type:'update',version:'1.2.3',commit:'aaaaaaaaaaaa'});
    if (width) await press('#sidebarToggle');
    await press('#feedback');
    if (kind) await press('.feedback [value=' + kind + ']');
    await see('.feedback-head');
    await after?.(stage);
  }
});
const copy = (denied,retry) => async ({page,press,see}) => {
  let fail = denied;
  Object.defineProperty(page.navigator,'clipboard',{value:{async writeText() {
    if (fail) throw new Error('No clipboard');
  }}});
  await press('.feedback .embed-copy');
  if (fail) await see('.feedback textarea');
  if (retry) {
    fail = false;
    await press('.feedback .embed-copy');
  }
  if (!fail) await see(['.feedback small','Copied']);
};
async function browserFailure({press,see}) {
  await press('.feedback [value=open]');
  await see('.feedback-error');
}

module.exports = {place:'Feedback',states:[
  feedback('Choices'),
  feedback('Narrow choices',null,null,360),
  feedback('Report a bug','bug'),
  feedback('Narrow report','bug',null,360),
  feedback('Suggest an idea','idea'),
  feedback('Share other feedback','other'),
  feedback('Folded report','bug',({press}) => press('.feedback summary')),
  feedback('Report copied','bug',copy(false)),
  feedback('No clipboard access','bug',copy(true)),
  feedback('Copied after retry','bug',copy(true,true)),
  feedback('Browser did not open','bug',browserFailure),
  feedback('Discussions did not open','idea',browserFailure),
  {name:'After a crash',width:360,world:{start:{crash:'1.2.2'}},open:({see}) => see(['.feedback','WINDOW_EXIT'])},
  {name:'Internal error',async open({page,see}) {
    page.fromApp({type:'update',version:'1.2.3',commit:'aaaaaaaaaaaa'});
    page.dispatchEvent(new page.ErrorEvent('error',{error:new page.Error()}));
    await see(['.feedback','JS_ERROR']);
  }}
]};
