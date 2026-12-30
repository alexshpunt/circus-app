// The section This chat of the tab Usage: the tokens of the whole chat and their sum in money, as the agent tells them.
const spendingSection=(()=>{
  const {view,body}=usageSection('usageSpending','This chat');
  let painted;
  function money({amount,currency}){
    const format=value=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(value);
    return amount>0&&amount<.01?'< '+format(.01):format(amount);
  }
  // Only an API key pays this sum. In all other cases it must not look like money that is gone.
  function sumHtml({cost,subscription}){
    const paid=subscription===false,agent=esc(HH().name);
    const note=paid?'The agent reports this sum. The account of the API key pays it.':
      subscription?'Your subscription covers this. You do not pay this sum.':
      `${agent} does not say if a subscription covers this sum.`;
    return {row:`<dt class="sum">${paid?'Cost':'At API prices'}</dt><dd class="sum">${esc(money(cost))}</dd>`,note};
  }
  function html({tokens,cost,subscription}){
    const agent=esc(HH().name);
    if(!tokens&&!cost)return `<p>${agent} does not report the tokens and the cost of a chat.</p>`;
    const row=(name,count,look='')=>count===undefined?'':`<dt${look}>${name}</dt><dd>${tokenCount(count)}</dd>`;
    const counts=tokens?row('Input',tokens.input)+row('of it from the cache',tokens.cached,' class="within"')+row('Output',tokens.output):'';
    const sum=cost&&sumHtml({cost,subscription});
    return `<dl>${counts}${sum?sum.row:''}</dl><p>${sum?sum.note:agent+' does not report the cost.'}</p>`;
  }
  function update(){
    const next=html((real?real.spent(true):sampleSpending())??{});
    if(next===painted)return;
    painted=next;
    body.innerHTML=next;
  }
  return {view,update};
})();
