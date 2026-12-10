(function(root){
 'use strict';
 function create(button){
  const needle=button.querySelector('[data-needle]'),readout=button.querySelector('[data-speed]');
  const document=button.ownerDocument,win=document.defaultView;
  let pointer=null,keyHeld=false,reading=null;
  const held=()=>pointer!==null||keyHeld;
  const sync=()=>button.setAttribute('aria-pressed',String(held()));
  const release=()=>{
   const id=pointer;pointer=null;keyHeld=false;
   try{if(id!==null&&button.hasPointerCapture?.(id))button.releasePointerCapture(id);}catch{}
   sync();
  };
  button.addEventListener('pointerdown',e=>{
   if(pointer!==null||e.button!==0)return;
   pointer=e.pointerId;sync();
   try{button.setPointerCapture(e.pointerId);}catch{}
   if(e.cancelable)e.preventDefault();
  });
  const pointerEnd=e=>{if(pointer===e.pointerId){pointer=null;sync();}};
  for(const name of ['pointerup','pointercancel'])win.addEventListener(name,pointerEnd,true);
  button.addEventListener('lostpointercapture',pointerEnd);
  button.addEventListener('contextmenu',e=>e.preventDefault());
  const activation=e=>e.code==='Space'||e.code==='Enter'||e.code==='NumpadEnter';
  button.addEventListener('keydown',e=>{if(activation(e)){e.preventDefault();keyHeld=true;sync();}});
  win.addEventListener('keyup',e=>{if(activation(e)&&keyHeld){keyHeld=false;sync();}});
  button.addEventListener('blur',release);
  win.addEventListener('blur',release);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  return {held,update(kmh){
   const value=Math.round(kmh);
   if(value!==reading){
    reading=value;
    needle.setAttribute('transform',`rotate(${-114+228*Math.max(0,Math.min(1,value/AlpenbahnMotion.TOP_KMH))} 20 20)`);
    readout.textContent=String(value);
   }
  }};
 }
 root.AlpenbahnSpeedometer={create};
})(globalThis);
