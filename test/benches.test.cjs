const test=require('node:test');
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const {survey,target,viewpoints}=require('../src/benches');
const {create}=require('../src/visit');

test('lookout benches use a dry, level footprint and face the landmark',()=>{
 const height=(x,z)=>x*.027;
 const clear=(x,z)=>z>1;
 const site=survey(0,0,0,90,{height,clear});
 assert.ok(site);
 for(const x of [-1.25,0,1.25])for(const z of [-.65,.32,1.65])assert.ok(clear(...site.world(x,z)));
 const [x,z]=site.world(0,1);
 assert.ok(Math.hypot(x,z-90)<Math.hypot(site.x,site.z-90));
 assert.equal(survey(0,0,0,90,{height:x=>x*5,clear}),null);
 assert.ok(viewpoints.filter(p=>!p[5]).length>=5);
});
function fixture(ground=()=>0){
 const canvas=new EventTarget();
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:800,height:500});
 canvas.classList={toggle(){}};
 const events=new EventTarget(),camera=new THREE.PerspectiveCamera(45,1.6,.1,1000);
 camera.position.set(0,48,240);camera.lookAt(0,.46,0);
 const bench=target(new THREE.Object3D(),'Test bank');
 const house={g:new THREE.Object3D(),name:'Testhaus',w:4,d:4,h:3};
 house.g.position.set(11,0,115);
 const enters=[];
 const {pick}=create({THREE,canvas,events,camera,houses:[house],benches:[bench],ground,canEnter:()=>true,onEnter:t=>enters.push(t)});
 const coords=(x,y,z)=>{const a=new THREE.Vector3(x,y,z).project(camera);return [400*(1+a.x),250*(1-a.y)];};
 function fire(surface,type,x,y,extra={}){
  const event=Object.assign(new Event(type),{pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y,pointerType:'touch'},extra);
  surface.dispatchEvent(event);
 }
 return {canvas,events,camera,enters,pick,coords,fire};
}
test('distant seats have a generous touch target and houses still open',()=>{
 const {coords,pick}=fixture();
 assert.equal(pick(412,250,'touch')?.name,'Test bank');
 assert.equal(pick(412,250,'mouse'),null);
 assert.equal(pick(...coords(11,1.5,115))?.name,'Testhaus');
});
test('benches behind a hill do not open, and an orbit drag is not a tap',()=>{
 assert.equal(fixture((x,z)=>z>95&&z<110?75:0).pick(400,250),null);
 const {canvas,events,enters,fire}=fixture();
 fire(canvas,'pointerdown',400,250);fire(events,'pointermove',424,250);
 fire(events,'pointerup',400,250);assert.equal(enters.length,0);
 fire(canvas,'pointerdown',400,250);fire(events,'pointerup',400,250);
 assert.equal(enters[0].kind,'bench');
});
