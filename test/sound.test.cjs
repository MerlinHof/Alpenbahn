const {test}=require('node:test');
const assert=require('node:assert/strict');
const {sample,specs,impulse}=require('../src/sound-palette');
const {spatial,crossings}=require('../src/sound');
test('the listening camera controls direction, distance and cutoff',()=>{
 const ear={x:0,y:0,z:0},right={x:1,y:0,z:0},left={x:-1,y:0,z:0},source={x:4,y:3,z:0};
 assert.equal(spatial(ear,right,source,5,50).gain,1);
 assert.equal(spatial(ear,right,source,5,50).pan,.8);
 assert.equal(spatial(ear,left,source,5,50).pan,-.8);
 assert.ok(spatial(ear,right,{...source,x:24},5,50).gain<.25);
 assert.equal(spatial(ear,right,{...source,y:51},5,50).gain,0);
});
test('four exhaust events per turn and paired joints move with each coach',()=>{
 const cycle=2*Math.PI*.46;
 assert.equal(crossings(cycle,cycle/4),4);
 assert.equal(crossings(31.99,24,-8),0);
 assert.equal(crossings(32,24,-8),1);
 assert.equal(crossings(31,24,-4),1);
});
test('all Foley is deterministic, within headroom, non-silent, and has loop or envelope continuity',()=>{
 for(const [name,[seconds,level,,,variants]] of Object.entries(specs)){
  const {data,rate}=sample(name);
  assert.equal(data.length,Math.round(seconds*rate));
  let sum=0,peak=0;
  for(const x of data){sum+=x*x;peak=Math.max(peak,Math.abs(x));}
  assert.ok(Math.sqrt(sum/data.length)>.009,name);
  assert.ok(peak<=level+1e-6,name);
  if(variants){
   assert.ok(data[0]===0);
   assert.ok(Math.abs(data.at(-1))<.003);
   assert.notDeepEqual(data.slice(50,8500),sample(name,variants-1).data.slice(50,8500));
  }else{
   assert.ok(Math.abs(data.at(-1)-data[Math.round(.060*rate)-1])<.001,name);
  }
  assert.deepEqual(data.slice(20,50),sample(name).data.slice(20,50));
 }
});
test('reflection impulse has separate left and right tails',()=>{
 const a=impulse(17933,.70,8.2).data,b=impulse(17946,.70,8.2).data;
 assert.notDeepEqual(a,b);assert.equal(a[0],0);
 assert.ok(Math.max(...a.slice(-400))<.004);
});

test('tunnel and cabin reflection buffers can match common browser sample rates',()=>{
 for(const rate of [44100,48000]){
  const ir=impulse(19867,.7,8.2,rate);
  assert.equal(ir.rate,rate);assert.equal(ir.data.length,Math.round(.7*rate));
  assert.ok(Math.abs(ir.data[Math.floor(.023*rate)])>.29);
 }
});
test('iPhone requests playback on the explicit speaker gesture and releases it on mute',async()=>{
 const THREE=require('../vendor/three.min.js'),{create}=require('../src/sound');
 globalThis.AlpenbahnSoundPalette=require('../src/sound-palette');
 function target(){
  const events=new Map();
  return {events,addEventListener(n,f){events.set(n,f);},fire(n,extra={}){events.get(n)?.({isTrusted:true,type:n,target:this,...extra});}};
 }
 const doc=target(),mute=target(),button=Object.assign(target(),{dataset:{},setAttribute(){}});
 const session={type:'auto'};
 let contexts=0,releases=0,suspends=0,armed=0,timer;
 const host=Object.assign(target(),{navigator:{userAgent:'Mozilla (iPhone)',audioSession:session},
  localStorage:{getItem:()=>null,setItem(k,v){if(v==='1')releases++;}},
  clearTimeout(){timer=null;},setTimeout(f){timer=f;return 1;},
  AudioContext:class{
   constructor(){assert.equal(session.type,'playback');this.state='suspended';this.sampleRate=48000;contexts++;}
   createBufferSource(){return {connect(){},start(){armed++;}};}
   createBuffer(){return {};}
   resume(){this.state='running';return Promise.resolve();}
   suspend(){this.state='suspended';suspends++;return Promise.resolve();}
  }});
 create({THREE,trees:[],mute,button,doc,host});
 doc.fire('touchend');assert.equal(contexts,0);
 button.fire('click',{isTrusted:false});assert.equal(contexts,0);
 button.fire('click');await Promise.resolve();
 assert.equal(contexts,1);assert.equal(armed,1);assert.equal(button.dataset.sound,'on');
 button.fire('click');assert.equal(mute.checked,true);assert.equal(button.dataset.sound,'off');
 timer();assert.equal(session.type,'auto');assert.equal(suspends,1);assert.equal(releases,1);
});

test('chuff cadence is slightly relaxed and bounded at boost speed',()=>{
 const {CHUFF_STEP,CHUFF_MIN_INTERVAL}=require('../src/sound');
 const original=2*Math.PI*.46/4;
 assert.ok(CHUFF_STEP/original>1.10&&CHUFF_STEP/original<1.17);
 assert.ok(CHUFF_MIN_INTERVAL>.08);
});

test('quiet score leaves gaps, schedules sparsely and stops without catch-up',()=>{
 const {create,BAR,CYCLE}=require('../src/score');
 assert.equal(CYCLE.length,16);assert.ok(CYCLE.some(([,figure])=>!figure.length));
 const log=[],param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t));},
  setTargetAtTime(v){assert.ok(Number.isFinite(v));log.push(['gain',v]);}});
 const node=()=>({gain:param(),frequency:param(),Q:param(),connect(){},disconnect(){}});
 const ctx={currentTime:0,createGain:node,createBiquadFilter:node,createOscillator:()=>({...node(),
  start(t){log.push(['start',t]);},stop(t){log.push(['stop',t]);}})};
 const score=create(ctx,node());
 score.update(false);
 assert.equal(log.filter(([k])=>k==='start').length,0);
 score.update(true,{storm:0});
 assert.equal(log.filter(([k])=>k==='start').length,12);
 ctx.currentTime=1;score.update(false);ctx.currentTime=3;score.update(false);
 assert.ok(log.some(([k,v])=>k==='stop'&&v===3));
 ctx.currentTime=50;score.update(true,{storm:1,tunnel:true});
 assert.ok(log.filter(([k,t])=>k==='start'&&t>=50).length<=12);
 assert.ok(BAR>5);
});
