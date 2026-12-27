// The review clock owns only simulation time. User input stays live on pause.
const clock = (() => {
  const jobs=new Map(), epoch=Date.now();
  let now=0, seq=0, paused=host.paused, rate=host.rate;
  let stamp=performance.now(), alarm, updating=false;
  const next=()=>[...jobs.values()].sort((a,b)=>a.at-b.at||a.id-b.id)[0];
  function sync(){if(updating)return;const t=performance.now();if(!paused)now+=(t-stamp)*rate;stamp=t}
  function schedule(){
    if(updating)return;
    window.clearTimeout(alarm);
    const job=next();
    if(!paused&&job)alarm=window.setTimeout(()=>{sync();advance(now)},Math.max(0,Math.min(200,job.at-now)/rate));
    host.changed?.(window);
  }
  function add(fn,ms,repeat=0){
    sync();const id=++seq;jobs.set(id,{id,fn,at:now+ms,repeat});schedule();return id;
  }
  function remove(id){jobs.delete(id);schedule()}
  function advance(target){
    updating=true;
    let job;
    while((job=next())&&job.at<=target){
      now=job.at;
      if(job.repeat)job.at+=job.repeat;else jobs.delete(job.id);
      job.fn();
    }
    now=target;updating=false;tickWork();stamp=performance.now();schedule();
  }
  function animations(){
    for(const a of document.getAnimations()){
      // A delayed jump has no middle to stop in. Paused there, it would never end.
      if(a.playState==='finished'||a.effect.getComputedTiming().activeDuration<=1)continue;
      a.playbackRate=rate;
      if(paused&&a.playState!=='paused')a.pause();
      if(!paused&&a.playState==='paused')a.play();
    }
  }
  function control(stop,speed){sync();paused=stop;rate=speed;animations();schedule()}
  function step(ms){
    if(!paused)return;
    const delta=ms??Math.max(0,(next()?.at??now)-now);
    animations();
    for(const a of document.getAnimations())a.currentTime=(a.currentTime||0)+delta;
    advance(now+delta);animations();
  }
  for(const name of ['animationstart','transitionrun'])document.addEventListener(name,animations,true);
  // Without a job nothing moves the time, so each reading does.
  function read(){sync();return now}
  return {control,step,now:read,date:()=>new Date(epoch+read()),pending:()=>jobs.size>0,
    after:(fn,ms)=>add(fn,ms),every:(fn,ms)=>add(fn,ms,ms),cancel:remove};
})();
