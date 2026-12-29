// The row of a conversation, which starts by itself and which the user can only end. The color of the wave tells whose
// turn it is: the agent has the color of the chat. Its dots mean that it works.
const callRow=$('call');
$('endCall').innerHTML=textIcon('stop');

function showCall(label,speaker){
  const note=callRow.querySelector('.note');
  if(note.textContent!==label)note.textContent=label;
  callRow.dataset.speaker=speaker;
}
// Draws until clock.cancel(). sound(n) returns the level and who speaks.
function drawCall(sound){
  let swell=0;
  return drawSound(callRow,n=>{
    const [level,speaker]=sound(n);
    // Out at once and back slowly, so that the glow follows the voice without a flicker.
    swell=Math.max(level,swell*.82);
    callRow.style.setProperty('--voice',swell.toFixed(2));
    return [level||.06,speaker];
  });
}
