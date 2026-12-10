(function(root){
 'use strict';
 // A small terrain-aware grid connects real destinations, not decorative stubs.
 function connect(start,end,{height,clear},step=2){
  const ox=start.x,oz=start.z,ex=Math.round((end.x-ox)/step),ez=Math.round((end.z-oz)/step);
  const key=(x,z)=>x+':'+z, first={x:0,z:0,y:start.y,g:0},at=(x,z)=>({x:ox+x*step,z:oz+z*step});
  const open=[first], seen=new Map([[key(0,0),first]]);
  const h=(x,z)=>Math.hypot(ex-x,ez-z)*step;
  while(open.length&&seen.size<3200){
   open.sort((a,b)=>(b.g+h(b.x,b.z))-(a.g+h(a.x,a.z)));
   const a=open.pop();
   if(seen.get(key(a.x,a.z))!==a)continue;
   if(a.x===ex&&a.z===ez){
    const chain=[end];
    for(let n=a.parent;n?.parent;n=n.parent)chain.push({...at(n.x,n.z),y:n.y});
    chain.push(start);return chain.reverse();
   }
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const x=a.x+dx,z=a.z+dz,k=key(x,z),p=at(x,z),j=at(a.x+dx*.5,a.z+dz*.5);
    const goal=x===ex&&z===ez;
    if(Math.abs(x)>Math.abs(ex)+12||Math.abs(z)>Math.abs(ez)+12||!clear(j.x,j.z)||!clear(goal?end.x:p.x,goal?end.z:p.z))continue;
    const y=goal?end.y:height(p.x,p.z),d=step*Math.hypot(dx,dz),climb=Math.abs(y-a.y);
    if(climb/d>.37)continue;
    const g=a.g+d+climb*2.7;
    if((seen.get(k)?.g??Infinity)<=g)continue;
    const n={x,z,y,g,parent:a};seen.set(k,n);open.push(n);
   }
  }
  return null;
 }
 function create({THREE,stops,loc,length,houses,pastures,height,clear,geometry,mat,scene}){
  const material=mat(0xb7aa8c);material.side=THREE.DoubleSide;
  const terrain={height,clear};
  const get=(x,z)=>({x,y:height(x,z),z});
  const sites=stops.map(st=>{
   const access=loc((st.at-10)/length,st.side*(st.width-.12));
   const outside=loc((st.at-10)/length,st.side*(st.width+1.1));
   const bench=loc((st.at-10.8)/length,st.side*(st.width-.86));
   return {name:st.name,access:{x:access.x,y:access.y+.315,z:access.z},outside:get(outside.x,outside.z),bench:{x:bench.x,y:bench.y+.315,z:bench.z},endpoints:[]};
  });
  const point=(h,x,z)=>{
   const p=h.g.localToWorld(new THREE.Vector3(x,0,z));return get(p.x,p.z);
  };
  const names=new Map();
  for(const house of houses){
   const door=point(house,0,house.d/2+.92);
   if(house.town&&sites.some(s=>s.name===house.town))sites.find(s=>s.name===house.town).endpoints.push(door);
   else{
    const closest=sites.find(s=>Math.hypot(s.outside.x-door.x,s.outside.z-door.z)<46);
    if(closest)closest.endpoints.push(door);
    else if(house.town){if(!names.has(house.town))names.set(house.town,[]);names.get(house.town).push(door);}
   }
  }
  for(const pts of names.values())if(pts.length>1)sites.push({outside:pts[0],endpoints:pts.slice(1)});
  for(const pasture of pastures){
   const p=get(pasture.x,pasture.z);
   const closest=sites.reduce((best,s)=>!best||Math.hypot(s.outside.x-p.x,s.outside.z-p.z)<Math.hypot(best.outside.x-p.x,best.outside.z-p.z)?s:best,null);
   if(closest&&Math.hypot(closest.outside.x-p.x,closest.outside.z-p.z)<100)closest.endpoints.push(p);
  }
  function draw(line){
   const pos=[];
   for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
    if(l<.025)continue;
    const n=Math.ceil(l/.57), w=.39;
    for(let j=0;j<n;j++){
     const row=(t,d)=>{
      const x=a.x+dx*t+dz/l*d,z=a.z+dz*t-dx/l*d;
      return [x,Math.max(height(x,z),a.y+(b.y-a.y)*t)+.076,z];
     };
     const t0=j/n,t1=(j+1)/n;
     const a0=row(t0,-w),b0=row(t0,w),a1=row(t1,-w),b1=row(t1,w);
     pos.push(...a0,...a1,...b0,...a1,...b1,...b0);
    }
   }
   if(pos.length){const m=new THREE.Mesh(geometry(pos),material);m.receiveShadow=true;scene.add(m);}
  }
  let connectedCount=0;
  for(const site of sites){
   const {access,outside,bench,endpoints}=site;
   if(access)draw([bench,access,outside]);
   const joined=[outside];
   endpoints.sort((a,b)=>Math.hypot(a.x-outside.x,a.z-outside.z)-Math.hypot(b.x-outside.x,b.z-outside.z));
   for(const target of endpoints){
    const nearest=joined.slice().sort((a,b)=>Math.hypot(a.x-target.x,a.z-target.z)-Math.hypot(b.x-target.x,b.z-target.z));
    for(const start of nearest.slice(0,4)){
     const line=connect(start,target,terrain);
     if(line){draw(line);joined.push(...line.slice(1));connectedCount++;break;}
    }
   }
  }
  return connectedCount;
 }
 const api={connect,create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnPaths=api;
})(globalThis);
