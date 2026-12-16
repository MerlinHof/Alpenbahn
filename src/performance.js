(function(root){
 'use strict';
 const presets=Object.freeze({
  low:Object.freeze({pixelRatio:1.05,pixels:450000,sunRange:134,sunSize:1024,cabinSunSize:1024,sunInterval:1/24,headSize:256,headInterval:1/18,cabinSize:256,cabinInterval:1/30}),
  medium:Object.freeze({pixelRatio:1.35,pixels:850000,sunRange:182,sunSize:2048,cabinSunSize:2048,sunInterval:1/36,headSize:512,headInterval:1/30,cabinSize:512,cabinInterval:1/45}),
  high:Object.freeze({pixelRatio:1.75,pixels:2350000,sunRange:288,sunSize:4096,cabinSunSize:4096,sunInterval:1/45,headSize:1024,headInterval:1/40,cabinSize:1024,cabinInterval:0}),
  ultra:Object.freeze({pixelRatio:2.5,pixels:4200000,sunRange:420,reflectWater:true,reflectionWidth:536,sunSize:8192,cabinSunSize:8192,sunInterval:1/56,headSize:2048,headInterval:1/48,cabinSize:2048,cabinInterval:0})
 });
 const isPreset=name=>Object.hasOwn(presets,name);
 const profile=name=>presets[isPreset(name)?name:'medium'];
 const defaultPreset=mobile=>mobile?'medium':'high';
 function pixelRatio(width,height,dpr,quality){
  return Math.min(dpr||1,quality.pixelRatio,Math.sqrt(quality.pixels/Math.max(1,width*height)));
 }
 // On phones, trade excess Retina samples for frame time only if a sustained
 // frame rate drop warrants it. Do not change the preset, detail, or shadow size.
 function resolutionBudget(enabled){
  const steps=[1,.91,.82,.74,.66];
  let step=0,start=null,count=0,slow=0,fast=0;
  function reset(){step=0;forget();}
  function forget(){start=null;count=slow=fast=0;}
  function sample(now){
   if(!enabled)return false;
   if(start===null){start=now;return false;}
   count++;
   const elapsed=now-start;
   if(elapsed<1200)return false;
   const fps=count*1000/elapsed;
   start=now;count=0;
   // Ignore suspensions and startup stalls rather than treating them as load.
   if(elapsed>2850||fps<4){slow=fast=0;return false;}
   slow=fps<32?slow+1:0;fast=fps>54?fast+1:0;
   if(slow>=2&&step<steps.length-1){step++;slow=fast=0;return true;}
   if(fast>=6&&step>0){step--;slow=fast=0;return true;}
   return false;
  }
  return {sample,reset,forget,ratio:ideal=>Math.min(ideal,Math.max(.82,ideal*steps[step]))};
 }
 function sizeShadow(shadow,size,limit){
  const n=Math.min(size,limit);
  if(shadow.mapSize.x===n&&shadow.mapSize.y===n)return;
  // Three doesn't reallocate an existing map on a mapSize change.
  shadow.map?.dispose();shadow.map=null;
  shadow.mapSize.set(n,n);shadow.needsUpdate=true;
 }
 function cadence(interval){
  let last=-Infinity;
  return (time,force=false)=>{
   if(!force&&time-last+1e-8<interval)return false;
   last=time;return true;
  };
 }
 function frameMeter(windowMs=650){
  let start=null,frames=0;
  const reset=()=>{start=null;frames=0;};
  function next(now){
   if(start===null||now<start||now-start>windowMs*4){start=now;frames=0;return null;}
   frames++;
   const elapsed=now-start;
   if(elapsed<windowMs)return null;
   const fps=Math.round(frames*1000/elapsed);start=now;frames=0;return fps;
  }
  return {next,reset};
 }
 // Three evaluates every pooled spotlight per fragment, including lamps
 // kept in the graph to avoid shader recompilation at dusk or camera cuts.
 // Zero-output and finite-range lamps contribute exactly nothing here.
 function installLightFastPath(chunks){
  const spot=chunks.lights_pars_begin;
  const signature='vec3 lVector = spotLight.position - geometryPosition;';
  if(!spot?.includes(signature)||spot.includes('abSpotDistance2'))return false;
  chunks.lights_pars_begin=spot.replace(signature,signature+`
   float abSpotDistance2=dot(lVector,lVector);
   if(all(equal(spotLight.color,vec3(0.0))) ||
      (spotLight.distance>0.0 && abSpotDistance2>=spotLight.distance*spotLight.distance)){
    light.color=vec3(0.0);
    light.direction=vec3(0.0,1.0,0.0);
    light.visible=false;
    return;
   }`);
  return true;
 }
 // Opt-in diagnostic HUD, no work or UI in normal play.
 // The cabin, terrain and wet-weather systems all ask about nearby houses.
 // Bake neighboring cells into the index once; keep the exact radial test.
 function proximity(points,cell=16){
  const cells=new Map(),key=(x,z)=>x*65536+z;
  for(const {x,z,radius} of points){
   const point={x,z,squared:radius*radius};
   for(let dz=Math.floor((z-radius)/cell);dz<=Math.floor((z+radius)/cell);dz++)
    for(let dx=Math.floor((x-radius)/cell);dx<=Math.floor((x+radius)/cell);dx++){
     const k=key(dx,dz);
     if(!cells.has(k))cells.set(k,[]);
     cells.get(k).push(point);
    }
  }
  return (x,z)=>{
   const bucket=cells.get(key(Math.floor(x/cell),Math.floor(z/cell)));
   if(bucket)for(const p of bucket)if((p.x-x)**2+(p.z-z)**2<p.squared)return true;
   return false;
  };
 }
 function diagnostics(renderer,doc,enabled){
  if(!enabled)return null;
  renderer.info.autoReset=false;
  const panel=doc.createElement('pre');
  panel.setAttribute('aria-hidden','true');
  panel.style.cssText='position:fixed;left:8px;top:calc(env(safe-area-inset-top) + 70px);z-index:5;pointer-events:none;padding:7px 10px;margin:0;background:#172b23dd;color:#e5eee3;border-radius:6px;font:11px/1.45 monospace;white-space:pre';
  doc.body.append(panel);
  const buffer={x:0,y:0,set(x,y){this.x=x;this.y=y;return this;},floor(){this.x=Math.floor(this.x);this.y=Math.floor(this.y);return this;}};
  let start=null,frames=0,total=0,calls=0,triangles=0,peak=0;
  return {begin(){renderer.info.reset();},end(now,cpuMs){
   if(start===null){start=now;return;}
   frames++;total+=cpuMs;peak=Math.max(peak,cpuMs);calls+=renderer.info.render.calls;triangles+=renderer.info.render.triangles;
   const dt=now-start;
   if(dt<1000)return;
   renderer.getDrawingBufferSize(buffer);
   panel.textContent=[
    Math.round(1000*frames/dt)+' FPS · '+buffer.x+'×'+buffer.y,
    'JS frame '+(total/frames).toFixed(1)+' ms · peak '+peak.toFixed(1),
    Math.round(calls/frames)+' draw calls · '+Math.round(triangles/frames/1000)+'k tris',
    renderer.info.memory.geometries+' geometries · '+renderer.info.memory.textures+' textures'
   ].join('\n');
   start=now;frames=total=calls=triangles=peak=0;
  },reset(){start=null;frames=total=calls=triangles=peak=0;}};
 }
 // Fade the last few percent of the sun map instead of drawing a hard
 // square across the hills. Leave spotlight projection and steam depth alone.
 function installShadowEdge(chunks){
  const source=chunks.lights_fragment_begin;
  const call=/getShadow\( directionalShadowMap[^;]+?\)/;
  if(!call.test(source)||source.includes('abSunUV')||
   !source.includes('directionalLightShadow = directionalLightShadows[ i ];'))return false;
  chunks.lights_fragment_begin=source.replace('directionalLightShadow = directionalLightShadows[ i ];',`
   directionalLightShadow = directionalLightShadows[ i ];
   vec2 abSunUV=abs(vDirectionalShadowCoord[ i ].xy-.5);
   float abSunFade=smoothstep(.415,.499,max(abSunUV.x,abSunUV.y));`)
   .replace(call,'mix($&,1.0,abSunFade)')
   .replace('directLight.visible && receiveShadow ) ? mix(', 'directLight.visible && receiveShadow && any(greaterThan(directLight.color,vec3(0.0))) && abSunFade<1.0 ) ? mix(');
  return true;
 }
 const api={installShadowEdge,frameMeter,profile,defaultPreset,isPreset,pixelRatio,sizeShadow,cadence,installLightFastPath,resolutionBudget,diagnostics,proximity};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnPerformance=api;
})(globalThis);
