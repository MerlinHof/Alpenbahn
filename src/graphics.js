(function(root){
 'use strict';
 const key='alpenbahn.graphics';
 function choose(mobile){
  const perf=root.AlpenbahnPerformance;
  try{const saved=localStorage.getItem(key);if(perf.isPreset(saved))return saved;}catch{}
  return perf.defaultPreset(mobile);
 }
 function bind(button,panel,initial,apply){
  const radios=[...panel.querySelectorAll('input[type=radio]')];
  let selected=initial;
  function show(open,restore=false){
   panel.hidden=!open;button.setAttribute('aria-expanded',String(open));
   if(open)radios.find(radio=>radio.checked)?.focus();
   else if(restore)button.focus();
  }
  function select(name){
   selected=name;
   for(const radio of radios)radio.checked=radio.value===selected;
   button.title='Grafik: '+radios.find(radio=>radio.checked).dataset.label;
  }
  select(initial);
  button.addEventListener('click',()=>show(panel.hidden));
  panel.addEventListener('change',e=>{
   const name=e.target.value;
   if(!root.AlpenbahnPerformance.isPreset(name)||selected===name)return;
   select(name);
   try{localStorage.setItem(key,name);}catch{}
   apply(name);
  });
  document.addEventListener('pointerdown',e=>{
   if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))show(false);
  });
  document.addEventListener('keydown',e=>{
   if(!panel.hidden&&e.key==='Escape'){e.preventDefault();show(false,true);}
  });
 }
 root.AlpenbahnGraphics={choose,bind};
})(globalThis);
