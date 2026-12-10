const test=require('node:test');
const assert=require('node:assert/strict');
const {connect}=require('../src/paths');
test('paths connect endpoints around a pond without crossing it',()=>{
 const clear=(x,z)=>!(x>=4&&x<=9&&Math.abs(z)<3);
 const a={x:0,y:0,z:0},b={x:14,y:0,z:0},r=connect(a,b,{height:()=>0,clear});
 assert.deepEqual(r[0],a);assert.deepEqual(r.at(-1),b);assert.ok(r.some(p=>Math.abs(p.z)>=3));
 for(let i=1;i<r.length;i++)assert.ok(clear((r[i].x+r[i-1].x)*.5,(r[i].z+r[i-1].z)*.5));
});
test('a path is never invented across impassable terrain',()=>{
 assert.equal(connect({x:0,y:0,z:0},{x:8,y:5,z:0},{height:x=>x>3?5:0,clear:()=>true}),null);
});
const {build}=require('../src/enclosure');
test('an enclosure follows slopes with paired rails and preserves its gate',()=>{
 const opts={corners:[[0,0],[4,0],[4,4],[0,4]],gate:{edge:0,center:.5,width:1},
  height:(x,z)=>x*.12+z*.04,clear:()=>true};
 const fence=build(opts);
 assert.ok(fence.rails.length>=16);
 assert.ok(fence.rails.every(({a,b})=>!(a[2]===0&&b[2]===0&&Math.min(a[0],b[0])<2&&Math.max(a[0],b[0])>2)));
 assert.ok(fence.rails.some(({a,b})=>a[1]!==b[1]));
 assert.ok(fence.posts.some(p=>p.x===1.5&&p.z===0));
 assert.equal(build({...opts,clear:(x,z)=>!(x>=3&&z>=3)}),null);
});
