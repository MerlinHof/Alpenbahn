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
  const ridge=p=>p.x< -139&&p.z>=-110&&p.z<=-67;
  const raw=horizontal.map((p,i)=>picked[i].bridge?2.45:terrain.height(p.x,p.z)+BED);
  let profile=raw.map((y,i)=>(y*3+raw[(i+n-1)%n]+raw[(i+1)%n])/5);
  const ascent=MAX_GRADE*.76;
  function limitGrade(target){
   for(let cycle=0;cycle<180;cycle++){
    for(let i=0;i<n;i++){
     const j=(i+1)%n,d=distances[i]*ascent,diff=target[j]-target[i];
     if(Math.abs(diff)>d){const excess=(diff-Math.sign(diff)*d)*.5;target[i]+=excess;target[j]-=excess;}
    }
   }
  }
  limitGrade(profile);
  const surveyed=profile.slice();
  const stations=typeof module==='object'?require('./route.js').stations:root.AlpenbahnRoute.stations;
  const indexes=stations.map(st=>{
   const [x,z]=st.point;
   return horizontal.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(horizontal[best].x-x)**2+(horizontal[best].z-z)**2?i:best,0);
  });
  const targets=profile.map((y,i)=>{
   const p=horizontal[i];
   if(picked[i].bridge||ridge(p))return y;
   const prev=horizontal[(i-1+n)%n],next=horizontal[(i+1)%n],dx=next.x-prev.x,dz=next.z-prev.z;
   const f=Math.hypot(dx,dz)||1;
   let needed=Math.min(y+2.35,(raw[(i+n-1)%n]+raw[i]*2+raw[(i+1)%n])*.25-.16);
   indexes.forEach((start,k)=>{
    const step=(i-start+n)%n,Delta=step>n/2?step-n:step,st=stations[k];
    if(Delta< -7||Delta>1)return;
    for(const edge of [1.8,st.width*.56,st.width]){
     const x=p.x-dz/f*edge*st.side,z=p.z+dx/f*edge*st.side;
     if(!terrain.waterAt(x,z))needed=Math.max(needed,Math.min(y+2.55,terrain.height(x,z)+.02));
    }
   });
   return Math.max(y,needed);
  });
  // Carry each higher shelf's approach backward and forward at a capped grade.
  // Leave the surveyed reservoir deck and ridge tunnel at their existing levels.
  for(let cycle=0;cycle<2;cycle++){
   for(let i=0;i<n;i++){
    const j=(i+1)%n;
    targets[j]=Math.max(targets[j],targets[i]-distances[i]*ascent);
   }
   for(let i=n-1;i>=0;i--){
    const j=(i+1)%n;
    targets[i]=Math.max(targets[i],targets[j]-distances[i]*ascent);
   }
  }
  profile=targets.map((y,i)=>{
   const p=horizontal[i];
   let nearby=Infinity;
   for(let j=-13;j<=13;j++){
    const k=(i+j+n)%n;
    if(picked[k].bridge||ridge(horizontal[k]))nearby=Math.min(nearby,Math.abs(j));
   }
   const f=Math.min(1,nearby/10);
   return surveyed[i]+(y-surveyed[i])*f*f*(3-2*f);
  });
  for(let pass=0;pass<3;pass++)profile=profile.map((y,i)=>(2*y+profile[(i+n-1)%n]+profile[(i+1)%n])*.25);
  limitGrade(profile);
  horizontal.forEach((p,i)=>p.y=profile[i]);
  return new THREE.CatmullRomCurve3(horizontal,true,'centripetal');
 }
 const api={survey,MAX_GRADE,BED,MAX_EARTHWORK};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnAlignment=api;
})(globalThis);
