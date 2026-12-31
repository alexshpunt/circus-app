// The world that a state begins with, when it says nothing else: a user with a shop, three agents and some chats.
const createDisk = require('disk');
const HOME = '/home/ada',SHOP = HOME + '/shop';
const minutesAgo = minutes => new Date(Date.now() - minutes * 60_000).toISOString();
const text = words => [{type:'text',text:words}];

const select = (id, name, currentValue, options) => ({configId:id,category:id,name,type:'select',currentValue,options:Object.entries(options).map(([value,name]) => ({value,name}))});
const levels = {low:'low',medium:'medium',high:'high'};
const agents = () => [
  {id:'pi',name:'Pi',options:[select('model','Model','anthropic/claude-sonnet-5',{'anthropic/claude-sonnet-5':'claude-sonnet-5','openai/gpt-6.3':'gpt-6.3'}),select('thought_level','Reasoning','medium',levels)]},
  {id:'claude',name:'Claude Code',options:[select('model','Model','opus',{opus:'Opus',sonnet:'Sonnet'}),select('thought_level','Reasoning','high',levels)]},
  {id:'codex',name:'Codex',options:[select('model','Model','gpt-6.3-codex',{'gpt-6.3-codex':'gpt-6.3-codex'}),select('thought_level','Reasoning','medium',levels)]}
];
const files = {
  'README.md':'# Shop\n\nSells bread and cakes.\n\n- `npm start` runs it\n- `npm test` runs the tests\n',
  'src/pay.js':"import { charge } from './bank.js';\n\n// One order pays once.\nexport async function pay(order) {\n  if (order.paid) return order;\n  const receipt = await charge(order.total, order.id);\n  return { ...order, paid: true, receipt };\n}\n",
  'src/bank.js':"export async function charge(total, id) {\n  const answer = await fetch('/charge', { method: 'POST', body: JSON.stringify({ total, id }) });\n  return answer.json();\n}\n",
  'prices.csv':'Product,Price\nBread,3.20\nCake,18.00\nRoll,0.90\n',
  'index.html':'<!doctype html><title>Shop</title><style>body{font:18px sans-serif;padding:32px}button{font:inherit;padding:8px 16px}</style><h1>Fresh bread</h1><p>Every morning from six.</p><button>Order</button>',
  'logo.svg':'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" rx="24" fill="#f3d9a4"/><circle cx="120" cy="80" r="48" fill="#b8651b"/></svg>'
};
const said = (minutes, from_user, words) => ({from_user,text:words,time:minutesAgo(minutes)});
const talks = () => ({
  retry:[said(42,true,'How can we avoid charging twice on a retry?'),said(41,false,'Use the same order ID on every retry. Store the result of the payment against that ID before you confirm the order.\n\nThe place for it is [src/pay.js](src/pay.js:4).')],
  budget:[said(90,true,'Split $2,000 between design, hosting and ads.'),said(89,false,'| Item | Budget |\n| --- | ---: |\n| Design | $900 |\n| Hosting | $100 |\n| Ads | $1,000 |')],
  tiles:[said(600,true,'How much tile do we need for 8 square meters?'),said(599,false,'Allow 10% for cuts and breakage: **8.8 m²**. Round up to full boxes from one batch.')]
});

/** A chat of the list. The ID of its session is also the name of its talk. */
const chat = (session, name, agent = 'pi', extra = {}) => ({type:'topic',id:session,name,harness:agent,path:extra.folder ?? SHOP,parked:false,awake:true,session,children:[],expanded:true,...extra});
const project = (name, children, extra) => ({type:'group',id:'project-' + name,name,path:SHOP,children,expanded:true,...extra});
const newChat = () => ({type:'topic',id:'new',name:'New chat',main:true,path:'',parked:false,harness:null,awake:true,children:[],expanded:true});

/** What the window gets at its start, so that it has these chats and projects. */
function restoreList(items, selected, window) {
  const sessions = {};
  const copy = ({session,machine,folder,state,draft,saved,...item}) => {
    if (session) sessions[window + ':' + item.id] = {session:{id:window + ':' + item.id,synthetic:true,title:item.name,
      real:{session},state:{harness:item.harness,folder:folder ?? item.path,...(machine && {machine}),...(item.clown && {clown:item.clown}),...state},...saved},
      draft:{attached:[],refs:[],text:'',start:0,end:0,...draft}};
    return {...item,children:item.children.map(copy)};
  };
  return {projects:{root:{type:'root',id:'root',name:'top level',children:items.map(copy),expanded:true},selected,answered:{},agents:true,serial:1000,scroll:0,sessions}};
}
const list = () => [newChat(),
  project('Shop',[chat('retry','Payment retries'),chat('budget','Budget','claude')],{appearance:{icon:'Planet',color:'Violet'}}),
  chat('tiles','Bathroom tiles','codex')];

module.exports = {HOME,SHOP,createDisk,minutesAgo,text,select,agents,files,talks,said,chat,project,newChat,list,restoreList};
