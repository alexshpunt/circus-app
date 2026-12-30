// Sample of the limits of a subscription. The week of one model has a pool of its own.
function sampleLimits(){
  const at=(days,hour)=>{const date=new Date(clock.now());date.setDate(date.getDate()+days);date.setHours(hour,40,0,0);return date.toISOString()};
  const pools=[
    {poolId:'plan',meters:[{meterId:'five_hour',window:'PT5H',usedPercent:42,resetsAt:at(1,0)},{meterId:'seven_day',window:'P7D',usedPercent:61,resetsAt:at(3,9)}]},
    {poolId:'model',label:'Opus weekly',meters:[{meterId:'seven_day',window:'P7D',usedPercent:34,resetsAt:at(3,9)}]}
  ];
  return {meters:require('limits/meters').readMeters(pools,clock.now())};
}
