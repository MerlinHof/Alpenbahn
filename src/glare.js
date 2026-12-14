(function(root){
 'use strict';
 const HALO_GAIN=1.75;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a),0,1);return t*t*(3-2*t)};
 function response(kind,alignment,distance,level,air={},out={}){
  if(!(distance>0&&level>0)){out.opacity=0;out.size=0;return out;}
  const head=kind==='head',tail=kind==='tail',strip=kind==='strip';
  const directed=head||tail,small=kind==='downlight';
  // Down-facing fixtures still glow when viewed across the platform.
  const angle=directed?.53+.47*smooth(-.20,.91,alignment):
   (kind==='platform'||small)?.68+.32*smooth(-.32,.68,alignment):1;
  const scatter=clamp((air.fog||0)*.62+(air.rain||0)*.27+(air.snow||0)*.20,0,.75);
  const reach=head?74:tail?19:strip?23:small?35:kind==='platform'?58:40;
  const attenuation=1/(1+(distance/reach)**1.48);
  const opacity=clamp(level,0,1)*angle*attenuation*(head?.47:tail?.51:strip?.86:.97);
  const size=(head?1.25:tail?.51:strip?.26:small?.63:kind==='platform'?1.56:1.04)*
   Math.min(head?3.2:1.85,1+distance*.029)*(1+scatter*.85);
  out.opacity=opacity;out.size=size;return out;
 }
 // Test the emitter ray against actual walls, not the sprite's billboard.
 // Cache wall geometry in room/car-local space so visual batching and motion
 // do not invalidate openings. Double-sided triangles also work from inside.
 function createOcclusion(THREE){
  const staticCells=new Map(),cell=32, ray=new THREE.Ray(),from=new THREE.Vector3(),to=new THREE.Vector3(),hit=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  function add(owner,meshes,moving=false){
   const parts=[],bounds=new THREE.Box3();
   for(const mesh of meshes){
    mesh.updateMatrix();
    const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrix);geometry.computeBoundingBox();
    const positions=geometry.attributes.position.array.slice();
    const box=geometry.boundingBox.clone();bounds.union(box);geometry.dispose();
    parts.push({positions,box});
   }
   if(!parts.length)return;
   owner.updateWorldMatrix(true,false);
   const entry={owner,bounds,parts,worldBounds:bounds.clone().applyMatrix4(owner.matrixWorld),inverse:owner.matrixWorld.clone().invert()};
   if(moving){dynamic.push(entry);return;}
   // Index the complete world-space footprint, not just the building's center.
   const {min,max}=entry.worldBounds;
   for(let x=Math.floor(min.x/cell);x<=Math.floor(max.x/cell);x++){
    if(!staticCells.has(x))staticCells.set(x,[]);
    staticCells.get(x).push(entry);
   }
  }
  const dynamic=[];
  function refresh(){
   for(const e of dynamic){e.owner.updateWorldMatrix(true,false);
    const m=e.owner.matrixWorld;
    if(e.last?.equals(m))continue;
    (e.last??=new THREE.Matrix4()).copy(m);
    e.inverse.copy(m).invert();e.worldBounds.copy(e.bounds).applyMatrix4(m);}
  }
  const candidates=[];
  function blocked(eye,point){
   // Test both endpoints in local space, including uniformly scaled houses.
   const minX=Math.min(eye.x,point.x),maxX=Math.max(eye.x,point.x),minY=Math.min(eye.y,point.y),maxY=Math.max(eye.y,point.y),minZ=Math.min(eye.z,point.z),maxZ=Math.max(eye.z,point.z);
   // A narrow table of X columns avoids scanning the entire map for a
   // local halo. Z and height checks still use the full world-space bounds.
   candidates.length=0;
   const first=Math.floor(minX/cell),last=Math.floor(maxX/cell);
   for(let x=first;x<=last;x++){
    const entries=staticCells.get(x);
    if(!entries)continue;
    for(const e of entries){
     if(e.worldBounds.max.z<minZ||e.worldBounds.min.z>maxZ)continue;
     // A wide footprint is tested only from its first intersected column.
     if(x!==first&&Math.floor(e.worldBounds.min.x/cell)!==x)continue;
     candidates.push(e);
    }
   }
   for(const e of dynamic)candidates.push(e);
   for(const {inverse,bounds,parts,worldBounds} of candidates){
    if(worldBounds.max.x<minX||worldBounds.min.x>maxX||worldBounds.max.z<minZ||worldBounds.min.z>maxZ||
       worldBounds.max.y<minY||worldBounds.min.y>maxY)continue;
    from.copy(eye).applyMatrix4(inverse);to.copy(point).applyMatrix4(inverse);
    ray.origin.copy(from);ray.direction.subVectors(to,from);
    const length=ray.direction.length();
    if(length<.012)continue;
    ray.direction.multiplyScalar(1/length);
    if(!ray.intersectBox(bounds,hit)||(!bounds.containsPoint(from)&&hit.distanceToSquared(from)>length*length))continue;
    const max=(length-.009)**2;
    for(const {positions,box} of parts){
     if(!ray.intersectBox(box,hit)||(!box.containsPoint(from)&&hit.distanceToSquared(from)>max))continue;
     for(let i=0;i<positions.length;i+=9){
      a.fromArray(positions,i);b.fromArray(positions,i+3);c.fromArray(positions,i+6);
      if(ray.intersectTriangle(a,b,c,false,hit)&&hit.distanceToSquared(from)<max)return true;
     }
    }
   }
   return false;
  }
  return {add,refresh,blocked};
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
  const map=new THREE.CanvasTexture(canvas),sources=[],strips=[],active=[],candidatePool=[],pool=[],fringe=[],occlusion=createOcclusion(THREE);
  const probe=new THREE.Vector3(),result={opacity:0,size:0},visibleSources=[];
  const lampCells=new Map(),cell=32,movers=[];let indexed=false;
  const point=new THREE.Vector3(),aim=new THREE.Vector3(),eye=new THREE.Vector3(),dir=new THREE.Vector3(),clip=new THREE.Vector3();
  const viewProjection=new THREE.Matrix4(),frustum=new THREE.Frustum(),bounds=new THREE.Sphere();
  function add(parent,position,target,color,kind,length=0){
   const vector=a=>Array.isArray(a)?new THREE.Vector3(...a):a.clone();
   // Only the rolling stock moves. Lazily cache static lights after the
   // scenery has been placed, instead of transforming every lamp each frame.
   const moving=['head','tail','strip'].includes(kind);
   if(kind==='strip'){
    // A continuous soft ribbon parallel to the diffuser: no overlapping
    // billboards, hard segment seams, or visibility through the coach roof.
    const material=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,
     blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false,
     uniforms:{strength:{value:0},tint:{value:new THREE.Color(color)}},
     vertexShader:'varying vec2 paper;void main(){paper=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
     fragmentShader:`varying vec2 paper;uniform float strength;uniform vec3 tint;
      void main(){
       float d=abs(paper.x*2.-1.);
       float envelope=smoothstep(0.,.17,paper.y)*smoothstep(0.,.17,1.-paper.y);
       float feather=exp(-d*d*5.5)*(1.-smoothstep(.59,1.,d));
       gl_FragColor=vec4(tint,feather*envelope*strength);
       #include <colorspace_fragment>
      }`
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.53,length+.30),material);
    mesh.position.copy(vector(position));mesh.rotation.x=-Math.PI*.5;mesh.renderOrder=5;mesh.visible=false;
    parent.add(mesh);strips.push({parent,mesh});return;
   }
   const near=kind==='head'?.65:.20,far=kind==='head'?172:kind==='platform'?122:77;
   sources.push({parent,position:vector(position),target:target?vector(target):null,color,kind,length,moving,near2:near*near,far,far2:far*far,order:sources.length});
  }
  function nearby(){
   // The settled world lights do not move. Register each once in the
   // area of cameras it can reach; exact distance and frustum checks follow.
   if(!indexed){
    indexed=true;
    for(const s of sources){
     if(s.moving){movers.push(s);continue;}
     s.parent.localToWorld(s.position);
     if(s.target)s.parent.localToWorld(s.target);
     s.parent=null;
     const {x,z}=s.position,r=s.far;
     for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)
      for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){
       const k=i*65536+j;
       if(!lampCells.has(k))lampCells.set(k,[]);
       lampCells.get(k).push(s);
      }
    }
   }
   const key=Math.floor(camera.position.x/cell)*65536+Math.floor(camera.position.z/cell);
   return lampCells.get(key)??visibleSources;
  }

  function acquire(i,list=pool){
   if(list[i])return list[i];
   // A world-space sprite with a depth test: the locomotive, roofs and terrain
   // can hide this optical halo. It does not add another world light.
   const material=new THREE.SpriteMaterial({map,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,
    blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,depthWrite:false,
    depthTest:true,toneMapped:false,fog:false,opacity:0});
   const beam={value:0},edge={value:0};
   material.onBeforeCompile=shader=>{
    shader.uniforms.stripCore=beam;shader.uniforms.opticalBleed=edge;
    shader.fragmentShader='uniform float stripCore; uniform float opticalBleed;\n'+shader.fragmentShader
     .replace('#include <map_fragment>',`#include <map_fragment>
      if(stripCore>.001){
       vec2 p=vMapUv*2.-1.;
       float r=length(vec2(max(0.,abs(p.x)-stripCore)/(1.-stripCore),p.y));
       diffuseColor.a=opacity*(.56*exp(-r*r/.165)+.35*exp(-r*r/.019))*(1.-smoothstep(.59,.98,r));
      }
      if(opticalBleed>0.)diffuseColor.a*=opticalBleed;
     `)
     .replace('#include <fog_fragment>','#include <fog_fragment>\ngl_FragColor.rgb *= gl_FragColor.a * '+HALO_GAIN.toFixed(2)+';');
   };
   material.userData.beam=beam;material.userData.bleed=edge;
   const sprite=new THREE.Sprite(material);
   sprite.renderOrder=5;scene.add(sprite);list.push(sprite);return sprite;
  }
  function update(power,trainPower,headPower,air,mobile,seated=null,blocked=()=>false){
   active.length=0;
   for(const {parent,mesh} of strips){
    mesh.visible=parent===seated&&trainPower>.001;
    mesh.material.uniforms.strength.value=trainPower*.34;
   }
   if(Math.max(power,trainPower,headPower)<=.001){
    for(let i=0;i<pool.length;i++){pool[i].visible=false;if(fringe[i])fringe[i].visible=false;}
    return;
   }
   camera.updateMatrixWorld();
   frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   const settled=nearby();
   for(let i=0;i<settled.length+movers.length;i++){
    const s=i<settled.length?settled[i]:movers[i-settled.length];
    const level=s.kind==='head'?headPower:s.moving?trainPower:power;
    if(level<=.001)continue;
    point.copy(s.position);
    if(s.parent)s.parent.localToWorld(point);
    eye.copy(camera.position).sub(point);
    const dist2=eye.lengthSq();
    if(dist2<s.near2||dist2>s.far2)continue;
    const dist=Math.sqrt(dist2);
    eye.multiplyScalar(1/dist);
    let dot=1;
    if(s.target){
     aim.copy(s.target);if(s.parent)s.parent.localToWorld(aim);
     dot=dir.copy(aim).sub(point).normalize().dot(eye);
    }
    const {opacity,size}=response(s.kind,dot,dist,level,air,result);
    const far=s.far;
    const haze=smooth(.52,.98,air?.fog??0);
    const weight=(1-smooth(far*.66,far,dist))*smooth(.24,s.kind==='strip'?.53:1.2,dist)*Math.exp(-haze*(dist/52)**2);
    if(opacity*weight<.003)continue;
    bounds.center.copy(point);bounds.radius=Math.max(size,s.length)/2;
    if(!frustum.intersectsSphere(bounds))continue;
    const slot=active.length,candidate=candidatePool[slot]??={point:new THREE.Vector3()};
    candidate.s=s;candidate.opacity=opacity*weight;candidate.size=size;
    candidate.point.copy(point);candidate.dist=dist;candidate.score=opacity*weight*size/dist;
    active.push(candidate);
   }
   active.sort((a,b)=>b.score-a.score||a.s.order-b.s.order);
   const budget=mobile?17:28;
   let max=0,checked=0;
   for(const candidate of active){
    if(max>=budget||checked++>=budget*2)break;
    const {s,opacity,size,point,dist}=candidate;
    if(blocked(camera.position,point,s.parent,probe))continue;
    const i=max++,sprite=acquire(i);
    sprite.visible=true;sprite.material.depthTest=true;sprite.material.opacity=opacity*(s.kind==='strip'?.51:1);sprite.material.color.setHex(s.color);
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
    sprite.material.userData.beam.value=s.length?Math.max(.001,1-size/width):0;
    const glow=acquire(i,fringe);
    // Keep source visibility separate from the soft optical spill. The
    // low-energy outer fringe can spill over nearby silhouettes.
    const soft=s.kind!=='strip';
    glow.visible=soft;
    if(soft){
     glow.renderOrder=6;glow.material.depthTest=false;
     glow.material.opacity=opacity;glow.material.color.copy(sprite.material.color);
     glow.material.userData.bleed.value=.31;
     glow.position.copy(sprite.position);glow.scale.set(width*1.17,size*1.17,1);
     sprite.material.opacity=opacity*.69;
    }
   }
   for(let i=max;i<pool.length;i++){pool[i].visible=false;if(fringe[i])fringe[i].visible=false;}
  }
  return {add,update,occlusion};
 }
 const api={create,createOcclusion,response,HALO_GAIN};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnGlare=api;
})(globalThis);
