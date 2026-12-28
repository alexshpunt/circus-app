// A 3D file in the side panel: turn, move, zoom, three views, the wires and the grid. The comments are in model-marks.js.
module.exports=tools=>{
  const {textIcon}=tools,modelMarks=require('document-review/model-marks')(tools);
  const style=document.createElement('style');
  style.textContent=require('document-review/model-styles');document.head.append(style);

  // The library is packed. It opens with the first model, so that a session without one does not wait for it.
  let library;
  async function load(){
    const packed=Uint8Array.from(atob(require('document-review/three')),c=>c.charCodeAt(0));
    const source=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return new Function(source+';return THREE')();
  }

  return function reviewModel(doc,review){
    const {page}=doc;
    page.classList.add('model-page');
    const button=(run,icon,label,key,cell='',text='')=>`<button data-run="${run}" class="${cell}" title="${label} (${key})" aria-label="${label}">${icon?textIcon(icon):''}${text}</button>`;
    page.innerHTML=`<div class="model-view"><canvas role="img" aria-label="3D model ${doc.name}"></canvas><p role="status">Opening the model…</p></div>
      <div class="model-bar review-bar">
        <span class="button-plate">${button('fit','fit','Show all','F')}</span>
        <span class="button-plate" role="group" aria-label="View">${button('front','','Front view','1','','Front')}${button('side','','Side view','2','','Side')}${button('top','','Top view','3','','Top')}</span>
        <span class="button-plate" role="group" aria-label="Display">${button('wires','wires','Wires','W')}${button('grid','grid','Grid','G')}</span>
        <span class="model-facts"></span>
      </div>
      <p class="picture-hint">Drag to turn, right button to move.<span class="comment-hint"> Click to comment.</span></p>`;
    const view=page.firstChild,canvas=view.firstChild,status=view.lastChild,bar=view.nextElementSibling;
    const find=name=>bar.querySelector(`[data-run=${name}]`);
    const marks=modelMarks(doc,{view,...review});
    let ready,actions={};

    async function start(){
      const THREE=await (library??=load());
      const {Vector3}=THREE;
      const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
      const scene=new THREE.Scene(),light=new THREE.PMREMGenerator(renderer);
      scene.environment=light.fromScene(new THREE.RoomEnvironment(),.04).texture;scene.environmentIntensity=.7;
      const model=doc.model(THREE);
      scene.add(model);
      const box=new THREE.Box3().setFromObject(model),middle=box.getCenter(new Vector3()),size=box.getSize(new Vector3()),radius=size.length()/2;
      const sun=new THREE.DirectionalLight('#fff',2);
      sun.position.copy(middle).add(new Vector3(1.2,2.2,1.6).multiplyScalar(radius));sun.target=model;
      sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=6;sun.shadow.bias=-.0005;sun.shadow.normalBias=.4;
      Object.assign(sun.shadow.camera,{left:-radius*1.5,right:radius*1.5,top:radius*1.5,bottom:-radius*1.5,near:1,far:radius*6});
      scene.add(sun);
      const ground=new THREE.Mesh(new THREE.PlaneGeometry(radius*12,radius*12),new THREE.ShadowMaterial({opacity:.16}));
      ground.rotation.x=-Math.PI/2;ground.position.y=box.min.y-.05;ground.receiveShadow=true;scene.add(ground);
      const cells=new THREE.GridHelper(Math.ceil(radius/10)*40,Math.ceil(radius/10)*4,'#9aa39c','#cfd4cc');
      cells.position.y=box.min.y-.1;scene.add(cells);

      const camera=new THREE.PerspectiveCamera(32,1,radius/50,radius*60);
      const controls=new THREE.OrbitControls(camera,canvas);
      Object.assign(controls,{enableDamping:true,dampingFactor:.12,minDistance:radius*.6,maxDistance:radius*14});
      let request;
      // It draws only when something changes.
      const draw=()=>{request??=requestAnimationFrame(()=>{
        request=null;
        if(!canvas.isConnected||page.hidden)return;
        controls.update();renderer.render(scene,camera);marks.follow();
      })};
      controls.addEventListener('change',draw);
      // All of the model is in view: from around the target, by the angle on the narrow side of the panel.
      const reach=()=>radius/Math.sin(Math.min(1,camera.aspect)*camera.fov*Math.PI/360)*.92;
      const place=(around,up,far,target)=>{
        controls.target.copy(target);
        camera.position.set(Math.sin(around)*Math.cos(up),Math.sin(up),Math.cos(around)*Math.cos(up)).multiplyScalar(far).add(target);
        controls.update();draw();
      };
      const now=()=>{
        const from=camera.position.clone().sub(controls.target),far=from.length();
        return [Math.atan2(from.x,from.z),Math.asin(from.y/far),far,controls.target.clone()];
      };
      let moving;
      function look(around,up,far=reach(),target=middle,quick=false){
        const from=now(),turn=Math.atan2(Math.sin(around-from[0]),Math.cos(around-from[0])),began=performance.now();
        quick||=matchMedia('(prefers-reduced-motion:reduce)').matches;
        cancelAnimationFrame(moving);
        const step=()=>{
          const t=quick?1:Math.min(1,(performance.now()-began)/260),ease=t*(2-t),mix=(a,b)=>a+(b-a)*ease;
          place(from[0]+turn*ease,mix(from[1],up),mix(from[2],far),from[3].clone().lerp(target,ease));
          if(t<1)moving=requestAnimationFrame(step);
        };
        step();
      }
      controls.addEventListener('start',()=>{cancelAnimationFrame(moving);marks.turned()});
      const home=[.6,.42],toggle=(name,on)=>{find(name).setAttribute('aria-pressed',String(on));draw()};
      let wires=false;
      const turn=(side,up)=>{const [a,b,...rest]=now();cancelAnimationFrame(moving);place(a+side,Math.min(1.55,Math.max(-1.55,b+up)),...rest)};
      actions={
        fit:()=>look(...home),front:()=>look(0,0),side:()=>look(Math.PI/2,0),top:()=>look(0,1.5699),
        wires(){wires=!wires;model.traverse(part=>{if(part.material)part.material.wireframe=wires});toggle('wires',wires)},
        grid(){cells.visible=!cells.visible;toggle('grid',cells.visible)},
        ArrowLeft:()=>turn(-.15,0),ArrowRight:()=>turn(.15,0),ArrowUp:()=>turn(0,.15),ArrowDown:()=>turn(0,-.15)
      };
      toggle('wires',false);toggle('grid',true);
      let parts=0,triangles=0;
      model.traverse(({geometry})=>{if(geometry){parts++;triangles+=(geometry.index||geometry.attributes.position).count/3}});
      const facts=bar.querySelector('.model-facts');
      facts.textContent=`${Math.round(size.x)} × ${Math.round(size.y)} × ${Math.round(size.z)} mm`;
      facts.title=`${parts} parts, ${Math.round(triangles).toLocaleString('en')} triangles`;
      let first=true;
      new ResizeObserver(()=>{
        const {clientWidth:width,clientHeight:height}=view;
        if(!width||!height)return;
        renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(width,height,false);
        camera.aspect=width/height;camera.updateProjectionMatrix();
        if(first){first=false;place(...home,reach(),middle.clone());marks.ready(viewer)}
        draw();
      }).observe(view);
      const ray=new THREE.Raycaster(),round=n=>Math.round(n*10)/10||0;
      const cast=()=>ray.intersectObject(model,true);
      // The view of a mark: the direction, the distance as a part of the usual one, and the target.
      const viewNow=()=>{const [a,b,far,target]=now();return [a,b,far/reach(),...target].map(n=>+n.toFixed(4))};
      const lookAt=([around,up,far,...target],quick)=>look(around,up,far*reach(),new Vector3(...target),quick);
      const viewer={
        canvas,look:lookAt,
        // The first surface under the pointer.
        hit(e){
          const box=canvas.getBoundingClientRect();
          ray.far=Infinity;
          ray.setFromCamera(new THREE.Vector2((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2),camera);
          const [found]=cast();
          if(!found)return;
          const normal=found.face.normal.clone().transformDirection(found.object.matrixWorld);
          return {point:found.point.toArray().map(round),normal:normal.toArray().map(n=>+n.toFixed(2)),part:found.object.name||'Model',view:viewNow()};
        },
        // Its place in the picture as fractions, and whether the model does not cover it.
        project(point){
          const at=new Vector3(...point),far=at.distanceTo(camera.position),flat=at.clone().project(camera);
          ray.set(camera.position,at.sub(camera.position).normalize());ray.far=far-radius*.02;
          return {x:(flat.x+1)/2,y:(1-flat.y)/2,front:flat.z<1,open:!cast().length};
        },
        // Where the model is on the screen.
        bounds(){
          const area=canvas.getBoundingClientRect(),xs=[],ys=[];
          for(let i=0;i<8;i++){
            const {x,y}=new Vector3(...['x','y','z'].map((axis,n)=>(i>>n&1?box.max:box.min)[axis])).project(camera);
            xs.push(area.left+(x+1)/2*area.width);ys.push(area.top+(1-y)/2*area.height);
          }
          return {left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)};
        },
        // A picture from another side. The view of the user does not change.
        photo([around,up,far,...target],then){
          const [a,b,c,d]=now(),picture=document.createElement('canvas');
          Object.assign(picture,{width:canvas.width,height:canvas.height});
          const c2=picture.getContext('2d');
          place(around,up,far*reach(),new Vector3(...target));camera.updateMatrixWorld();
          renderer.render(scene,camera);
          c2.fillStyle='#fff';c2.fillRect(0,0,picture.width,picture.height);c2.drawImage(canvas,0,0);
          then();
          place(a,b,c,d);renderer.render(scene,camera);
          return picture;
        }
      };
      // A press that stays in place is a click. All others turn or move the model, also with an open comment.
      let down;
      canvas.addEventListener('pointerdown',e=>{down=e.button?null:[e.clientX,e.clientY]});
      canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<=4)marks.click(e);down=null});
      canvas.addEventListener('mousedown',e=>{if(marks.chosen())e.preventDefault()});
      status.hidden=true;page.dataset.ready='';
    }
    // The first time the panel shows it.
    new ResizeObserver(([{contentRect}],watch)=>{
      if(!contentRect.width||ready)return;
      watch.disconnect();
      ready=start().catch(error=>{status.hidden=false;status.textContent='This computer cannot show 3D here.';console.warn(error)});
    }).observe(view);
    bar.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
    bar.onclick=e=>actions[e.target.closest('button')?.dataset.run]?.();
    const keys={KeyF:'fit',KeyW:'wires',KeyG:'grid',Digit1:'front',Digit2:'side',Digit3:'top'};
    return {
      ...marks,
      player:{pause(){},keydown(e){
        if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('.review-list,.review-thread,textarea'))return;
        const run=actions[keys[e.code]||e.code];
        if(run){e.preventDefault();run()}
      }}
    };
  };
};
