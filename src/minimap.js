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
 function create(canvas,extent,height,waterAt,route,stops,jump,THREE){
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1.35,1.35,1.20,-1.20,.1,10);
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});}
  catch{canvas.hidden=true;return {update(){}};}
  renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  const px=Math.min(1.7,window.devicePixelRatio||1);renderer.setPixelRatio(px);renderer.setSize(230,205,false);
  const centerX=(extent.left+extent.right)/2,centerZ=(extent.front+extent.back)/2;
  const rx=(extent.right-extent.left)*.59,rz=(extent.back-extent.front)*.59;
  const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const base=(h)=>Math.max(-8,h)*.00115;
  function ground(x,z){
   const h=height(x,z), wet=waterAt(x,z,h);
   return wet?[base(typeof wet.y==='function'?wet.y(z):wet.y),0x6d9d9e]:[base(h),h>102?0xd4cabc:h>52?0xb5ab8e:h>17?0xa9ac83:0x91a578];
  }
  const pos=[],colors=[];
  const pigment=new THREE.Color(),rim=new THREE.Color(0xc8ae85);
  function point(r,k,n){
   const a=k/n*Math.PI*2,x=Math.cos(a)*r,z=Math.sin(a)*r*.90;
   const [y,color]=ground(centerX+x*rx,centerZ+z/.90*rz);
   const fade=THREE.MathUtils.smoothstep(r,.83,.98);
   return {x,z,y:y*(1-fade)+.012*fade,color,fade};
  }
  function triangle(a,b,c){
   const band=(a.y+b.y+c.y)/3;
   for(const p of [a,b,c]){
    pos.push(p.x,p.y,p.z);
    pigment.setHex(p.color).lerp(rim,p.fade);
    pigment.multiplyScalar(1+((Math.sin((a.x*53+a.z*28)*19)+band)*.046));
    colors.push(pigment.r,pigment.g,pigment.b);
   }
  }
  const n=96,rings=30;
  let previous=null;
  for(let i=1;i<=rings;i++){
   const row=Array.from({length:n},(_,k)=>point(i/rings,k,n));
   for(let k=0;k<n;k++){
    const j=(k+1)%n;
    if(!previous)triangle(point(0,0,1),row[j],row[k]);
    else{triangle(previous[k],row[j],row[k]);triangle(previous[k],previous[j],row[j]);}
   }
   previous=row;
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));shape.computeVertexNormals();
  const land=new THREE.Mesh(shape,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  scene.add(land);
  const shell=new THREE.Mesh(new THREE.CylinderGeometry(.999,.958,.074,96),new THREE.MeshLambertMaterial({color:0xb89c75}));
  shell.scale.z=.90;shell.position.y=-.027;scene.add(shell);
  const hemi=new THREE.HemisphereLight(0xffefd7,0x806950,1);
  const sun=new THREE.DirectionalLight(0xffe6c6,1.25);
  scene.add(hemi,sun);
  function project(p,offset=.032){
   return V((p.x-centerX)/rx,Math.max(ground(p.x,p.z)[0],base(p.y))+offset,(p.z-centerZ)/rz*.90);
  }
  const line=route.filter((_,i)=>i%17===0).map(p=>project(p));
  const path=new THREE.CatmullRomCurve3(line,true);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(path,line.length*2,.011,4,true),new THREE.MeshLambertMaterial({color:0x525240})));
  const marker=(radius,color,emissive=0)=>{
   const m=new THREE.Mesh(new THREE.SphereGeometry(radius,10,7),new THREE.MeshLambertMaterial({color,emissive,emissiveIntensity:.31}));
   scene.add(m);return m;
  };
  for(const s of stops)marker(.022,0xf5dfb1).position.copy(project(route[Math.round(s.at/s.total*route.length)%route.length],.042));
  const train=marker(.031,0xd66a48,0xb64c2e);
  // A soft translucent skirt rounds off the shape without a boxy HUD frame.
  const skirt=new THREE.Mesh(new THREE.RingGeometry(.984,1.027,96),new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,side:THREE.DoubleSide,
   vertexShader:'varying vec2 pap;void main(){pap=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 pap;void main(){float a=1.-smoothstep(.988,1.026,length(pap));gl_FragColor=vec4(.45,.37,.26,a*.22);}'
  }));
  skirt.rotation.x=-Math.PI/2;skirt.scale.y=.90;skirt.position.y=-.062;scene.add(skirt);
  const panel=canvas.parentElement,close=panel.querySelector('#map-close');
  let expanded=false;
  function show(open){
   expanded=open;selected=-1;train.material.color.setHex(0xd66a48);panel.classList.toggle('expanded',open);close.hidden=!open;
   canvas.setAttribute('aria-expanded',String(open));
   canvas.setAttribute('aria-label',open?'Streckenkarte. Ziehen zum Drehen, tippen oder Pfeiltasten zum Springen.':'Streckenkarte öffnen');
   canvas.title=open?'Ziehen zum Drehen · tippen zum Springen':'Streckenkarte öffnen';
   renderer.setSize(open?460:230,open?410:205,false);
   dirty=true;
   if(!open)canvas.focus({preventScroll:true});
  }
  close.addEventListener('click',()=>show(false));
  document.addEventListener('keydown',e=>{if(expanded&&e.key==='Escape'){e.preventDefault();show(false);}},true);
  let az=-.37,pitch=.99,previousTick=-Infinity,selected=-1,last=null,press=null,dirty=true;
  const cast=new THREE.Raycaster(),ndc=new THREE.Vector2(),hit=V(),zero=new THREE.Plane(V(0,1),0);
  function draw(){
   camera.position.set(Math.sin(az)*Math.cos(pitch)*4,Math.sin(pitch)*4,Math.cos(az)*Math.cos(pitch)*4);
   camera.lookAt(0,.01,0);camera.updateMatrixWorld();
   const point=expanded&&selected>=0?route[Math.round(stops[selected].at/stops[selected].total*route.length)%route.length]:last;
   if(point)train.position.copy(project(point,.055));
   renderer.render(scene,camera);dirty=false;
  }
  canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||press)return;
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
   if(!expanded){show(true);return;}
   const box=canvas.getBoundingClientRect();
   ndc.set((e.clientX-box.left)/box.width*2-1,1-(e.clientY-box.top)/box.height*2);
   cast.setFromCamera(ndc,camera);
   const p=cast.intersectObject(land,false)[0]?.point??cast.ray.intersectPlane(zero,hit);
   if(p&&Math.hypot(p.x,p.z/.90)<1.02){jump(nearest(route,centerX+p.x*rx,centerZ+p.z/.90*rz));show(false);}
  });
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,()=>{press=null;});
  canvas.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   if(!expanded){if(e.key==='Enter'||e.key===' ')show(true);return;}
   if(e.key.startsWith('Arrow')){
    const delta=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
    selected=selected<0?(delta<0?stops.length-1:0):(selected+delta+stops.length)%stops.length;
    train.material.color.setHex(0xf3a06a);train.position.copy(project(route[Math.round(stops[selected].at/stops[selected].total*route.length)%route.length],.055));
    // Arrow keys choose a station without moving the real train.
    dirty=true;return;
   }
   if(selected<0)return;
   jump(stops[selected].at/stops[selected].total);show(false);
  });
  return {update(time,p,elevation=30,air={}){
   last=p;
   if(!dirty&&time-previousTick<.085)return;
   const day=THREE.MathUtils.smoothstep(elevation,-10,28),cloud=air.cloud??0;
   hemi.color.setHex(day<.33?0xb1bce2:0xffeecf);hemi.intensity=.41+day*.69;
   sun.position.set(-2.2,2.4+day*2,1.7);
   sun.intensity=(.15+day*1.07)*(1-cloud*.70);
   previousTick=time;draw();
  }};
 }
 const api={create,nearest};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnMinimap=api;
})(globalThis);
