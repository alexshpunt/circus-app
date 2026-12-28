// Both documents are local fixtures. Only the authored example below renders as HTML.
function reviewDocuments(){
  const brief=`# Fieldwork pricing

Photographers should be able to pick a plan, compare billing options and start a trial without entering payment details.

## Plans

- **Solo** is for independent photographers. Include 20 GB of storage and private galleries for clients.
- **Studio** is for teams of up to five. Include 200 GB of shared storage and a custom domain.

## Billing

Show monthly prices first. Solo costs **$10** and Studio costs **$25** per month for the whole workspace.

Yearly billing saves 20%. Show the monthly equivalent and charge the full year up front.

> A studio with five members pays $240 per year in total, not per person.

## Trial

Give both plans the same 14-day trial. Do not ask for a card. At the end of the trial, keep galleries private until the owner picks a plan.

## Before launch

1. Compare both prices at each billing interval.
2. Check that the selected plan carries over to the trial.
3. Make sure a visitor can read the cancellation terms before signing up.`;
  const html=`<div class="pricing" data-scope="Pricing">
    <div class="brand"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 21V10L11 1h11L2 21ZM10 21l12-12v12Z"/></svg>Fieldwork</div>
    <h1>Find your plan</h1>
    <p>Try any plan free for <span class="trial-length">14 days</span>. No card required.</p>
    <div class="billing" role="group" aria-label="Billing interval" data-scope="Billing">
      <button aria-pressed="true">Monthly</button><button aria-pressed="false">Yearly · Save 20%</button>
    </div>
    <div class="plans">
      <section data-scope="Solo">
        <h2>Solo</h2><p class="price"><strong>$10</strong> / month</p>
        <p class="cycle">Billed monthly</p>
        <ul><li>1 photographer</li><li>20 GB of storage</li><li>Private galleries</li></ul>
        <button>Try Solo</button>
      </section>
      <section data-scope="Studio">
        <h2>Studio</h2><p class="price"><strong>$25</strong> / month</p>
        <p class="cycle">Billed monthly</p>
        <ul><li>Up to 5 members</li><li>200 GB of storage</li><li>Custom domain</li></ul>
        <button>Try Studio</button>
      </section>
    </div>
    <section class="trial" hidden><h2></h2><p>Invite your first client to a gallery. You can pick a billing plan when your trial ends.</p><button>Back to plans</button></section>
    <div class="faq" data-scope="FAQ">
      <details><summary>What happens after the trial?</summary><p>Your galleries stay private until you choose a plan. We won’t charge you automatically.</p></details>
      <details><summary>Can I cancel at any time?</summary><p>Yes. You can keep using Fieldwork until the end of your billing period.</p></details>
      <details><summary>Is Studio priced per person?</summary><p>No. The price covers the whole studio, including up to five members.</p></details>
    </div>
  </div>`;
  const page=document.createElement('div');
  page.innerHTML=html;
  const note=document.createElement('div');
  note.innerHTML='<div class="md">'+draftEditor.render(brief)+'</div>';
  const billing=page.querySelectorAll('.billing button');
  const plans=page.querySelectorAll('.plans section');
  billing.forEach((button,index)=>button.onclick=()=>{
    billing.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    plans.forEach((plan,i)=>{
      const price=(i?25:10)*(index?.8:1);
      plan.querySelector('strong').firstChild.data='$'+price;
      plan.querySelector('.cycle').firstChild.data=index?'$'+price*12+' per year':'Billed monthly';
    });
  });
  const trial=page.querySelector('.trial');
  plans.forEach(plan=>plan.querySelector('button').onclick=()=>{
    trial.hidden=false;
    trial.dataset.scope=plan.dataset.scope;
    trial.querySelector('h2').textContent=plan.dataset.scope+' · 14 days free';
    trial.scrollIntoView({block:'nearest'});
    trial.querySelector('button').focus({preventScroll:true});
    trial.querySelector('button').onclick=()=>{trial.hidden=true;plan.querySelector('button').focus()};
  });
  // Parts of the page are closed at first.
  const places={bring({target}){
    const details=target.closest('details');
    if(details)details.open=true;
    if(trial.contains(target))trial.hidden=false;
    target.scrollIntoView({block:'center',inline:'nearest'});
  }};
  return [
    {name:'Pricing.html',href:'#pricing-html',page,source:html,places,parts:'.brand,.billing,.plans,.faq'},
    {name:'Brief.md',href:'#pricing-md',page:note,source:brief},
    {name:'Mobile.png',href:'#pricing-png',page:document.createElement('div'),picture:samplePicture()},
    {name:'Switch.mp4',href:'#pricing-mp4',page:document.createElement('div'),film:sampleVideo()},
    {name:'Saving.gif',href:'#pricing-gif',page:document.createElement('div'),film:sampleGif()},
    {name:'Welcome.wav',href:'#pricing-wav',page:document.createElement('div'),sound:require('document-review/sound-sample')()},
    {name:'Camera.glb',href:'#pricing-glb',page:document.createElement('div'),model:require('document-review/model-sample')}
  ];
}

function pricingAnswer({scope,quote},question){
  const context=question+' '+quote+' '+scope;
  if(/cancel|отмен/i.test(context))return 'Cancellation stops the next renewal. Access continues until the current billing period ends.';
  if(/year|annual|20%|год|скид|сумм|выгод/i.test(context))return 'Solo drops from $120 to $96 per year. Studio drops from $300 to $240. I’d keep the annual total next to the monthly rate so the up-front charge is clear.';
  if(/trial|14|card|проб|карт|дней/i.test(context))return 'Both plans include 14 days without a card. After that, galleries stay private until the owner chooses a plan. There’s no automatic charge.';
  if(/studio|member|person|команд|человек/i.test(context))return 'Studio is $25 per month for the whole team, not per seat. “Up to 5 members” includes the owner.';
  if(/solo|storage|GB|мест/i.test(context))return 'Solo includes one photographer, 20 GB and private client galleries. Studio adds shared storage and a custom domain.';
  return 'The brief prioritizes comparing the two plans before signup. I’d keep the prices and trial terms visible together, and leave the longer details in the FAQ.';
}
