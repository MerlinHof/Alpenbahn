const {test}=require('node:test');
const assert=require('node:assert/strict');
const {stock,shell,sill,lintel,ceiling,windowFrame}=require('../src/interior');
const T=require('../vendor/three.min.js');
const {w,d,windows}=stock[1];
const geometry=new T.BufferGeometry();
geometry.setAttribute('position',new T.Float32BufferAttribute(shell(w,d,windows),3));
const skin=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
const v=(x,y,z)=>new T.Vector3(x,y,z);
function hit(a,b){
 return new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObject(skin).length>0;
}
test('coach shell blocks off-window rays through all four chamfers and seals the upper fascia',()=>{
 for(const sx of [-1,1])for(const sz of [-1,1])for(const y of [.505,.91,sill+.017,1.46,lintel+.012,ceiling-.006]){
  assert.ok(hit(v(sx*.63,y,sz*1.94),v(sx*1.05,y,sz*2.35)),[sx,sz,y].join(','));
  assert.ok(hit(v(sx*.70,y,sz*2.00),v(sx*1.05,y,sz*2.45)),[sx,sz,y].join(','));
 }
});
test('all eight window centers are still open; jambs, sills and lintels block rays',()=>{
 for(const s of [-1,1])for(const z of windows){
  assert.ok(!hit(v(s*.8,1.4,z),v(s*1.1,1.4,z)));
  for(const y of [sill-.01,lintel+.01])assert.ok(hit(v(s*.8,y,z),v(s*1.1,y,z)));
  assert.ok(hit(v(s*.8,1.4,z+.44),v(s*1.1,1.4,z+.44)));
 }
});

test('window trim crosses the body plane, giving its casing real depth on both sides',()=>{
 for(const side of [-1,1]){
  const frame=side*(w/2-windowFrame.inset);
  const skin=side*w/2;
  assert.ok(frame-windowFrame.depth/2<skin&&skin<frame+windowFrame.depth/2);
 }
});

test('coach skin starts where its equally wide underframe ends, never over it',()=>{
 const {underframe}=require('../src/interior');
 const points=shell(w,d,windows);
 const ys=points.filter((_,i)=>i%3===1);
 assert.equal(Math.min(...ys),underframe.top);
 assert.ok(underframe.bottom<underframe.top);
 assert.ok(hit(v(.8,underframe.top+.001,1.9),v(1.05,underframe.top+.001,1.9)));
 assert.ok(!hit(v(.8,underframe.top-.001,1.9),v(1.05,underframe.top-.001,1.9)));
});
test('cab roof is one closed surface with outward faces and a non-overlapping front cap',()=>{
 const {cabRoof}=require('../src/interior'),pts=cabRoof(),edges=new Map();
 for(let i=0;i<pts.length;i+=9){
  const vertices=[0,3,6].map(j=>pts.slice(i+j,i+j+3).join(','));
  for(let n=0;n<3;n++){
   const key=vertices[n]+':'+vertices[(n+1)%3];
   edges.set(key,(edges.get(key)??0)+1);
  }
 }
 for(const [edge,count] of edges){const [a,b]=edge.split(':');assert.equal(count,1);assert.equal(edges.get(b+':'+a),1);}
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3));
 const roof=new T.Mesh(g,new T.MeshBasicMaterial());
 const hits=(source,aim)=>new T.Raycaster(source,aim).intersectObject(roof);
 for(const x of [-.90,-.045,.045,.90]){
  const y=2.23-Math.abs(x)*.156/.985;
  assert.equal(hits(v(x,y,0),v(0,0,-1)).length,1);
  assert.equal(hits(v(x,y,-3),v(0,0,1)).length,1);
  assert.equal(hits(v(x,3,-1.45),v(0,-1,0)).length,1);
 }
});
