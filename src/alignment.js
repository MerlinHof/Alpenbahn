(function(root){
 'use strict';
 const MAX_GRADE=Math.tan(9*Math.PI/180), BED=.32, MAX_EARTHWORK=.85;
 // Survey a fixed landscape on either side of the valley alignment. The
 // second pass limits grade on the resulting closed chain, including the seam.
 function survey(THREE,waypoints,terrain,{stations=[],crossings=[],tunnels=[]}={}){
  const zone=(items,p)=>items.find(q=>p.x>q.minX&&p.x<q.maxX&&p.z>=q.minZ&&p.z<=q.maxZ);
  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  const template=new THREE.CatmullRomCurve3(waypoints.map(([x,z])=>v(x,0,z)),true,'centripetal');
  template.arcLengthDivisions=Math.max(3600,waypoints.length*140);
  const length=template.getLength(),n=Math.ceil(length/5);
  const options=[];
  for(let i=0;i<n;i++){
   const p=template.getPointAt(i/n), t=template.getTangentAt(i/n);
   const bridge=zone(crossings,p), bore=zone(tunnels,p);
   const locked=i===0||stations.some(({point:[x,z]})=>Math.hypot(p.x-x,p.z-z)<6);
   const row=[];
   for(let j=locked||bridge||bore?.level?0:-7;j<=(locked||bridge||bore?.level?0:7);j++){
    const d=j*3.4,x=p.x-t.z*d,z=p.z+t.x*d;
    const floor=terrain.height(x,z), wet=terrain.waterAt(x,z,floor);
    for(let k=bridge||bore?.level||i===0?0:-7;k<=(bridge||bore?.level||i===0?0:7);k++){
     const y=bridge?bridge.deck:bore?.level?bore.ceilingProfile:floor+BED+k*.30;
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
   for(let j=-13;j<=13;j++){
    const q=picked[(i+j+n)%n],weight=Math.exp(-.5*(j/5.2)**2);
    x+=q.x*weight;z+=q.z*weight;w+=weight;
   }
   return v(x/w,0,z/w);
  });
  const distances=horizontal.map((p,i)=>p.distanceTo(horizontal[(i+1)%n]));
  const ridge=p=>zone(tunnels,p);
  const nearest=stations.map(st=>{
   const [x,z]=st.point;
   return horizontal.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(horizontal[best].x-x)**2+(horizontal[best].z-z)**2?i:best,0);
  });
  const cumulative=[0];
  for(const d of distances)cumulative.push(cumulative.at(-1)+d);
  const lap=cumulative.at(-1),delta=(i,j)=>((cumulative[i]-cumulative[j]+lap*1.5)%lap)-lap*.5;
  const raw=horizontal.map((p,i)=>{
   if(picked[i].bridge)return picked[i].bridge.deck;
   const bed=terrain.height(p.x,p.z)+BED;
   const bore=ridge(p);
   if(bore)return bore.level?bore.ceilingProfile:Math.min(bed,bore.ceilingProfile);
   const a=horizontal[(i-1+n)%n],b=horizontal[(i+1)%n],span=Math.hypot(b.x-a.x,b.z-a.z);
   for(const [k,at] of nearest.entries()){
    if(delta(i,at)<-32||delta(i,at)>7)continue;
    const st=stations[k],s=st.side;
    const side=st.width*.65,x=p.x-(b.z-a.z)/span*side*s,z=p.z+(b.x-a.x)/span*side*s;
    // Favor the platform side of the site without lifting the whole valley.
    return bed*.57+(terrain.height(x,z)+.24)*.43;
   }
   return bed;
  });
  let profile=raw.map((y,i)=>(y*4+raw[(i+n-1)%n]*2+raw[(i+1)%n]*2+raw[(i+n-2)%n]+raw[(i+2)%n])/10);
  const pinned=horizontal.map((p,i)=>picked[i].bridge||ridge(p));
  // Keep the reservoir crossing safely above water and the bore below the ridge.
  for(let i=0;i<n;i++)if(pinned[i])profile[i]=picked[i].bridge?picked[i].bridge.deck:ridge(horizontal[i]).level?ridge(horizontal[i]).ceilingProfile:Math.min(profile[i],ridge(horizontal[i]).ceilingProfile-.25);
  for(let cycle=0;cycle<540;cycle++){
   for(let i=0;i<n;i++){
    const j=(i+1)%n;
    let bound=MAX_GRADE*.73;
    if(nearest.some(at=>delta(i,at)>-29&&delta(i,at)<4))bound=.045;
    const d=distances[i]*bound,diff=profile[j]-profile[i];
    if(Math.abs(diff)<=d)continue;
    const excess=diff-Math.sign(diff)*d;
    if(pinned[i]&&!pinned[j])profile[j]-=excess;
    else if(!pinned[i]&&pinned[j])profile[i]+=excess;
    else {profile[i]+=excess*.5;profile[j]-=excess*.5;}
   }
  }
  horizontal.forEach((p,i)=>p.y=profile[i]);
  return new THREE.CatmullRomCurve3(horizontal,true,'centripetal');
 }
 const api={survey,MAX_GRADE,BED,MAX_EARTHWORK};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnAlignment=api;
})(globalThis);
