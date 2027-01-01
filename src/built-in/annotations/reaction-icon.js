// Native emoji fonts leave different margins around the same reaction.
// Crop once per glyph, then center the visible shape rather than its line box.
const reactionImages=new Map();
function reactionIcon(glyph){
  if(!reactionImages.has(glyph)){
    const canvas=document.createElement('canvas');
    const size=128;
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.font='64px "Segoe UI Emoji", sans-serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(glyph,size/2,size/2);
    const pixels=ctx.getImageData(0,0,size,size).data;
    let left=size,top=size,right=0,bottom=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      if(pixels[(y*size+x)*4+3]<32)continue;
      left=Math.min(left,x);
      top=Math.min(top,y);
      right=Math.max(right,x+1);
      bottom=Math.max(bottom,y+1);
    }
    const w=right-left,h=bottom-top;
    if(w<=0||h<=0)return '<span class="ui-emoji">'+glyph+'</span>';
    const icon=document.createElement('canvas');
    icon.width=icon.height=64;
    const scale=56/Math.max(w,h);
    icon.getContext('2d').drawImage(canvas,left,top,w,h,(64-w*scale)/2,(64-h*scale)/2,w*scale,h*scale);
    reactionImages.set(glyph,icon.toDataURL());
  }
  return '<span class="reaction-icon" aria-hidden="true" data-glyph="'+glyph+'">'+
    '<img alt="" draggable="false" src="'+reactionImages.get(glyph)+'"></span>';
}

module.exports=reactionIcon;
