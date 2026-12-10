(function(root){
 'use strict';
 function create(surface,{move,end=()=>{}}){
  const fingers=new Map();
  let primary=null;
  function reset(){
   const ids=[...fingers.keys()];fingers.clear();primary=null;
   for(const id of ids)try{if(surface.hasPointerCapture?.(id))surface.releasePointerCapture(id);}catch{}
   end();
  }
  function down(e){
   if(e.pointerType==='mouse'&&e.button>2)return;
   fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,pointerType:e.pointerType,pan:e.button===1||e.button===2||e.shiftKey});
   primary??=e.pointerId;
   try{surface.setPointerCapture?.(e.pointerId);}catch{}
   if(e.cancelable)e.preventDefault();
  }
  function distance(){
   if(fingers.size!==2)return 0;
   const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y);
  }
  function motion(e){
   const f=fingers.get(e.pointerId);
   if(!f)return;
   if(e.pointerType==='mouse'&&e.buttons===0){finish(e);return;}
   const before=distance(),dx=e.clientX-f.x,dy=e.clientY-f.y;
   f.x=e.clientX;f.y=e.clientY;
   if(dx||dy)move({dx,dy,pointerType:f.pointerType,before,after:distance(),pan:f.pan||e.shiftKey,count:fingers.size,primary:primary===e.pointerId});
  }
  function finish(e){
   if(!fingers.delete(e.pointerId))return;
   if(primary===e.pointerId)primary=fingers.keys().next().value??null;
   if(!fingers.size)end();
  }
  surface.addEventListener('pointerdown',down);
  // Window events also work when capture is denied or a pointer leaves the canvas.
  const owner=surface.ownerDocument.defaultView;
  owner.addEventListener('pointermove',motion,true);
  for(const name of ['pointerup','pointercancel'])owner.addEventListener(name,finish,true);
  owner.addEventListener('blur',reset);
  surface.addEventListener('lostpointercapture',finish);
  return {reset};
 }
 const api={create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnGestures=api;
})(globalThis);
