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
  const w=320,h=278,ctx=canvas.getContext('2d');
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
    const a=xAt(x+.5),b=zAt(y+.5),alt=height(a,b),shadow=height(a-24,b-30)-alt;
    const wet=waterAt(a,b,alt),shade=19*Math.tanh(shadow/27),rise=Math.min(1,Math.max(0,alt/151));
    const contour=!wet&&alt>9&&alt%23<1.6?5:0;
    const grain=((x*43+y*67)%19-9)*.13;
    const col=wet?[110,159,165]:[152+86*rise+shade-contour+grain,173+64*rise+shade-contour+grain,131+69*rise+shade-contour+grain];
    const i=4*(y*w+x);image.data.set([...col,255],i);
   }
   ink.putImageData(image,0,0);
   ink.beginPath();route.forEach((p,i)=>ink[i?'lineTo':'moveTo'](...project(p)));ink.closePath();
   ink.lineJoin='round';ink.strokeStyle='#fff5dc';ink.lineWidth=5.4;ink.stroke();
   ink.strokeStyle='#4b553c';ink.lineWidth=2.4;ink.stroke();
   for(const s of stops){
    const [x,y]=project(route[Math.round(s.at/s.total*route.length)%route.length]);
    ink.beginPath();ink.arc(x,y,4.7,0,Math.PI*2);ink.fillStyle='#fbefd7';ink.fill();ink.strokeStyle='#384c3f';ink.lineWidth=1.5;ink.stroke();
   }
   ink.fillStyle='#344836';ink.font='bold 14px Georgia';ink.textAlign='center';ink.fillText('N',w-30,30);
   ink.beginPath();ink.moveTo(w-30,34);ink.lineTo(w-26,46);ink.lineTo(w-30,43);ink.lineTo(w-34,46);ink.closePath();ink.fill();
   // Feather each side independently. No visible map border or frame.
   ink.globalCompositeOperation='destination-in';
   for(const wide of [true,false]){
    const edge=wide?w:h,g=ink.createLinearGradient(0,0,wide?edge:0,wide?0:edge);
    for(const [at,color] of [[0,'transparent'],[.11,'black'],[.89,'black'],[1,'transparent']])g.addColorStop(at,color);
    ink.fillStyle=g;ink.fillRect(0,0,w,h);
   }
   ink.globalCompositeOperation='source-over';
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
