// A question of the agent. Settings → Extensions shows it next to the switch.
module.exports = ({show}) => show(`<section class="ask"><div class="ask-head"><div class="ask-prompt">Which plan comes first?</div></div>
  <div class="ask-options">${['Monthly','Yearly'].map((name,index) =>
    `<button class="view-row ask-row"><small class="ask-key">${index + 1}</small><span>${name}</span></button>`).join('')}</div></section>`,require('./styles'));
