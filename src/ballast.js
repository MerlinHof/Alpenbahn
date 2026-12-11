(function(root){
 'use strict';
 const fract=x=>x-Math.floor(x);
 const noise=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);
 function profile(s,ground){
  const lo=1.58+.14*Math.sin(s*.38)+.075*Math.sin(s*1.23);
  const hi=1.58+.14*Math.sin(s*.41+1.4)+.075*Math.sin(s*1.13);
  function toe(x){return [x,Math.min(-.20,Math.max(-.51,ground(x)-.025))];}
  return [toe(-lo),[-1.035,-.135],[-.65,-.121],[.62,-.121],[1.035,-.135],toe(hi)];
 }
 function grade(route,height,isTunnel,waterAt,earthwork){
  return route.map((a,i)=>{
   const b=route[(i+1)%route.length],x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2;
   const bed=height(x,z);
   return !isTunnel(a)&&!isTunnel(b)&&!waterAt(x,z,bed)&&y-bed<earthwork+.13;
  });
 }
 // Generate one seamless heightfield. Every chip has a distinct crown,
 // bevel and slope; the same relief drives both tint and light response.
 function relief(size=192,cells=16){
  const heights=new Float32Array(size*size),paint=new Float32Array(size*size);
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  const wrap=n=>(n%cells+cells)%cells;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const x=(i+.5)*cells/size,y=(j+.5)*cells/size;
   let first=Infinity,second=Infinity,ink=0,tilt=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const u=Math.floor(x)+dx,v=Math.floor(y)+dy,k=wrap(u)+cells*wrap(v);
    const a=u+.18+.64*noise(k*3)-x,b=v+.18+.64*noise(k*3+1)-y;
    const d=a*a+b*b+.22*Math.abs(a-b*.61);
    if(d<first){second=first;first=d;ink=noise(k*3+2);tilt=(a+b*.6)*(ink-.43);}
    else if(d<second)second=d;
   }
   const ridge=smooth((second-first)/.24),n=i+j*size;
   heights[n]=ridge*(.47+.40*ink+tilt*.38)-first*.15;
   paint[n]=.51+.21*ridge+.18*ink+.09*tilt;
  }
  const albedo=new Uint8Array(size*size*4),normals=new Uint8Array(albedo.length);
  const byte=v=>Math.round(Math.max(0,Math.min(1,v))*255);
  const at=(x,y)=>heights[(x+size)%size+((y+size)%size)*size];
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const n=i+j*size,d=4*n,k=size/cells*1.22;
   const x=(at(i-1,j)-at(i+1,j))*k,y=(at(i,j-1)-at(i,j+1))*k;
   const length=Math.hypot(x,y,1);
   normals[d]=byte(.5+.5*x/length);normals[d+1]=byte(.5+.5*y/length);
   normals[d+2]=byte(.5+.5/length);normals[d+3]=255;
   albedo[d]=byte(paint[n]);albedo[d+1]=byte(paint[n]*.987);albedo[d+2]=byte(paint[n]*.959);albedo[d+3]=255;
  }
  return {albedo,normals,heights};
 }
 function material(THREE){
  const size=256,{albedo,normals}=relief(size);
  const texture=(data,srgb=false)=>{
   const map=new THREE.DataTexture(data,size,size);
   map.wrapS=map.wrapT=THREE.RepeatWrapping;map.generateMipmaps=true;
   map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
   map.anisotropy=4;
   if(srgb)map.colorSpace=THREE.SRGBColorSpace;
   map.needsUpdate=true;return map;
  };
  return new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,
   map:texture(albedo,true),normalMap:texture(normals),normalScale:new THREE.Vector2(.97,.97)});
 }
 const api={profile,grade,noise,relief,material};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnBallast=api;
})(globalThis);
