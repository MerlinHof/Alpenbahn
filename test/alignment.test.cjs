const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const map=require('../src/route.js');
const {waypoints,lakes,stations}=map;
const terrain=require('../src/terrain.js');
const {survey}=require('../src/alignment.js');
const trace=survey(THREE,waypoints,terrain,map);
trace.arcLengthDivisions=12000;trace.updateArcLengths();
test('the surveyed circuit stays below ten degrees, including the seam',()=>{
 assert.ok(trace.getLength()>5900);
 assert.ok(trace.getPointAt(0).distanceTo(trace.getPointAt(1))<.001);
 let climb=0;
 for(let i=0;i<2400;i++){
  const t=trace.getTangentAt(i/2400);
  assert.ok(Math.abs(t.y)/Math.hypot(t.x,t.z)<Math.tan(10*Math.PI/180));
  climb+=Math.max(0,t.y);
 }
 assert.ok(climb>10);
});
test('the railway crosses the reservoir above the water without sinking into any lake',()=>{
 let crossing=0;
 for(let i=0;i<2000;i++){
  const p=trace.getPointAt(i/2000),water=terrain.waterAt(p.x,p.z);
  if(water===lakes[1])crossing++;
  if(water)assert.ok(p.y>(typeof water.y==='function'?water.y(p.z):water.y)+.58);
 }
 assert.ok(crossing*trace.getLength()/2000>55);
});
test('no local kink exceeds five degrees over a one-unit length, including at the seam',()=>{
 const n=Math.ceil(trace.getLength());
 for(let i=0;i<n;i++){
  const a=trace.getTangentAt(i/n),b=trace.getTangentAt(((i+1)%n)/n);
  const angle=Math.atan2(Math.abs(a.x*b.z-a.z*b.x),a.x*b.x+a.z*b.z);
  assert.ok(angle<5*Math.PI/180);
 }
});
test('platforms sit on natural terraces and never require a tall retaining wall',()=>{
 const length=trace.getLength(),n=Math.ceil(length/.55);
 const points=Array.from({length:n},(_,i)=>trace.getPointAt(i/n));
 for(const st of stations){
  const [x,z]=st.point;
  const nearest=points.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(points[best].x-x)**2+(points[best].z-z)**2?i:best,0)*length/n;
  let gap=0;
  for(let offset=-30;offset<=4;offset+=.4)for(let side=1.2;side<=st.width;side+=.2){
   const u=((nearest+offset+length)%length)/length,p=trace.getPointAt(u),t=trace.getTangentAt(u),n=Math.hypot(t.x,t.z);
   const py=terrain.height(p.x-st.side*side*t.z/n,p.z+st.side*side*t.x/n);
   gap=Math.max(gap,p.y+.31-py);
  }
  assert.ok(gap<.95,st.name+': '+gap.toFixed(2));
 }
});
test('the same planner accepts a separate map without named stations or structures',()=>{
 const path=Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6)*72,Math.sin(i*Math.PI/6)*72]);
 const surveyLand={height:x=>x*.085,waterAt:()=>null};
 const next=survey(THREE,path,surveyLand,{stations:[{point:[0,72],side:1,width:3.2}]});
 for(let i=0;i<80;i++){
  const p=next.getPointAt(i/80),d=next.getTangentAt(i/80);
  assert.ok(Math.abs(p.y-surveyLand.height(p.x,p.z))<1.6);
  assert.ok(Math.asin(Math.abs(d.y))<Math.PI/18);
 }
});
test('the large lake has dry land on all sides and the tributaries have dry banks',()=>{
 const {world,greatLake,streams}=map;
 assert.ok((world.right-world.left)*(world.back-world.front)>=10*864*747);
 assert.equal(terrain.waterAt(greatLake.x,greatLake.z),greatLake);
 for(const [x,z] of [[world.right,507],[765,507],[1070,920],[1070,40]]){
  assert.notEqual(terrain.waterAt(x,z),greatLake);
 }
 for(const s of streams){
  const z=(s.from+s.to)/2,x=s.x(z);
  assert.equal(terrain.waterAt(x,z),s);
  assert.notEqual(terrain.waterAt(x+3*s.width,z),s);
 }
});
test('Seebrugg is in the valley and trains take a level bore through the mountain',()=>{
 const tunnel=require('../src/tunnel.js');
 const length=trace.getLength();
 const bores=tunnel.spans(trace,length,map.tunnels,terrain);
 assert.equal(bores.length,2);
 assert.ok(!bores.some(b=>b.name==='Spiegelgrat'));
 const {start,end}=bores.find(run=>run.name==='Seebrugg mountain');
 assert.ok(end-start>130);
 let peakCover=0;
 for(let d=start;d<=end;d+=.5){
  const p=trace.getPointAt(d/length);
  assert.ok(Math.abs(trace.getTangentAt(d/length).y)<.012);
  peakCover=Math.max(peakCover,terrain.height(p.x,p.z)-p.y);
 }
 assert.ok(peakCover>40);
 const st=stations.find(s=>s.name==='Seebrugg');
 assert.ok(terrain.height(...st.point)<4);
 const portal=new THREE.Vector2(...[trace.getPointAt(start/length).x,trace.getPointAt(start/length).z]);
 assert.ok(portal.distanceTo(new THREE.Vector2(...st.point))>65);
 const renderer=tunnel.create(THREE,trace,length,map.tunnels,terrain);
 const mid=trace.getPointAt((start+end)/2/length);
 assert.ok(renderer.inside(mid));
 assert.ok(!renderer.inside({x:mid.x,z:mid.z+14}));
 assert.ok(!renderer.inside({x:st.point[0],z:st.point[1]}));
 assert.equal(renderer.approaching(mid),1);
 assert.equal(renderer.portalCut((start+end)/2),0);
 for(const d of [start-3,start,end,end+3])assert.ok(renderer.portalCut(d)>.99);
 for(const d of [start-14,start+3,end-3,end+14])assert.equal(renderer.portalCut(d),0);
});

