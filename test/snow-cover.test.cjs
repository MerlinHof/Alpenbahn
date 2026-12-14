const {test}=require('node:test');
const assert=require('node:assert/strict');
const {advance,create,BUILD_SECONDS}=require('../src/snow-cover');
const THREE=require('../vendor/three.min.js');

test('only snowfall builds a snowpack; it takes a few minutes',()=>{
 assert.equal(advance(0,BUILD_SECONDS,{cloud:1},0),0);
 const snowfall={snow:1,cloud:1};
 assert.ok(advance(0,30,snowfall,5)<.2);
 assert.equal(advance(0,BUILD_SECONDS,snowfall,5),1);
});
test('a change to sunshine leaves snow on the ground, then melts it gradually',()=>{
 const sunny=advance(1,40,{},40),night=advance(1,40,{},-12),rain=advance(1,40,{cloud:1,rain:1},20);
 assert.ok(sunny>.8&&sunny<night&&night<1);
 assert.ok(rain<night);
 assert.ok(advance(sunny,300,{},40)>.20);
 assert.equal(advance(sunny,450,{},40),0);
});
test('materials share the same snowpack and compose with existing shader hooks',()=>{
 const snow=create();
 const original=new THREE.MeshLambertMaterial();
 let old=false;
 original.onBeforeCompile=()=>{old=true;};
 const options={slope:.25,amount:.85};
 const material=snow.collect(original,options);
 assert.equal(snow.collect(material,options),original);
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
 material.onBeforeCompile(shader);
 assert.ok(old);
 assert.match(shader.vertexShader,/instanceMatrix\*snowPoint/);
 assert.match(shader.fragmentShader,/smoothstep\(0\.250,0\.610,slopeUp\)/);
 snow.update(1,{snow:1},0);
 snow.update(2,{snow:1},0);
 assert.ok(shader.uniforms.snowCover.value>0);
});
test('train roof snowfall is independent, attached to the vehicle, and pauses inside tunnels',()=>{
 const snow=create();
 const shader=layer=>{
  const material=snow.collect(new THREE.MeshLambertMaterial(),{layer});
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
  material.onBeforeCompile(shader);return shader;
 };
 const land=shader('land'),roof=shader('train');
 assert.match(roof.vertexShader,/snowWorld=snowPoint.xyz/);
 assert.doesNotMatch(roof.fragmentShader,/snowWorld.y\/100/);
 for(let t=0;t<=170;t++)snow.update(t,{snow:1},0,true);
 assert.equal(land.uniforms.snowCover.value,1);
 assert.equal(roof.uniforms.snowCover.value,0);
 for(let t=171;t<=270;t++)snow.update(t,{snow:1},0,false);
 assert.ok(roof.uniforms.snowCover.value>.60);
 const stored=roof.uniforms.snowCover.value;
 snow.update(271,{},20,true);
 assert.ok(roof.uniforms.snowCover.value<stored&&roof.uniforms.snowCover.value>.60);
});
test('the ground uses irregular multi-scale drift noise instead of repeating waves',()=>{
 const material=create().collect(new THREE.MeshLambertMaterial());
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
 material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/abSnowNoise\(driftPoint\*\.14\)/);
 assert.doesNotMatch(shader.fragmentShader,/sin\(dot\(snowXZ/);
});

test('roof seed and actual snowpack vary by carriage and by shelter',()=>{
 const snow=create();
 const shaders=[0,1,2].map(vehicle=>{
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
  snow.collect(new THREE.MeshLambertMaterial(),{layer:'train',vehicle}).onBeforeCompile(shader);
  return shader.uniforms;
 });
 for(let t=0;t<=100;t++)snow.update(t,{snow:1},0,i=>i===2);
 assert.equal(new Set(shaders.map(s=>s.snowSeed.value)).size,3);
 assert.equal(shaders[2].snowCover.value,0);
 assert.ok(shaders[1].snowCover.value>shaders[0].snowCover.value);
});
test('ground snow holds for twelve game hours after snowfall and fresh snow resets the hold',()=>{
 const {HOLD_SECONDS}=require('../src/snow-cover');
 const {DAY_SECONDS}=require('../src/solar');
 assert.equal(HOLD_SECONDS,DAY_SECONDS/2);
 const pack=create(),snowfall={snow:1},sunshine={rain:.3};
 let t=0;
 for(;t<=45;t++)pack.update(t,snowfall,5);
 const before=pack.update(t++,{},40);
 for(let i=1;i<200;i++)assert.equal(pack.update(t++,sunshine,40),before);
 const refreshed=pack.update(t++,snowfall,5);
 for(let i=0;i<HOLD_SECONDS;i++)assert.equal(pack.update(t++,sunshine,40),refreshed);
 assert.ok(pack.update(t,sunshine,40)<refreshed);
});

test('ballast can retain its pebble normal map without using it to reject snow',()=>{
 const snow=create(),material=snow.collect(new THREE.MeshLambertMaterial(),{geometric:true,amount:.96});
 const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <lights_fragment_begin>'};
 material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/dot\(nonPerturbedNormal,/);
 assert.match(THREE.ShaderChunk.normal_fragment_begin,/nonPerturbedNormal = normal/);
 for(let t=0;t<=170;t++)snow.update(t,{snow:1},0);
 assert.equal(shader.uniforms.snowCover.value,1);
});
