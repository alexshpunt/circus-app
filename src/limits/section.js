// The section Limits of the tab Usage: the used part of each limit and when it starts again.
const limitsNow=()=>real?agentLimits.now():sampleLimits();
const limitClass=({isNear,isFull})=>isFull?'full':isNear?'near':'';
const limitsSection=(()=>{
  const {timeText}=require('limits/meters');
  const {view,body}=usageSection('usageLimits','Limits <small></small>');
  view.classList.add('usage-limits');
  const owner=view.querySelector('h3 small');
  let painted;
  function meterHtml(meter){
    const {name,percent,resetsAt}=meter,time=resetsAt&&timeText(resetsAt,Date.now());
    const reset=time?`<small>Resets ${time.includes(',')?'on':'at'} ${time}</small>`:'';
    return `<div class="meter ${limitClass(meter)}"><span id="limit-${esc(meter.poolId+'-'+meter.meterId)}">${esc(name)}</span><span>${Math.round(percent)}%</span>
      <div class="track" aria-hidden="true"><i style="width:${Math.min(100,percent)}%"></i></div>${reset}</div>`;
  }
  function update(){
    if(real)agentLimits.refresh();
    const {meters,owner:provider,isReading}=limitsNow();
    const html=meters.length?meters.map(meterHtml).join(''):isReading?'':'<p>This agent does not report its limits.</p>';
    const about=meters.length?(provider??HH().name)+', for all chats':'',next=about+html;
    if(next===painted)return;
    painted=next;
    owner.textContent=about;
    body.innerHTML=html;
  }
  return {view,update,meterHtml};
})();
// The limit that is nearest to its end, for the line below the message field. Nothing below 80 percent.
function nearLimit(){
  const near=limitsNow().meters.filter(meter=>limitClass(meter));
  return near.sort((a,b)=>b.isFull-a.isFull||b.percent-a.percent)[0];
}
