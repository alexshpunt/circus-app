// Invented servers for the prototype. They answer as Circus Core does, after the time that a real server needs.
const tools = lines => lines.map(([name,description,changes]) => ({name,description,changes:!!changes,on:true}));
const KNOWN = {
  notion:tools([['search','Finds pages and databases by words'],['fetch','Reads a page'],['create_pages','Makes new pages',true],['update_page','Changes a page',true],['create_comment','Writes a comment',true]]),
  playwright:tools([['navigate','Opens an address'],['snapshot','Reads the page'],['click','Clicks on an element',true],['take_screenshot','Makes a picture of the page']]),
  sentry:tools([['search_issues','Finds errors of a project'],['get_issue','Reads an error with its trace'],['update_issue','Changes the state of an error',true]]),
  postgres:tools([['query','Runs a query that only reads'],['list_tables','Lists the tables']])
};
const toolsOf = name => structuredClone(KNOWN[name] ?? tools([['search','Finds something'],['get','Reads one thing'],['update','Changes one thing',true]]));
const FOUND = [
  {key:'notion',name:'notion',address:'https://mcp.notion.com/mcp',agents:['claude','codex']},
  {key:'linear',name:'linear',address:'https://mcp.linear.app/mcp',agents:['claude']},
  {key:'chrome',name:'chrome-devtools',address:'npx -y chrome-devtools-mcp@latest',agents:['opencode']},
  {key:'drawio',name:'drawio',address:'npx -y @drawio/mcp',agents:['codex','opencode']}
];

/** after(ms, run): runs it later. faults.login: the next login fails. */
module.exports = function createMcpSamples({after}) {
  const watchers = new Set(),faults = {login:false},removed = new Map();
  const tell = () => watchers.forEach(run => run());
  const isWeb = address => /^https?:/.test(address);
  const make = values => ({note:'',on:true,secrets:'',state:'connecting',reason:null,url:null,login:false,account:null,tools:[],is_web:isWeb(values.address),...values});
  let number = 0,servers = [
    make({id:'notion',name:'notion',address:'https://mcp.notion.com/mcp',note:'Pages and databases of the team',state:'ready',login:true,account:'ada@example.com',tools:toolsOf('notion')}),
    make({id:'sentry',name:'sentry',address:'https://mcp.sentry.dev/mcp',note:'Errors of the running shop',state:'login'}),
    make({id:'postgres',name:'postgres',address:'npx -y postgres-mcp --read-only',note:'The database of the shop, only to read',state:'failed',reason:'The command ended with code 1: DATABASE_URL is not set'}),
    make({id:'playwright',name:'playwright',address:'npx -y @playwright/mcp@latest',note:'A browser for tests',on:false,state:'off'})
  ];
  const attempts = new Map();
  /** A later attempt or a cancellation makes this one void. */
  function later(server, ms, run) {
    const attempt = ++number;
    attempts.set(server.id,attempt);
    after(ms,() => { if (attempts.get(server.id) === attempt) { run(); tell(); } });
  }
  const set = (server, values) => Object.assign(server,{reason:null,url:null},values);
  function connect(server) {
    set(server,{state:'connecting'});
    later(server,1200,() => {
      if (server.is_web && !server.login && !server.secrets) set(server,{state:'login'});
      else if (server.address.includes('fail')) set(server,{state:'failed',reason:'The server did not answer in 30 seconds'});
      else set(server,{state:'ready',tools:server.tools.length ? server.tools : toolsOf(server.name)});
    });
  }
  const acts = {
    retry:connect,
    login(server) {
      const isFault = faults.login;
      faults.login = false;
      set(server,{state:'waiting'});
      later(server,2500,() => {
        if (isFault) return set(server,{state:'login',reason:'The login page was closed'});
        Object.assign(server,{login:true,account:'ada@example.com'});
        connect(server);
      });
    },
    cancel(server) { attempts.delete(server.id); set(server,{state:'login'}); },
    logout(server) { attempts.delete(server.id); set(server,{login:false,account:null,state:server.on ? 'login' : 'off'}); },
    remove(server) {
      attempts.delete(server.id);
      removed.set(server.id,[servers.indexOf(server),server]);
      servers = servers.filter(other => other !== server);
    }
  };
  function add({name,address,note = '',secrets = ''}) {
    const server = make({id:'added-' + ++number,name,address,note,secrets});
    servers.push(server);
    connect(server);
    return server.id;
  }
  function answer(method, path, body) {
    const [,,id,what] = path.split('/');
    if (path === '/mcp') return method === 'GET' ? {servers} : {id:add(body)};
    if (path === '/mcp/check') return {};
    if (path === '/mcp/found') return method === 'GET'
      ? {servers:FOUND.map(offer => ({...offer,is_there:servers.some(({address}) => address === offer.address)}))}
      : {ids:FOUND.filter(({key}) => body.keys.includes(key)).map(add)};
    if (what === 'restore') {
      const [at,server] = removed.get(id);
      servers.splice(at,0,server);
      if (['connecting','waiting'].includes(server.state)) connect(server);
      return {};
    }
    const server = servers.find(server => server.id === id);
    if (what) acts[what](server);
    else {
      const {tool,...values} = body;
      if (tool) server.tools.find(({name}) => name === tool.name).on = tool.on;
      Object.assign(server,values);
      if (values.on === false) { attempts.delete(id); set(server,{state:'off'}); }
      else if (values.on || values.secrets !== undefined && server.on) connect(server);
    }
    return {};
  }
  return {
    faults,openPage() {},
    async ask({method,path,body}) {
      const result = structuredClone(answer(method,path,body));
      if (method === 'POST') setTimeout(tell);
      return {status:200,body:result};
    },
    watch(run) { watchers.add(run); return () => watchers.delete(run); }
  };
};
