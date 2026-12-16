(function(root){
 'use strict';
 const TAU=2*Math.PI,KEY='alpenbahn.muted',MUSIC_KEY='alpenbahn.music';
 // Slightly relaxed audible cadence; wheel and steam animation are unchanged.
 const CHUFF_STEP=TAU*.46/3.5,CHUFF_MIN_INTERVAL=.086;
 const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,Number.isFinite(v)?v:0));
 const lerp=(a,b,t)=>a+(b-a)*t;
 function spatial(ear,right,source,near,reach){
  const dx=source.x-ear.x,dy=source.y-ear.y,dz=source.z-ear.z;
  const distance=Math.hypot(dx,dy,dz);
  const x=clamp((distance-near)/(reach-near));
  const tail=1-x*x*(3-2*x);
  const pan=clamp((dx*right.x+dy*right.y+dz*right.z)/Math.max(distance,near,1),-.94,.94);
  return {gain:tail/(1+.70*Math.pow(Math.max(0,distance-near)/near,1.39)),pan,distance};
 }
 function crossings(distance,step,offset=0){
  return Math.floor((distance+offset+1e-8)/step);
 }
 function create({THREE,vehicles,spacing,lakes,streams,boundary,houses,birds,cattle,ducks,trees,mute,button,music,doc=document,host=root}){
  const palette=root.AlpenbahnSoundPalette,random=palette.random(162943);
  let pref=false,active=false,suspendTimer=0,ctx=null,graph=null,lastMix=-Infinity,lastCall=-Infinity,lastDetail=-Infinity,sequence=0;
  let scoreOn=true,previousPhase=null;
  let previous=null,lastChuff=-Infinity,cylinderCount,braking=false,nextIdle=0,rolled=0,doppler=1,lastRange=null,origin=null;
  const cells=new Map(),cellSize=44;
  for(const [x,y,z] of trees){
   const key=Math.floor(x/cellSize)+":"+Math.floor(z/cellSize);
   if(!cells.has(key))cells.set(key,[]);
   const list=cells.get(key);if(list.length<32)list.push({x,y,z});
  }
  try{pref=host.localStorage.getItem(KEY)==='1';scoreOn=host.localStorage.getItem(MUSIC_KEY)!=='0';}catch{}
  mute.checked=pref;if(music)music.checked=scoreOn;
  const nav=host.navigator??{};
  const appleTouch=/iPad|iPhone|iPod/.test(nav.userAgent??'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);
  let asked=false,failed=false,ownSession=false;
  function paint(){
   if(!button)return;
   const on=active&&!pref&&ctx?.state==='running'&&!failed;
   const state=on?'on':pref?'off':failed?'retry':'ready';
   const label=on?'Ton ausschalten':failed?'Ton erneut starten':'Ton einschalten';
   button.dataset.sound=state;button.title=label;button.setAttribute('aria-label',label);
  }
  function session(on){
   try{
    if(!nav.audioSession)return;
    if(on){nav.audioSession.type='playback';ownSession=true;}
    else if(ownSession){nav.audioSession.type='auto';ownSession=false;}
   }catch{}
  }
  paint();
  const orientation=new THREE.Vector3(),position=new THREE.Vector3();
  const water={river:{x:0,y:0,z:0},lake:{x:0,y:0,z:0}};
  const treePosition={x:0,y:0,z:0};
  const sourcePos=(o)=>o.position??o;
  function nearest(items,ear,max,visible=false){
   let best=null,dd=max*max;
   for(const p of items){
    if(visible&&!p.visible)continue;
    const q=sourcePos(p),d=(q.x-ear.x)**2+(q.y-ear.y)**2+(q.z-ear.z)**2;
    if(d<dd){best=q;dd=d;}
   }
   return best;
  }
  function nearTrees(ear){
   const x=Math.floor(ear.x/cellSize),z=Math.floor(ear.z/cellSize);
   let best=null,dd=74**2;
   for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
    const patch=cells.get((x+i)+':'+(z+j));if(!patch)continue;
    for(const tree of patch){
     const d=(ear.x-tree.x)**2+(ear.y-tree.y)**2+(ear.z-tree.z)**2;
     if(d<dd){dd=d;best=tree;}
    }
   }
   return best;
  }
  function locateWater(ear){
   let lakeSq=145**2,riverSq=128**2,lakeHit=false,riverHit=false;
   for(const l of lakes){
    if(Math.abs(ear.x-l.x)>l.rx*1.8+145||Math.abs(ear.z-l.z)>l.rz*1.8+145)continue;
    const nx=(ear.x-l.x)/l.rx,nz=(ear.z-l.z)/l.rz,a=Math.atan2(nz,nx),r=boundary(l,a);
    const x=l.x+Math.cos(a)*r*l.rx,z=l.z+Math.sin(a)*r*l.rz;
    const d=(ear.x-x)**2+(ear.y-l.y)**2+(ear.z-z)**2;
    if(d<lakeSq){lakeSq=d;lakeHit=true;Object.assign(water.lake,{x,y:l.y,z});}
   }
   for(const stream of streams){
    for(let z=Math.max(stream.from,ear.z-94),end=Math.min(stream.to,ear.z+94);z<=end;z+=5){
     const x=stream.x(z),y=stream.y(z),d=(x-ear.x)**2+(y-ear.y)**2+(z-ear.z)**2;
     if(d<riverSq){riverSq=d;riverHit=true;Object.assign(water.river,{x,y,z});}
    }
   }
   return [riverHit?water.river:null,lakeHit?water.lake:null];
  }
  function buffer(sample){
   const b=ctx.createBuffer(1,sample.data.length,sample.rate);
   b.getChannelData(0).set(sample.data);return b;
  }
  function init(){
   const comp=ctx.createDynamicsCompressor(),master=ctx.createGain(),dry=ctx.createGain();
   comp.threshold.value=-17;comp.knee.value=16;comp.ratio.value=3.8;comp.attack.value=.016;comp.release.value=.28;
   master.gain.value=0;dry.connect(comp);comp.connect(master);master.connect(ctx.destination);
   // One small reflections bus, shared by every track. Indoor walls and
   // tunnel reflections are mixed in, not baked into each sound.
   const send=ctx.createGain();send.gain.value=0;
   try{
    const echo=ctx.createConvolver(),returnLevel=ctx.createGain();
    const hz=ctx.sampleRate,ir=ctx.createBuffer(2,Math.round(hz*.70),hz);
    for(let i=0;i<2;i++)ir.getChannelData(i).set(palette.impulse(17933+i*13,.70,8.2,hz).data);
    echo.buffer=ir;returnLevel.gain.value=.29;
    send.connect(echo);echo.connect(returnLevel);returnLevel.connect(comp);
   }catch{/* Still play the dry mix if browser reverb is unavailable. */}
   graph={master,dry,send,clips:new Map(),loops:Object.create(null),voices:0};
   try{graph.score=root.AlpenbahnScore?.create(ctx,dry);}catch{/* Music is optional. */}
   channels('machinery','machinery',1);
   for(let i=1;i<vehicles.length;i++)channels('rolling'+i,'rolling',.83+i*.037);
   for(const name of ['wind','trees','river','lake','rain','drops','hearth','insects','draft','brake'])channels(name,name,1);
   master.gain.setTargetAtTime(.72,ctx.currentTime,.12);
  }
  function clip(name,variant=0){
   const id=name+':'+variant;
   if(!graph.clips.has(id))graph.clips.set(id,buffer(palette.sample(name,variant)));
   return graph.clips.get(id);
  }
  function channel(){
   const filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.();
   filter.type='lowpass';filter.frequency.value=6900;filter.Q.value=.15;gain.gain.value=0;
   filter.connect(gain);if(pan)gain.connect(pan);
   const end=pan??gain;end.connect(graph.dry);end.connect(graph.send);
   return {filter,gain,pan,end};
  }
  function channels(key,type,rate){
   const nodes=channel();
   // Load loop buffers when first audible. Unused weather and house
   // tracks consume neither startup CPU nor active source nodes.
   Object.assign(nodes,{type,rate,source:null,inaudible:null});graph.loops[key]=nodes;
  }
  function automate(param,value,tc=.095){
   if(Number.isFinite(value))param.setTargetAtTime(value,ctx.currentTime,tc);
  }
  function loop(key,level,pan,frequency,rate=1){
   const v=graph.loops[key];
   if(level>.001){
    if(!v.source){
     const src=ctx.createBufferSource();src.loop=true;src.buffer=clip(v.type);
     src.loopStart=.060;src.playbackRate.value=v.rate*rate;src.connect(v.filter);
     src.start(0,src.loopStart+random()*(src.buffer.duration-src.loopStart));v.source=src;
    }
    v.inaudible=null;
   }else if(v.source){
    v.inaudible??=ctx.currentTime;
    if(ctx.currentTime-v.inaudible>1){v.source.stop();v.source.disconnect();v.source=null;v.inaudible=null;}
   }
   if(!v.source)return;
   automate(v.gain.gain,level);if(v.pan)automate(v.pan.pan,pan,.14);
   automate(v.filter.frequency,frequency,.14);automate(v.source.playbackRate,v.rate*rate,.16);
  }
  function event(name,level,p,frequency,rate=1,delay=0,variant){
   if(level<.003||graph.voices>=30)return;
   const v=channel(),src=ctx.createBufferSource();
   const variants=palette.specs[name][4];
   src.buffer=clip(name,variant??Math.floor(random()*variants));src.playbackRate.value=rate;
   v.filter.frequency.value=frequency;v.gain.gain.value=level;
   if(v.pan)v.pan.pan.value=p;
   src.connect(v.filter);graph.voices++;
   const owner=graph;
   src.onended=()=>{owner.voices--;src.disconnect();v.filter.disconnect();v.gain.disconnect();v.pan?.disconnect();};
   src.start(ctx.currentTime+delay);
  }
  function resume(context){
   if(context.state==='running'){paint();return;}
   // Calling resume inline, rather than after graph loading, preserves
   // Safari's transient activation. The silent one-frame source primes
   // older WebKit audio destinations in the same gesture.
   try{
    const prime=context.createBufferSource();
    prime.buffer=context.createBuffer(1,1,context.sampleRate);
    prime.connect(context.destination);prime.onended=()=>prime.disconnect();prime.start();
   }catch{}
   context.resume().then(()=>{
    if(ctx!==context)return;
    if(!active&&context.state==='running')context.suspend().catch(()=>{});
    paint();
   },()=>{if(ctx===context){failed=true;paint();}});
  }
  function unlock(e,explicit=false){
   if(pref||doc.hidden||!e.isTrusted||e.repeat)return;
   if(!explicit&&(appleTouch&&!asked||e.target===button||button?.contains?.(e.target)))return;
   if(!explicit&&e.type==='pointerup'&&e.pointerType==='touch')return;
   if(explicit)asked=true;
   host.clearTimeout(suspendTimer);
   const AC=host.AudioContext??host.webkitAudioContext;
   if(!AC){failed=true;paint();return;}
   if(active&&!failed&&ctx?.state==='running'){paint();return;}
   try{
    if(asked&&appleTouch)session(true);
    if(!ctx||ctx.state==='closed'){
     try{ctx=new AC({latencyHint:'interactive'});}catch{ctx=new AC();}
     ctx.addEventListener?.('statechange',paint);graph=null;
    }
    active=true;failed=false;
    resume(ctx);
    if(graph)automate(graph.master.gain,.72,.10);
    paint();
   }catch{failed=true;paint();}
  }
  function setMuted(value,e){
   pref=value;mute.checked=value;
   try{host.localStorage.setItem(KEY,value?'1':'0');}catch{}
   if(value||doc.hidden)pause();
   else unlock(e,true);
  }
  function pause(){
   active=false;reset();paint();
   host.clearTimeout(suspendTimer);
   if(!ctx){session(false);return;}
   if(graph)automate(graph.master.gain,0,.026);
   suspendTimer=host.setTimeout(()=>{
    if(active)return;
    session(false);
    if(ctx?.state==='running')ctx.suspend().catch(()=>{});
   },180);
  }
  function wake(){
   if(doc.hidden||pref||!ctx)return;
   host.clearTimeout(suspendTimer);
   if(asked&&appleTouch)session(true);
   active=true;
   try{resume(ctx);}catch{}
   if(graph)automate(graph.master.gain,.72,.10);
   paint();
  }
  for(const name of ['pointerup','touchend','click','keydown'])doc.addEventListener(name,unlock,{capture:true,passive:true});
  button?.addEventListener('click',e=>setMuted(!pref&&active&&ctx?.state==='running'&&!failed,e));
  mute.addEventListener('change',e=>setMuted(mute.checked,e));
  music?.addEventListener('change',()=>{
   scoreOn=music.checked;
   try{host.localStorage.setItem(MUSIC_KEY,scoreOn?'1':'0');}catch{}
   if(!scoreOn)graph?.score?.update(false);
  });
  doc.addEventListener('visibilitychange',()=>doc.hidden?pause():wake());
  host.addEventListener('pageshow',wake);host.addEventListener('pagehide',pause);
  function reset(){
   previousPhase=null;previous=null;lastRange=null;origin=null;doppler=1;rolled=0;lastChuff=-Infinity;cylinderCount=undefined;lastMix=lastCall=lastDetail=-Infinity;braking=false;nextIdle=0;
  }
  function update({time,camera,cabin,room,phase,distance=0,delta=0,speed,air,night,tunnel,engineTunnel,bridge}){
   if(pref||!active||!ctx||ctx.state!=='running'||doc.hidden)return;
   if(!graph)init();
   const ear=camera.position,right=orientation.set(1,0,0).applyQuaternion(camera.quaternion);
   const engine=vehicles[0], silenced=engineTunnel&&!tunnel, indoor=Boolean(cabin||room);
   const rain=clamp(air.rain),snow=clamp(air.snow),fog=clamp(air.fog),cloud=clamp(air.cloud);
   const speedN=clamp(speed/8), fast=clamp(speed/29),moving=clamp(speed/.85);
   const shell=cabin?.car===0?.73:cabin?.car!=null?.45:room?.28:1;
   const outdoors=tunnel?.058:cabin?.23:room?.16:1;
   const snowHush=1-.39*snow;
   const exteriorCut=tunnel?850:cabin?1650:room?1020:7700-fog*1800;
   const p=(src,near,far)=>spatial(ear,right,src,near,far);
   position.set(0,2.685,1.79).applyQuaternion(engine.quaternion).add(engine.position);
   const loco=p(position,indoor?6.6:20,indoor?155:185);
   const elapsed=previous==null?0:time-previous;
   previous=time;const before=rolled;
   rolled+=clamp(delta,0,8);
   // Subtle relative-velocity pitch shift outdoors. Ignore camera cuts,
   // rapid orbit gestures, and tab reload gaps instead of bending the note.
   const radial=lastRange==null||elapsed<.006||elapsed>.25?0:(loco.distance-lastRange)/elapsed;
   lastRange=loco.distance;
   doppler=lerp(doppler,indoor||Math.abs(radial)>40?1:1-clamp(radial/145,-.12,.12),.20);
   if(previousPhase==='stop'&&phase==='depart'){
    const call=p(position,34,385);
    const volume=call.gain*shell*(night?.13:.24)*(silenced?.12:1);
    const variant=Math.floor(random()*3);
    event('whistle',volume,call.pan,indoor?1950:5600,doppler,0,variant);
    // A quieter, darker return from the opposite slope.
    if(!tunnel&&!silenced)event('whistle',volume*.16,-call.pan*.68,1280,doppler,.46,variant);
   }
   previousPhase=phase;
   const chuffStep=CHUFF_STEP;
   origin??=distance-rolled;
   if(cylinderCount==null)cylinderCount=crossings(origin+before,chuffStep);
   const count=crossings(origin+rolled,chuffStep);
   if(count>cylinderCount&&moving>.12&&time-lastChuff>=CHUFF_MIN_INTERVAL){
    const effort=phase==='depart'?1.13:phase==='brake'?.59:.82;
    const volume=(.126+.096*speedN)*effort*(.83+.28*random())*(count%2?.94:1.06);
    event('exhaust',volume*loco.gain*shell*(silenced?.20:1),loco.pan,
     cabin?2150:room?1250:tunnel?3900:5100,(.78+.19*speedN+.14*fast)*(.91+.17*random())*doppler);
    lastChuff=time;
   }
   cylinderCount=count;
   if(speed<.48&&time>nextIdle){
    nextIdle=time+2.6+random()*4.6;
    event('hiss',.107*loco.gain*shell*(silenced?.16:1),loco.pan,indoor?1950:6600,.86+random()*.23);
   }
   if(phase==='brake'&&!braking)event('hiss',.092*loco.gain*shell,loco.pan,indoor?1750:6000,.82+random()*.16);
   braking=phase==='brake';
   // Paired rail joints follow distance, with each coach crossing the
   // same points later. Boost and a slow crawl change cadence naturally.
   const joint=24.6;
   for(let i=1;i<vehicles.length;i++){
    const offset=-i*spacing+9.7;
    if(crossings(origin+rolled,joint,offset)!==crossings(origin+before,joint,offset)){
     const coach=p(vehicles[i].position,indoor?4.7:15,indoor?94:140),insideThis=cabin?.car===i;
     event('rail',(.095+.14*speedN)*coach.gain*(insideThis?1.18:shell),coach.pan,insideThis?3100:cabin?2100:room?1280:5600,.83+speedN*.24+random()*.18);
    }
   }
   if(time-lastMix<.055)return;
   lastMix=time;
   try{graph.score?.update(scoreOn,{cabin,room,tunnel,storm:Math.max(rain,snow)});}
   catch{graph.score=null; /* Keep Foley playing if score synthesis fails. */}
   automate(graph.send.gain,tunnel?.47:room?.22:cabin?.13:.052,.23);
   const [river,lake]=locateWater(ear);
   function fromWater(name,src,near,far,level){
    const s=src?p(src,near,far):{gain:0,pan:0,distance:0};
    loop(name,s.gain*level*outdoors*(1-snow*.16),s.pan,Math.min(exteriorCut,4200/(1+s.distance*.019)));
   }
   fromWater('river',river,16,128,.49);fromWater('lake',lake,21,138,.36+rain*.056);
   const woods=nearTrees(ear);
   if(woods){
    treePosition.x=woods.x;treePosition.y=woods.y+3;treePosition.z=woods.z;
   }
   const tree=woods?p(treePosition,8,76):{gain:0,pan:0};
   const gust=.61+.25*Math.sin(time*.49)+.14*Math.sin(time*1.43+.4);
   const lift=clamp(ear.y/85),storm=clamp(.65*rain+.31*snow+cloud*.18);
   loop('wind',outdoors*(.102+storm*.106+lift*.055)*gust,Math.sin(time*.31)*.39,Math.min(exteriorCut,780+storm*800));
   loop('trees',tree.gain*outdoors*snowHush*(.21+storm*.14)*gust,tree.pan,Math.min(exteriorCut,3200),.88+storm*.30);
   loop('insects',night&&ear.y<45?outdoors*(1-rain)*(1-snow)*(.18+tree.gain*.06):0,.29,Math.min(exteriorCut,5800));
   loop('rain',rain*(tunnel?.028:cabin?.125:room?.20:.37),-.19,tunnel?540:cabin?1420:room?1120:7000,.96+rain*.18);
   loop('drops',rain*(tunnel?0:cabin?.26:room?.35:.088)+snow*(tunnel?0:cabin?.051:room?.029:.013),.28,
    snow>rain?860:tunnel?720:cabin?3700:room?3250:6140,1+fast*.4);
   const house=room?.g.position??nearest(houses,ear,21);
   const hearth=house?p(house,3.8,20):{gain:0,pan:0};
   const fire=room?.kind===0||room?.kind===1||room?.kind===3;
   loop('hearth',room?(fire?.235:.035):(night?.13:.05)*hearth.gain*outdoors,hearth.pan,room?3800:1900);
   loop('machinery',loco.gain*(.083+.157*speedN)*shell*(silenced?.28:1),loco.pan,cabin?1940:room?1200:5000,(.78+speedN*.29+fast*.22)*doppler);

   for(let i=1;i<vehicles.length;i++){
    const coach=p(vehicles[i].position,indoor?4.7:15,indoor?100:145),insideThis=cabin?.car===i;
    const onBridge=bridge?.(vehicles[i].position);
    loop('rolling'+i,moving*coach.gain*(.105+.14*speedN+.068*fast)*(insideThis?1.53:cabin?.57:room?.23:silenced?.26:1)*(onBridge?1.20:1),
     coach.pan,insideThis?2250:cabin?1250:room?875:onBridge?3400:4800,(.69+speedN*.39+fast*.47)*(onBridge?.93:1));
   }
   loop('draft',moving*(cabin?.135:.090)*(.30+.7*fast)*loco.gain,cabin?0:loco.pan,cabin?1800:3500,.8+fast*.63);
   loop('brake',braking?moving*(.18+.08*speedN)*loco.gain*shell:0,loco.pan,indoor?2100:5200,.79+speedN*.32);
   if(time>lastDetail&&room){
    lastDetail=time+5+random()*11;
    event('creak',.044,random()*.7-.35,1600,.66+random()*.19);
   }else if(time>lastDetail&&moving>.16&&!room){
    lastDetail=time+.32+random()*1.14;
    const n=cabin?.car||1+Math.floor(random()*(vehicles.length-1)),car=p((vehicles[n]??engine).position,5.2,65);
    event('creak',car.gain*(cabin?.18:.12)*speedN,car.pan,indoor?2900:4000,.84+random()*.28);
   }
   if(time>lastCall){
    lastCall=time+1.8+random()*4.6;
    if(tunnel)return;
    const bird=nearest(birds,ear,136,true),cow=nearest(cattle,ear,90,true),duck=nearest(ducks,ear,70,true);
    const roll=random(),sound=rain>.63||snow>.62?null:
     cow&&roll<.22?(random()<.63?'bell':'cow'):duck&&roll<.44?'duck':night?'owl':bird?'bird':null;
    const emitter=sound==='bird'?bird:sound==='cow'||sound==='bell'?cow:sound==='duck'?duck:woods;
    if(sound&&emitter){
     const a=p(emitter,12,sound==='bird'?180:108);
     event(sound,a.gain*outdoors*(sound==='bell'?.28:sound==='bird'?.39:.34),a.pan,Math.min(exteriorCut,5800),.92+random()*.20);
    }
   }
  }
  return {update(frame){
   try{update(frame);}catch(error){
    failed=true;
    const broken=ctx;pause();ctx=null;graph=null;
    broken?.close().catch(()=>{});
    host.console?.warn('Alpenbahn: audio paused; tap the speaker to retry.',error);
   }
  },reset};
 }
 const api={create,spatial,crossings,CHUFF_STEP,CHUFF_MIN_INTERVAL};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSound=api;
})(globalThis);
