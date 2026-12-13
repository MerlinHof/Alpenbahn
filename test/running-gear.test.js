const test=require('node:test');
const assert=require('node:assert/strict');
const {advance,linkage,TAU,RADIUS,PILOT_RADIUS,ROD,PISTON_Y}=require('../src/running-gear');
const {traits,appearance,PUFF_CAPACITY,MIN_INTERVAL,MAX_LIFE}=require('../src/steam');
test('wheel rotation follows rail distance, and a stopped engine does not creep',()=>{
 const turn=advance(0,Math.PI*RADIUS/2);
 assert.ok(Math.abs(turn-TAU*.25)<1e-10);
 assert.equal(advance(turn,0),turn);
 assert.ok(Math.abs(advance(turn,RADIUS*TAU)-turn)<1e-10);
});
test('opposite cranks are quartered and piston rods retain their length',()=>{
 for(let angle=0;angle<TAU;angle+=.04){
  const a=linkage(angle,-1), b=linkage(angle,1);
  assert.ok(Math.abs(b.roll-a.roll-Math.PI/2)<1e-10);
  for(const p of [a,b]){
   assert.ok(p.pistonZ<1.76);
   assert.ok(Math.abs(Math.hypot(p.y-PISTON_Y,p.z-p.pistonZ)-ROD)<1e-10);
  }
  assert.ok(Math.abs(a.dy*b.dy+a.dz*b.dz)<1e-10);
 }
});
test('the chimney alternates wisps and full clouds without uniform lifetimes',()=>{
 const puffs=Array.from({length:80},(_,i)=>traits(i,.7));
 assert.ok(puffs.some(p=>p.size<.33));
 assert.ok(puffs.some(p=>p.size>1.1));
 assert.ok(puffs.some(p=>p.size>.43&&p.size<.73));
 assert.ok(new Set(puffs.map(p=>p.life)).size>40);
});
test('even a large cloud leaves the stack narrow and only grows after launch',()=>{
 const {expansion}=require('../src/steam');
 assert.equal(expansion(0,1.3),expansion(0,.23));
 assert.equal(expansion(.09,1.3),expansion(0,1.3));
 assert.ok(expansion(1,1.3)<.8);
 assert.ok(expansion(2,1.3)>.9);
 assert.ok(expansion(4,1.3)>expansion(2,1.3));
});

test('the leading and driving wheels counter forward travel at their own rolling radius',()=>{
 for(const r of [RADIUS,PILOT_RADIUS]){
  const distance=.12;
  const roll=advance(0,distance,r);
  assert.ok(roll>0&&roll<Math.PI/2);
  // At the contact patch +X rotation produces negative Z velocity.
  assert.ok(Math.abs(distance+(-r)*roll)<1e-10);
 }
});

test('young puffs are solid white, with a twice-longer life and enough slots at full speed',()=>{
 for(let i=0;i<80;i++){
  const p=traits(i,.7), base=p.cloud?7:5;
  assert.ok(p.life>=base&&p.life<base+1.04);
  assert.deepEqual(appearance(0,p.life),{opacity:1,white:1});
  assert.deepEqual(appearance(.2,p.life),{opacity:1,white:1});
  assert.ok(appearance(p.life*.5,p.life).opacity>.5);
  assert.deepEqual(appearance(p.life,p.life),{opacity:0,white:0});
 }
 assert.ok(PUFF_CAPACITY>MAX_LIFE/MIN_INTERVAL);
});

test('both wheel types meet the rail crown and coach phase follows distance',()=>{
 const {COACH_RADIUS,RAIL_PROFILE,RAIL_Y}=require('../src/running-gear');
 assert.equal(Math.max(...RAIL_PROFILE.map(p=>p[1])),RAIL_Y+.02);
 assert.ok(Math.min(...RAIL_PROFILE.map(p=>p[1]))<0);
 assert.ok(Math.abs(advance(0,COACH_RADIUS*Math.PI/2,COACH_RADIUS)-Math.PI/2)<1e-10);
});
test('steam uses standard shadow depth and distance with the visible instance opacity',()=>{
 const THREE=require('../vendor/three.min.js'),{create}=require('../src/steam');
 const scene=new THREE.Scene(),engine=new THREE.Object3D(),camera=new THREE.PerspectiveCamera();
 const draw=create(THREE,scene,{inside:()=>false});
 draw(0,engine,0,camera,0);draw(2,engine,0,camera,0);
 const plume=scene.children[0],alpha=plume.geometry.getAttribute('puffAlpha');
 assert.equal(plume.castShadow,true);
 assert.equal(plume.material.shadowSide,THREE.FrontSide);
 assert.equal(plume.count,2);
 assert.ok(Array.from(alpha.array.slice(0,2)).some(a=>a>0&&a<1));
 for(const [material,shaderName] of [[plume.customDepthMaterial,'depth'],[plume.customDistanceMaterial,'distanceRGBA']]){
  const shader={...THREE.ShaderLib[shaderName]};
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/abSteamCoverage=vec2\(puffAlpha,puffSeed\)/);
  assert.match(shader.fragmentShader,/if\(threshold>=abSteamCoverage.x\)discard/);
  assert.match(shader.fragmentShader,/gl_FragColor = packDepthToRGBA/);
 }
 draw.reset();assert.equal(plume.count,0);
});
