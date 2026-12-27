// This computer is the first machine. The connection adds the others, the folders and the agents with their models.
const MACHINES=[{id:'laptop-wsl',name:'This computer · WSL',here:'WSL',ok:true}];
const FOLDERS={'laptop-wsl':[]};
const HARNESSES={'laptop-wsl':[['pi','Pi'],['claude','Claude Code'],['codex','Codex']].map(([id,name])=>({id,name,models:[],levels:[]}))};
const levelsFor=agent=>agent.levels;
// A chat with an agent replaces these.
const modelCatalog={list:()=>[],find:key=>({key,id:key,from:''}),recent:()=>[]};
const defaultLevel=()=>'medium';
