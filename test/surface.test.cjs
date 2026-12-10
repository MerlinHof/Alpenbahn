const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/surface.js');
const extent={left:-12,right:18,front:-12,back:13};
const terrain=(x,z)=>Math.sin(x*.72)*5+Math.cos(z*.97)*4;
const mesh=create(extent,terrain,(x,z)=>x>0&&z<5);
test('coarse/fine junctions share every edge, with no cracks or reversed faces',()=>{
 const edges=new Map();
 for(let j=0;j<mesh.nz;j++)for(let i=0;i<mesh.nx;i++)mesh.cell(i,j,(a,b,c)=>{
  assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
   const boundary=[['left',0],['right',0],['front',2],['back',2]].some(([k,v])=>Math.abs(p[v]-extent[k])<1e-8&&Math.abs(q[v]-extent[k])<1e-8);
   const id=[p.join(),q.join()].sort().join('|'); edges.set(id,(edges.get(id)??0)+1);
   if(boundary)edges.set(id,-Infinity);
  }
 });
 for(const n of edges.values())assert.ok(n===2||n===-Infinity);
});
test('decoration positions are sampled from the triangles actually rendered',()=>{
 for(let j=0;j<mesh.nz;j++)for(let i=0;i<mesh.nx;i++)mesh.cell(i,j,(a,b,c)=>{
  const p=a.map((v,n)=>.19*v+.24*b[n]+.57*c[n]);
  assert.ok(Math.abs(mesh.sample(p[0],p[2])-p[1])<1e-7);
 });
});
