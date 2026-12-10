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
