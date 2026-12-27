// A synthetic model: a small camera, built from simple solids. The unit is one millimeter.
module.exports=THREE=>{
  const {Group,Mesh,MeshStandardMaterial,MeshPhysicalMaterial,Shape,Vector2}=THREE;
  const paint=(color,roughness=.6,metalness=0)=>new MeshStandardMaterial({color,roughness,metalness});
  const skin=paint('#24352c',.85),metal=paint('#d6dad6',.32,.85),dark=paint('#1b1f1d',.45,.3),green=paint('#5fb98a',.5);
  const camera=new Group();
  function add(name,geometry,material,[x,y,z],turn){
    const mesh=new Mesh(geometry,material);
    mesh.name=name;mesh.position.set(x,y,z);if(turn)mesh.rotation.set(...turn);
    mesh.castShadow=mesh.receiveShadow=true;camera.add(mesh);
    return mesh;
  }
  // A plate with round corners, in the middle of its place.
  function slab(width,height,depth,radius,bevel=1){
    const w=width/2-bevel,h=height/2-bevel,shape=new Shape(),r=radius;
    shape.moveTo(-w+r,-h).lineTo(w-r,-h).quadraticCurveTo(w,-h,w,-h+r).lineTo(w,h-r).quadraticCurveTo(w,h,w-r,h)
      .lineTo(-w+r,h).quadraticCurveTo(-w,h,-w,h-r).lineTo(-w,-h+r).quadraticCurveTo(-w,-h,-w+r,-h);
    const solid=new THREE.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4,curveSegments:12});
    return solid.translate(0,0,-depth/2+bevel);
  }
  const flat=[Math.PI/2,0,0],disc=(radius,height,sides=64)=>new THREE.CylinderGeometry(radius,radius,height,sides);
  add('Body',slab(126,56,34,9),skin,[0,34,0]);
  add('Base plate',slab(126,8,35,3),metal,[0,4,0]);
  add('Top plate',slab(126,14,35,5,1.5),metal,[0,68,0]);
  add('Grip',slab(20,54,12,6,3),skin,[-51,34,20]);
  add('Viewfinder',slab(30,9,30,3),metal,[2,78,0]);
  add('Viewfinder glass',slab(17,5,1.5,1.5,.5),dark,[2,78,15.4]);
  add('Shutter dial',disc(9,6),metal,[-26,78,-1]);
  add('Exposure dial',disc(7,5),dark,[46,77.5,2]);
  add('Shutter button',disc(4,5),green,[-47,77,4]);
  add('Lens mount',disc(27,5),metal,[14,38,19],flat);
  // The profile of the lens turns around its axis.
  const profile=[[0,0],[25,0],[25,9],[23.5,10],[23.5,13],[26,14],[26,27],[24,28.5],[24,36],[21,36],[18,28],[0,28]].map(([x,y])=>new Vector2(x,y));
  add('Lens',new THREE.LatheGeometry(profile,72),dark,[14,38,21],flat);
  add('Focus ring',new THREE.TorusGeometry(26,.9,10,72),green,[14,38,41]);
  const glass=new MeshPhysicalMaterial({color:'#3c5a6e',roughness:.04,metalness:.1,clearcoat:1,transparent:true,opacity:.82});
  add('Front element',new THREE.SphereGeometry(30,48,24,0,Math.PI*2,0,.66),glass,[14,38,26.5],flat);
  return camera;
};
