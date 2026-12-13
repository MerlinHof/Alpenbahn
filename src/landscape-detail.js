(function(root){
 'use strict';
 function create({THREE,height,waterAt,clear,route,lakes,batch,geometry,mobile,snow}){
  let seed=68491;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const patches=new Map(),pick=xs=>xs[Math.floor(rand()*xs.length)];
  const TAU=Math.PI*2;
  const types={
   foliage:new THREE.ConeGeometry(.52,1,6),
   rock:new THREE.IcosahedronGeometry(.65,0),
   wood:new THREE.BoxGeometry(),
   plants:geometry([-.28,0,0,.24,0,0,.02,1,.05, 0,0,-.26,0,0,.24,.14,.82,0]),
   flower:new THREE.ConeGeometry(.52,1,5)
  };
  function add(type,x,y,z,w,h,d,color,angle=0){
   const key=type+':'+Math.floor(x/100)+':'+Math.floor(z/100);
   if(!patches.has(key))patches.set(key,{type,items:[]});
   patches.get(key).items.push([x,y,z,w,h,d,angle,color]);
  }
  function dry(x,z,maxSlope=.76){
   const y=height(x,z);
   if(!clear(x,z)||waterAt(x,z,y))return null;
   return Math.abs(y-height(x+1.1,z+.8))<=maxSlope?y:null;
  }
  const taupe=[0xa0927e,0x897e6c,0xa9a08c,0xb6ab92],petals=[0xe6bf57,0xe9dbab,0xaa81b2,0xce8185];
  // Small named-by-place details dot both sides of the entire loop.
  const every=Math.max(1,Math.floor(route.length/155));
  for(let i=8;i<route.length;i+=every){
   const p=route[i],q=route[(i+2)%route.length],a=Math.atan2(q.x-p.x,q.z-p.z);
   const cx=p.x+Math.cos(a)*(i%2?1:-1)*10,cz=p.z-Math.sin(a)*(i%2?1:-1)*10;
   for(let j=0;j<(mobile?18:30);j++){
    const angle=rand()*TAU,r=Math.sqrt(rand())*8;
    const x=cx+Math.sin(angle)*r,z=cz+Math.cos(angle)*r,y=dry(x,z);
    if(y===null)continue;
    if(j%7===0){
     const s=.45+1.35*rand();
     add('rock',x,y+s*.12,z,s,s*.62,s*.83,pick(taupe),angle);
    }else if(j%8===0){
     const h=1.6+rand()*2.2;
     add('wood',x,y+h*.18,z,.14,h*.36,.14,0x6d5540);
     add('foliage',x,y+h*.59,z,h*.39,h*.85,h*.39,pick(y>12?[0x557044,0x658047,0x7d8a52]:[0x4e6942,0x647d48,0x879a57]),angle);
    }else{
     const h=.23+rand()*.31;
     add('plants',x,y,z,.48,h,.48,pick([0x778847,0x8e9d53,0x88854c]),angle);
     if(j%3!==0)add('flower',x+.014,y+h*.87,z,.15,.13,.15,pick(petals),angle);
    }
   }
  }
  // Reed stands and weathered rocks follow the actual, irregular waterside.
  for(const lake of lakes)for(let i=0;i<32;i++){
   const a=TAU*(i+rand()*.55)/32;
   let bank=null;
   for(let r=.81;r<1.38;r+=.035){
    const x=lake.x+Math.cos(a)*lake.rx*r,z=lake.z+Math.sin(a)*lake.rz*r,y=dry(x,z,.80);
    if(y!==null&&y-lake.y<.92&&y>=lake.y){bank={x,y,z};break;}
   }
   if(!bank)continue;
   for(let j=0;j<(mobile?3:6);j++){
    const x=bank.x+(rand()-.5)*1.3,z=bank.z+(rand()-.5)*1.3,y=dry(x,z);
    if(y===null)continue;
    const h=.36+rand()*.66;
    add('plants',x,y-.035,z,.53,h,.53,pick([0x687d45,0x889453,0xa39453]),rand()*TAU);
    if(j%3===0)add('flower',x,y+h*.83,z,.11,.21,.11,0x846343);
   }
   if(i%3===0)add('rock',bank.x,bank.y+.13,bank.z,.83,.47,.70,pick(taupe),a);
  }
  // Trail furniture: little timber crossings, rails and blazes, no props on track.
  for(const [x0,z0,yaw] of [[-32,54,.43],[67,40,1.3],[155,-75,.3],[44,-185,-.3],[-66,-252,1.06],[-125,-188,.6]]){
   const right=[Math.cos(yaw),-Math.sin(yaw)],forward=[Math.sin(yaw),Math.cos(yaw)];
   const place=(type,a,b,h,w,sy,d,color)=>{
    const x=x0+right[0]*a+forward[0]*b,z=z0+right[1]*a+forward[1]*b,y=dry(x,z);
    if(y!==null)add(type,x,y+h,z,w,sy,d,color,yaw);
   };
   for(let j=-5;j<=8;j++)place('rock',.26*Math.sin(j*.33),j*.57,.025,.41,.09,.43,j%3?0xa9a288:0x918c77);
   for(const side of [-1,1]){
    for(const z of [-1.4,0,1.4])place('wood',side*.6,z,.31,.095,.64,.095,0x826348);
    for(const z of [-.7,.7])place('wood',side*.6,z,.49,.071,.071,1.38,0xa08053);
   }
   place('wood',1.25,1.65,.32,.11,.65,.11,0x785b43);
   place('wood',1.25,1.65,.61,.32,.103,.071,0xeddba8);
   place('wood',1.25,1.604,.61,.15,.044,.024,0xb75240);
  }
  // Scree fans and snow-edge cairns help the larger peaks read at orbit scale.
  for(const [cx,cz] of [[-101,-94],[53,-67],[143,-197],[-185,-218],[43,-310],[252,-92],[-209,48]]){
   for(let i=0;i<(mobile?9:15);i++){
    const angle=rand()*TAU,r=rand()*17,x=cx+Math.sin(angle)*r,z=cz+Math.cos(angle)*r,y=dry(x,z,2.1);
    if(y===null)continue;
    const s=.65+rand()*2.2;
    add('rock',x,y+s*.05,z,s,s*.52,s*.73,pick(taupe),angle);
   }
  }
  // A few hand-sized alpine meadow colonies and shoreline details.
  // They share the existing spatial batches rather than adding per-prop meshes.
  for(let i=0;i<route.length;i+=Math.max(1,Math.floor(route.length/64))){
   const p=route[i],q=route[(i+2)%route.length],yaw=Math.atan2(q.x-p.x,q.z-p.z);
   const side=i%2?1:-1,offset=9+rand()*12;
   const cx=p.x+Math.cos(yaw)*offset*side,cz=p.z-Math.sin(yaw)*offset*side;
   const center=dry(cx,cz,.48);
   if(center===null||center>38)continue;
   const flower=pick([0xe9c55d,0xf2e5bf,0xa98bc6,0xda8b91]);
   for(let j=0;j<(mobile?8:13);j++){
    const a=rand()*TAU,r=Math.sqrt(rand())*3.1,x=cx+Math.sin(a)*r,z=cz+Math.cos(a)*r,y=dry(x,z,.58);
    if(y===null)continue;
    const h=.14+rand()*.19;
    add('plants',x,y,z,.30,h,.30,pick([0x82934c,0x697f42,0x97a15a]),a);
    if(j%3!==0)add('flower',x,y+h*.88,z,.09+rand()*.055,.085,.11,flower,a);
   }
  }
  // Daffodils by Uferweid, alpine asters across the Gratwies shelf,
  // and a carpet of heath among the larches. Leave open sightlines past them.
  for(const [cx,cz,rx,rz,pigment] of [[250,684,42,16,0xe7bd51],[318,718,38,19,0xece1b1],
   [553,-824,66,21,0xaa88bd],[627,-844,43,19,0xe8c05d],[431,-397,31,17,0xe8d8a4],
   [500,-428,38,21,0xb184ba],[-53,-681,40,59,0xe8dfbe]]){
   for(let j=0;j<(mobile?63:109);j++){
    const a=rand()*TAU,r=Math.sqrt(rand())*(.80+.20*Math.sin(a*3+cx));
    const x=cx+Math.cos(a)*rx*r,z=cz+Math.sin(a)*rz*r,y=dry(x,z,.94);
    if(y===null)continue;
    const h=.14+rand()*.28;
    add('plants',x,y-.02,z,.34,h,.36,pick([0x82934c,0x697f42,0x97a15a]),a);
    if(j%4!==0)add('flower',x,y+h*.81,z,.11+rand()*.07,.10,.12,j%9===0?0xf0e3c3:pigment,a);
   }
  }
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  const whiteRock=snow.collect(material.clone(),{slope:.38}), evergreen=snow.collect(material.clone(),{slope:-.09,amount:1,grain:.38});
  const visibility=[];
  for(const {type,items} of patches.values()){
   const mesh=batch(types[type],type==='rock'||type==='wood'?whiteRock:type==='foliage'?evergreen:material,items,true);
   mesh.computeBoundingSphere();
   // Tiny flowers and grass cannot be resolved at long range, even at Retina.
   // Keep the larger silhouettes much farther out; hysteresis avoids flicker.
   const reach=({flower:180,plants:220,wood:520,rock:620,foliage:680})[type]+mesh.boundingSphere.radius;
   const shadowRange=type==='flower'?65:type==='plants'?90:Infinity;
   visibility.push({mesh,center:mesh.boundingSphere.center,near:reach**2,far:(reach+32)**2,
    shadow:(shadowRange+mesh.boundingSphere.radius)**2});
  }
  return camera=>{
   for(const {mesh,center,near,far,shadow} of visibility){
    const distance=camera.distanceToSquared(center);
    mesh.visible=distance<(mesh.visible?far:near);
    // Subpixel vegetation shadows are unnecessary at long range.
    mesh.castShadow=distance<shadow;
   }
  };
 }
 root.AlpenbahnLandscapeDetail={create};
})(globalThis);
