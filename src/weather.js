(function(root){
 'use strict';
 const modes=[
  {id:'clear',label:'Klar',cloud:0,fog:0,rain:0,snow:0,path:'M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z'},
  {id:'cloudy',label:'Bewölkt',cloud:.82,fog:.10,rain:0,snow:0,path:'M6 17h12a3.5 3.5 0 0 0 .1-7 6 6 0 0 0-11.3-.9A4 4 0 0 0 6 17Z'},
  {id:'fog',label:'Nebel',cloud:.96,fog:1,rain:0,snow:0,path:'M4 8h13M3 12h18M6 16h13M10 20h8'},
  {id:'rain',label:'Regen',cloud:1,fog:.37,rain:1,snow:0,path:'M6 13h12a3 3 0 0 0 .06-6 5.6 5.6 0 0 0-10.62-.65A3.5 3.5 0 0 0 6 13Zm2 3-1 2m5-2-2 4m6-4-1 2'},
  {id:'snow',label:'Schnee',cloud:.89,fog:.47,rain:0,snow:1,path:'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.6 4.5 12 7l2.4-2.5m-4.8 15 2.4-2.5 2.4 2.5M4.5 10 8 9 7 5.5m10 13-1-3.5 3.5-1m-15 0 3.5 1-1 3.5M17 5.5 16 9l3.5 1'}
 ];
 const keys=['cloud','fog','rain','snow'];
 const clamp=x=>Math.max(0,Math.min(1,x));
 const smooth=x=>x*x*(3-2*x);
 const transition=1.65;
 function blend(){
  let at=0,from=modes[0],target=modes[0];
  const air={cloud:0,fog:0,rain:0,snow:0};
  function sample(now){
   const f=smooth(clamp((now-at)/transition));
   for(const k of keys)air[k]=from[k]+(target[k]-from[k])*f;
   return air;
  }
  return {sample,choose(index,now){
   from={...sample(now)};
   target=modes[index];at=now;
  }};
 }
 function create(THREE,scene,camera,quality,button){
  let index=0,now=0,count=640;
  const state=blend(), rootCount=980, radius=36;
  const wrap=(v,n)=>((v%n)+n)%n;
  const offsets=new Float32Array(rootCount*4);
  let seed=771;
  for(let i=0;i<offsets.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)|0;offsets[i]=(seed>>>0)/4294967296;
  }
  function precipitation(snow){
   const stride=snow?3:6,g=new THREE.BufferGeometry(),data=new Float32Array(rootCount*stride);
   g.setAttribute('position',new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
   const mat=snow?new THREE.PointsMaterial({color:0xf6f1e4,size:.145,transparent:true,opacity:0,depthWrite:false}):
    new THREE.LineBasicMaterial({color:0xb8cdda,transparent:true,opacity:0,depthWrite:false});
   const mesh=snow?new THREE.Points(g,mat):new THREE.LineSegments(g,mat);
   mesh.frustumCulled=false;mesh.visible=false;
   scene.add(mesh);
   return (time,power,shelter)=>{
    mesh.visible=power>.003;
    if(!mesh.visible)return;
    const {x,y,z}=camera.position;
    mat.opacity=power*(snow?.73:.41);
    const n=snow?Math.floor(count*.78):count;
    let j=0;
    for(let i=0;i<n;i++){
     const a=offsets[i*4],b=offsets[i*4+1],c=offsets[i*4+2],d=offsets[i*4+3];
     const fall=snow?1.35+d*1.25:18+d*9;
     const px=x+wrap(a*radius*2+time*(snow?.95:4)-(x-radius),radius*2)-radius+
      (snow?Math.sin(d*48+time*1.05)*.64:0);
     const py=y+wrap(c*43-time*fall-(y-16),43)-16;
     const pz=z+wrap(b*radius*2-time*(snow?.18:1.55)-(z-radius),radius*2)-radius;
     // Keep precipitation beyond the cabin/room shell, so drops aren't
     // drawn between the viewer and the glass.
     if(shelter&&(px-x)**2+(pz-z)**2<108)continue;
     data[j++]=px;data[j++]=py;data[j++]=pz;
     if(!snow){data[j++]=px-.18;data[j++]=py+.74+d*.37;data[j++]=pz+.071;}
    }
    g.setDrawRange(0,j/3);g.attributes.position.needsUpdate=true;
   };
  }
  const rain=precipitation(false),snow=precipitation(true);
  function configure(q){count=q.pixels<600000?450:q.pixels<1000000?635:rootCount;}
  const path=button.querySelector('path');
  const label=button.querySelector('[data-weather-label]');
  function inform(){
   const current=modes[index],description='Wetter: '+current.label+'. Klicken, um das Wetter zu wechseln.';
   path.setAttribute('d',current.path);
   label.textContent=current.label;
   button.setAttribute('aria-label',description);
   button.title=description;
   document.body.dataset.weather=current.id;
  }
  button.addEventListener('click',()=>{
   index=(index+1)%modes.length;
   state.choose(index,now);inform();
  });
  inform();configure(quality);
  return {configure,update(time,sheltered=false){
   now=time;
   const air=state.sample(time);
   const covered=sheltered==='tunnel';
   rain(time,covered?0:air.rain,sheltered);
   snow(time,covered?0:air.snow,sheltered);
   return air;
  }};
 }
 const api={create,blend,modes,transition};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWeather=api;
})(globalThis);
