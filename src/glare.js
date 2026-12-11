(function(root){
 'use strict';
 const HALO_GAIN=2.5;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t)};
 function response(kind,alignment,distance,level,air={}){
  if(!(distance>0&&level>0))return {opacity:0,size:0};
  const head=kind==='head',tail=kind==='tail',strip=kind==='strip';
  const directed=head||tail,small=kind==='downlight';
  // Down-facing fixtures still glow when viewed across the platform.
  const angle=directed?.53+.47*smooth(-.20,.91,alignment):
   (kind==='platform'||small)?.68+.32*smooth(-.32,.68,alignment):1;
  const scatter=clamp((air.fog||0)*.62+(air.rain||0)*.27+(air.snow||0)*.20,0,.75);
  const reach=head?74:tail?19:strip?23:small?35:kind==='platform'?58:40;
  const attenuation=1/(1+(distance/reach)**1.48);
  const opacity=clamp(level,0,1)*angle*attenuation*(head?.47:tail?.51:strip?.86:.97);
  const size=(head?1.25:tail?.51:strip?.68:small?.63:kind==='platform'?1.56:1.04)*
   Math.min(head?3.2:1.85,1+distance*.029)*(1+scatter*.85);
  return {opacity,size};
 }
 function create(THREE,scene,camera){
  const n=96,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1;
   const r=Math.hypot(u,v),core=.98*Math.exp(-r*r/ .022),halo=.62*Math.exp(-r*r/.174);
   const spokes=.095*Math.exp(-r*3.5)*Math.max(Math.exp(-v*v/.0013),Math.exp(-u*u/.0013));
   const i=(y*n+x)*4;
   image.data[i]=image.data[i+1]=image.data[i+2]=255;
   image.data[i+3]=255*Math.min(1,(core+halo+spokes)*(1-smooth(.53,.98,r)));
  }
  ctx.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(canvas),sources=[],active=[],pool=[];
  const point=new THREE.Vector3(),aim=new THREE.Vector3(),eye=new THREE.Vector3(),dir=new THREE.Vector3(),clip=new THREE.Vector3();
  const viewProjection=new THREE.Matrix4(),frustum=new THREE.Frustum(),bounds=new THREE.Sphere();
  function add(parent,position,target,color,kind,length=0){
   const vector=a=>Array.isArray(a)?new THREE.Vector3(...a):a.clone();
   // Only the rolling stock moves. Lazily cache static lights after the
   // scenery has been placed, instead of transforming every lamp each frame.
   const moving=['head','tail','strip'].includes(kind);
   sources.push({parent,position:vector(position),target:target?vector(target):null,color,kind,length,moving});
  }
  function acquire(i){
   if(pool[i])return pool[i];
   // A world-space sprite with a depth test: the locomotive, roofs and terrain
   // can hide this optical halo. It does not add another world light.
   const material=new THREE.SpriteMaterial({map,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,depthWrite:false,
    depthTest:true,toneMapped:false,fog:false,opacity:0});
   material.onBeforeCompile=shader=>{
    // Apply the optical gain to the halo contribution, not to the
    // scene lights. Premultiplying avoids SRC_ALPHA clamping the gain.
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
     '#include <fog_fragment>\ngl_FragColor.rgb *= gl_FragColor.a * '+HALO_GAIN.toFixed(2)+';');
   };
   const sprite=new THREE.Sprite(material);
   sprite.renderOrder=5;scene.add(sprite);pool.push(sprite);return sprite;
  }
  function update(power,trainPower,headPower,air,mobile,seated=null){
   active.length=0;
   camera.updateMatrixWorld();
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   for(const s of sources){
    // Coach light still illuminates through the actual apertures. Its
    // optical halo is only composited from within that same carriage.
    if(s.kind==='strip'&&s.parent!==seated)continue;
    const level=s.kind==='head'?headPower:s.moving?trainPower:power;
    if(level<=.001)continue;
    if(!s.moving&&s.parent){
     s.parent.localToWorld(s.position);
     if(s.target)s.parent.localToWorld(s.target);
     s.parent=null;
    }
    point.copy(s.position);
    if(s.parent)s.parent.localToWorld(point);
    eye.copy(camera.position).sub(point);
    const dist=eye.length();
    if(dist<(s.kind==='head'?.65:.20)||dist>(s.kind==='head'?172:s.kind==='platform'?122:77))continue;
    eye.multiplyScalar(1/dist);
    let dot=1;
    if(s.target){
     aim.copy(s.target);if(s.parent)s.parent.localToWorld(aim);
     dot=dir.copy(aim).sub(point).normalize().dot(eye);
    }
    const {opacity,size}=response(s.kind,dot,dist,level,air);
    const far=s.kind==='head'?172:s.kind==='platform'?122:77;
    const weight=(1-smooth(far*.66,far,dist))*smooth(.24,1.2,dist);
    if(opacity*weight<.003)continue;
    bounds.center.copy(point);bounds.radius=Math.max(size,s.length)/2;
    if(!frustum.intersectsSphere(bounds))continue;
    active.push({s,opacity:opacity*weight,size,point:point.clone(),dist,score:opacity*weight*size/dist});
   }
   active.sort((a,b)=>b.score-a.score);
   const max=Math.min(active.length,mobile?17:28);
   for(let i=0;i<max;i++){
    const {s,opacity,size,point,dist}=active[i],sprite=acquire(i);
    sprite.visible=true;sprite.material.depthTest=s.kind!=='strip';sprite.material.opacity=opacity;sprite.material.color.setHex(s.color);
    sprite.position.copy(point).lerp(camera.position,Math.min(.032/dist,.09));
    let width=size,rotation=0;
    if(s.length){
     // Align a single soft halo with the actual ceiling strip. The
     // projected length naturally shrinks when viewed end-on.
     aim.copy(s.position);aim.z+=s.length;
     s.parent.localToWorld(aim);
     clip.copy(point).applyMatrix4(camera.matrixWorldInverse);
     aim.applyMatrix4(camera.matrixWorldInverse).sub(clip);
     rotation=Math.atan2(aim.y,aim.x);
     width+=Math.hypot(aim.x,aim.y)*1.24;
    }
    sprite.material.rotation=rotation;sprite.scale.set(width,size,1);
   }
   for(let i=max;i<pool.length;i++)pool[i].visible=false;
  }
  return {add,update};
 }
 const api={create,response,HALO_GAIN};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnGlare=api;
})(globalThis);
