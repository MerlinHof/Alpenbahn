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
  let at=0,duration=transition,from=modes[0],target=modes[0];
  const air={cloud:0,fog:0,rain:0,snow:0};
  function sample(now){
   const f=smooth(clamp((now-at)/duration));
   for(const k of keys)air[k]=from[k]+(target[k]-from[k])*f;
   return air;
  }
  return {sample,choose(index,now,seconds=transition){
   from={...sample(now)};
   target=modes[index];at=now;duration=seconds;
  }};
 }
 // Weather follows fronts rather than jumping between unrelated states.
 // Fog can precede a front or form on a cool morning, but isn't mandatory.
 function cycle(random=Math.random){
  let index=0, next=190;
  const night=hour=>hour>=20||hour<9;
  return {step(time,hour){
   if(time<next)return null;
   const r=random(),cold=night(hour)||hour<11;
   index=[
    ()=>night(hour)&&r<.28?2:1,                 // clear → cloud or morning mist
    ()=>r<.20?0:r<.37?2:r<(cold?.75:.91)?3:4, // overcast → mixed outlook
    ()=>r<.27?0:r<.49?1:r<(cold?.66:.87)?3:4, // fog → lift, rain or snow
    ()=>cold&&r<.19?4:1,                      // rain → snow or cloud
    ()=>r<.16?2:1                              // snow → lingering fog or cloud
   ][index]();
   next=time+([150,77,64,100,175][index])+random()*[190,85,80,150,155][index];
   return index;
  },override(mode,time){
   index=mode;
   // Let the player enjoy their selection, including enough time for snow to settle.
   next=time+(mode===4?235:175);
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
 function create(THREE,scene,camera,quality,button){
  let index=0,now=0,count=640;
  const state=blend(),front=cycle(),rootCount=1420;
  const wrap=(v,n)=>((v%n)+n)%n;
  const offsets=particleData(rootCount,randomFrom(771));
  function precipitation(snow){
   const stride=snow?3:6,g=new THREE.BufferGeometry(),data=new Float32Array(rootCount*stride);
   g.setAttribute('position',new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
   const mat=snow?new THREE.PointsMaterial({color:0xf9f6ec,size:.19,transparent:true,opacity:0,depthWrite:false}):
    new THREE.LineBasicMaterial({color:0xb8cdda,transparent:true,opacity:0,depthWrite:false});
   if(snow){
    const variations=new Float32Array(rootCount*3);
    for(let i=0;i<rootCount;i++){
     const a=offsets[i*8+5],b=offsets[i*8+7];
     variations.set([.39+1.14*a*a,.28+.69*b,offsets[i*8+6]],i*3);
    }
    g.setAttribute('flake',new THREE.BufferAttribute(variations,3).setUsage(THREE.DynamicDrawUsage));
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
    mat.opacity=power*(snow?.94:.41);
    const n=snow?count:Math.floor(count*.69);
    const width=snow?66:72,depth=snow?37:43,below=snow?13:16;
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
     const hide=shelter&&(px-x)**2+(pz-z)**2<108;
     data[j]=px;data[j+1]=hide?-10000:py;data[j+2]=pz;
     if(!snow){data[j+3]=px-.18;data[j+4]=data[j+1]+.74+d*.37;data[j+5]=pz+.071;}
    }
    g.setDrawRange(0,n*stride/3);g.attributes.position.needsUpdate=true;
   };
  }
  const rain=precipitation(false),snow=precipitation(true);
  function configure(q){count=q.pixels<600000?620:q.pixels<1000000?910:rootCount;}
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
   front.override(index,now);state.choose(index,now);inform();
  });
  inform();configure(quality);
  return {configure,update(time,sheltered=false,hour=9){
   now=time;
   const next=front.step(time,hour);
   if(next!==null){index=next;state.choose(index,time,24);inform();}
   const air=state.sample(time);
   const covered=sheltered==='tunnel';
   rain(time,covered?0:air.rain,sheltered);
   snow(time,covered?0:air.snow,sheltered);
   return air;
  }};
 }
 const api={create,blend,cycle,particleData,randomFrom,modes,transition};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWeather=api;
})(globalThis);
