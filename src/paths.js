(function(root){
 'use strict';
 // The search can touch thousands of nodes when a village sits behind a
 // stream. A stable priority queue avoids re-sorting the frontier at each step.
 function frontier(){
  const nodes=[];
  let serial=0;
  const before=(a,b)=>a.priority<b.priority||(a.priority===b.priority&&a.serial>b.serial);
  return {
   get length(){return nodes.length;},
   push(node,priority){
    const value={node,priority,serial:serial++};
    let i=nodes.length;
    nodes.push(value);
    while(i>0){
     const parent=(i-1)>>1;
     if(!before(value,nodes[parent]))break;
     nodes[i]=nodes[parent];i=parent;
    }
    nodes[i]=value;
   },
   pop(){
    const first=nodes[0],last=nodes.pop();
    if(nodes.length){
     let i=0;
     while(2*i+1<nodes.length){
      let child=2*i+1;
      if(child+1<nodes.length&&before(nodes[child+1],nodes[child]))child++;
      if(!before(nodes[child],last))break;
      nodes[i]=nodes[child];i=child;
     }
     nodes[i]=last;
    }
    return first?.node;
   }
  };
 }
 // A small terrain-aware grid connects real destinations, not decorative stubs.
 function connect(start,end,{height,clear},step=2){
  const ox=start.x,oz=start.z,ex=Math.round((end.x-ox)/step),ez=Math.round((end.z-oz)/step);
  const key=(x,z)=>x+':'+z, first={x:0,z:0,y:start.y,g:0},at=(x,z)=>({x:ox+x*step,z:oz+z*step});
  const open=frontier(),seen=new Map([[key(0,0),first]]);
  const h=(x,z)=>Math.hypot(ex-x,ez-z)*step;
  open.push(first,h(0,0));
  while(open.length&&seen.size<3200){
   const a=open.pop();
   if(seen.get(key(a.x,a.z))!==a)continue;
   if(a.x===ex&&a.z===ez){
    if(a===first){
     if(!clear(end.x,end.z)||!clear((start.x+end.x)/2,(start.z+end.z)/2)||
         Math.abs(end.y-start.y)>.37*Math.hypot(end.x-start.x,end.z-start.z))return null;
     return [start,end];
    }
    const chain=[end];
    for(let n=a.parent;n?.parent;n=n.parent)chain.push({...at(n.x,n.z),y:n.y});
    chain.push(start);return chain.reverse();
   }
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const x=a.x+dx,z=a.z+dz,k=key(x,z),goal=x===ex&&z===ez;
    const p=goal?end:at(x,z),origin=at(a.x,a.z),dxWorld=p.x-origin.x,dzWorld=p.z-origin.z;
    if(Math.abs(x)>Math.abs(ex)+12||Math.abs(z)>Math.abs(ez)+12||!clear(p.x,p.z)||
       [.25,.5,.75].some(t=>!clear(origin.x+dxWorld*t,origin.z+dzWorld*t)))continue;
    const y=goal?end.y:height(p.x,p.z),d=Math.hypot(dxWorld,dzWorld),climb=Math.abs(y-a.y);
    if(climb/d>.37)continue;
    const g=a.g+d+climb*2.7;
    if((seen.get(k)?.g??Infinity)<=g)continue;
    const n={x,z,y,g,parent:a};seen.set(k,n);open.push(n,g+h(x,z));
   }
  }
  return null;
 }
 function create({THREE,stops,loc,length,houses,pastures,height,clear,geometry,mat,scene,snow}){
  const earth=mat(0x9a8b6e);earth.side=THREE.DoubleSide;
  const stone=mat(0xffffff);stone.vertexColors=true;
  snow.collect(earth,{amount:.72,slope:.48});snow.collect(stone,{amount:.78,slope:.45});
  const colors=[0xb2a58a,0x9b9583,0xc0ad8e,0xb5b09d,0xc6b9a0].map(c=>new THREE.Color(c));
  const cells=new Map(),placed=new Map();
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
   const endpoints=[door,...(house.yardPaths??[]).map(([x,z])=>point(house,x,z))];
   const station=sites.find(s=>s.name===house.town);
   if(station)station.endpoints.push(...endpoints);
   else{
    const closest=sites.filter(s=>Math.hypot(s.outside.x-door.x,s.outside.z-door.z)<46)
     .sort((a,b)=>Math.hypot(a.outside.x-door.x,a.outside.z-door.z)-Math.hypot(b.outside.x-door.x,b.outside.z-door.z))[0];
    if(closest)closest.endpoints.push(...endpoints);
    else if(house.town){if(!names.has(house.town))names.set(house.town,[]);names.get(house.town).push(...endpoints);}
    else if(endpoints.length>1)sites.push({outside:door,endpoints:endpoints.slice(1)});
   }
  }
  for(const pts of names.values())if(pts.length>1)sites.push({outside:pts[0],endpoints:pts.slice(1)});
  for(const pasture of pastures){
   const p=get(pasture.x,pasture.z);
   const town=sites.find(s=>s.name===pasture.town);
   if(town){town.endpoints.push(p);continue;}
   const closest=sites.reduce((best,s)=>!best||Math.hypot(s.outside.x-p.x,s.outside.z-p.z)<Math.hypot(best.outside.x-p.x,best.outside.z-p.z)?s:best,null);
   if(closest&&Math.hypot(closest.outside.x-p.x,closest.outside.z-p.z)<100)closest.endpoints.push(p);
  }
  function tile(x,z){
   const key=Math.floor(x/36)+':'+Math.floor(z/36);
   if(!cells.has(key))cells.set(key,{bed:[],paving:[],tint:[]});
   return cells.get(key);
  }
  let trailId=0;
  function draw(line){
   const bedLift=.036+(trailId++%147)*.00014;
   const pos=tile(line[0].x,line[0].z).bed;
   for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
    if(l<.025)continue;
    const n=Math.ceil(l/.38), w=.425;
    for(let j=0;j<n;j++){
     const row=(t,d)=>{
      const x=a.x+dx*t+dz/l*d,z=a.z+dz*t-dx/l*d;
      return [x,Math.max(height(x,z),a.y+(b.y-a.y)*t)+bedLift,z];
     };
     const t0=j/n,t1=(j+1)/n;
     const a0=row(t0,-w),b0=row(t0,w),a1=row(t1,-w),b1=row(t1,w);
     pos.push(...a0,...a1,...b0,...a1,...b1,...b0);
    }
   }
   for(const p of pavers(line,height)){
    // Paths converge at trail forks; only lay one stone in the same footprint.
    const gx=Math.floor(p.x/.20),gz=Math.floor(p.z/.20);
    const key=(a,b)=>a+':'+b;
    let occupied=false;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
     const other=placed.get(key(gx+dx,gz+dz));
     if(other&&Math.hypot(p.x-other.x,p.z-other.z)<.17)occupied=true;
    }
    if(occupied)continue;
    placed.set(key(gx,gz),p);
    const {paving,tint}=tile(p.x,p.z);
    const c=colors[p.tint],ring=[];
    for(let i=0;i<6;i++){
     const a=p.yaw+i*Math.PI/3,rr=1+.13*Math.cos(i*8+p.yaw*7);
     const x=p.x+Math.cos(a)*p.rx*rr,z=p.z+Math.sin(a)*p.rz*rr;
     ring.push([x,Math.max(height(x,z),p.base)+.064,z]);
    }
    function tri(a,b,corner,shade){
     paving.push(...a,...b,...corner);
     for(let i=0;i<3;i++)tint.push(c.r*shade,c.g*shade,c.b*shade);
    }
    for(let i=0;i<6;i++){
     const a=ring[i],b=ring[(i+1)%6],crown=[p.x,p.base+p.rise,p.z];
     const toe=q=>[p.x+(q[0]-p.x)*1.06,q[1]-.035,p.z+(q[2]-p.z)*1.06];
     tri(crown,b,a,1+.037*Math.sin(i*2+p.yaw));
     tri(a,b,toe(a),.77);tri(b,toe(b),toe(a),.77);
    }
   }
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
  for(const {bed,paving,tint} of cells.values()){
   if(bed.length){const m=new THREE.Mesh(geometry(bed),earth);m.receiveShadow=true;scene.add(m);}
   if(paving.length){const m=new THREE.Mesh(geometry(paving,tint),stone);m.receiveShadow=true;scene.add(m);}
  }
  return connectedCount;
 }
 // Staggered rows of uneven, individually faceted Alpine paving stones.
 function pavers(line,height){
  const out=[];
  let walked=0,next=.12,row=0;
  for(let i=1;i<line.length;i++){
   const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz);
   if(l<1e-6)continue;
   for(;next<=walked+l;next+=.36,row++){
    const t=(next-walked)/l, x=a.x+dx*t,z=a.z+dz*t;
    for(let col=-1;col<=1;col++){
     const n=Math.sin(row*17.31+col*13.73+x*7.12+z*9.17),shift=col*.255+n*.032+((row%2)-.5)*.045;
     const xx=x+dz/l*shift+dx/l*n*.041,zz=z-dx/l*shift+dz/l*n*.041;
     const base=Math.max(height(xx,zz),a.y+(b.y-a.y)*t);
     out.push({x:xx,z:zz,base,rx:.112+(n+1)*.025,rz:.117+(1-n)*.015,
      rise:.077+(n+1)*.022,yaw:row*.3+col*.54+n,tint:Math.min(4,Math.floor((n+1)*2.5))});
    }
   }
   walked+=l;
  }
  return out;
 }
 const api={connect,create,pavers,frontier};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnPaths=api;
})(globalThis);
