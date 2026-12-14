const {test}=require('node:test');
const assert=require('node:assert/strict');
const {modes,sharedWeather,modeAtSlot,SLOT_MS,FRONT_MS,nextMode}=require('../src/weather.js');
test('weather has five distinct states with distinct accessible indicators',()=>{
 assert.deepEqual(modes.map(m=>m.id),['clear','cloudy','fog','rain','snow']);
 assert.equal(new Set(modes.map(m=>m.path)).size,modes.length);
 assert.equal(modes[2].fog,1);
 assert.equal(modes[3].rain,1);
 assert.equal(modes[4].snow,1);
});
test('weather is identical after a fresh load, continuous play, or resuming a tab',()=>{
 const active=sharedWeather(), returning=sharedWeather();
 const now=Date.UTC(2026,11,14,9,13);
 returning.sample(now-30*SLOT_MS);
 for(let ms=now-24*SLOT_MS;ms<now;ms+=31000)active.sample(ms);
 const fresh=sharedWeather();
 assert.deepEqual(active.sample(now),fresh.sample(now));
 assert.deepEqual(returning.sample(now),fresh.sample(now));
 assert.equal(active.mode(),fresh.mode());
});
test('all clients see the same smooth front at a slot boundary',()=>{
 let slot=Math.floor(Date.UTC(2026,11,14)/SLOT_MS);
 while(modeAtSlot(slot-1)===modeAtSlot(slot))slot++;
 const {cloud,fog,rain,snow}=modes[modeAtSlot(slot-1)];
 const before={cloud,fog,rain,snow},after=modes[modeAtSlot(slot)];
 const at=slot*SLOT_MS;
 assert.deepEqual(sharedWeather().sample(at),before);
 const mid=sharedWeather().sample(at+FRONT_MS/2);
 const end=sharedWeather().sample(at+FRONT_MS);
 for(const key of Object.keys(before)){
  assert.ok(Math.abs(mid[key]-(before[key]+after[key])/2)<1e-12);
  assert.ok(Math.abs(end[key]-after[key])<1e-12);
 }
});
test('all weather states occur, but clear skies predominate',()=>{
 const counts=Array(modes.length).fill(0);
 for(let i=0;i<6000;i++)counts[modeAtSlot(1100000+i)]++;
 assert.ok(counts.every(n=>n>0));
 assert.ok(counts[0]>counts.slice(1).reduce((a,b)=>a+b,0));
 assert.equal(nextMode(4,8,.73),0);
});
test('flake size, speed, and trajectory are independently varied',()=>{
 const {particleData,randomFrom}=require('../src/weather');
 const a=particleData(900,randomFrom(771));
 assert.deepEqual(a,particleData(900,randomFrom(771)));
 assert.ok(new Set(a).size>a.length*.998);
 for(let j=0;j<8;j++){
  const band=new Uint16Array(10);
  for(let i=j;i<a.length;i+=8)band[Math.floor(a[i]*10)]++;
  assert.ok(band.every(n=>n>62&&n<115));
 }
});

test('local weather override holds across fronts and Automatic rejoins the shared weather',()=>{
 const {selectableWeather,MANUAL_SECONDS}=require('../src/weather');
 const weather=selectableWeather(),peer=sharedWeather(),now=Date.UTC(2026,11,14,9,13);
 assert.deepEqual(weather.sample(1,now),peer.sample(now));
 const original={...weather.sample(1,now)};
 weather.choose(4,1);
 assert.deepEqual(weather.sample(1,now),original);
 assert.equal(weather.sample(1+MANUAL_SECONDS,now).snow,1);
 const later=now+12*SLOT_MS;
 assert.equal(weather.sample(100,later).snow,1);
 weather.choose(-1,100);
 assert.equal(weather.sample(100,later).snow,1);
 assert.deepEqual(weather.sample(102,later),peer.sample(later));
 assert.equal(weather.mode(),peer.mode());
});
