(function(root){
 'use strict';
 const mix=(a,b,t)=>a+(b-a)*t;
 function hash(x,z){
  let n=Math.imul(x,0x1f123bb5)^Math.imul(z,0x5f356495);
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
 }
 function noise(x,z,span){
  const u=x/span,v=z/span,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const s=a*a*(3-2*a),t=b*b*(3-2*b);
  return mix(mix(hash(i,j),hash(i+1,j),s),mix(hash(i,j+1),hash(i+1,j+1),s),t);
 }
 // Continuous across scenery cells. Long, warped bands are disrupted by
 // finer glades and branching fingers, not stamped as radial disks.
 function forestField(x,z){
  const w=x+150*(noise(x+30,z-300,177)-.5);
  const v=z+144*(noise(x-700,z+12,151)-.5);
  return .49*noise(w+600,v,99)+.36*noise(w,v-360,43)+.15*noise(x,z,16);
 }
 function groveChance(x,z,cx,cz,rx,rz){
  const u=(x-cx)/rx,v=(z-cz)/rz;
  const nx=u+.58*(noise(x-525,z,Math.max(10,rx*.74))-.5);
  const nz=v+.64*(noise(x,z+350,Math.max(10,rz*.72))-.5);
  const extent=Math.abs(nx)*.67+Math.abs(nz)*.74;
  const envelope=Math.max(0,1-extent*.69);
  const taper=Math.max(0,Math.min(1,(1.70-Math.max(Math.abs(u),Math.abs(v)))*2.65));
  const f=forestField(x,z);
  return Math.min(1,Math.max(0,(f-.29)*3.25)*envelope**1.48*taper);
 }
 function grovePoint(rand,cx,cz,rx,rz){
  const x=cx+(3.4*rand()-1.70)*rx,z=cz+(3.4*rand()-1.70)*rz;
  return rand()<groveChance(x,z,cx,cz,rx,rz)?[x,z]:null;
 }

 // Search a complete footprint, not just its centre: even the outermost
 // pieces must sit on dry, walkable ground clear of railway and buildings.
 function findSite(cx,cz,{height,clear,waterAt},size=4,maxGrade=.23){
  let best=null,score=Infinity;
  for(let dz=-24;dz<=24;dz+=4)for(let dx=-24;dx<=24;dx+=4){
   const x=cx+dx,z=cz+dz,y=height(x,z);
   let level=true;
   for(const [a,b] of [[0,0],[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]){
    const u=x+a*size,v=z+b*size,h=height(u,v);
    if(!clear(u,v)||waterAt(u,v,h)||Math.abs(h-y)>.14+maxGrade*Math.hypot(a*size,b*size)){level=false;break;}
   }
   if(!level)continue;
   const cost=Math.hypot(dx,dz)+Math.abs(y-height(x+size,z+size))*2.3;
   if(cost<score){score=cost;best={x,y,z};}
  }
  return best;
 }

 function create({THREE,extent,height,waterAt,clear,chunked,mat,geometry,mobile,lakes,streams,route,snow}){
  let seed=491725;
  const benches=[];
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const a=()=>rand()*Math.PI*2,choice=v=>v[(rand()*v.length)|0];
  const bough=[],bark=[],boulder=[],shrub=[],debris=[],grass=[],flower=[],stonebanks=[],bells=[],rosettes=[],limestone=[],roots=[],erratics=[],dwarfPine=[],cairns=[];
  const timber=[0x67503c,0x77583e,0x5e4937],greens=[0x405a38,0x4c603b,0x536741,0x64734e];
  const rocks=[0x998e78,0xb0a38b,0x888976,0xb3a38e],petals=[0xf1df9d,0xc988a0,0xede0c5,0xa98aba];
  const dry=(x,z,max=1.35)=>{
   if(!clear(x,z))return null;
   const y=height(x,z);
   if(waterAt(x,z,y)||Math.abs(y-height(x+1.6,z+.7))>max)return null;
   return y;
  };
  const treeline=(x,z)=>49+29*noise(x-611,z+265,220);
  function props(x,z,zone=forestField(x,z)){
   const y=dry(x,z);if(y===null)return;
   const n=rand(),r=a();
   if(n<Math.max(.025,(zone-.36)*1.94)&&y<treeline(x,z)){
    const stunted=y>47||zone<.43,h=stunted?1.1+rand()*3.5:2+rand()*5.6,d=h*(.25+rand()*.15);
    bough.push([x,y+h*.68,z,d,h,d,r,choice(greens)]);
    bark.push([x,y+h*.24,z,.095+h*.021,h*.48,.095+h*.021,r,choice(timber)]);
    if(rand()<.12){
     const u=x+.66,v=z-.64,level=dry(u,v,.85);
     if(level!==null)debris.push([u,level+.065,v,.20,.21,.9+rand()*1.8,a(),choice(timber)]);
    }
   }else if(n>.72||y>52){
    const h=.29+rand()*(y>40?2.45:1.55);
    boulder.push([x,y+h*.16,z,h,h*.49,h*(.78+rand()*.4),r,choice(rocks)]);
   }else if(n<.37&&y<39){
    const h=.25+rand()*.65;
    shrub.push([x,y+h*.30,z,h,h*.57,h,r,choice([0x71834d,0x657947,0x87965b])]);
   }else if(y<41){
    const h=.14+rand()*.40;
    grass.push([x,y-.025,z,.51,h,.51,r,choice([0x79894e,0x8b9b52,0xa3a35b])]);
    if(rand()<.38)flower.push([x+.037,y+h*.77,z,.105,.104,.105,r,choice(petals)]);
   }
  }
  // Seed the entire map in cells: broad forest belts, breaks in meadows,
  // rock fields higher up, with larger clumps and small local variation.
  for(let tz=extent.front+24;tz<extent.back;tz+=48)for(let tx=extent.left+24;tx<extent.right;tx+=48){
   for(let i=0;i<(mobile?12:20);i++)props(tx+(rand()-.5)*48,tz+(rand()-.5)*48);
  }
  // Large distant shapes stay legible from a moving train. Scree fans
  // follow the fall line, dwarf pines hug the treeline, and the occasional
  // old cairn sits on a stable saddle. All feet use the drawn terrain.
  const lightStone=[0xbab29e,0xa79f8b,0x958d7b,0xc0ad95];
  for(let tz=extent.front+21;tz<extent.back;tz+=62)for(let tx=extent.left+21;tx<extent.right;tx+=62){
   const x=tx+(rand()-.5)*56,z=tz+(rand()-.5)*56,y=dry(x,z,4.2);
   if(y===null)continue;
   const ex=(height(x+8,z)-height(x-8,z))/16,ez=(height(x,z+8)-height(x,z-8))/16;
   const slope=Math.hypot(ex,ez),angle=Math.atan2(ex,ez);
   if(y>30&&slope>.27&&slope<1.38&&noise(x+78,z-92,72)>.53){
    const length=8+rand()*31,width=3+rand()*8;
    for(let i=0;i<(mobile?8:15);i++){
     const d=(rand()-.5)*length,n=(rand()-.5)*width*(1.15-d/length);
     const px=x+d*Math.sin(angle)+n*Math.cos(angle),pz=z+d*Math.cos(angle)-n*Math.sin(angle);
     const py=dry(px,pz,4.2);if(py===null)continue;
     const w=.43+rand()**1.8*3.1;
     erratics.push([px,py+w*.055,pz,w,w*(.48+rand()*.2),w*(.57+rand()*.84),angle+(rand()-.5),choice(lightStone)]);
    }
   }else if(y>31&&y<treeline(x,z)+13&&slope<.61&&forestField(x,z)>.53){
    for(let i=0;i<(mobile?4:8);i++){
     const d=rand()*11,a0=a(),px=x+Math.sin(a0)*d,pz=z+Math.cos(a0)*d*.72,py=dry(px,pz,1.3);
     if(py===null)continue;
     const w=.6+rand()*1.5;
     dwarfPine.push([px,py+w*.17,pz,w,w*.52,w*.82,a0,choice(greens)]);
    }
   }else if(y>35&&slope<.21&&rand()<.13){
    const b=a();
    for(let i=0;i<5;i++){
     const r=.97-i*.161;
     cairns.push([x+(hash(tx,i)-.5)*.11,y+.08+i*.23,z+(hash(tz,i)-.5)*.085,r,.37-i*.029,r*.81,b+i*.34,choice(lightStone)]);
    }
   }
  }
  // Rocky lake bays, mixed young woodland, reeds and boulders on the river banks.
  for(const lake of lakes)for(let i=0;i<(lake.alpine?320:76);i++){
   const angle=a(),u=.87+rand()*.46,x=lake.x+Math.cos(angle)*lake.rx*u,z=lake.z+Math.sin(angle)*lake.rz*u;
   props(x,z,.43);
  }
  for(const r of streams)for(let z=r.from+16;z<r.to-14;z+=2.6){
   for(const side of [-1,1]){
    const x=r.x(z)+side*(r.width*1.35+rand()*5);
    props(x,z,.35);
    const y=dry(x,z,3.8);if(y===null)continue;
    const h=.20+rand()*.41;
    stonebanks.push([x,y+.07,z,h,h*.48,h*.7,a(),choice(rocks)]);
    const u=x+side*.37,level=dry(u,z);
    if(level!==null)grass.push([u,level-.038,z,.61,.41+rand()*.27,.61,a(),0x79834e]);
   }
  }
  // Paint whole characterful meadows and scree tongues rather than scattering
  // identical props. Every patch has its own dominant plant or stone.
  const upland=[[-1150,-520],[-714,-800],[-481,-626],[-181,-563],[253,-533],[661,-733],[957,-634],[1154,-362],
   [-970,120],[-614,99],[-493,269],[-282,278],[218,295],[539,275],[664,576],[1160,860],
   [-719,702],[-392,757],[-103,881],[220,805],[420,832],[552,915],[686,912],
   [-1065,441],[-778,319],[-446,-370],[-171,-360],[59,-291],[485,-240],[719,-175],[1031,-195]];
  for(const [index,[cx,cz]] of upland.entries()){
   const dominant=petals[index%petals.length],scale=19+(index%5)*7.5;
   for(let j=0;j<(mobile?112:206);j++){
    const angle=a(),r=Math.sqrt(rand())*scale,x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r*.67,y=dry(x,z,2.4);
    if(y===null)continue;
    if(index%5===3||y>38){
     const n=.22+rand()*(j%9===0?2.35:.71);
     boulder.push([x,y+n*.11,z,n,n*.42,n*.82,angle,choice(rocks)]);
     if(j%8===0)shrub.push([x+.39,height(x+.39,z-.27)+.12,z-.27,.65,.36,.78,angle,0x748250]);
     continue;
    }
    const h=.23+rand()*.37;
    grass.push([x,y,z,.67,h,.54,angle,choice([0x657940,0x82934f,0x9ca75a])]);
    if(j%3!==0){
     for(const side of [-1,1])flower.push([x+.109*side,y+h*(.72+rand()*.29),z+.069,.108,.096,.112,angle,j%7===0?choice(petals):dominant]);
    }
    if(j%11===0)shrub.push([x-.38,y+.20,z,.74,.36,.70,angle,0x7d8c51]);
    if(j%17===0)props(x+.8,z+.61,.72);
   }
  }
  // Tarn margins have alternating cobble beaches and little pockets of
  // sedge. Walk the *rendered* shoreline, including concave bays and islands,
  // and stop at that exact water level rather than dressing a smooth ellipse.
  const shingle=[],sedges=[],savedSeed=seed;
  for(const lake of lakes){
   const count=lake.alpine?176:96;
   for(let i=0;i<count;i++){
    const angle=(i+rand()*.83)/count*2*Math.PI,dx=Math.cos(angle),dz=Math.sin(angle);
    const density=noise(lake.x+dx*lake.rx,lake.z+dz*lake.rz,28);
    let anchor=null;
    for(let t=.76;t<1.27;t+=.011){
     const x=lake.x+dx*t*lake.rx,z=lake.z+dz*t*lake.rz;
     if(waterAt(x,z,height(x,z)))continue;
     const y=dry(x,z,.58);
     if(y!==null&&y>=lake.y+.02&&y<lake.y+.66){anchor=[x,z];break;}
    }
    if(!anchor)continue;
    const [x0,z0]=anchor;
    for(let k=0;k<(mobile?4:8);k++){
     const along=(rand()-.5)*(lake.alpine?6:3.1),inland=rand()**1.8*2.15;
     const x=x0-dz*along+dx*inland,z=z0+dx*along+dz*inland,y=dry(x,z,.70);
     if(y===null||y<lake.y||y-lake.y>1.18)continue;
     if(density<.54){
      const size=.115+rand()**2*.56;
      shingle.push([x,y+size*.035,z,size,size*.34,size*.69,a(),choice(lightStone)]);
     }else{
      const h=.29+rand()*.61;
      sedges.push([x,y-.025,z,.48,h,.48,a(),choice([0x778451,0x909355,0xa29a60])]);
      if(k%3===0)sedges.push([x-.07,y-.028,z+.07,.29,h*.86,.31,a(),0x707d48]);
     }
    }
   }
  }
  seed=savedSeed;
  // Old stumps, bleached roots and a few irregular log booms at the water's edge.
  for(const lake of lakes)for(let i=0;i<38;i++){
   const angle=a(),r=1.05+rand()*.22,x=lake.x+Math.cos(angle)*lake.rx*r,z=lake.z+Math.sin(angle)*lake.rz*r,y=dry(x,z);
   if(y===null)continue;
   const t=.28+rand()*.37;
   bark.push([x,y+t*.29,z,t,t*.6,t*.88,angle,0x78604a]);
   debris.push([x+.28,y+.070,z+.27,.08,.102,1.02,angle+.66,0x9d8160],
               [x-.2,y+.069,z-.46,.051,.056,.73,angle-.48,0x6f5842]);
  }
  // Many small, unequal colonies: alpine roses on slopes, bluebells in
  // hollows, gentians and edelweiss in higher grass, and limestone breaks.
  // Detail stays in spatial batches and fades out by distance, not map edges.
  for(let tz=extent.front+39;tz<extent.back;tz+=78)for(let tx=extent.left+39;tx<extent.right;tx+=78){
   const biome=rand(),cx=tx+(rand()-.5)*68,cz=tz+(rand()-.5)*68;
   const broad=rand()<.22, area=(broad?26:9)*(1+rand()), palette=choice([
    [0x7765ad,0x9b6eb2,0xd3c2db],[0xf0c54e,0xdca952,0xf5df96],
    [0xe8cddf,0xbb5c87,0xcf7797],[0xf0e7ca,0xe0d8c0,0xe5c571],[0x777ebd,0x6470ab,0xcac0dd]
   ]);
   for(let j=0;j<(mobile?(broad?37:16):(broad?62:28));j++){
    const angle=a(),r=Math.sqrt(rand())*area,x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r*.69;
    const y=dry(x,z,biome<.2?2.3:1.55);
    if(y===null)continue;
    if(biome<.23||y>32){
     if(y>82&&rand()<.76)continue;
     const s=.26+rand()*(j%12===0?2.8:.94);
     limestone.push([x,y+s*.085,z,s,.39*s,.59*s,angle,choice([0xb0a796,0xa69e8c,0x97918d,0xbfb5a4])]);
     if(y<46&&j%6===0)shrub.push([x,y+.14,z,.70,.41,.82,angle,0x697b4b]);
     continue;
    }
    const h=.18+rand()*.36;
    grass.push([x,y-.025,z,.66,h,.57,angle,choice([0x798843,0x909a51,0xa5a15e,0x657940])]);
    if(j%5!==0){
     const size=.13+rand()*.084;
     const item=[x+.012,y+h*.83,z,size,size*(biome>.55?.86:1.37),size,angle,choice(palette)];
     (biome>.55?rosettes:bells).push(item);
    }
    if(j%9===0&&biome>.63){
     const u=x+.65,v=z-.30,k=dry(u,v,.41);
     if(k!==null)roots.push([u,k+.016,v,.080,.075,.34+rand()*.55,angle,choice(timber)]);
    }
   }
  }
  // Weathered wood and foothill gardens from the high valleys to the
  // lake country. Make coherent little groves rather than uniform scatter.
  const refuges=[[-994,91,27],[-902,384,32],[-757,439,25],[-512,319,17],[-147,360,29],
   [258,705,25],[828,550,33],[583,230,31],[363,-183,22],[-193,-326,23],[-1080,-200,28]];
  for(const [cx,cz,span] of refuges){
   for(let j=0;j<(mobile?37:70);j++){
    const angle=a(),r=Math.sqrt(rand())*span,x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r;
    props(x,z,.51);
    if(j%9)continue;
    const y=dry(x,z,.55);if(y===null)continue;
    let length=1.5+rand()*2.2;
    const dx=Math.sin(angle)*length*.42,dz=Math.cos(angle)*length*.42;
    const a0=dry(x-dx,z-dz),b0=dry(x+dx,z+dz);
    if(a0===null||b0===null||Math.abs(a0-b0)>.19)continue;
    const level=Math.min(y,a0,b0)+.13;
    debris.push([x,level,z,.29,.26,length,angle,choice(timber)]);
    for(const t of [-1,1])debris.push([x+t*dx*1.14,level,z+t*dz*1.14,.24,.21,.036,angle,0xaa8763]);
    for(let k=0;k<4;k++){
     const px=x+(rand()-.5)*2.6,pz=z+(rand()-.5)*2.6,q=dry(px,pz);
     if(q!==null)roots.push([px,q+.035,pz,.064,.072,.46+rand()*.36,a(),choice(timber)]);
    }
   }
  }
  // Lusher slopes visible from a carriage: unequal ribbons of alpine
  // flowers, clustered by species rather than a confetti scatter.
  const beltColors=[
   [0xd48b9b,0xbd5e87,0xeca6ae],[0x707cb5,0xa78ec7,0x8770a9],
   [0xeed67b,0xdbab49,0xf5e1a3],[0xf0e9ce,0xe6d9ac,0xe4c96b]
  ];
  for(let i=11;i<route.length;i+=Math.max(1,Math.floor(route.length/140))){
   const p=route[i],k=route[(i+2)%route.length],t=Math.atan2(k.x-p.x,k.z-p.z);
   const sin=Math.sin(t),cos=Math.cos(t),side=rand()<.5?-1:1,offset=8.5+rand()*12;
   const palette=choice(beltColors),span=3+rand()*13;
   for(let j=0;j<(mobile?35:69);j++){
    const u=(rand()-.5)*span,v=side*(offset+(rand()-.5)*6.8);
    const x=p.x+u*sin+v*cos,z=p.z+u*cos-v*sin,y=dry(x,z,1.42);
    if(y===null||y>46)continue;
    const h=.24+rand()*.32,angle=a();
    grass.push([x,y-.027,z,.55,h,.64,angle,choice([0x687d43,0x84934f,0x9ca85a])]);
    rosettes.push([x,y+h*.81,z,.17+rand()*.095,.135,.17+rand()*.095,angle,choice(palette)]);
   }
  }
  // The paths go somewhere: high grazing folds, old roofless shelters,
  // and lakeside picnic/fishing spots. Build each as a composed vignette.
  const masonry=[],joinery=[],canvas=[],coals=[];
  const placeDetail=(list,x,z,y,w,h,d,yaw,color)=>{
   const level=dry(x,z,2.4);if(level===null)return;
   list.push([x,level+y,z,w,h,d,yaw,color]);
  };
  const landmarks=[
   [-603,-506,0],[-202,-927,0],[-1049,-364,0],[-451,592,0],[699,-617,0],[-860,692,0],[957,132,0],
   [-590,-279,1],[-896,425,1],[-432,-727,1],[158,689,1],[688,832,1],[484,-428,1],[-236,-526,1],[590,490,1],
   ...lakes.flatMap((l,i)=>[.56+i*.37,-2.16+i*.41].map(t=>[l.x+Math.cos(t)*l.rx*1.09,l.z+Math.sin(t)*l.rz*1.09,2]))
  ];
  const clearings=[];
  for(const [idx,[cx,cz,kind]] of landmarks.entries()){
   const site=findSite(cx,cz,{height,clear,waterAt},kind===0?5.4:3.8);
   if(!site||clearings.some(p=>Math.hypot(site.x-p.x,site.z-p.z)<11))continue;
   clearings.push(site);
   const yaw=idx*2.39,c=Math.cos(yaw),s=Math.sin(yaw);
   const item=(list,u,v,y,w,h,d,a,color)=>placeDetail(list,site.x+u*c+v*s,site.z-u*s+v*c,y,w,h,d,a+yaw,color);
   const rockColors=[0x88816e,0x928879,0xa49982,0xada58a,0x797861];
   function wall(ax,az,bx,bz,rows){
    const length=Math.hypot(bx-ax,bz-az),n=Math.ceil(length/.49),a=Math.atan2(bx-ax,bz-az);
    for(let r=0;r<rows;r++)for(let j=0;j<n;j++){
     const t=(j+.25+(r%2)*.38)/n;
     if(r>0&&rand()<.14*r)continue;
     // Low stones are set into the soil; the upper course is uneven.
     const y=.09+r*.19+rand()*.035;
     item(masonry,mix(ax,bx,t),mix(az,bz,t),y,.37+rand()*.16,.21+rand()*.07,.30+rand()*.18,a+(rand()-.5)*.24,choice(rockColors));
    }
   }
   if(kind===0){
    // Roofless stone shelter, fallen lintel and a worn, open doorway.
    wall(-2.0,-2.2,2.0,-2.2,4);wall(-2,-2.2,-2,2.1,4);wall(2,-2.2,2,.75,3);
    wall(-2,2.1,-.60,2.1,2);wall(.52,2.1,2,2.1,2);
    for(let j=0;j<13;j++){
     const u=(rand()-.5)*4.8,v=(rand()-.5)*4.8;
     item(masonry,u,v,.063,.17+rand()*.31,.18,.18+rand()*.27,a(),choice(rockColors));
    }
    item(joinery,-.71,1.96,.14,.23,.27,1.2,.73,0x79614b);
    item(joinery,1.68,-1.87,.22,.21,.45,.22,.1,0x746047);
   }else if(kind===1){
    // Grazing fold with an obvious gate, low trough and stacks of cut hay.
    wall(-3.3,-1.35,2.95,-1.35,2);wall(-3.3,-1.35,-3.3,1.35,2);
    wall(-3.3,1.35,-.67,1.35,2);wall(.71,1.35,2.95,1.35,2);
    for(const u of [-.67,.71])item(joinery,u,1.35,.37,.11,.80,.12,0,0x785841);
    for(const v of [-.61,.12])item(joinery,-1.96,v,.38,1.10,.10,.10,.08,0x6c5239);
    item(joinery,-1.96,-.24,.24,1.15,.22,.66,0,0x594632);
    for(const u of [-2.49,-1.43])item(joinery,u,-.24,.15,.13,.32,.61,0,0x7d6250);
    for(const [u,v] of [[1.82,-.51],[2.5,-.4],[2.32,.15]]){
     item(canvas,u,v,.25,.58,.54,.73,.02,0xc0a363);
     item(joinery,u,v,.23,.61,.055,.74,0,0xa1844f);
    }
   }else{
    // A rough bench, picnic table, a small hearth and a fishing creel.
    for(const v of [-.64,.64])for(const u of [-.57,.57])item(joinery,u,v,.20,.10,.43,.10,.15,0x634d38);
    for(const v of [-.64,.64])item(joinery,0,v,.42,1.52,.083,.32,0,0xa4855b);
    for(const v of [-.64,.64]){
     const bx=site.x+v*s,bz=site.z+v*c,g=new THREE.Object3D();
     g.position.set(bx,height(bx,bz),bz);g.rotation.y=yaw+(v>0?Math.PI:0);
     benches.push({g,name:'Holzbank · Picknick am See',w:1.55,d:.44,h:.53,eye:[0,1.19,.01]});
    }
    item(joinery,0,0,.60,1.25,.085,.61,0,0xa58760);
    item(joinery,0,0,.29,.12,.58,.12,0,0x68533e);
    for(let j=0;j<7;j++){
     const t=j*Math.PI*2/7;
     item(masonry,1.8+Math.cos(t)*.32,.45+Math.sin(t)*.32,.09,.19,.19,.21,t,choice(rockColors));
    }
    item(coals,1.8,.45,.029,.53,.068,.51,0,0x49473f);
    item(joinery,-.46,.03,.69,.24,.14,.19,.4,0x8c6947);
    item(canvas,-.38,-.16,.65,.16,.12,.16,0,0x7f5746);
   }
   // Ground-hugging doorstep and worn trail leave a readable approach.
   for(let j=0;j<8;j++){
    const u=.18*Math.sin(j*.55),v=2.15+j*.38;
    for(const side of [-.17,.16])item(masonry,u+side,v,.021,.24,.073,.27,rand()*3,choice(rockColors));
   }
  }
  // Distinct stretches on the north loop: open flower meadows towards
  // Silberalpsee, then irregular pockets of young woodland approaching
  // Hintergrat. Bias these into the folds; don't line them up beside the rail.
  for(const [cx,cz,direction,span,kind] of [
   [-354,-397,.57,28,0],[-287,-445,-1.03,20,0],[-272,-510,.67,33,0],[-349,-554,.82,22,0],
   [-369,-725,2.1,24,1],[-524,-806,1.43,35,1],[-626,-775,-.60,32,1],
   [-682,-783,.61,20,1],[-707,-719,-1.30,29,1],[-721,-604,1.2,25,1],
  ]){
   const sin=Math.sin(direction),cos=Math.cos(direction);
   for(let j=0;j<(mobile?36:78);j++){
    const u=(rand()-.5)*span*2,v=(rand()-.5)*span*.67;
    const x=cx+u*cos-v*sin,z=cz+u*sin+v*cos,y=dry(x,z,1.38);
    if(y===null||y>56||noise(x,z,11)<.34)continue;
    if(kind===1&&j%3===0&&forestField(x,z)>.46){
     props(x,z,.85);continue;
    }
    const h=.23+rand()*.31;
    grass.push([x,y-.025,z,.66,h,.53,a(),choice([0x808d4d,0x899957,0x96a163])]);
    if(j%4!==0){
     const n=.105+rand()*.09,palette=kind===1?[0xeede99,0xecc66c,0xe5d6a5]:[0xad92c2,0xdfa6b0,0xf5e2be];
     rosettes.push([x,y+h*.78,z,n,.125,n,a(),choice(palette)]);
    }
   }
  }
  // Keep the shelter floor and furniture clear of tall procedural props,
  // but leave the low grasses and flowers to grow around the walls.
  const accessible=(x,z)=>!clearings.some(p=>(p.x-x)**2+(p.z-z)**2<13);
  function openClearing(items){
   let i=0;
   for(const item of items)if(accessible(item[0],item[2]))items[i++]=item;
   items.length=i;
  }
  for(const items of [bough,bark,boulder,shrub,erratics,dwarfPine,limestone])openClearing(items);
  const tint=mat(0xffffff),tree=snow.collect(mat(0xffffff),{amount:1,slope:-.11,grain:.36}),
   rock=snow.collect(mat(0xffffff),{slope:.36}),wood=snow.collect(mat(0xffffff),{amount:.75,slope:.44}),box=new THREE.BoxGeometry(),stone=new THREE.IcosahedronGeometry(1,0);
  const visibility=[];
  const place=(geo,mat,items,shadows,cell,reach)=>{
   for(const mesh of chunked(geo,mat,items,shadows,cell)){
    mesh.computeBoundingSphere();
    visibility.push({mesh,center:mesh.boundingSphere.center,reach:(reach+mesh.boundingSphere.radius)**2});
   }
  };
  place(new THREE.ConeGeometry(.54,1,6),tree,bough,true,180,725);
  place(box,tint,bark,true,180,260);
  place(stone,rock,boulder,true,180,390);
  place(new THREE.DodecahedronGeometry(1,0),rock,erratics,true,190,500);
  place(stone,tree,dwarfPine,true,150,310);
  place(new THREE.DodecahedronGeometry(1,0),rock,cairns,true,140,240);
  place(stone,tree,shrub,true,155,190);
  place(box,wood,debris,false,155,120);
  place(stone,rock,stonebanks,false,155,250);
  place(stone,rock,shingle,false,145,143);
  place(new THREE.ConeGeometry(.52,1,5),tint,flower,true,155,155);
  place(new THREE.IcosahedronGeometry(.60,0),tint,bells,true,125,155);
  place(new THREE.DodecahedronGeometry(.64,0),tint,rosettes,true,125,155);
  place(new THREE.DodecahedronGeometry(.95,0),rock,limestone,false,165,280);
  place(box,tint,roots,false,125,125);
  place(stone,rock,masonry,true,180,360);
  place(box,wood,joinery,true,180,245);
  place(box,wood,canvas,true,180,210);
  place(stone,tint,coals,false,180,170);
  const fronds=mat(0xffffff);fronds.side=THREE.DoubleSide;
  const blades=geometry([-.28,0,0,.24,0,0,.02,1,.05, 0,0,-.26,0,0,.24,.14,.82,0]);
  place(blades,fronds,grass,true,155,168);
  place(blades,fronds,sedges,true,145,143);
  const update=camera=>{
   for(const {mesh,center,reach} of visibility)mesh.visible=camera.distanceToSquared(center)<reach;
  };
  update.trees=bough;update.benches=benches;
  return update;

 }
 const api={create,forestField,groveChance,grovePoint,findSite};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnBackcountry=api;
})(globalThis);
