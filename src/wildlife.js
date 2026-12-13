(function(root){
 'use strict';
 function create({THREE,scene,height,waterAt,clear,box,mat,geometry,batch,snow}){
  let seed=50119;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const patches=[[-30,29,44,16],[50,32,28,21],[-30,53,60,21],[-113,2,23,29],[175,-43,32,43],[158,-93,27,25],[28,-178,23,27],[-52,-263,49,32],[-125,-205,24,36],[-361,374,60,30],[-532,529,52,30],[-503,754,53,43],[-236,865,56,30],[189,838,47,36],[381,768,48,29],[660,743,48,37],[772,453,43,32],[689,258,58,27],[410,120,67,26],[-853,-107,43,30],[-729,196,67,35],[-918,380,46,30],[-1017,118,65,56],[-721,454,57,38],[-194,441,55,42],[825,283,48,29]];
  const blades=[],blooms=[],stems=[];
  for(const [cx,cz,rx,rz] of patches)for(let i=0;i<220;i++){
   const a=rand()*Math.PI*2,r=Math.sqrt(rand()),x=cx+Math.cos(a)*rx*r,z=cz+Math.sin(a)*rz*r;
   const y=height(x,z);
   if(waterAt(x,z,y)||!clear(x,z)||Math.abs(y-height(x+1.3,z+1))>.72)continue;
   const reed=rand()>.80, size=.15+rand()*.45+(reed?.22:0);
   blades.push([x,y-.025,z,size*.8,size,size*.8,a,[0x72874d,0x82944e,0x9ca55c,0xa9a965][Math.floor(rand()*4)]]);
   if(rand()>.22)continue;
   const color=[0xe9ca71,0xf1dfbc,0xc3a4ca,0xd18d94][Math.floor(rand()*4)];
   for(let j=0;j<3;j++){
    const dx=(rand()-.5)*.49,dz=(rand()-.5)*.53,h=.22+rand()*.29;
    stems.push([x+dx,y+h*.44,z+dz,.029,h,.029,0,0x74884c]);
    blooms.push([x+dx,y+h,z+dz,.092,.032,.092,a,color]);
   }
  }
  batch(geometry([-.21,0,0, .12,0,0, .21,1,.12, 0,0,-.18, 0,0,.15, -.17,.68,.11, -.02,0,.13,.23,0,.11,.44,.69,.23]),new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),blades,true);
  batch(new THREE.CylinderGeometry(.70,1,1,5),mat(0xffffff),blooms,true);
  batch(new THREE.BoxGeometry(),mat(0xffffff),stems,true);
  // A few hand-placed trail markers and low, dry-stacked walls give the
  // otherwise wild valley a sense of scale.
  const posts=[], caps=[], stones=[];
  for(const [x,z] of [[15,44],[31,37],[50,30],[195,-44],[-52,-256],[-66,-259]]){
   const y=height(x,z);
   if(waterAt(x,z,y)||!clear(x,z))continue;
   posts.push([x,y+.39,z,.11,.78,.11,.10,0x7d6345]);
   caps.push([x,y+.69,z,.39,.15,.082,.10,0xe5ca86]);
  }
  for(const [x0,z0] of [[-50,53],[178,-64],[-71,-249]])for(let i=0;i<13;i++){
   const x=x0+i*.93,z=z0+Math.sin(i*.27)*1.25,y=height(x,z);
   if(waterAt(x,z,y)||!clear(x,z))continue;
   stones.push([x,y+.12,z,.54,.27,.39,rand()*.6,0x9a9580],[x-.2,y+.40,z,.45,.21,.33,rand()*.8,0xb4a58c]);
  }
  batch(new THREE.BoxGeometry(),mat(0xffffff),posts);batch(new THREE.BoxGeometry(),mat(0xffffff),caps);
  batch(new THREE.DodecahedronGeometry(1,0),mat(0xffffff),stones);
  const feather=mat(0x5a554c), soft=mat(0xe4d8bc), wings=new THREE.MeshLambertMaterial({color:0x66625c,side:THREE.DoubleSide});
  const wing=geometry([0,0,.15,0,0,-.26,.51,.025,-.13,0,0,.15,.51,.025,-.13,1.05,.09,-.34]);
  const roosts=[[4,-6],[113,-101],[-61,-257],[273,618],[877,711],[790,470],[-492,798],[-760,323],[-1034,-178],[465,-285],[1098,524],[-370,-475],[-911,40],[-930,-97],[-779,433]];
  const birds=[];
  for(let f=0;f<roosts.length;f++)for(let i=0;i<4;i++){
   const g=new THREE.Group(),w=[];
   box(g,soft,0,0,0,.20,.14,.56,false);box(g,feather,0,.045,.30,.15,.13,.19,false);
   for(const side of [-1,1]){const m=new THREE.Mesh(wing,wings);m.scale.x=side;w.push(m);g.add(m);}
   scene.add(g);birds.push({g,w,f,i});
  }
  const deer=[];
  const hide=mat(0xa67249), underside=mat(0xdac29a), hooves=mat(0x5e4937);
  for(const [cx,cz] of [[-35,46],[60,36],[170,-65],[-60,-253],[-345,342],[-533,565],[-466,784],[155,825],[644,721],[720,470],[-718,291],[-990,-220],[-294,-446],[485,-233],[994,890],[1241,225],[-501,-582],[-1000,90],[-865,170],[-746,438],[630,287],[-305,748]]){
   for(let i=0;i<2;i++){
    const x=cx+i*3,z=cz+i*2,y=height(x,z);
    if(waterAt(x,z,y)||!clear(x,z))continue;
    const g=new THREE.Group(), head=new THREE.Group(),legs=[];
    box(g,hide,0,.65,0,.30,.28,.69);box(g,underside,0,.56,.05,.22,.11,.47);
    head.position.set(0,.71,.24);g.add(head);
    box(head,hide,0,.108,.075,.15,.33,.15).rotation.x=.38;
    box(head,hide,0,.248,.18,.165,.135,.227);
    box(head,underside,0,.212,.27,.12,.08,.105);
    for(const s of [-1,1]){
     box(head,hide,s*.092,.335,.106,.08,.13,.035).rotation.z=-s*.48;
     for(const a of [-1,1]){
      const thigh=new THREE.Group();thigh.position.set(s*.108,.58,a*.24);
      box(thigh,hide,0,-.17,0,.075,.36,.078);
      box(thigh,hooves,0,-.43,0,.046,.23,.053);
      g.add(thigh);legs.push(thigh);
     }
    }
    box(g,underside,0,.695,-.37,.11,.10,.10);
    g.scale.setScalar(.81+i*.17);scene.add(g);deer.push({g,head,legs,x,z,phase:rand()*8});
   }
  }
  const cattle=[],pastures=[],barnRoof=snow.collect(mat(0x745348),{slope:.46});
  const coats=[mat(0xc8ad85),mat(0x9b6947),mat(0x745348)],patch=mat(0xe4d4b8);
  for(const [x0,z0] of [[-36,57],[-356,362],[-230,853],[724,449],[203,827],[548,174],[-856,-113],[-897,391]]){
   const gate=[x0-1.6,z0+1.95],clearPasture=(x,z)=>clear(x,z)&&!waterAt(x,z);
   const corners=[[-1.6,-1.2],[5.3,-1.2],[5.3,5.5],[-1.6,5.5]].map(([x,z])=>[x0+x,z0+z]);
   const enclosure=AlpenbahnEnclosure.build({corners,height,clear:clearPasture,gate:{edge:3,center:(5.5-1.95)/6.7,width:1.04},spacing:1.42});
   if(!enclosure)continue;
   pastures.push({x:gate[0],z:gate[1]});
   AlpenbahnEnclosure.render({THREE,box,parent:scene,postMaterial:hooves,railMaterial:coats[0],enclosure});
   // Open-sided field shelter, trough and hay on the back of the pen.
   const by=height(x0+3.85,z0+4.46),barn=new THREE.Group();
   barn.userData.staticArchitecture=true;barn.position.set(x0+3.82,by,z0+4.39);scene.add(barn);
   box(barn,hooves,0,.60,.39,1.71,1.21,.091);
   for(const side of [-1,1])box(barn,hooves,side*.80,.60,-.34,.09,1.20,.086);
   box(barn,barnRoof,0,1.24,0,1.91,.094,1.07).rotation.x=.12;
   box(barn,coats[0],-.39,.14,.12,.43,.28,.33);
   box(barn,hooves,.40,.119,-.76,.61,.23,.22);
   box(barn,underside,.40,.243,-.76,.51,.015,.142,false);
   for(let i=0;i<4;i++){
    const x=x0+(i%2)*2.8,z=z0+Math.floor(i/2)*3;
    if(!clear(x,z)||waterAt(x,z)||Math.abs(height(x,z)-height(x+1.6,z))>.45)continue;
    const g=new THREE.Group(),head=new THREE.Group(),coat=coats[i%3];
    box(g,coat,0,.69,0,.45,.44,.88);box(g,patch,.218,.76,-.15,.036,.27,.39,false);
    for(const a of [-1,1])for(const b of [-1,1]){
     box(g,coat,a*.147,.31,b*.31,.079,.52,.084);
     box(g,hooves,a*.147,.11,b*.31,.096,.083,.101);
    }
    head.position.set(0,.75,.44);g.add(head);
    box(head,coat,0,.03,.15,.29,.28,.28);
    box(head,patch,0,-.013,.29,.24,.13,.13,false);
    for(const side of [-1,1]){
     box(head,coat,side*.17,.127,.10,.15,.061,.10).rotation.z=side*.18;
     box(head,patch,side*.106,.177,.10,.048,.118,.053).rotation.z=-side*.31;
    }
    box(g,coat,0,.58,-.5,.047,.37,.045).rotation.x=.34;
    g.position.set(x,height(x,z),z);g.rotation.y=i*1.57+x*.13;scene.add(g);cattle.push({g,head,phase:i+x});
   }
  }
  const glint=new THREE.MeshBasicMaterial({color:0xf2e5ad,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending});
  const specks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.075),glint,30);
  const dust=new THREE.Object3D();
  specks.frustumCulled=false;scene.add(specks);
  const flySites=[[-28,49],[35,43],[172,-43],[43,-175],[-48,-259],[-863,-98],[-1009,86],[-784,381],[-309,-420],[-637,-781]];
  const flies=Array.from({length:30},(_,i)=>{
   const [cx,cz]=flySites[i%flySites.length],a=i*2.399963,reach=2+(i*7%12);
   return [cx+Math.sin(a)*reach,cz+Math.cos(a)*reach];
  });
  // A handful of butterflies only near clear-weather meadows. Each pair
  // of wings is instanced, with its own offset and a lazy, asymmetric flight.
  const butterflySites=[[13,39],[-43,49],[173,-79],[-59,-255],[-345,362],[-304,-414],
   [-321,-427],[-582,-809],[-643,-787],[-750,-734],[-905,58],[-778,438],[724,617],[399,124]];
  const butterflies=[];
  for(const [x,z] of butterflySites)for(let i=0;i<5;i++){
   const u=x+(rand()-.5)*8,v=z+(rand()-.5)*6;
   if(waterAt(u,v)||!clear(u,v))continue;
   butterflies.push({u,v,phase:rand()*16,color:[0xe6b965,0xf5dfb9,0xa0a5d5,0xd18d74][i%4]});
  }
  const butterflyGeo=geometry([0,0,.03,.13,0,.05,.22,0,-.045,
   0,0,.03,.22,0,-.045,.14,0,-.115, 0,0,.03,.14,0,-.115,0,0,-.115]);
  const butterflyMesh=new THREE.InstancedMesh(butterflyGeo,new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),butterflies.length*2);
  butterflyMesh.count=0;butterflyMesh.frustumCulled=false;
  butterflyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(butterflyMesh);
  const butterflyColor=new THREE.Color(),flutter=new THREE.Object3D(),hinge=new THREE.Object3D();flutter.add(hinge);
  function flutterAt(time,focus,air,night){
   let count=0;
   if(!night&&(air?.rain??0)+(air?.snow??0)<.24&&(air?.fog??0)<.5)
    for(const {u,v,phase,color} of butterflies){
     if((u-focus.x)**2+(v-focus.z)**2>70**2)continue;
     const a=time*.70+phase,b=time*.96+phase*1.7;
     const x=u+Math.sin(a)*1.12+Math.sin(b)*.36,z=v+Math.cos(b)*.87;
     if(!clear(x,z)||waterAt(x,z))continue;
     flutter.position.set(x,height(x,z)+.49+.30*Math.sin(time*1.32+phase),z);
     flutter.rotation.set(.16*Math.sin(a),Math.atan2(.78*Math.cos(a)+.35*Math.cos(b),-.84*Math.sin(b)),.21*Math.sin(b));
     butterflyColor.setHex(color);
     for(const side of [-1,1]){
      hinge.rotation.z=side*(.35+Math.sin(time*18.6+phase)*1.0);
      // Negative determinant is not supported by InstancedMesh. Rotate the
      // left wing about its length and keep both wing scales positive.
      hinge.rotation.z+=(side<0?Math.PI:0);
      flutter.updateMatrixWorld(true);
      butterflyMesh.setMatrixAt(count,hinge.matrixWorld);butterflyMesh.setColorAt(count++,butterflyColor);
     }
    }
   butterflyMesh.count=count;
   if(count){butterflyMesh.instanceMatrix.needsUpdate=true;butterflyMesh.instanceColor.needsUpdate=true;}
  }
  const update=(time,night,focus,air)=>{
   flutterAt(time,focus,air,night);
   for(const {g,w,f,i} of birds){
    const c=roosts[f], a=time*(.136+f*.018)+f*2.7+i*.135;
    const x=c[0]+Math.cos(a)*(27+i*1.6),z=c[1]+Math.sin(a)*(16+i*.9);
    g.visible=!night&&Math.hypot(x-focus.x,z-focus.z)<330; if(!g.visible)continue;
    g.position.set(x,Math.max(9+f*3,height(x,z)+8)+Math.sin(a*2+i)*1.9,z);
    g.rotation.y=Math.atan2(-Math.sin(a)*(27+i*1.6),Math.cos(a)*(16+i*.9));
    const flap=Math.sin(time*7.1+i*.82)*(.40+.23*Math.sin(time*.66+i));
    w[0].rotation.z=-flap;w[1].rotation.z=flap;
   }
   for(const {g,head,legs,x,z,phase} of deer){
    g.visible=Math.hypot(x-focus.x,z-focus.z)<155;if(!g.visible)continue;
    const a=time*.25+phase, px=x+Math.sin(a)*1.75,pz=z+Math.cos(a*.71)*1.25;
    const walk=clear(px,pz)&&!waterAt(px,pz);
    g.position.set(walk?px:x,height(walk?px:x,walk?pz:z),walk?pz:z);
    g.rotation.y=Math.atan2(Math.cos(a)*1.75,-Math.sin(a*.71)*.88);
    head.rotation.x=(.5+.5*Math.sin(time*.59+phase))*.66;
    for(const [i,l] of legs.entries())l.rotation.x=Math.sin(time*3+phase+i*Math.PI*.72)*.11;
   }
   for(const {g,head,phase} of cattle){
    g.visible=g.position.distanceToSquared(focus)<175**2;
    if(g.visible)head.rotation.x=.25+.42*Math.sin(time*.49+phase);
   }
   specks.visible=night;
   if(night){
    for(let i=0;i<30;i++){
     const [cx,cz]=flies[i];
     const x=cx+Math.sin(time*.32+i)*1.2,z=cz+Math.cos(time*.51+i)*1.2;
     const h=height(x,z);
     dust.position.set(x,h+.52+.64*(1+Math.sin(time*.51+i)),z);
     dust.scale.setScalar(waterAt(x,z,h)?0:.20+.8*Math.pow(.5+.5*Math.sin(time*.82+i*1.3),3));
     dust.updateMatrix();specks.setMatrixAt(i,dust.matrix);
    }
    specks.instanceMatrix.needsUpdate=true;
   }
  };
  update.pastures=pastures;update.birds=birds.map(o=>o.g);update.cattle=cattle.map(o=>o.g);return update;
 }
 root.AlpenbahnWildlife={create};
})(globalThis);
