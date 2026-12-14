const test=require('node:test');
const assert=require('node:assert/strict');
const {service,CRUISE,BRAKE_SECONDS,WAIT_SECONDS,DEPART_SECONDS}=require('../src/motion.js');
test('the train reaches the same platform once each lap and stays for five seconds',()=>{
 const ride=service(280,33,220), arrival=-ride.offset+BRAKE_SECONDS;
 for(let lap=0;lap<3;lap++) {
  const t=arrival+lap*ride.lap;
  for(const dt of [.01,2.5,4.99])assert.deepEqual(ride.at(t+dt),{distance:33,speed:0,phase:'stop'});
  assert.equal(ride.at(t-.01).phase,'brake');
  assert.equal(ride.at(t+WAIT_SECONDS+.01).phase,'depart');
 }
});
test('braking and acceleration meet cruise speed without a jump',()=>{
 const ride=service(280,33,220), start=-ride.offset, end=start+BRAKE_SECONDS+WAIT_SECONDS+DEPART_SECONDS;
 assert.ok(Math.abs(ride.at(0).distance-220)<1e-8);
 assert.ok(Math.abs(ride.at(start+.01).speed-CRUISE)<.001);
 assert.ok(Math.abs(ride.at(end-.01).speed-CRUISE)<.001);
 assert.ok(ride.at(start+2).speed>ride.at(start+5).speed);
 assert.ok(ride.at(end-2).speed>ride.at(end-5).speed);
});
test('a tour stops exactly five seconds at each of three platforms in order',()=>{
 const ride=service(1050,[55,330,700],12),start=-ride.offset;
 const seen=[];
 for(let t=0;t<ride.lap;t+=.01){
  const before=ride.at(start+t),after=ride.at(start+t+.01);
  if(before.phase!=='stop'&&after.phase==='stop')seen.push({where:after.distance,when:start+t+.01});
 }
 assert.deepEqual(seen.map(s=>s.where),[55,330,700]);
 for(const s of seen){
  assert.equal(ride.at(s.when+4.98).phase,'stop');
  assert.equal(ride.at(s.when+5.01).phase,'depart');
 }
});
test('a held boost accelerates to 250 km/h and passes each platform without stopping',()=>{
 const {playback}=require('../src/motion.js');
 const length=1050,stops=[55,330,700];
 const run=playback(service(length,stops,900));
 const crossed=new Set();
 let previous=run.state(),peak=0;
 for(let i=0;i<60*75;i++){
  const s=run.step(1/60,true);
  peak=Math.max(peak,s.speed*9.3);
  assert.notEqual(s.phase,'stop');
  assert.ok(s.speed>=previous.speed);
  const ahead=pos=>(pos-previous.distance+length)%length;
  for(const stop of stops)if(ahead(stop)<=ahead(s.distance))crossed.add(stop);
  previous=s;
 }
 assert.equal(Math.round(peak),250);
 assert.deepEqual([...crossed],stops);
});
test('release before a platform restores braking and a full five-second dwell',()=>{
 const {playback}=require('../src/motion.js');
 const run=playback(service(1050,[55,330,700],810));
 let state,t=0,stopped=null,finished=null;
 for(let i=0;i<60*55;i++){
  state=run.step(1/60,i<230);t+=1/60;
  if(state.phase==='stop'){assert.equal(state.distance,55);assert.equal(state.speed,0);stopped??=t;}
  else if(stopped!==null){finished=t;break;}
 }
 assert.ok(stopped!==null);
 assert.ok(Math.abs(finished-stopped-WAIT_SECONDS)<.018);
});
test('releasing too late skips one platform instead of snapping to a stop',()=>{
 const {playback}=require('../src/motion.js');
 const run=playback(service(1050,[55,330,700],900));
 let previous=run.state(),released=false,firstStop=null;
 for(let i=0;i<60*75;i++){
  if(previous.distance>45&&previous.distance<55)released=true;
  const s=run.step(1/60,!released);
  assert.ok(Math.abs(s.speed-previous.speed)<.13,`${s.phase}: ${previous.speed} -> ${s.speed}`);
  if(s.phase==='stop'){firstStop=s.distance;break;}
  previous=s;
 }
 assert.ok(released);
 assert.equal(firstStop,330);
});
test('boost pressed while approaching cancels braking; a dwell already in progress finishes',()=>{
 const {playback}=require('../src/motion.js');
 const circuit=service(1050,[55,330,700],12);
 const bypass=playback(circuit),dwell=playback(circuit);
 while(bypass.state().phase!=='brake')bypass.step(1/120,false);
 for(let i=0;i<2400;i++)assert.notEqual(bypass.step(1/120,true).phase,'stop');
 while(dwell.state().phase!=='stop')dwell.step(1/120,false);
 for(let i=0;i<WAIT_SECONDS*120-1;i++)assert.equal(dwell.step(1/120,true).phase,'stop');
 for(let i=0;i<10;i++)dwell.step(1/120,true);
 assert.ok(dwell.state().speed>0);
});
test('the surveyed circuit keeps normal service and bypass behavior under irregular frame timing',()=>{
 const THREE=require('../vendor/three.min.js');
 const map=require('../src/route.js');
 const trace=require('../src/alignment.js').survey(THREE,map.waypoints,require('../src/terrain.js'),map);
 trace.arcLengthDivisions=12000;trace.updateArcLengths();
 const length=trace.getLength(),n=Math.ceil(length/.84);
 const points=Array.from({length:n},(_,i)=>trace.getPointAt(i/n));
 const platforms=map.stations.map(({point:[x,z]})=>
  points.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(points[best].x-x)**2+(points[best].z-z)**2?i:best,0)*length/n);
 const {playback}=require('../src/motion.js');
 const circuit=service(length,platforms,platforms[0]-CRUISE*BRAKE_SECONDS/2-13);
 for(const held of [false,true]){
  const run=playback(circuit),visits=new Set();
  let elapsed=0,frame=0,last=run.state();
  while(elapsed<circuit.lap+3){
   const dt=[1/60,1/144,1/20,.15,.25][frame++%5],s=run.step(dt,held);
   const fromLast=pos=>(pos-last.distance+length)%length;
   if(held){
    assert.notEqual(s.phase,'stop');
    for(const stop of platforms)if(fromLast(stop)<=fromLast(s.distance))visits.add(stop);
   }else if(s.phase==='stop'){
    assert.equal(s.speed,0);visits.add(s.distance);
   }
   last=s;elapsed+=dt;
  }
  assert.equal(visits.size,platforms.length);
  for(const stop of platforms)assert.ok([...visits].some(v=>Math.abs(v-stop)<1e-8));
 }
});
test('normal service cruises at 67 km/h',()=>{
 const {service,CRUISE,KMH_PER_UNIT}=require('../src/motion');
 const run=service(1600,[500,1150],0);
 assert.equal(Math.round(CRUISE*KMH_PER_UNIT),67);
 assert.equal(Math.round(run.at(0).speed*KMH_PER_UNIT),67);
});
test('departure selection never repeats the previous station when alternatives exist',()=>{
 const {chooseDeparture}=require('../src/motion');
 const stations=[{name:'Alpensee',at:10},{name:'Seebrugg',at:400},{name:'Gratwies',at:760}];
 for(const last of stations){
  for(const sample of [0,.49,.5,.999]){
   assert.notEqual(chooseDeparture(stations,last.name,()=>sample),last);
  }
 }
 assert.equal(chooseDeparture([stations[0]],'Alpensee',()=>.5),stations[0]);
 assert.equal(chooseDeparture(stations,'Old name',()=>.999),stations[2]);
});
test('starting at any station begins at rest and departs smoothly after the usual dwell',()=>{
 const {playback}=require('../src/motion');
 const stations=[55,330,700];
 for(const at of stations){
  const run=playback(service(1050,stations,12),at);
  const stopped={distance:at,speed:0,phase:'stop'};
  assert.deepEqual(run.state(),stopped);
  for(let i=0;i<WAIT_SECONDS*20-1;i++)assert.deepEqual(run.step(.05,false),stopped);
  run.step(.05,false);
  const leaving=run.step(.05,false);
  assert.equal(leaving.phase,'depart');
  assert.ok(leaving.speed>0&&leaving.speed<CRUISE);
  assert.ok(leaving.distance>at);
 }
});
