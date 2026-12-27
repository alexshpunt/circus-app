// A synthetic jingle of a page that opens. It has three mistakes: a click between two notes, a chord that is too loud
// and an end without a fade.
const rate=44100,length=8.4;

function samples(){
  const data=new Float32Array(rate*length);
  // A wooden bar: the tone and one high overtone that fades sooner.
  function note(at,pitch,gain=.3){
    const start=Math.round(at*rate),end=Math.min(data.length,start+rate*2.2);
    for(let i=start;i<end;i++){
      const t=(i-start)/rate,turn=2*Math.PI*pitch*t;
      data[i]+=gain*Math.min(1,t*400)*(Math.sin(turn)*Math.exp(-3*t)+.3*Math.sin(turn*3.93)*Math.exp(-14*t));
    }
  }
  function chord(from,to,pitches,gain=.05){
    for(let i=Math.round(from*rate);i<Math.min(data.length,to*rate);i++){
      const t=i/rate,level=gain*Math.min(1,(t-from)*2.5)*Math.min(1,Math.max(0,(to-t)*2.5));
      for(const pitch of pitches)data[i]+=level*(Math.sin(2*Math.PI*pitch*t)+Math.sin(2*Math.PI*pitch*1.004*t));
    }
  }
  [[.1,392],[.45,493.9],[.8,587.3],[1.15,784],[1.85,659.3],[2.2,587.3],[2.55,493.9],[3.6,440],[3.95,523.3],[4.3,659.3],[6.2,587.3],[6.55,784],[6.9,987.8],[7.6,1174.7]]
    .forEach(([at,pitch])=>note(at,pitch));
  chord(0,3.4,[98,196,246.9]);chord(3.3,5.1,[110,220,261.6]);chord(5.9,9.5,[98,196,293.7]);
  for(const pitch of [146.8,293.7,440,587.3])note(5,pitch,.62);
  for(let i=0;i<90;i++)data[Math.round(3.12*rate)+i]+=(i%2?-1:1)*.7*Math.exp(-i/22);
  return data.map(value=>Math.max(-1,Math.min(1,value)));
}
// A WAV file, 16 bits, one channel.
function file(data){
  const view=new DataView(new ArrayBuffer(44+data.length*2)),text=(at,value)=>[...value].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
  text(0,'RIFF');view.setUint32(4,36+data.length*2,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);
  view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,data.length*2,true);
  data.forEach((value,i)=>view.setInt16(44+i*2,value*32767,true));
  return new Blob([view],{type:'audio/wav'});
}
module.exports=()=>({length,samples,file});
