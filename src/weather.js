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
 // Weather follows fronts rather than jumping between unrelated states.
 // Fog can precede a front or form on a cool morning, but isn't mandatory.
 const isMorning=hour=>hour>=5&&hour<11;
 function nextMode(index,hour,r){
  const morning=isMorning(hour),night=hour>=20||hour<5,cold=night||hour<11;
  if(morning&&index!==0&&r<.79)return 0;
  if(index===0)return r<(morning?.86:night?.41:.52)?0:r<(morning?.94:night?.86:.95)?1:2;
  if(index===1)return r<.34?0:r<.46?2:r<(cold?.76:.91)?3:4;
  if(index===2)return r<.51?0:r<.64?1:r<(cold?.81:.93)?3:4;
  if(index===3)return r<.55?0:cold&&r>.87?4:1;
  return r<.58?0:r<.68?2:1;
 }
 // UTC wall time, independent of the adjustable in-game clock. The
 // deterministic fronts can be reconstructed by any client, even offline.
 const SLOT_MS=250_000, SLOTS_PER_DAY=6, FRONT_MS=24_000;
 function modeAtSlot(slot){
  const day=Math.floor(slot/SLOTS_PER_DAY),part=slot-day*SLOTS_PER_DAY;
  const random=randomFrom(day^0x497e31);
  // Start with a clear Alpine morning; adjacent slots can extend a front.
  let mode=0;
  for(let i=1;i<=part;i++)mode=nextMode(mode,6+4*i,random());
  return mode;
 }
 function sharedWeather(){
  let slot=null,index=0,previous=0;
  const air={cloud:0,fog:0,rain:0,snow:0};
  return {sample(ms){
   const currentSlot=Math.floor(ms/SLOT_MS),changed=currentSlot!==slot;
   if(changed){
    slot=currentSlot;index=modeAtSlot(slot);previous=modeAtSlot(slot-1);
   }
   const f=smooth(clamp((ms-slot*SLOT_MS)/FRONT_MS));
   for(const k of keys)air[k]=modes[previous][k]+(modes[index][k]-modes[previous][k])*f;
   return air;
  },mode(){return index;}};
 }
 const MANUAL_SECONDS=1.65;
 function selectableWeather(){
  const shared=sharedWeather(),air={cloud:0,fog:0,rain:0,snow:0},from={...air};
  let selection=-1,changedAt=-Infinity;
  return {choose(value,time){
   if(value===selection)return;
   Object.assign(from,air);selection=value;changedAt=time;
  },mode(){return selection===-1?shared.mode():selection;},sample(time,wallTime){
   const target=selection===-1?shared.sample(wallTime):modes[selection];
   const f=smooth(clamp((time-changedAt)/MANUAL_SECONDS));
   for(const k of keys)air[k]=from[k]+(target[k]-from[k])*f;
   return air;
  }};
 }
 function particleData(count,random=Math.random){
  const values=new Float32Array(count*8);
  for(let i=0;i<values.length;i++)values[i]=random();
  return values;
 }
 function randomFrom(seed){
  return ()=>{
   seed|=0;seed=seed+0x6d2b79f5|0;
   let t=Math.imul(seed^seed>>>15,1|seed);
   t=t+Math.imul(t^t>>>7,61|t)^t;
   return ((t^t>>>14)>>>0)/4294967296;
  };
 }
 function create(THREE,scene,camera,quality,badge){
  let index=null,selection=-1,count=640;
  const front=selectableWeather(),rootCount=6250;
  const wrap=(v,n)=>((v%n)+n)%n;
  const offsets=particleData(rootCount,randomFrom(771));
  function precipitation(snow){
   const stride=snow?3:6,g=new THREE.BufferGeometry(),data=new Float32Array(rootCount*stride);
   g.setAttribute('position',new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
   const mat=snow?new THREE.PointsMaterial({color:0xf9f6ec,size:.24,transparent:true,opacity:0,depthWrite:false}):
    new THREE.LineBasicMaterial({color:0xb8cdda,transparent:true,opacity:0,depthWrite:false});
   if(snow){
    const variations=new Float32Array(rootCount*3);
    for(let i=0;i<rootCount;i++){
     const a=offsets[i*8+5],b=offsets[i*8+7];
     variations.set([.39+1.14*a*a,.28+.69*b,offsets[i*8+6]],i*3);
    }
    g.setAttribute('flake',new THREE.BufferAttribute(variations,3));
    mat.onBeforeCompile=shader=>{
     shader.vertexShader='attribute vec3 flake; varying vec2 snowStyle;\n'+shader.vertexShader.replace(
      '#include <logdepthbuf_vertex>','gl_PointSize *= flake.x; snowStyle=flake.yz;\n#include <logdepthbuf_vertex>');
     shader.fragmentShader='varying vec2 snowStyle;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
      vec2 p=gl_PointCoord*2.-1.;
      float phase=snowStyle.y*6.283185;
      p=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*p;
      float edge=length(p*vec2(1.,1.24))+.17*abs(p.x*p.y);
      diffuseColor.a*=snowStyle.x*(1.-smoothstep(.31,.98,edge));
      #include <alphatest_fragment>`);
    };
   }
   const mesh=snow?new THREE.Points(g,mat):new THREE.LineSegments(g,mat);
   mesh.frustumCulled=false;mesh.visible=false;
   scene.add(mesh);
   return (time,power,shelter)=>{
    mesh.visible=power>.003;
    if(!mesh.visible)return;
    const {x,y,z}=camera.position;
    mat.opacity=power*(snow?1:.76);
    const n=snow?count:Math.floor(count*.88);
    const width=snow?58:64,depth=snow?28:32,below=snow?10:12;
    const breeze=snow?3.5*Math.sin(time*.26)+1.4*Math.sin(time*.79):0;
    for(let i=0;i<n;i++){
     const k=i*8,a=offsets[k],b=offsets[k+1],c=offsets[k+2],d=offsets[k+3],e=offsets[k+4],f=offsets[k+5],h=offsets[k+6],j=i*stride;
     const fall=snow?.63+d*1.95:18+d*9;
     const sway=snow?(.26+f*.75)*Math.sin(h*6.283+time*(.8+e*1.9)):0;
     const wx=a*width+time*(snow?.48+e*.76:4)+breeze+sway;
     const wz=b*width-time*(snow?.10+f*.32:1.55)+sway*(d-.5);
     const px=x+wrap(wx-x+width/2,width)-width/2;
     const py=y+wrap(c*depth-time*fall-y+below,depth)-below;
     const pz=z+wrap(wz-z+width/2,width)-width/2;
     // Keep the particle's own attributes even while it's obscured by a cabin.
     const hide=shelter&&(px-x)**2+(pz-z)**2<17;
     data[j]=px;data[j+1]=hide?-10000:py;data[j+2]=pz;
     if(!snow){data[j+3]=px-.18;data[j+4]=data[j+1]+.74+d*.37;data[j+5]=pz+.071;}
    }
    g.setDrawRange(0,n*stride/3);
    const position=g.attributes.position;
    position.clearUpdateRanges();position.addUpdateRange(0,n*stride);position.needsUpdate=true;
   };
  }
  const rain=precipitation(false),snow=precipitation(true);
  function configure(q){count=q.pixels<600000?2900:q.pixels<1000000?4100:rootCount;}
  const path=badge.querySelector('path');
  const panel=document.getElementById('weather-options');
  const label=badge.querySelector('[data-weather-label]');
  const choices=[...panel.querySelectorAll('button[data-weather-choice]')];
  for(const button of choices)button.addEventListener('click',()=>{
   selection=Number(button.dataset.weatherChoice);
   for(const option of choices)option.setAttribute('aria-pressed',String(Number(option.dataset.weatherChoice)===selection));
   panel.hidePopover();
   badge.focus();
  });
  function inform(){
   const current=modes[index];
   path.setAttribute('d',current.path);
   label.textContent='Wetter: '+current.label+(selection===-1?' (Automatisch)':' (Manuell)')+'. Wetter wählen';
   badge.title=label.textContent;
   document.body.dataset.weather=current.id;
  }
  configure(quality);
  return {configure,update(time,sheltered=false,wallTime=Date.now()){
   const prevSelection=badge.dataset.weatherMode;
   front.choose(selection,time);
   const air=front.sample(time,wallTime);
   const mode=selection===-1?'auto':'manual';
   if(index!==front.mode()||prevSelection!==mode){
    index=front.mode();badge.dataset.weatherMode=mode;inform();
   }
   const covered=sheltered==='tunnel';
   rain(time,covered?0:air.rain,sheltered);
   snow(time,covered?0:air.snow,sheltered);
   return air;
  }};
 }
 const api={create,sharedWeather,selectableWeather,MANUAL_SECONDS,modeAtSlot,SLOT_MS,FRONT_MS,nextMode,particleData,randomFrom,modes};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWeather=api;
})(globalThis);
