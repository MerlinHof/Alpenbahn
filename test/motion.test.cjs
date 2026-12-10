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
test('hold boost reaches 250 km/h, returns to 60 on release, and still stops five seconds',()=>{
 const {playback}=require('../src/motion.js');
 const run=playback(service(1050,[55,330,700],900)),kmh=s=>s.speed*9.3;
 let state;
 for(let i=0;i<220;i++)state=run.step(1/60,true);
 assert.ok(Math.abs(kmh(state)-250)<.01);
 for(let i=0;i<110;i++)state=run.step(1/60,false);
 assert.ok(Math.abs(kmh(state)-60)<.01);
 const visits=[];
 let stopped=0;
 for(let i=0;i<60*225;i++){
  state=run.step(1/60,true);
  assert.ok(kmh(state)<=250.001);
  if(state.phase==='stop'){assert.equal(state.speed,0);stopped++;}
  else if(stopped){visits.push(stopped/60);stopped=0;}
 }
 assert.ok(visits.length>=3);
 assert.ok(visits.every(t=>Math.abs(t-5)<.018),JSON.stringify(visits));
});
