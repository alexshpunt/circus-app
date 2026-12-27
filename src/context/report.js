// What a harness reports about its context. The window only draws it: a missing part, size or text stays missing.
function contextReport(){
  if(real){
    const {used,size}=real.usage()??{used:0};
    return {percent:size?used/size*100:0,used:size&&used,limit:size};
  }
  return sampleReport();
}
