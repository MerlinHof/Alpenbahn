(function(root){
 'use strict';
 function nearest(route,x,z){
  let index=0,ratio=0,min=Infinity;
  for(let i=0;i<route.length;i++){
   const a=route[i],b=route[(i+1)%route.length],dx=b.x-a.x,dz=b.z-a.z;
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
   const d=(a.x+t*dx-x)**2+(a.z+t*dz-z)**2;
   if(d<min){min=d;index=i;ratio=t;}
  }
  return (index+ratio)/route.length;
 }
 // Rounded landscape perimeter, retaining the square map's mountain corners.
 function boundary(angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  const r=(c**6+s**6)**(-1/6);
  return [c*r,s*r];
 }
 function inside(x,z){return Math.abs(x)**6+Math.abs(z/.865)**6<=1.004;}
 // Use a single world-to-pixel scale for the entire drag. The reference
 // radius circumscribes the relief at every azimuth; only the view rotates.
 const reliefRadius=Math.hypot(1,.865)*2**(-1/6);
 function fitRelief(aspect,detail=1){
  const y=Math.max(reliefRadius+.075,(reliefRadius+.018)/aspect)*1.012/detail;
  return {x:y*aspect,y,center:.075};
 }
 function entryTransform(from,to){
  // Uniform scaling keeps the square relief from stretching when the
  // expanded canvas and the corner thumbnail have different aspect ratios.
  const scale=Math.min(from.width/to.width,from.height/to.height);
  const x=from.left+from.width/2-(to.left+to.width/2);
  const y=from.top+from.height/2-(to.top+to.height/2);
  return `translate(${x}px,${y}px) scale(${scale})`;
 }
 const reliefHeight=h=>h*.001025+.037;
 // The thumbnail is an illustration, not a second animated scene.
 // Paint a small terrain mesh exactly once using Canvas2D.
 function paintPreview(canvas,extent,height,waterAt,route,stops,details){
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const w=canvas.width,h=canvas.height, cx=(extent.left+extent.right)/2,cz=(extent.front+extent.back)/2;
  const rx=(extent.right-extent.left)*.55,rz=(extent.back-extent.front)*.55;
  const angle=-Math.PI*.205,c=Math.cos(angle),s=Math.sin(angle),pitch=1.05;
  const project=(x,y,z)=>[w*.5+(x*c-z*s)*w*.342,h*.51+(x*s+z*c)*Math.sin(pitch)*w*.342-y*Math.cos(pitch)*w*.342];
  const sample=(x,z)=>{
   const wx=cx+x*rx,wz=cz+z*rz/.865,y=height(wx,wz);
   const wet=waterAt(wx,wz,y);
   return {x,y,z,wx,wz,wet,p:project(x,reliefHeight(y),z)};
  };
  const n=48,rings=22,points=[],faces=[];
  for(let i=0;i<=rings;i++)for(let k=0;k<n;k++){
   const [x,z]=boundary(k/n*Math.PI*2);points.push(sample(x*i/rings,z*i/rings*.865));
  }
  for(let i=0;i<rings;i++)for(let k=0;k<n;k++){
   const a=points[i*n+k],b=points[i*n+(k+1)%n],d=points[(i+1)*n+k],e=points[(i+1)*n+(k+1)%n];
   faces.push([a,d,e]);if(i)faces.push([a,e,b]);
  }
  for(const [a,b,d] of faces){
   const wx=(a.wx+b.wx+d.wx)/3,wz=(a.wz+b.wz+d.wz)/3,y=(a.y+b.y+d.y)/3;
   const ex=b.wx-a.wx,ez=b.wz-a.wz,ey=b.y-a.y,fx=d.wx-a.wx,fy=d.y-a.y,fz=d.wz-a.wz;
   const nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx,mag=Math.hypot(nx,ny,nz)||1;
   const wet=waterAt(wx,wz,height(wx,wz));
   const rgb=wet?(wet.color??0x6593a0):details.terrainPalette?.(wx,y,wz,1-Math.abs(ny)/mag)?.[0]??0x85995e;
   const light=wet?1.06:Math.max(.66,Math.min(1.34,.86+.46*Math.abs(ny)/mag+.49*Math.sign(ny)*(-nx+nz*.48)/mag));
   const shade=k=>Math.min(255,Math.round(((rgb>>k)&255)*light));
   ctx.fillStyle=ctx.strokeStyle=`rgb(${shade(16)},${shade(8)},${shade(0)})`;ctx.lineWidth=.85;
   ctx.beginPath();ctx.moveTo(...a.p);ctx.lineTo(...b.p);ctx.lineTo(...d.p);ctx.closePath();ctx.fill();ctx.stroke();
  }
  const routePoint=p=>project((p.x-cx)/rx,reliefHeight(Math.max(p.y,height(p.x,p.z)))+.007,(p.z-cz)/rz*.865);
  ctx.strokeStyle='#524034';ctx.lineWidth=1.7;ctx.lineJoin='round';ctx.beginPath();
  for(let i=0;i<route.length;i+=22){const pt=routePoint(route[i]);if(i)ctx.lineTo(...pt);else ctx.moveTo(...pt);}
  ctx.closePath();ctx.stroke();
  ctx.fillStyle='#ffe2ad';
  for(const stop of stops){
   const [x,y]=routePoint(route[Math.round(stop.at/stop.total*route.length)%route.length]);
   ctx.beginPath();ctx.arc(x,y,1.6,0,Math.PI*2);ctx.fill();
  }
 }
 // The displayed route and train marker share the same 3D curve. Route
 // fractions come from the simulation, not nearest X/Z (which can pick
 // another level of a bridge or a different passing leg).
 function trackSegment(fraction,count){
  const i=((fraction%1+1)%1)*count,from=Math.floor(i)%count;
  return {from,to:(from+1)%count,t:i-Math.floor(i)};
 }
 function create(canvas,extent,height,waterAt,route,stops,jump,THREE,details={}){
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1.60,1.60,1.425,-1.425,.1,10);
  const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  let renderer=null;
  const preview=document.getElementById('map-preview'),thumb=preview.querySelector('canvas');
  paintPreview(thumb,extent,height,waterAt,route,stops,details);
  // Construct relief geometry and its WebGL context only on first open.
  let build;
  function buildMap(){
   renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
   renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
   renderer.setPixelRatio(1);
   const centerX=(extent.left+extent.right)/2,centerZ=(extent.front+extent.back)/2;
   const rx=(extent.right-extent.left)*.55,rz=(extent.back-extent.front)*.55,ratio=.865;
   const base=reliefHeight;
   const pos=[],colors=[],mask=[],indices=[];
   const snow={value:0}, pigment=new THREE.Color();
   const smooth=THREE.MathUtils.smoothstep;
   function point(r,k,n){
    const [dx,dz]=boundary(k/n*Math.PI*2),x=dx*r,z=dz*r*ratio;
    const wx=centerX+x*rx,wz=centerZ+z/ratio*rz,h=height(wx,wz),wet=waterAt(wx,wz,h);
    const landX=(height(wx+6,wz)-h)/6,landZ=(height(wx,wz+6)-h)/6;
    const grade=1-1/Math.hypot(1,landX,landZ);
    const list=details.terrainPalette?.(wx,h,wz,grade)??[0x8c9f5e];
    const pick=Math.abs(Math.sin(k*79.52+r*4821));
    pigment.setHex(list[Math.floor(pick*list.length)%list.length]);
    const fade=smooth(r,.90,1);
    pos.push(x,THREE.MathUtils.lerp(base(h),.017,fade),z);
    colors.push(pigment.r,pigment.g,pigment.b);
    mask.push(wet?0:smooth(1-grade,.25,.61));
   }
   const n=192,rings=116;
   point(0,0,n);
   for(let i=1;i<=rings;i++)for(let k=0;k<n;k++)point(i/rings,k,n);
   for(let i=0;i<rings;i++)for(let k=0;k<n;k++){
    const j=(k+1)%n,a=1+i*n+k,b=1+i*n+j;
    if(!i)indices.push(0,b,a);
    else indices.push(a-n,b,a,a-n,b-n,b);
   }
   const shape=new THREE.BufferGeometry();
   shape.setIndex(indices);shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
   shape.setAttribute('snowMask',new THREE.Float32BufferAttribute(mask,1));
   shape.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));shape.computeVertexNormals();
   const landFinish=new THREE.MeshLambertMaterial({vertexColors:true,transparent:true});
   landFinish.onBeforeCompile=shader=>{
    shader.uniforms.mapSnow=snow;
    shader.vertexShader='attribute float snowMask; varying vec2 relief; varying float settles;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\n relief=position.xz; settles=snowMask;');
    shader.fragmentShader='uniform float mapSnow; varying vec2 relief; varying float settles;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 p=abs(vec2(relief.x,relief.y/${ratio.toFixed(3)}));
     float edge=pow(pow(p.x,6.)+pow(p.y,6.),1./6.);
     diffuseColor.a*=1.-smoothstep(.88,1.,edge);
     float drift=.38+.2*sin(relief.x*30.+sin(relief.y*19.))+.11*sin(relief.y*47.+relief.x*19.)+.06*sin(relief.x*93.-relief.y*57.);
     float coat=smoothstep(drift*.79+.02,drift*.79+.24,mapSnow*1.34)*settles;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.895,.921,.938),coat);
    `);
   };
   const land=new THREE.Mesh(shape,landFinish);land.renderOrder=-2;scene.add(land);
   const hemi=new THREE.HemisphereLight(0xffefd7,0x806950,1);
   const sun=new THREE.DirectionalLight(0xffe6c6,1.25);
   scene.add(hemi,sun);
   function projectInto(p,target,offset=.032){
    const h=height(p.x,p.z),wet=waterAt(p.x,p.z,h);
    const surface=wet?(typeof wet.y==='function'?wet.y(p.z):wet.y):h;
    return target.set((p.x-centerX)/rx,base(Math.max(surface,p.y))+offset,(p.z-centerZ)/rz*ratio);
   }
   const project=(p,offset)=>projectInto(p,V(),offset);
   for(const lake of details.lakes??[]){
    // Same water plane as the ride. Terrain clips the shore continuously,
    // so it does not inherit the relief grid's sampling pattern.
    const g=new THREE.PlaneGeometry(lake.rx*2.7/rx,lake.rz*2.7/rz*ratio);
    g.rotateX(-Math.PI/2);
    const finish=new THREE.MeshLambertMaterial({color:lake.color,transparent:true});
    const water=new THREE.Mesh(g,finish);
    water.position.set((lake.x-centerX)/rx,base(lake.y)+.0001,(lake.z-centerZ)/rz*ratio);
    finish.onBeforeCompile=shader=>{
     shader.vertexShader='varying vec2 worldRelief;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n worldRelief=(modelMatrix*vec4(position,1.)).xz;');
     shader.fragmentShader='varying vec2 worldRelief;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 q=abs(vec2(worldRelief.x,worldRelief.y/${ratio.toFixed(3)}));
      float edge=pow(pow(q.x,6.)+pow(q.y,6.),1./6.);
      diffuseColor.a*=1.-smoothstep(.88,1.,edge);
     `);
    };
    water.renderOrder=-1;scene.add(water);
   }
   for(const vertices of details.rivers??[]){
    const points=[];
    for(let i=0;i<vertices.length;i+=3)points.push((vertices[i]-centerX)/rx,base(vertices[i+1])+.007,(vertices[i+2]-centerZ)/rz*ratio);
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.computeVertexNormals();
    const river=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:0x648f94,side:THREE.DoubleSide}));
    river.renderOrder=-1;scene.add(river);
   }
   const trees=(details.forests??[]).flat(); // Keep real world positions.
   const crowns=trees.filter(([x,y,z])=>inside((x-centerX)/rx,(z-centerZ)/rz*ratio)&&Math.max(Math.abs(x-centerX)/rx,Math.abs(z-centerZ)/rz)<.92);
   const treeFinish=new THREE.MeshLambertMaterial({color:0xffffff});
   treeFinish.onBeforeCompile=shader=>{
    shader.uniforms.mapSnow=snow;
    shader.fragmentShader='uniform float mapSnow;\n'+shader.fragmentShader.replace('#include <color_fragment>',
     '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.9,.91),smoothstep(.28,.92,mapSnow)*.78);');
   };
   const forest=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,5),treeFinish,crowns.length);
   const dummy=new THREE.Object3D();
   for(const [i,[x,y,z,sx,sy,sz,a,color]] of crowns.entries()){
    dummy.position.set((x-centerX)/rx,base(y)+.008,(z-centerZ)/rz*ratio);
    dummy.scale.set(Math.max(.0018,sx/rx),Math.max(.009,sy*.00205),Math.max(.0018,sz/rz*ratio));
    dummy.rotation.y=a;dummy.updateMatrix();forest.setMatrixAt(i,dummy.matrix);
    forest.setColorAt(i,pigment.setHex(color??0x4a613e));
   }
   scene.add(forest);
   const houses=details.houses??[];
   const roofs=new THREE.InstancedMesh(new THREE.ConeGeometry(.0048,.012,4),new THREE.MeshLambertMaterial({color:0xb28565}),houses.length);
   for(const [i,h] of houses.entries()){
    dummy.position.copy(project(h.g.position,.009));dummy.scale.set(1,1,1);dummy.rotation.y=h.g.rotation.y;dummy.updateMatrix();roofs.setMatrixAt(i,dummy.matrix);
   }
   scene.add(roofs);
   const line=new Array(Math.ceil(route.length/8));
   const count=line.length;
   for(let i=0;i<count;i++){
    const {from,to,t}=trackSegment(i/count,route.length);
    line[i]=project(route[from].clone().lerp(route[to],t),.006);
   }
   const path=new THREE.Curve();
   path.getPoint=(fraction,target=V())=>{
    const {from,to,t}=trackSegment(fraction,count);
    return target.copy(line[from]).lerp(line[to],t);
   };
   // TubeGeometry takes points at u; keep its segments exactly on the
   // same polyline used for the marker.
   path.getPointAt=path.getPoint;
   path.getTangentAt=path.getTangent;
   scene.add(new THREE.Mesh(new THREE.TubeGeometry(path,line.length,.0046,4,true),new THREE.MeshLambertMaterial({color:0x584135,emissive:0x352319,emissiveIntensity:.3})));
   const marker=(radius,color,emissive=0)=>{
    const m=new THREE.Mesh(new THREE.SphereGeometry(radius,12,8),new THREE.MeshLambertMaterial({color,emissive,emissiveIntensity:.31}));
    scene.add(m);return m;
   };
   for(const s of stops)marker(.012,0xf5dfb1,0x8b683f).position.copy(path.getPoint(s.at/s.total)).y+=.005;
   const train=marker(.012,0xd66a48,0xb64c2e);train.scale.y=.40;
   const extentOfRoute=Math.max(...line.map(p=>Math.hypot(p.x,p.z)));
   return {land,hemi,sun,train,snow,path,mapScale:Math.min(1.48,reliefRadius/(extentOfRoute+.044))};
  }
  const centerX=(extent.left+extent.right)/2,centerZ=(extent.front+extent.back)/2;
  const rx=(extent.right-extent.left)*.55,rz=(extent.back-extent.front)*.55,ratio=.865;
  const panel=canvas.parentElement,dismiss=document.getElementById('map-dismiss');
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let animation=null,veil=null,closing=false;
  const overview=Object.freeze({az:-Math.PI*.205,pitch:1.05});
  let expanded=false,az=overview.az,pitch=overview.pitch;
  function show(open){
   if(open===expanded||closing)return;
   animation?.cancel();animation=null;veil?.cancel();veil=null;
   if(open){
    if(!build){
     try{build=buildMap();}
     catch{renderer?.dispose();renderer=null;preview.disabled=true;return;}
    }
    const before=preview.getBoundingClientRect();
    expanded=true;previousTick=-Infinity;preview.setAttribute('aria-expanded','true');canvas.hidden=false;
    az=overview.az;pitch=overview.pitch;dismiss.hidden=false;selected=-1;
    panel.classList.add('expanded');resize();draw();
    canvas.focus({preventScroll:true});
    if(!reduced.matches&&canvas.animate){
     animation=canvas.animate([{transform:entryTransform(before,canvas.getBoundingClientRect()),opacity:0.65},{transform:'none',opacity:1}],
      {duration:410,easing:'cubic-bezier(.19,.82,.22,1)'});
     veil=dismiss.animate([{opacity:0},{opacity:1}],{duration:330,easing:'ease-out'});
    }
   }else{
    expanded=false;preview.setAttribute('aria-expanded','false');
    function compact(){
     closing=false;panel.classList.remove('closing','expanded');dismiss.hidden=true;canvas.hidden=true;
     preview.focus({preventScroll:true});
    }
    if(reduced.matches||!canvas.animate){compact();return;}
    closing=true;panel.classList.add('closing');
    const before=canvas.getBoundingClientRect(),target=preview.getBoundingClientRect();
    animation=canvas.animate([{transform:'none',opacity:1},{transform:entryTransform(target,before),opacity:0}],
     {duration:330,easing:'cubic-bezier(.42,0,.24,1)',fill:'forwards'});
    veil=dismiss.animate([{opacity:1},{opacity:0}],{duration:330,easing:'ease-out'});
    animation.onfinish=()=>{animation.cancel();animation=null;veil?.cancel();veil=null;compact();};
   }
  }
  function resize(){
   if(!expanded||!renderer)return;
   const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
   const dpr=Math.min(1.7,window.devicePixelRatio||1);
   const w=Math.min(1920,Math.max(1,Math.round(canvas.clientWidth*dpr)));
   const h=Math.round(w/Math.max(.15,aspect));
   if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
   const fit=fitRelief(aspect,build.mapScale);
   Object.assign(camera,{left:-fit.x,right:fit.x,top:fit.center+fit.y,bottom:fit.center-fit.y});camera.updateProjectionMatrix();dirty=true;
  }
  preview.addEventListener('click',()=>show(true));
  dismiss.addEventListener('click',()=>show(false));
  window.addEventListener('resize',resize);
  document.addEventListener('keydown',e=>{if(expanded&&e.key==='Escape'){e.preventDefault();show(false);}},true);
  let previousTick=-Infinity,selected=-1,fraction=0,press=null,dirty=true;
  let latestElevation=30,cloud=0,snowDepth=0;
  const cast=new THREE.Raycaster(),ndc=new THREE.Vector2(),hit=V(),zero=new THREE.Plane(V(0,1),0);
  function orient(){
   camera.position.set(Math.sin(az)*Math.cos(pitch)*4,Math.sin(pitch)*4,Math.cos(az)*Math.cos(pitch)*4);
   camera.lookAt(0,.01,0);camera.updateMatrixWorld();
  }
  function draw(){
   if(!expanded)return;
   orient();
   const {train,path,snow,hemi,sun}=build;
   train.material.color.setHex(selected>=0?0xf3a06a:0xd66a48);
   path.getPoint(selected>=0?stops[selected].at/stops[selected].total:fraction,train.position);
   train.position.y+=.0048; // the flattened marker rests on the top of the rail
   snow.value=snowDepth;
   const day=THREE.MathUtils.smoothstep(latestElevation,-10,28);
   hemi.color.setHex(day<.33?0xb1bce2:0xffeecf);hemi.intensity=.41+day*.69;
   sun.position.set(-2.2,2.4+day*2,1.7);sun.intensity=(.15+day*1.07)*(1-cloud*.70);
   renderer.render(scene,camera);dirty=false;
  }
  canvas.addEventListener('pointerdown',e=>{
   if(!expanded||closing||e.button!==0||press)return;
   press={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
   if(press?.id!==e.pointerId)return;
   const dx=e.clientX-press.x,dy=e.clientY-press.y;
   if(!press.moved&&Math.hypot(dx,dy)<4)return;
   press.moved=true;press.x=e.clientX;press.y=e.clientY;
   if(!expanded)return;
   az-=dx*.018;pitch=THREE.MathUtils.clamp(pitch+dy*.013,.53,1.51);dirty=true;
  });
  canvas.addEventListener('pointerup',e=>{
   if(press?.id!==e.pointerId)return;
   const moved=press.moved;press=null;if(moved)return;
   const box=canvas.getBoundingClientRect();
   ndc.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);
   orient();cast.setFromCamera(ndc,camera);
   const p=cast.intersectObject(build.land,false)[0]?.point??cast.ray.intersectPlane(zero,hit);
   if(p&&inside(p.x,p.z))jump(nearest(route,centerX+p.x*rx,centerZ+p.z/ratio*rz));
   show(false);
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{press=null;});
  canvas.addEventListener('keydown',e=>{
   if(!expanded||closing||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   if(e.key.startsWith('Arrow')){
    const delta=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
    selected=selected<0?(delta<0?stops.length-1:0):(selected+delta+stops.length)%stops.length;
    // Arrow keys choose a station without moving the real train.
    dirty=true;return;
   }
   if(selected<0)return;
   jump(stops[selected].at/stops[selected].total);show(false);
  });
  return {update(time,progress,elevation,air,cover){
   fraction=progress;
   latestElevation=elevation;cloud=air.cloud??0;snowDepth=cover;
   if(!expanded)return;
   if(!dirty&&time-previousTick<.04)return;
   previousTick=time;draw();
  }};
 }
 const api={create,nearest,boundary,inside,fitRelief,entryTransform,reliefHeight,trackSegment};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnMinimap=api;
})(globalThis);
