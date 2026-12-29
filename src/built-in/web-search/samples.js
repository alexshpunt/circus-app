// The services in the prototype. Any key is good here, and none is kept.
const SERVICES = [
  {id:'serper',name:'Serper',about:'The results of Google. Pages, pictures and pictures that look alike.',keyPage:'https://serper.dev/api-keys',hasPictures:true,isReady:true},
  {id:'brave',name:'Brave',about:'An index of its own. Pages and pictures.',keyPage:'https://api-dashboard.search.brave.com/app/keys',hasPictures:true},
  {id:'tavily',name:'Tavily',about:'Made for agents, with longer texts. Pages only, up to 20 for a search.',keyPage:'https://app.tavily.com'},
  {id:'exa',name:'Exa',about:'Finds pages by their meaning, with longer texts. Pages only.',keyPage:'https://dashboard.exa.ai/api-keys'},
  {id:'parallel',name:'Parallel',about:'Made for agents, with longer texts. Pages only.',keyPage:'https://platform.parallel.ai'}
];
let chosen = 'serper';

module.exports = async function sampleCommand([,action,id]) {
  const ready = SERVICES.filter(({isReady}) => isReady);
  if (action === 'credit') return {services:ready.map(({id,name,keyPage}) => ({id,name,page:keyPage,text:id === 'serper' ? '1,200 credits left.' : 'The balance is only on its website.'}))};
  const service = SERVICES.find(service => service.id === id);
  if (action === 'connect') {
    service.isReady = true;
    if (!ready.length) chosen = id;
  }
  if (action === 'forget') service.isReady = false;
  if (action === 'use') chosen = id;
  const left = SERVICES.filter(({isReady}) => isReady);
  return {used:(left.find(({id}) => id === chosen) ?? left[0])?.id ?? null,services:SERVICES.map(service => ({...service,isReady:!!service.isReady}))};
};
