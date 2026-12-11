(function(root){
 'use strict';
 function nearest(route,x,z){
  let index=0,ratio=0,min=Infinity;
  for(let i=0;i<route.length;i++){
   const a=route[i],b=route[(i+1)%route.length],dx=b.x-a.x,dz=b.z-a.z;
   const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
   const d=(a.x+t*dx-x)**2+(a.z+t*dz-z)**2;
   if(d<min){min=d;index=i;ratio=t;}
  }
  return (index+ratio)/route.length;
 }
 function create(canvas,extent,height,waterAt,route,stops,jump){
  const w=256,h=224,ctx=canvas.getContext('2d');
  canvas.width=w;canvas.height=h;
  const paper=document.createElement('canvas');paper.width=w;paper.height=h;
  const ink=paper.getContext('2d'),image=ink.createImageData(w,h);
  const xAt=x=>extent.left+x/w*(extent.right-extent.left);
  const zAt=y=>extent.front+y/h*(extent.back-extent.front);
  const project=p=>[(p.x-extent.left)*w/(extent.right-extent.left),(p.z-extent.front)*h/(extent.back-extent.front)];
  let previous=-Infinity,selected=-1;
  function paint(p){
   ctx.clearRect(0,0,w,h);ctx.drawImage(paper,0,0);
   if(p){
    const [x,y]=project(p);
    ctx.beginPath();ctx.arc(x,y,5.6,0,Math.PI*2);ctx.fillStyle='#bd5038';ctx.fill();
    ctx.strokeStyle='#fff7e2';ctx.lineWidth=2;ctx.stroke();
   }
  }
  function base(){
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const a=xAt(x+.5),b=zAt(y+.5),alt=height(a,b),shadow=height(a-10,b-13)-alt;
    const wet=waterAt(a,b,alt),shade=Math.max(-17,Math.min(19,shadow*6)),rise=Math.min(1,Math.max(0,alt/79));
    const col=wet?[104,153,158]:[157+69*rise+shade,169+47*rise+shade,116+80*rise+shade];
    const i=4*(y*w+x);image.data.set([...col,255],i);
   }
   ink.putImageData(image,0,0);
   ink.beginPath();route.forEach((p,i)=>ink[i?'lineTo':'moveTo'](...project(p)));ink.closePath();
   ink.lineJoin='round';ink.strokeStyle='#fff5dc';ink.lineWidth=5.1;ink.stroke();
   ink.strokeStyle='#384c3f';ink.lineWidth=2.3;ink.stroke();
   for(const s of stops){
    const [x,y]=project(route[Math.round(s.at/s.total*route.length)%route.length]);
    ink.beginPath();ink.arc(x,y,4.0,0,Math.PI*2);ink.fillStyle='#fbefd7';ink.fill();ink.strokeStyle='#384c3f';ink.lineWidth=1.5;ink.stroke();
   }
   ink.fillStyle='#344836';ink.font='bold 12px Georgia';ink.textAlign='center';ink.fillText('N',w-16,16);
   ink.beginPath();ink.moveTo(w-16,19);ink.lineTo(w-12,30);ink.lineTo(w-16,28);ink.lineTo(w-20,30);ink.closePath();ink.fill();
   ready=true;paint(lastPoint);
  }
  let ready=false,lastPoint=null;
  setTimeout(base,0);
  canvas.addEventListener('click',e=>{
   const box=canvas.getBoundingClientRect();
   const x=(e.clientX-box.left-canvas.clientLeft)/Math.max(1,canvas.clientWidth);
   const y=(e.clientY-box.top-canvas.clientTop)/Math.max(1,canvas.clientHeight);
   jump(nearest(route,xAt(x*w),zAt(y*h)));
  });
  canvas.addEventListener('keydown',e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
   selected=selected<0?(step<0?stops.length-1:0):(selected+step+stops.length)%stops.length;
   jump(stops[selected].at/stops[selected].total);
  });
  return {update(time,p){
   lastPoint=p;
   if(ready&&time-previous>.075){paint(p);previous=time;}
  }};
 }
 const api={create,nearest};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnMinimap=api;
})(globalThis);
