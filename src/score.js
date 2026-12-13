(function(root){
 'use strict';
 // A sparse, original instrumental score. The valley is the lead voice:
 // felt-key figures answer a breathy wood tone over gently voiced drones.
 const BAR=5.45, CYCLE=[
  [[50,57,62,69],[[.12,74],[.45,69]]], // D add9
  [[49,57,64,69],[[.18,76]]],
  [[47,54,62,66],[[.11,78],[.37,76],[.67,74]]],
  [[43,55,62,69],[]],
  [[50,57,64,66],[[.18,69],[.48,74]]],
  [[42,54,61,69],[[.13,73],[.65,76]]],
  [[43,55,62,69],[[.16,74],[.44,71]]],
  [[45,57,64,71],[]],
  [[47,54,62,69],[[.08,74],[.39,78]]],
  [[43,55,62,66],[[.14,76]]],
  [[50,57,62,69],[[.28,69],[.54,74]]],
  [[48,55,64,71],[]],
  [[43,55,62,69],[[.12,71],[.38,74],[.69,76]]],
  [[42,54,61,69],[[.16,78],[.57,76]]],
  [[45,57,62,69],[[.14,74],[.50,73]]],
  [[50,57,64,66],[[.23,74]]]
 ];
 function create(ctx,destination){
  const bus=ctx.createGain(),filter=ctx.createBiquadFilter(), level=bus.gain;
  level.value=0;filter.type='lowpass';filter.frequency.value=2700;filter.Q.value=.15;
  bus.connect(filter);filter.connect(destination);
  const playing=new Set();
  let next=null,index=0,stopped=null,lastGain=-1;
  function note(midi,t,duration,amp,type,pan){
   const f=440*2**((midi-69)/12);
   const env=ctx.createGain(),stereo=ctx.createStereoPanner?.();
   const a=ctx.createOscillator(),b=ctx.createOscillator(),partial=ctx.createGain();
   const attack=type==='bed'?1.35:type==='wood'?.36:.042;
   const peak=t+attack,end=t+duration;
   a.type='sine';b.type='sine';a.frequency.value=f;
   b.frequency.value=f*(type==='bed'?1.004:type==='wood'?2:2.003);
   partial.gain.value=type==='bed'?.65:type==='wood'?.17:.31;
   if(type==='key')partial.gain.setTargetAtTime(.055,t,.33);
   const g=env.gain;
   g.setValueAtTime(.00001,t);g.exponentialRampToValueAtTime(amp,peak);
   g.exponentialRampToValueAtTime(amp*.53,peak+(end-peak)*.30);
   g.exponentialRampToValueAtTime(.00001,end);
   a.connect(env);b.connect(partial);partial.connect(env);
   if(stereo){stereo.pan.value=pan;env.connect(stereo);stereo.connect(bus);}else env.connect(bus);
   const voice={a,b};playing.add(voice);
   a.onended=()=>{playing.delete(voice);a.disconnect();b.disconnect();partial.disconnect();env.disconnect();stereo?.disconnect();};
   a.start(t);b.start(t);a.stop(end);b.stop(end);
  }
  function bar(t,i){
   const [chord,figure]=CYCLE[i%CYCLE.length];
   const shade=i%CYCLE.length;
   chord.forEach((m,j)=>note(m-(j===0?12:0),t+j*.18,5.9+j*.21,j===0?.013:.015,'bed',[-.19,.25,-.36,.41][j]));
   figure.forEach(([beat,m],j)=>{
    const at=t+beat*BAR+.021*Math.sin(shade*3.1+j*1.7);
    note(m,at,2.1+j*.21,.086-j*.016,'key',j%2?.28:-.24);
    if(j===0&&[1,4,8,11,14].includes(shade))note(m-12,at+.39,3.8,.047,'wood',.36);
   });
  }
  return {
   update(on,scene){
    const t=ctx.currentTime;
    const gain=on?(scene.tunnel?.26:scene.room?.30:scene.cabin?.31:.37)*(1-.18*scene.storm):0;
    if(Math.abs(gain-lastGain)>.008){level.setTargetAtTime(gain,t,on?.80:.23);lastGain=gain;}
    if(!on){
     stopped??=t;
     if(next!==null&&t-stopped>1.3){
      // A paused or muted score never schedules catch-up notes.
      for(const {a,b} of playing){a.stop(t);b.stop(t);}
      next=null;
     }
     return;
    }
    stopped=null;
    if(next===null||next<t-.20) next=t+.14;
    if(next<t+.26){bar(Math.max(next,t+.035),index++);next+=BAR;}
   }
  };
 }
 const api={create,BAR,CYCLE};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnScore=api;
})(globalThis);
