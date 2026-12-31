const INSTALLED = {version:'0.2.10',commit:'aaaaaaaaaaaa',checkedAt:new Date().toISOString(),work:null,ready:null,error:null};
const update = (name, state, last) => ({name,async open(stage) {
  stage.host.fromApp({type:'update',...INSTALLED,...state});
  await last?.(stage);
}});
module.exports = {place:'Updates',states:[
  update('New version is ready',{ready:{version:'0.2.11',commit:'bbbbbbbbbbbb'}},({see}) => see(['button','Update']))
]};
