// Invented times, tokens and costs for the sample tasks, in the form in which Circus Core tells them.
const MINUTE = 60000,MODELS = [['pi','claude-opus-5-6',true],['codex','gpt-5.5-codex',true],['claude','claude-sonnet-5',false]];
/** The same number always gives the same values. Each sixth finished task was only recorded, and the work of each third one had a helper. */
module.exports = function spentOfSample({number,status,changed,chat}) {
  const seed = [...number].reduce((sum, sign) => (sum * 31 + sign.charCodeAt()) % 9973,7),isOpen = status === 'working';
  if (!isOpen && status !== 'done') return;
  const clock = (!isOpen && seed % 6 === 0 ? .4 : 6 + seed % 170) * MINUTE,worked = Math.round(clock * (.35 + seed % 50 / 100)),end = isOpen ? Date.now() : Date.parse(changed);
  const [agent,model,covered] = MODELS.find(([id]) => id === chat?.agent) ?? MODELS[seed % 3],input = Math.round(worked * 1.9);
  const usage = {agent,model,is_helper:false,input,cached:Math.round(input * .92),output:Math.round(input * .012),cost:input * 9e-7,on_subscription:covered};
  const helper = {...usage,agent:'pi',model:'claude-sonnet-5',is_helper:true,input:Math.round(input * .3),cached:Math.round(input * .25),output:Math.round(input * .004),cost:input * 2e-7,on_subscription:true};
  return {number,started:new Date(end - clock).toISOString(),ended:isOpen ? null : new Date(end).toISOString(),clock_ms:clock,worked_ms:worked,usage:seed % 3 ? [usage] : [usage,helper]};
};