test('Silbersee has a long supported railway crossing at a safe water clearance',()=>{
 const {greatLake}=map, length=trace.getLength();
 let wet=0,clearance=Infinity;
 for(let d=0;d<length;d+=.6){
  const p=trace.getPointAt(d/length);
  if(terrain.waterAt(p.x,p.z)===greatLake){wet+=.6;clearance=Math.min(clearance,p.y-greatLake.y);}
 }
 assert.ok(wet>210&&clearance>1.3);
});

test('Spiegelalp is on a clear terrace, and neither portal approach hides a scheduled stop',()=>{
 const length=trace.getLength(),n=Math.ceil(length/.55);
 const route=Array.from({length:n},(_,i)=>trace.getPointAt(i/n));
 const tunnel=require('../src/tunnel.js').create(THREE,trace,length,map.tunnels,terrain);
 const long=tunnel.bores.find(b=>b.name==='Seebrugg mountain');
 for(const st of stations){
  const [x,z]=st.point;
  const at=route.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(route[best].x-x)**2+(route[best].z-z)**2?i:best,0)*length/n;
  for(let offset=-30;offset<=5;offset++){
   const d=(at+offset+length)%length,p=trace.getPointAt(d/length);
   assert.equal(tunnel.cover(d),0,st.name);
   assert.ok(terrain.height(p.x,p.z)-p.y<(st.name==='Spiegelalp'?1.0:1.55),st.name);
  }
 }
 for(const d of [long.start-.1,long.end+.1,long.start-4,long.end+4]){
  assert.equal(tunnel.cover(d),0);
  assert.ok(tunnel.approach(d)>.9);
 }
 for(let d=long.start+3;d<long.end-3;d+=3){
  const p=trace.getPointAt(d/length);
  assert.equal(tunnel.cover(d),1);
  assert.ok(terrain.height(p.x,p.z)-p.y>4.2);
 }
});

test('the outside camera rises and returns gradually at both long-tunnel portals',()=>{
 const length=trace.getLength(),t=require('../src/tunnel').create(THREE,trace,length,map.tunnels,terrain);
 const {start,end}=t.bores.find(b=>b.name==='Seebrugg mountain');
 assert.equal(t.focusWeight(start-6),0);
 assert.equal(t.focusWeight(start+25),1);
 assert.equal(t.focusWeight(end-25),1);
 assert.equal(t.focusWeight(end+6),0);
 assert.ok(t.focusWeight(start-1)<t.focusWeight(start+6));
});


test('Spiegelgrat runs through the open valley and rounds the far tarn before rejoining the line',()=>{
 const points=Array.from({length:2500},(_,i)=>trace.getPointAt(i/2500));
 const index=(x,z)=>points.findIndex(p=>Math.hypot(p.x-x,p.z-z)<48);
 const landmarks=[[-620,301],[-620,20],[-400,-351],[-250,-485],[-550,-835],[-747,-620],[-920,-82],[-895,211]].map(p=>index(...p));
 assert.ok(landmarks.every((i,j)=>i>=0&&(j===0||i>landmarks[j-1])),JSON.stringify(landmarks));
 assert.ok(trace.getLength()>7950);
 const lake=lakes.find(l=>l.x===-368&&l.z===-480);
 assert.ok(points.some(p=>Math.hypot(p.x-lake.x,p.z-lake.z)<155));
 assert.ok(!map.tunnels.some(t=>t.name==='Spiegelgrat'));
});

