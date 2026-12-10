const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../src/gestures.js');
function pointer(type,values={}) {
 const e=new Event(type,{cancelable:true});
 Object.assign(e,{pointerId:1,pointerType:'mouse',button:0,buttons:1,clientX:0,clientY:0,...values});
 return e;
}
test('look drag continues across the canvas edge even if capture fails, and clears on blur',()=>{
 const owner=new EventTarget(),surface=new EventTarget(),events=[];
 surface.ownerDocument={defaultView:owner};
 surface.setPointerCapture=()=>{throw new Error('not supported');};
 create(surface,{move:e=>events.push(e)});
 surface.dispatchEvent(pointer('pointerdown'));
 owner.dispatchEvent(pointer('pointermove',{clientX:20,clientY:13}));
 owner.dispatchEvent(new Event('blur'));
 owner.dispatchEvent(pointer('pointermove',{clientX:26}));
 assert.deepEqual(events.map(x=>[x.dx,x.dy,x.primary]),[[20,13,true]]);
});
test('releasing the active touch promotes the remaining finger',()=>{
 const owner=new EventTarget(),surface=new EventTarget(),events=[];
 surface.ownerDocument={defaultView:owner};
 create(surface,{move:e=>events.push(e)});
 surface.dispatchEvent(pointer('pointerdown',{pointerType:'touch'}));
 surface.dispatchEvent(pointer('pointerdown',{pointerType:'touch',pointerId:2}));
 owner.dispatchEvent(pointer('pointerup',{pointerType:'touch'}));
 owner.dispatchEvent(pointer('pointermove',{pointerType:'touch',pointerId:2,clientX:12}));
 assert.equal(events[0].primary,true);
});
