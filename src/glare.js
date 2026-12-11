(function(root){
 'use strict';
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t)};
 function response(kind,alignment,distance,level,air={}){
  if(!(distance>0&&level>0))return {opacity:0,size:0};
  const head=kind==='head',tail=kind==='tail',omni=kind==='house'||kind==='strip';
  const angle=omni?1:smooth(head?.32:.015,head?.92:.72,alignment);
  const scatter=clamp((air.fog||0)*.62+(air.rain||0)*.27+(air.snow||0)*.14,0,.75);
  const attenuation=1/(1+(distance/(head?64:tail?16:22))**1.55);
  const opacity=clamp(level,0,1)*angle*attenuation*(head?1:tail?.45:.74);
  const size=(head?.94:tail?.34:kind==='strip'?.38:.62)*Math.min(head?3.2:1.9,1+distance*.029)*(1+scatter*.65);
  return {opacity,size};
 }
 function create(THREE,scene,camera){
  const n=96,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1;
   const r=Math.hypot(u,v),core=.91*Math.exp(-r*r/ .013),halo=.28*Math.exp(-r*r/.165);
   const spokes=.095*Math.exp(-r*3.5)*Math.max(Math.exp(-v*v/.0013),Math.exp(-u*u/.0013));
   const i=(y*n+x)*4;
   image.data[i]=image.data[i+1]=image.data[i+2]=255;
   image.data[i+3]=255*Math.min(1,(core+halo+spokes)*(1-smooth(.70,1,r)));
  }
  ctx.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(canvas),sources=[],active=[],pool=[];
  const point=new THREE.Vector3(),aim=new THREE.Vector3(),eye=new THREE.Vector3(),dir=new THREE.Vector3();
  function add(parent,position,target,color,kind){
   const vector=a=>Array.isArray(a)?new THREE.Vector3(...a):a.clone();
   sources.push({parent,position:vector(position),target:target?vector(target):null,color,kind});
  }
  function acquire(i){
   if(pool[i])return pool[i];
   // A world-space sprite with a depth test: the locomotive, roofs and terrain
   // can hide this optical halo. It does not add another world light.
   const material=new THREE.SpriteMaterial({map,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    depthTest:true,toneMapped:false,fog:false,opacity:0});
   const sprite=new THREE.Sprite(material);
   sprite.renderOrder=5;scene.add(sprite);pool.push(sprite);return sprite;
  }
  function update(power,trainPower,headPower,air,mobile){
   active.length=0;
   for(const s of sources){
    const level=s.kind==='head'?headPower:s.kind==='tail'||s.kind==='strip'?trainPower:power;
    if(level<=.001)continue;
    point.copy(s.position);
    if(s.parent)s.parent.localToWorld(point);
    eye.copy(camera.position).sub(point);
    const dist=eye.length();
    if(dist<(s.kind==='head'?.65:.33)||dist>(s.kind==='head'?135:54))continue;
    eye.multiplyScalar(1/dist);
    let dot=1;
    if(s.target){
     aim.copy(s.target);if(s.parent)s.parent.localToWorld(aim);
     dot=dir.copy(aim).sub(point).normalize().dot(eye);
    }
    const {opacity,size}=response(s.kind,dot,dist,level,air);
    if(opacity<.028)continue;
    active.push({s,opacity,size,point:point.clone(),dist,score:opacity*size/dist});
   }
   active.sort((a,b)=>b.score-a.score);
   const max=Math.min(active.length,mobile?16:25);
   for(let i=0;i<max;i++){
    const {s,opacity,size,point,dist}=active[i],sprite=acquire(i);
    sprite.visible=true;sprite.material.opacity=opacity;sprite.material.color.setHex(s.color);
    sprite.position.copy(point).lerp(camera.position,Math.min(.028/dist,.055));
    sprite.scale.set(size,size,1);
   }
   for(let i=max;i<pool.length;i++)pool[i].visible=false;
  }
  return {add,update};
 }
 const api={create,response};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnGlare=api;
})(globalThis);
