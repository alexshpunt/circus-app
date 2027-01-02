// The connection of a page in an ordinary browser with the local server, see server.mjs. The preview has the same page at /live, but
// no key.
const KEY='circus.key',STANDALONE='circus.standalone';
// The address has the key, or a ticket that gives it once. They leave the address at once, so the history of the browser has none.
// A page that the server opened in a window without an address bar knows it from there too.
function readAddress(){
  const words=new URLSearchParams(location.hash.slice(1)),key=words.get('key'),ticket=words.get('ticket');
  if(words.has('window'))sessionStorage.setItem(STANDALONE,'yes');
  if(key)localStorage.setItem(KEY,key);
  if(key||ticket||words.has('window'))history.replaceState(null,'',location.pathname);
  return ticket;
}
/** Returns {send(path, value), transport}. onReturn(): the server is there again after it was gone. */
function connectServer({onReturn}){
  // No state: the states show the page of the app, and checks/server.cjs shows this one.
  const RETRY_MS=1000,GONE='The server of Circus does not run. Start it again, and this page goes on by itself. The agents work on.';
  const ticket=readAddress(),opened=ticket?redeem():Promise.resolve();
  let take,last=Promise.resolve(),isGone=false;
  async function redeem(){
    // No state: the states show the page of the app, and checks/server.cjs shows this one.
    const answer=await fetch('/ticket',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ticket})});
    if(answer.ok)localStorage.setItem(KEY,(await answer.json()).key);
  }
  // A phone installs the page as an app. It has a storage of its own there, so the address of the app has the key of this device.
  opened.then(()=>{
    const key=location.protocol==='https:'&&localStorage.getItem(KEY);
    document.head.append(Object.assign(document.createElement('link'),{rel:'manifest',href:'/manifest.webmanifest'+(key?'?key='+encodeURIComponent(key):'')}));
  });
  async function ask(path,options={}){
    await opened;
    const key=localStorage.getItem(KEY);
    // No state: the states show the page of the app, and checks/server.cjs shows this one.
    const answer=await fetch(path,{...options,headers:{...options.headers,...key&&{authorization:'Bearer '+key}}});
    // The page cannot do anything without the key, and this page tells how to get it.
    if(answer.status===401)location.replace('/key');
    return answer;
  }
  // No state: the states show the page of the app, and checks/server.cjs shows this one.
  const send=(path,value)=>ask(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(value)});
  async function post(message){
    try{await send('/live/messages',message)}
    catch{take({op:'error',id:message.id??message.message?.id,message:GONE})}
  }
  // An EventSource cannot send the key.
  async function readLines(){
    const answer=await ask('/live/lines');
    // No state: the states show the page of the app, and checks/server.cjs shows this one.
    if(!answer.ok)throw new Error('The server answered '+answer.status);
    if(isGone){
      isGone=false;
      take({op:'gone'});
      onReturn();
    }
    const reader=answer.body.pipeThrough(new TextDecoderStream()).getReader();
    // A long line comes in many pieces.
    let pieces=[];
    for(;;){
      const {value,done}=await reader.read();
      if(done)return;
      const [end,...lines]=value.split('\n');
      pieces.push(end);
      for(const line of lines){
        const text=pieces.join('');
        pieces=[line];
        if(text.startsWith('data: '))take(JSON.parse(text.slice('data: '.length)));
      }
    }
  }
  async function listen(receive){
    take=receive;
    for(;;){
      try{await readLines()}
      // No state: the states show the page of the app, and checks/server.cjs shows this one.
      catch(error){console.warn('The server of Circus is gone:',error)}
      if(!isGone){
        isGone=true;
        // A chat that waits for the first connection hears of it too.
        take({op:'unavailable',message:GONE});
        take({op:'gone',message:GONE});
      }
      await new Promise(resolve=>setTimeout(resolve,RETRY_MS));
    }
  }
  return {send,transport:{
    // One after the other: two keys must not change their places.
    post(message){last=last.then(()=>post(message))},
    listen
  }};
}