test('two grounded halts serve the loop: Silberalpsee faces the tarn and Hintergrat serves the higher valley',()=>{
 const lake=lakes.find(l=>l.name==='Silberalpsee');
 const shore=stations.find(s=>s.name===lake.name),upper=stations.find(s=>s.name==='Hintergrat');
 assert.ok(Math.hypot(lake.x-shore.point[0],lake.z-shore.point[1])<120);
 assert.ok(Math.hypot(upper.point[0]-shore.point[0],upper.point[1]-shore.point[1])>400);
 function section(st) {
  const x=st.point[0],z=st.point[1],n=16000;
  let index=0,dist=Infinity;
  for(let i=0;i<n;i++){
   const p=trace.getPointAt(i/n),d=(p.x-x)**2+(p.z-z)**2;
   if(d<dist){dist=d;index=i;}
  }
  assert.ok(dist<4,st.name);
  return trace.getLength()*index/n;
 }
 const shoreDistance=section(shore),upperDistance=section(upper);
 assert.ok(upperDistance-shoreDistance>500);
 for(const [st,at] of [[shore,shoreDistance],[upper,upperDistance]])for(let offset=-30;offset<=4;offset+=1){
  const u=(at+offset)/trace.getLength(),p=trace.getPointAt(u),t=trace.getTangentAt(u),n=Math.hypot(t.x,t.z);
  for(const side of [1.2,st.width]){
   const x=p.x-st.side*side*t.z/n,z=p.z+st.side*side*t.x/n,h=terrain.height(x,z);
   assert.ok(!terrain.waterAt(x,z,h),st.name+' has a dry platform');
   assert.ok(h-p.y<1.6,st.name+' is not buried');
  }
 }
});

test('both annotated diversions belong to one circuit and keep all nine original stops',()=>{
 assert.equal(stations.length,12);
 const length=trace.getLength(),n=Math.ceil(length/.75);
 const route=Array.from({length:n},(_,i)=>trace.getPointAt(i/n));
 const hits=new Map();
 for(const {name,point:[x,z]} of stations){
  let best=Infinity,at=-1;
  route.forEach((p,i)=>{
   const distance=Math.hypot(p.x-x,p.z-z);
   if(distance<best){best=distance;at=i;}
  });
  const tolerance=['Uferweid','Gratwies','Lärchensee'].includes(name)?4:name==='Seewind'?20:5;
  assert.ok(best<tolerance,name+' must be on the surveyed line: '+best.toFixed(2));
  hits.set(name,at);
 }
 for(const chain of [
  ['Alpensee','Tannenried','Silberalpsee','Hintergrat','Spiegelalp','Waldhöhe','Uferweid','Seewind','Gratwies','Lärchensee','Seebrugg','Hochalm']
 ])assert.ok(chain.every((name,i)=>hits.has(name)&&(!i||hits.get(name)>hits.get(chain[i-1]))));
 assert.ok(length>10900&&length<11400);
 const lake=lakes.find(l=>l.name==='Lärchensee');
 let crossing=0;
 for(const p of route)if(terrain.waterAt(p.x,p.z)===lake){
  assert.ok(p.y>=lake.y+1.1,'the lake crossing needs clearance');
  crossing+=length/n;
 }
 assert.ok(crossing>75&&crossing<145);
 for(const st of stations.filter(s=>['Uferweid','Gratwies','Lärchensee'].includes(s.name))){
  for(let offset=-30;offset<=4;offset+=1){
   const u=(hits.get(st.name)/n+offset/length+1)%1,p=trace.getPointAt(u),t=trace.getTangentAt(u);
   const h=Math.hypot(t.x,t.z);
   if(offset>=-24&&offset<=1)assert.ok(Math.abs(t.y)/h<.095,st.name+' boarding area should be nearly level');
   for(const across of [0,1.2,st.width]){
    const x=p.x-st.side*across*t.z/h,z=p.z+st.side*across*t.x/h;
    assert.ok(!terrain.waterAt(x,z),st.name+' platform should be dry');
   }
  }
 }
});
