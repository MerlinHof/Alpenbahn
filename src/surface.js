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
  function elevation(gx,gz){
   const i=gz*stride+gx,value=elevations[i];
   if(!Number.isNaN(value))return value;
   return elevations[i]=Math.fround(height(left+gx*sx/division,front+gz*sz/division));
  }
  const point=(gx,gz)=>[left+gx*sx/division,elevation(gx,gz),front+gz*sz/division];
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
  // Same diagonal and vertices as quad(), but no temporary geometry, callback
  // or barycentric search for regular cells. Only seam fans use the latter.
  function sampleQuad(gx,gz,step,u,v,flip){
   const a=elevation(gx,gz),d=elevation(gx+step,gz+step);
   if(flip){
    const b=elevation(gx+step,gz),c=elevation(gx,gz+step);
    return u+v<=1?a*(1-u-v)+b*u+c*v:d*(u+v-1)+b*(1-v)+c*(1-u);
   }
   return v>=u?a*(1-v)+d*u+elevation(gx,gz+step)*(v-u):
    a*(1-u)+d*v+elevation(gx+step,gz)*(u-v);
  }
  function sample(x,z){
   if(x<left||x>right||z<front||z>back)return height(x,z);
   const i=Math.min(nx-1,Math.floor((x-left)/sx)),j=Math.min(nz-1,Math.floor((z-front)/sz));
   const u=(x-left)/sx-i,v=(z-front)/sz-j,dx=i*division,dz=j*division;
   if(cellFine(i,j)){
    const a=Math.max(0,Math.min(division-1,Math.floor(u*division)));
    const b=Math.max(0,Math.min(division-1,Math.floor(v*division)));
    return sampleQuad(dx+a,dz+b,1,u*division-a,v*division-b,(i+j+a+b)&1);
   }
   if(!cellFine(i-1,j)&&!cellFine(i+1,j)&&!cellFine(i,j-1)&&!cellFine(i,j+1))
    return sampleQuad(dx,dz,division,u,v,(i+j)&1);
   let result;
   const test=(a,b,c)=>{
    if(result!==undefined)return;
    const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den;
    const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
    if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8)result=u*a[1]+v*b[1]+(1-u-v)*c[1];
   };
   cell(i,j,test);
   return result??height(x,z);
  }
  return {nx,nz,cell,sample};
 }
 const api={create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSurface=api;
})(globalThis);
