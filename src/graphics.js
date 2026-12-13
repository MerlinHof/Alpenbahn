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
  const counter=panel.querySelector('#graphics-fps'),meter=root.AlpenbahnPerformance.frameMeter();
  function show(open,restore=false){
   meter.reset();if(counter)counter.textContent='–';
   panel.hidden=!open;button.setAttribute('aria-expanded',String(open));
   if(open)radios.find(radio=>radio.checked)?.focus();
   else if(restore)button.focus();
  }
  function select(name){
   selected=name;
   for(const radio of radios)radio.checked=radio.value===selected;
   button.title='Einstellungen · Grafik: '+radios.find(radio=>radio.checked).dataset.label;
  }
  select(initial);
  button.addEventListener('click',()=>show(panel.hidden));
  panel.addEventListener('change',e=>{
   const name=e.target.value;
   if(!root.AlpenbahnPerformance.isPreset(name)||selected===name)return;
   select(name);
   try{localStorage.setItem(key,name);}catch{}
   meter.reset();if(counter)counter.textContent='–';
   apply(name);
  });
  document.addEventListener('pointerdown',e=>{
   if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))show(false);
  });
  document.addEventListener('keydown',e=>{
   if(!panel.hidden&&e.key==='Escape'){e.preventDefault();show(false,true);}
  });
  document.addEventListener('visibilitychange',()=>meter.reset());
  return now=>{
   if(panel.hidden||document.hidden||!counter)return;
   const fps=meter.next(now);
   if(fps!==null&&counter.textContent!==String(fps))counter.textContent=String(fps);
  };
 }
 root.AlpenbahnGraphics={choose,bind};
})(globalThis);
