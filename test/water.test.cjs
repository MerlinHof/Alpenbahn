const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ribbon}=require('../src/water');
test('the river ribbon never bridges a dry section or a deep drop-off',()=>{
 const river={from:0,to:50,width:2,x:()=>0,y:()=>5};
 const terrain=(x,z)=>z<10?0:z>40?6:4.34+x*x*.10;
 const vertices=ribbon(river,terrain,1);
 assert.ok(vertices.length>400);
 for(let i=0;i<vertices.length;i+=3){
  const [x,y,z]=vertices.slice(i,i+3);
  assert.ok(z>=10&&z<=40);
  assert.ok(y-terrain(x,z)<=1.35);
 }
});
