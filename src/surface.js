(function(root){
 'use strict';
 // The drawable mesh is also the placement surface. Split both sides of
 // every fine/coarse boundary at the same vertices, with no T junctions.
 function create(extent,height,isFine,step=6,division=4){
  const {left,right,front,back}=extent;
  const nx=Math.ceil((right-left)/step),nz=Math.ceil((back-front)/step);
  const sx=(right-left)/nx,sz=(back-front)/nz;
  const fine=new Uint8Array(nx*nz);
  const stride=nx*division+1;
  const elevations=new Float32Array(stride*(nz*division+1)).fill(NaN);
  const point=(gx,gz)=>{
   const x=left+gx*sx/division,z=front+gz*sz/division,i=gz*stride+gx;
   return [x,Number.isNaN(elevations[i])?(elevations[i]=Math.fround(height(x,z))):elevations[i],z];
  };
  const cellFine=(i,j)=>i>=0&&i<nx&&j>=0&&j<nz&&fine[j*nx+i];
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)fine[j*nx+i]=+!!isFine(left+(i+.5)*sx,front+(j+.5)*sz);
  const quad=(emit,x,z,s,flip)=>{
   const a=point(x,z),b=point(x+s,z),c=point(x,z+s),d=point(x+s,z+s);
   if(flip){emit(a,c,b);emit(c,d,b);}else{emit(a,c,d);emit(a,d,b);}
  };
  function cell(i,j,emit){
   const x=i*division,z=j*division,f=division;
   if(cellFine(i,j)){
    for(let dz=0;dz<f;dz++)for(let dx=0;dx<f;dx++)quad(emit,x+dx,z+dz,1,(i+j+dx+dz)&1);
    return;
   }
   const sides=[cellFine(i-1,j),cellFine(i,j+1),cellFine(i+1,j),cellFine(i,j-1)];
   if(!sides.some(Boolean)){quad(emit,x,z,f,(i+j)&1);return;}
   const corners=[[x,z],[x,z+f],[x+f,z+f],[x+f,z]];
   const center=point(x+f/2,z+f/2);
   for(let k=0;k<4;k++){
    const [a,b]=corners[k],[c,d]=corners[(k+1)%4],n=sides[k]?f:1;
    let prev=point(a,b);
    for(let t=1;t<=n;t++){
     const next=point(a+(c-a)*t/n,b+(d-b)*t/n);emit(center,prev,next);prev=next;
    }
   }
  }
  function sample(x,z){
   if(x<left||x>right||z<front||z>back)return height(x,z);
   const i=Math.min(nx-1,Math.floor((x-left)/sx)),j=Math.min(nz-1,Math.floor((z-front)/sz));
   let result;
   const test=(a,b,c)=>{
    if(result!==undefined)return;
    const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den;
    const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
    if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)result=u*a[1]+v*b[1]+(1-u-v)*c[1];
   };
   if(cellFine(i,j)){
    const dx=Math.min(division-1,Math.floor(((x-left)/sx-i)*division));
    const dz=Math.min(division-1,Math.floor(((z-front)/sz-j)*division));
    quad(test,i*division+Math.max(0,dx),j*division+Math.max(0,dz),1,(i+j+dx+dz)&1);
   }else cell(i,j,test);
   return result??height(x,z);
  }
  return {nx,nz,cell,sample};
 }
 const api={create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSurface=api;
})(globalThis);
