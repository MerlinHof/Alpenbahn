const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/look.js');
test('looking around stays normalized and can reach the cabin interior',()=>{
 const view=create();
 view.drag(340,-110,540,false);
 const [x,y,z]=view.direction(1,1,0,0);
 assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-10);
 assert.ok(z>.7&&y<-.2);
 view.reset();
 assert.ok(view.direction(0,1,0,0)[0]>.999);
});
