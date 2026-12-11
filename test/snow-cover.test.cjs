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
 assert.equal(advance(sunny,300,{},40),0);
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
 assert.ok(roof.uniforms.snowCover.value>.6);
 const stored=roof.uniforms.snowCover.value;
 snow.update(271,{},20,true);
 assert.ok(roof.uniforms.snowCover.value<stored&&roof.uniforms.snowCover.value>.6);
});
test('the ground uses irregular multi-scale drift noise instead of repeating waves',()=>{
 const material=create().collect(new THREE.MeshLambertMaterial());
 const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
 material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/abSnowNoise\(driftPoint\*\.14\)/);
 assert.doesNotMatch(shader.fragmentShader,/sin\(dot\(snowXZ/);
});
