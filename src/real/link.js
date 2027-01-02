  // The connections of the page to the agent hosts: one for this computer and one for each machine that a chat uses.
  // version: that of the page.
  function connectAgents({post,listen},version){
    const THIS_COMPUTER='laptop-wsl',far=new Map(),watchers=new Set();
    let machines=[],brought;
    // Those who want to know that something happened in a session, also in one that no chat follows.
    const sessionWatchers=new Set(),entryWatchers=new Set(),newsWatchers=new Set(),unread=new Set();
    const hearFrom=machine=>(agent,session,{message})=>{
      for(const watcher of sessionWatchers)watcher({agent,session,machine,message});
      if(message?.method==='_app.circus/entries')for(const watcher of entryWatchers)watcher({agent,session,machine,entries:message.params.entries});
    };
    // isLast: the watcher knows it from before, so it is not new.
    const hearNewsFrom=machine=>({agent,message,time},isLast)=>{
      const {method,params}=message,watching=[...newsWatchers].filter(watcher=>watcher.method===method);
      for(const {watcher} of watching)watcher({agent,machine,params,time});
      if(watching.length||isLast||unread.has(method))return;
      // An extension can send the same message many times in a second.
      unread.add(method);
      console.warn(`Nothing in Circus reads the message ${method} of ${agent}, which names no session`);
    };
    const noticeWatchers=new Set(),hearNotice=notice=>{for(const watcher of noticeWatchers)watcher(notice)};
    const here=connectHost(post,hearFrom(),hearNewsFrom(),hearNotice);
    // Watches the helpers and the terminals of the user on each machine that a chat uses.
    const helperWatchers=new Set(),shellWatchers=new Set(),doneWatchers=new Set();
    function watchListsOf({api:link},machine){
      let known,gone,shells;
      link.watch(()=>{
        if(link.shells()!==shells){
          shells=link.shells();
          for(const watcher of shellWatchers)watcher();
        }
        const helpers=link.helpers(),closed=link.closed();
        if(helpers===known&&closed===gone)return;
        [known,gone]=[helpers,closed];
        for(const watcher of helperWatchers)watcher(helpers,machine,closed);
      });
    }
    // The same for the chats whose agents finished their task.
    function watchDoneOf({api:link},machine){
      let known;
      link.watch(()=>{
        const done=link.done();
        if(done===known)return;
        known=done;
        for(const watcher of doneWatchers)watcher(done,machine);
      });
    }
    // Who needs the host tells the user when it is not there.
    function bringTo({api:link}){
      if(brought)link.brought=link.whenOpen(()=>link.bring(brought,version).catch(error=>console.warn('The host did not take the extensions:',error)));
    }
    watchListsOf(here);
    watchDoneOf(here);
    // Connects again after a failure.
    function on(machine){
      if(!machine||machine===THIS_COMPUTER)return api;
      if(!far.has(machine)){
        far.set(machine,connectHost(message=>post({...message,machine}),hearFrom(machine),hearNewsFrom(machine),hearNotice));
        watchListsOf(far.get(machine),machine);
        watchDoneOf(far.get(machine),machine);
        bringTo(far.get(machine));
        post({op:'connect',machine});
      }
      return far.get(machine).api;
    }
    listen(message=>{
      if(message.op==='machines'){
        machines=message.machines;
        for(const watcher of watchers)watcher();
        return;
      }
      if(!message.machine)return here.receive(message);
      const link=far.get(message.machine);
      if(message.op==='unavailable')far.delete(message.machine);
      link?.receive(message);
    });
    const api={...here.api,on,
      get opened(){return here.api.opened},
      // Connects to this computer now. Without it the next try comes by itself after a pause.
      connect:()=>post({op:'connect'}),
      // The machines of Circus Core: {name, problem}. problem: why no agent can run there.
      machines:()=>machines,
      // This computer has no name, also in chats that name it.
      machineOf:machine=>machine===THIS_COMPUTER?undefined:machine||undefined,
      // watcher gets the helpers, their machine and the closed helpers, at first those that are known already.
      watchHelpers(watcher){
        helperWatchers.add(watcher);
        for(const [machine,{api:link}] of [[undefined,here],...far])if(link.helpers())watcher(link.helpers(),machine,link.closed());
        return ()=>helperWatchers.delete(watcher);
      },
      // The terminals of the user on a machine, in all chats. It does not connect to the machine.
      shellsOn:machine=>(machine?far.get(machine)?.api:here.api)?.shells()??[],
      watchShells(watcher){shellWatchers.add(watcher);return ()=>shellWatchers.delete(watcher)},
      // watcher gets {id, chat, title, body} when a program in a terminal of the user wants to tell something. title can be null.
      watchShellNotices(watcher){noticeWatchers.add(watcher);return ()=>noticeWatchers.delete(watcher)},
      // Ends the terminals of a chat that goes for good, as soon as each machine tells about them.
      endShells({chat,machines}){
        for(const machine of machines){
          const link=machine?on(machine):here.api,unwatch=link.watch(end);
          function end(){
            if(!link.shells())return;
            unwatch();
            for(const shell of link.shells())if(shell.chat===chat)link.endShell(shell.id).catch(error=>console.warn('A terminal did not end:',error));
          }
          end();
        }
      },
      // watcher gets the done chats and their machine, at first those that are known already. An older host never tells.
      watchDone(watcher){
        doneWatchers.add(watcher);
        for(const [machine,{api:link}] of [[undefined,here],...far])if(link.done())watcher(link.done(),machine);
        return ()=>doneWatchers.delete(watcher);
      },
      watchMachines(watcher){watchers.add(watcher);return ()=>watchers.delete(watcher)},
      // watcher gets {agent, session, machine, message} with each line of a session.
      watchSessions(watcher){sessionWatchers.add(watcher);return ()=>sessionWatchers.delete(watcher)},
      // Watches what the agents tell about themselves and not about a session, such as 'quota/status_update'. watcher gets
      // {agent, machine, params, time} with each message of this method, at first the last one of each agent.
      watchNews(method,watcher){
        const entry={method,watcher};
        newsWatchers.add(entry);
        for(const [machine,{api:link}] of [[undefined,here],...far])
          for(const {agent,message,time} of link.news())if(message.method===method)watcher({agent,machine,params:message.params,time});
        return ()=>newsWatchers.delete(entry);
      },
      // watcher gets {agent, session, machine, entries} when an extension stored data in the history of a session.
      watchEntries(watcher){entryWatchers.add(watcher);return ()=>entryWatchers.delete(watcher)},
      // Tells the host of each machine which extensions come with Circus: [{name, instructions, files}]. Its agents and circus need them.
      bring(extensions){
        brought=extensions;
        for(const link of [here,...far.values()])bringTo(link);
      }
    };
    return api;
  }
  // Each chat follows its own session.
  function connectHost(post,heard,hearNews,hearNotice){
    const screens=new Map(),waiting=new Map(),followers=new Map(),early=new Map(),histories=new Map(),watchers=new Set(),resumers=new Set(),listWatchers=new Set(),workWatchers=new Set(),news=new Map();
    let agents=[],home='',extensions=[],helpers,closed,shells,done,settings,told,changing=0,defaultPrompt,opening=0,opened,ready,fail,isOpen=false,failure,updateProblem,gone;
    const past=Promise.withResolvers();
    function expectHost(){
      opened=new Promise((resolve,reject)=>{ready=resolve;fail=reject});
      // Who needs the host tells the user about the failure. Without anybody it is no error of the page.
      opened.catch(()=>{});
    }
    expectHost();
    const place=(agent,session)=>agent+'\n'+session;
    function deliver(key,line){
      const follower=followers.get(key);
      if(follower)return follower(line);
      // A new session can report before its chat knows the ID.
      if(!opening)return;
      if(!early.has(key))early.set(key,[]);
      early.get(key).push(line);
    }
    function settle(id,error,result){
      const request=waiting.get(id);
      if(!request)return;
      waiting.delete(id);
      if(error)request.reject(error instanceof Error?error:new Error(error));else request.resolve(result);
    }
    function ask(request){
      const id=crypto.randomUUID();
      return new Promise((resolve,reject)=>{waiting.set(id,{resolve,reject});post({...request,id})});
    }
    // The same one comes again with each list of the agents.
    function takeNews(told,isLast){
      const key=place(told.agent,told.message.method);
      if(JSON.stringify(news.get(key))===JSON.stringify(told))return;
      news.set(key,told);
      hearNews(told,isLast);
    }
    const receive={
      ready(message){
        // The same list again is no change.
        const latest=(known,told=[])=>JSON.stringify(told)===JSON.stringify(known)?known:told;
        ({agents,home,extensions=[],settings:told,defaultPrompt}=message);
        // An answer to an earlier change does not know the later ones yet.
        if(!changing)settings=told;
        helpers=latest(helpers,message.helpers);
        closed=latest(closed,message.closed);
        if(message.shells)shells=latest(shells,message.shells);
        done=message.done&&latest(done,message.done);
        isOpen=true;
        failure=undefined;
        ready();
        if(!message.reading)past.resolve();
        for(const watcher of watchers)watcher();
        for(const told of message.news??[])takeNews(told,true);
      },
      news({agent,message,time}){takeNews({agent,message,time})},
      shell_notified({notice}){hearNotice(notice)},
      line({agent,session,line}){
        if(session){
          deliver(place(agent,session),line);
          heard(agent,session,line);
        }
        const {id,method,error,result}=line.message||{};
        if(line.direction==='from_agent'&&!method)settle(id,error&&Object.assign(new Error(error.data?.message??error.message),{code:error.code}),result);
      },
      history({agent,session,lines,since}){
        histories.get(place(agent,session))?.({lines,since});
        histories.delete(place(agent,session));
      },
      // The answers to what the agents got from the host before never come.
      restarted(){
        for(const id of [...waiting.keys()])settle(id,Object.assign(new Error('The agent host restarted'),{isRestart:true}));
        for(const resume of resumers)resume();
      },
      work_changed({topic}){for(const watcher of workWatchers)watcher(topic)},
      list_changed(){for(const watcher of listWatchers)watcher()},
      // The host can come later.
      unavailable({message}){
        if(isOpen)return;
        const failed=fail;
        failure=new Error(message);
        expectHost();
        failed(failure);
      },
      // The server of a page in the browser. Without a message it is there again.
      gone({message}){
        gone=message;
        for(const watcher of watchers)watcher();
      },
      core_update({problem}){
        updateProblem=problem;
        for(const watcher of watchers)watcher();
      },
      done({id,result}){settle(id,undefined,result)},
      terminal({id,...news}){screens.get(id)?.(news)},
      error({id,message}){
        settle(id,message);
        screens.get(id)?.({end:{reason:'lost'}});
      }
    };
    const api={
      // Fails with each try that fails. After it, this is the promise of the next try.
      get opened(){return opened},
      // Why the last try failed, also for a chat that opens after it.
      failure:()=>failure,
      // Does the work once, when the host is there. Resolves after it.
      async whenOpen(work){
        while(!isOpen)await opened.catch(()=>{});
        return work();
      },
      // Why Circus Core is older than Circus wants. Nothing while the update runs and after it.
      updateProblem:()=>updateProblem,
      // Why no message reaches the agents now.
      gone:()=>gone,
      updateCore:()=>post({op:'update_core'}),
      // The options of the agents are known, unless no agent told them yet.
      learned:past.promise,
      agents:()=>agents,
      // The last message of each kind that an agent sent about itself: [{agent, message, time}].
      news:()=>[...news.values()],
      // The home of the user on the machine.
      home:()=>home,
      // The extensions of the machine: their names, titles and the addresses of their scripts.
      extensions:()=>extensions,
      // The chats that agents started: {agent, session, folder, title, owner:{agent, session}, with_user}. Nothing until
      // the host told them.
      helpers:()=>helpers,
      // The helpers that their owners closed for good: {agent, session}.
      closed:()=>closed,
      // The terminals that the user started, in all chats: {id, chat, number, started_at, ended_at, exit_code,
      // folder}. folder: where it works now. Nothing from an older host.
      shells:()=>shells,
      // Resolves when the list has the new one.
      startShell:(terminal,chat,folder)=>ask({op:'start_shell',terminal,chat,folder}),
      endShell:terminal=>ask({op:'end_shell',terminal}),
      // The agents of the product on this machine: {id, program, version, command}. Nothing from an older host.
      installs:versions=>ask({op:'installs',message:{versions}}),
      // Runs the command of the agent in a terminal, which is in shells() as the chat "install:<agent>".
      install:(terminal,agent)=>ask({op:'install',terminal,agent}),
      // The chats whose agents finished the task of their user: {agent, session, time}. Nothing from an older host.
      done:()=>done,
      // The user is done with a helper: its owner hears of its stops again.
      giveBack:session=>ask({op:'give_back',session}),
      // The list of projects and chats that all windows share. request: {method, path, body}. Resolves with {status, body}.
      list:request=>ask({op:'list',request}),
      // What else Circus Core keeps for all windows changed, such as the clowns. watcher(topic): without a topic, all of it can be others.
      watchWork(watcher){workWatchers.add(watcher);return ()=>workWatchers.delete(watcher)},
      watchList(watcher){listWatchers.add(watcher);return ()=>listWatchers.delete(watcher)},
      settings:()=>settings,defaultPrompt:()=>defaultPrompt,
      watch(watcher){watchers.add(watcher);return ()=>watchers.delete(watcher)},
      // After a restart of the host each chat has to resume its session.
      onRestart(resume){resumers.add(resume);return ()=>resumers.delete(resume)},
      // Resolves with the result that the agent gives.
      request(agent,method,params,id=crypto.randomUUID()){
        const starts=method==='session/new';
        if(starts)opening++;
        const answer=new Promise((resolve,reject)=>waiting.set(id,{resolve,reject}));
        post({op:'send',agent,message:{id,method,params}});
        // The chat follows its new session right after the answer, before the next message arrives.
        if(starts)answer.catch(()=>{}).finally(()=>setTimeout(()=>{if(!--opening)early.clear()}));
        return answer;
      },
      notify(agent,method,params){post({op:'send',agent,message:{method,params}})},
      answer(agent,id,result){post({op:'send',agent,message:{id,result}})},
      // Finds, lists and reads the files of the machine, or opens one in a program of the user, see real/files.
      file:(action,request)=>ask({op:'file',file:{action,...request}}),
      // The change shows at once. A failure brings back what the host has.
      changeSettings(changed){
        changing++;
        settings=changed;
        for(const watcher of watchers)watcher();
        return ask({op:'change_settings',settings}).then(saved=>{
          told=saved??changed;
        }).finally(()=>{
          if(--changing)return;
          settings=told;
          for(const watcher of watchers)watcher();
        });
      },
      follow(agent,session,take){
        const key=place(agent,session);
        followers.set(key,take);
        for(const line of early.get(key)||[])take(line);
        early.delete(key);
        return ()=>{if(followers.get(key)===take)followers.delete(key)};
      },
      // A part of our own history: before this place, or the end. It does not need the agent.
      page:(agent,session,before)=>ask({op:'page',agent,session,before}),
      // The stored messages with a code block of this language in sessions: [{agent, session}], and those of the user
      // after them: [{agent, session, messages: [{from_user, id, text, time}]}]. type: also `entries`, the data of this type that an
      // extension stored in the sessions with such messages.
      blocks:(language,sessions,type)=>ask({op:'blocks',language,sessions,type}),
      // The stored messages and steps with all these words in sessions: [{agent, session, before}]: [{agent, session, count,
      // places, hits: [{id, from, quote, time}]}], see the README of the host. field: a new search of the same field stops the last one.
      search:search=>ask({op:'search',search}),
      // All helpers that agents closed, the newest first: [{agent, session, time, title, folder, owner: {agent, session}}]. An
      // older host does not tell them.
      closedChats:()=>ask({op:'closed_chats'}),
      // The end of what a terminal of an agent printed, as text.
      output:terminal=>ask({op:'output',terminal}),
      // What fills the context of a session: the parts with their sizes and their text. null if the agent does not tell it.
      context:(agent,session)=>ask({op:'context',agent,session}),
      // When the system prompt, the tools, the instruction files or the skills of a session changed, and the texts of one change.
      prompts:(agent,session)=>ask({op:'prompts',agent,session}),
      promptChanges:(agent,session,since)=>ask({op:'prompt_changes',agent,session,since}),
      // The terminals that a chat shows, see screens.js. id: that of one view of a terminal.
      terminal(message){post({op:'terminal',...message})},
      watchTerminal(id,take){screens.set(id,take)},
      leaveTerminal(id){screens.delete(id)},
      // The chat of the agent in a terminal: {agent, session, title}.
      chatIn:terminal=>ask({op:'chat_in',terminal}),
      // The ID in shells() of the terminal with this address. Nothing when the user did not start it in a chat.
      shellAt:terminal=>ask({op:'shell_at',terminal}),
      // The sessions that the agent has open in terminals: [{session, terminal}]. Only Pi tells its session.
      openSessions:agent=>ask({op:'open_sessions',agent}),
      // The address of the terminal with the agent of a session.
      addressOf:session=>ask({op:'address',session}),
      // Runs a command that an extension adds to circus, on the machine: the words after circus. Resolves with its JSON.
      async command(argv){
        await api.brought;
        return ask({op:'command',argv});
      },
      // Adds data of an extension to the history of a session. The chat gets it as a line.
      addEntry:(agent,session,type,data,extra)=>ask({op:'entry',agent,session,entry:{type,data,...extra}}),
      // data: a WAV recording in Base64. by: {source, model} for another one than the chosen one. Resolves with {text, source}.
      transcribe:(data,by)=>ask(by?{op:'transcribe_by',data,by}:{op:'transcribe',data}),
      keepTranscript:(agent,session,transcript)=>ask({op:'keep_transcript',agent,session,transcript}),
      // A server of an extension on this computer. use: an ID of who needs it. Resolves with its address.
      openServer:(extension,server,words,use)=>ask({op:'open_server',extension,server,words,use}),
      closeServer:use=>ask({op:'close_server',use}),
      bring:(extensions,version)=>ask({op:'bring',extensions,version}),
      // What the journal has of a session: {lines, since}. From the time `since` on, no line is missing.
      history(agent,session){
        return new Promise(resolve=>{
          histories.set(place(agent,session),resolve);
          post({op:'history',agent,session});
        });
      }
    };
    return {api,receive:message=>receive[message.op]?.(message)};
  }
