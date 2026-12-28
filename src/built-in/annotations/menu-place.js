// Finds the place of the menu for a point or a drawing. It never covers what the comment is about if there is any
// other place, stays inside the room, and is as near to the anchor as possible. All values are pixels of the window.
// A little more distance is better than another end of the drawing.
const gaps=[8,20,32],sides=['below','above','right','left'];
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
const covered=(box,list)=>list.reduce((sum,item)=>sum+overlap(box,item),0);

module.exports=function menuPlace({width,height,room,anchor,whole=anchor,side,own,others},kept){
  const clamp=(value,low,high)=>Math.max(low,Math.min(value,high));
  const options=[];
  // At the anchor, or at another side of the whole drawing if the anchor has no room.
  for(const at of new Set([anchor,whole]))for(const name of kept?[kept]:[side,...sides.filter(name=>name!==side)]){
    const upright=name==='below'||name==='above';
    // In the middle of the anchor, then from its start, then to its end.
    for(const share of [.5,0,1])for(const gap of gaps){
      const along=upright?at.left+(at.right-at.left)*share-width*share:at.top+(at.bottom-at.top)*share-height*share;
      const left=clamp(upright?along:name==='right'?at.right+gap:at.left-gap-width,room.left,room.right-width);
      const top=clamp(upright?name==='below'?at.bottom+gap:at.top-gap-height:along,room.top,room.bottom-height);
      const box={left,top,right:left+width,bottom:top+height};
      const away=Math.hypot(Math.max(0,anchor.left-box.right,left-anchor.right),Math.max(0,anchor.top-box.bottom,top-anchor.bottom));
      options.push({left,top,side:name,cost:covered(box,own)*50+covered(box,others)*.05+away+(name===side?0:12)+(share===.5?0:4)});
    }
  }
  return options.reduce((best,option)=>option.cost<best.cost?option:best);
};
