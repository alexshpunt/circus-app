// The menu of models: the providers with their models, and the facts about the marked model. The form is choiceMenu().
// used is the size of the chat in thousands of tokens. none: the name of the row for no model, only where the user can
// leave it out. pick() gets undefined for it. stays: see choice-menu.js.
// An agent can tell a size of 1048576 tokens and a price of 0.075 dollars.
const modelSize=n=>Math.round(n)>=1000?+(n/1000).toFixed(1)+'M':Math.round(n)+'k';
const modelPrice=n=>'$'+n.toLocaleString('en-US',{minimumFractionDigits:n<1?2:0,maximumFractionDigits:3});
function modelPicker({models,current,recent,none,used=0,canCompact,pick,compactAndPick,stays}){
  const providers=[...new Set(models.map(({from})=>from))],many=providers.length>1,isSmall=({size})=>size<used;
  const chatSize=modelSize(used);
  const rowOf=model=>({id:model.key,name:model.id,words:model.key,from:model.from,note:model.size&&modelSize(model.size),isSmall:isSmall(model),model});
  const groups=many?providers.map(name=>({name,rows:models.filter(({from})=>from===name).map(rowOf)})):[{name:providers[0],rows:models.map(rowOf)}];
  if(many&&recent.length)groups.unshift({name:'Recent',isMixed:true,rows:recent.map(rowOf)});

  function facts({model}){
    if(!model)return '';
    if(isSmall(model))return `Too small for this chat (${chatSize})`;
    const {images,input,output}=model;
    return [images!==undefined&&(images?'Text and images':'Text only'),input!==undefined&&`${modelPrice(input)} in, ${modelPrice(output)} out per 1M`].filter(Boolean).join(' · ');
  }
  return choiceMenu({
    stays,
    name:'models',label:'Models',groups,current,general:none?[{id:undefined,name:none}]:[],
    start:many&&recent.length?'Recent':models.find(({key})=>key===current)?.from,
    search:models.length>10?'Search models and providers':undefined,
    // An agent can tell only the names of its models.
    facts:!stays&&models.some(model=>model.size||facts({model}))?facts:undefined,
    // The chat does not fit. Ask here, not after the switch.
    question:({model})=>model&&isSmall(model)?{
      text:`This chat has ${chatSize} tokens, and the model takes ${modelSize(model.size)}.`,
      buttons:[{name:'Compact and switch',title:canCompact?'Make the chat shorter first':'Wait until the agent stops',off:!canCompact,run:()=>compactAndPick(model.key)}]
    }:undefined,
    pick:({id})=>pick(id)
  });
}
