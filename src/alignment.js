(function(root){
 'use strict';
 const MAX_GRADE=.048, BED=.32, MAX_EARTHWORK=.85;
 // Survey a fixed landscape on either side of the valley alignment. The
 // second pass limits grade on the resulting closed chain, including the seam.
 function survey(THREE,waypoints,terrain){
  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  const template=new THREE.CatmullRomCurve3(waypoints.map(([x,z])=>v(x,0,z)),true,'centripetal');
  template.arcLengthDivisions=3600;
  const length=template.getLength(),n=Math.ceil(length/5),step=length/n;
  const options=[];
  for(let i=0;i<n;i++){
   const p=template.getPointAt(i/n), t=template.getTangentAt(i/n);
   const bridge=p.x>39&&p.x<176&&p.z< -100&&p.z> -137;
   const locked=i===0||Math.hypot(p.x-21,p.z-31)<9||Math.hypot(p.x-194,p.z+57)<3||Math.hypot(p.x+58,p.z+271)<3;
   const row=[];
   for(let j=locked||bridge?0:-7;j<=(locked||bridge?0:7);j++){
    const d=j*3.4,x=p.x-t.z*d,z=p.z+t.x*d;
    const floor=terrain.height(x,z), wet=terrain.waterAt(x,z,floor);
    for(let k=bridge||i===0?0:-7;k<=(bridge||i===0?0:7);k++){
     const y=bridge?2.45:floor+BED+k*.30;
     row.push({x,z,y,d,bridge,cost:.0015*d*d+1.6*(k*.30)**2+(wet&&!bridge?900:0)});
    }
   }
   options.push(row);
  }
  let prev=options[0];
  const links=[];
  for(let i=1;i<=n;i++){
   const row=options[i%n],out=[];
   for(const a of row){
    let best=Infinity, from=0;
    for(const [j,b] of prev.entries()){
     const d=Math.hypot(a.x-b.x,a.z-b.z),gain=Math.abs(a.y-b.y);
     const slopes=Math.max(0,gain-MAX_GRADE*d);
     const lateral=a.d-b.d;
     const cost=(b.total??0)+a.cost+24*slopes**2+.16*lateral*lateral+(d<1.6?320:0);
     if(cost<best){best=cost;from=j;}
    }
    out.push({...a,total:best,from});
   }
   links.push(out);prev=out;
  }
  let j=prev[0].from;
  const picked=[options[0][0]];
  for(let i=n-1;i>0;i--){const a=links[i-1][j];picked[i]=a;j=a.from;}
  // Convolve the periodic centreline with a symmetric Gaussian. Single
  // survey-point sidesteps cannot become sharp bends between sample points.
  const horizontal=picked.map((p,i)=>{
   let x=0,z=0,w=0;
   for(let j=-10;j<=10;j++){
    const q=picked[(i+j+n)%n],weight=Math.exp(-.5*(j/4.2)**2);
    x+=q.x*weight;z+=q.z*weight;w+=weight;
   }
   return v(x/w,0,z/w);
  });
  const distances=horizontal.map((p,i)=>p.distanceTo(horizontal[(i+1)%n]));
  const raw=horizontal.map((p,i)=>picked[i].bridge?2.45:terrain.height(p.x,p.z)+BED);
  let profile=raw.map((y,i)=>(y*3+raw[(i+n-1)%n]+raw[(i+1)%n])/5);
  for(let cycle=0;cycle<220;cycle++){
   for(let i=0;i<n;i++){
    const j=(i+1)%n,d=distances[i]*MAX_GRADE*.81,diff=profile[j]-profile[i];
    if(Math.abs(diff)>d){const excess=(diff-Math.sign(diff)*d)*.5;profile[i]+=excess;profile[j]-=excess;}
   }
  }
  horizontal.forEach((p,i)=>p.y=profile[i]);
  return new THREE.CatmullRomCurve3(horizontal,true,'centripetal');
 }
 const api={survey,MAX_GRADE,BED,MAX_EARTHWORK};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnAlignment=api;
})(globalThis);
