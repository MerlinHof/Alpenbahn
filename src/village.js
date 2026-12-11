(function(root){
 'use strict';
 function create({THREE,scene,height,terrain,lakes,dtrack,platformSite,stops,length,loc,mat,box,geometry,batch,snow,registerHouse,registerGlare}){
  const cream=mat(0xcdb795),cedar=mat(0x886047),dark=mat(0x634638),trim=mat(0xe4c895);
  const tiles=[mat(0x985442),mat(0x6d6453),mat(0x8e6e4c)], foundation=mat(0x948975), lampShade=mat(0xe4c893), shutter=mat(0x637656);
  const homes=[
   [-13,43,.22,.85],[26,47,-.25,1.10],[49,45,.34,.81],[52,50,.29,.69],
   [155,-78,0,.92],[178,-37,-.31,1.08],[184,-29,.45,.82],[172,-30,.30,.67],
   [-60,-253,-.35,1.02],[-51,-255,-.29,.75],[-71,-245,.70,.78],[-122,-202,.28,.84]
  ];
  const chimneys=[],houses=[],outside=[];
  const lightPool=Array.from({length:3},()=>{
   const lamp=new THREE.SpotLight(0xffcf91,0,10,.64,.65,2);scene.add(lamp,lamp.target);return lamp;
  });
  const lampMetal=mat(0x46534c),lampGlass=mat(0xf4daad);
  const settlements=[
   ['Tannenried',-373,375,-.56],['Waldhöhe',-476,792,.44],
   ['Seewind',769,463,.1],['Birkenau',102,235,.78],
   ['Hinterwald',-566,581,-.2],['Möwenbucht',745,655,1.1],
   ['Wiesenrain',242,815,.16],['Falkensteg',-898,377,.83],['Spiegelsee',-974,83,.92],['Sennboden',-723,395,-.31],['Steinbach',603,204,.78]
  ];
  for(const [name,x,z,r] of settlements.filter(s=>!stops.some(st=>st.name===s[0])))for(let i=0;i<8;i++){
   const a=(i*.123+i*.618)%1*6.28318,d=10+i*3.67;
   homes.push([x+d*Math.cos(a+r),z+d*Math.sin(a+r),r+(i%3)*.51,.85+(i%5)*.11,name]);
  }
  for(const st of stops){
   for(let row=0;row<3;row++)for(const along of [-29,-15,2,16]){
    const u=(st.at+along+row*3.8)/length;
    const p=loc(u,st.side*(st.width+11+row*8)),q=loc(u,st.side*(st.width+4));
    homes.push([p.x,p.z,Math.atan2(q.x-p.x,q.z-p.z),.9+row*.085,st.name]);
   }
  }
  const solidGeo=new THREE.IcosahedronGeometry(1,0);
  const canPlace=(x,z)=>dtrack(x,z)>6&&!platformSite(x,z)&&!terrain.waterAt(x,z,height(x,z));
  function fitRoom(g,{w,d,h,siding,roof,centers=[-d*.26,d*.26],planters=false,kind=0}){
   // Build walls around the apertures instead of decorating a solid block.
   const wallX=w/2-.055, bottom=.875,top=1.365,half=.25;
   for(const direction of [-1,1]){
    const x=direction*wallX;
    box(g,siding,x,bottom/2,0,.11,bottom,d);
    box(g,siding,x,(top+h)/2,0,.11,h-top,d);
    let cursor=-d/2;
    for(const z of centers){
     box(g,siding,x,(bottom+top)/2,(cursor+z-half)/2,.11,top-bottom,z-half-cursor);
     cursor=z+half;
    }
    box(g,siding,x,(bottom+top)/2,(cursor+d/2)/2,.11,top-bottom,d/2-cursor);
    if(direction<0)box(g,siding,0,h/2,-(d/2-.05),w-.2,h,.10);
   else{
    const doorWidth=.75,doorTop=1.56,wallZ=d/2-.052;
    for(const side of [-1,1])box(g,siding,side*(w+doorWidth-.2)/4,h/2,wallZ,(w-doorWidth-.2)/2,h,.104);
    box(g,siding,0,(doorTop+h)/2,wallZ,doorWidth,h-doorTop,.104);
    box(g,cedar,0,.81,wallZ,.681,1.365,.082);
    for(const side of [-1,1]){
     box(g,dark,side*.351,.84,wallZ,.055,1.44,.15);
     const face=wallZ+side*.046;
     for(const p of [-.21,-.064,.081,.226])box(g,dark,p,.82,face,.012,1.29,.014,false);
     box(g,trim,.222,.88,wallZ+side*.067,.071,.047,.034,false);
    }
    box(g,dark,0,1.541,wallZ,.759,.078,.152);
    box(g,foundation,0,.11,wallZ+.032,.765,.11,.214);
   }
   }
   box(g,dark,0,.14,0,w-.21,.10,d-.21);
   box(g,cedar,0,h-.055,0,w-.18,.065,d-.18);
   box(g,cedar,0,.66,.23,.69,.08,1.12);
   for(const x of [-.235,.235])for(const z of [-.17,.63])box(g,dark,x,.41,z,.068,.42,.074);
   box(g,dark,0,.36,-.59,.77,.34,.29);
   box(g,trim,0,.50,.23,.72,.03,1.15);
   const fabric=kind===2?shutter:trim;
   if(kind===1){
    box(g,dark,-w*.31,.47,-d*.29,.49,.59,.79);
    box(g,shutter,-w*.31,.78,-d*.29,.45,.071,.73);
   }else if(kind===2){
    box(g,cedar,w*.26,.27,-d*.21,.65,.24,.89);
    box(g,fabric,w*.26,.414,-d*.21,.61,.087,.87);
   }else{
    box(g,cedar,w*.29,.56,-d*.29,.33,.84,.83);
    for(const dy of [.31,.59,.89])box(g,trim,w*.24,dy,-d*.29,.34,.042,.82);
   }
   for(const [x,z] of [[-.17,.13],[.16,.33]])box(g,fabric,x,.72,z,.10,.079,.095);
   box(g,tiles[0],0,.201,.72,w*.46,.018,d*.31);
   for(let j=0;j<7;j++)box(g,trim,(j-3)*w*.059,.216,.73,w*.012,.006,d*.289,false);
   const stoveX=-w*.32,stoveZ=d*.31;
   box(g,lampMetal,stoveX,.47,stoveZ,.40,.48,.41);
   box(g,dark,stoveX,.47,stoveZ-.21,.27,.25,.041);
   box(g,trim,stoveX+.077,.52,stoveZ-.24,.074,.034,.027);
   box(g,lampMetal,stoveX,.716,stoveZ,.45,.041,.44);
   box(g,lampMetal,stoveX,1.20,stoveZ+.081,.121,.94,.13);
   box(g,shutter,-.13,.77,.36,.19,.014,.14,false);
   box(g,cream,-.13,.782,.36,.174,.012,.124,false);
   box(g,trim,-.02,1.31,-d*.437,.38,.31,.053);
   box(g,shutter,-.02,1.31,-d*.421,.32,.25,.033,false);
   box(g,cream,.019,1.34,-d*.400,.23,.112,.012,false);
   for(const side of [-1,1])box(g,dark,side*.42,.695,.63,.24,.062,.28);
   const lampY=h-.26;
   box(g,dark,0,lampY+.12,0,.038,.15,.037);
   box(g,lampShade,0,lampY,0,.195,.133,.188,false);
   registerHouse(g,{w,d,lampY,centers,bottom,top,half});
   registerGlare?.(g,[0,lampY-.069,0],null,0xffc88e,'house');
   const roofDX=w*.55,pitch=kind===2?.29:kind===1?.59:.45;
   for(const e of [-1,1]){
    const panel=box(g,roof,e*roofDX*.51,h+roofDX*.51*Math.tan(pitch),0,roofDX*1.18,.12,d+.42);panel.rotation.z=-e*pitch;
    for(const z of centers){
     for(const dy of [-.25,.25])box(g,dark,e*(w/2+.018),1.12+dy,z,.079,.049,.59);
     for(const dz of [-.257,.257])box(g,dark,e*(w/2+.018),1.12,z+dz,.079,.53,.048);
     for(const delta of [-.35,.35])box(g,shutter,e*(w/2+.049),1.10,z+delta,.075,.56,.14);
     box(g,trim,e*(w/2+.089),1.09,z,.015,.48,.024,false);
     if(planters){
      box(g,cedar,e*(w/2+.10),.79,z,.17,.13,.60);
      for(const delta of [-.17,.03,.19])box(g,tiles[0],e*(w/2+.135),.881,z+delta,.073,.095,.082,false);
     }
    }
   }
   for(const side of [-1,1]){
    const face=new THREE.Mesh(geometry([-w/2,h,side*d/2,w/2,h,side*d/2,0,h+roofDX*1.04*Math.tan(pitch),side*d/2]),roof);
    face.material.side=THREE.DoubleSide;face.castShadow=true;g.add(face);
   }
  }
  const snowyTiles=tiles.map(material=>snow.collect(mat(material.color.clone()),{slope:.49}));
  const paths=[],stacks=[];
  for(const [i,[x,z,r,s,town]] of homes.entries()){
   if(!canPlace(x,z))continue;
   const y=height(x,z);
   if(Math.abs(y-height(x+1.5,z))>.84||Math.abs(y-height(x,z+1.5))>.84)continue;
   const g=new THREE.Group();
   g.userData.staticArchitecture=true;
   g.position.set(x,y+.17,z);g.rotation.y=r;g.scale.setScalar(s);scene.add(g);
   const kind=i%3,plaster=kind!==2,roof=snowyTiles[i%tiles.length],w=kind===1?3.25:kind===2?2.76:2.95,d=kind===1?4.12:kind===2?3.12:3.65,h=kind===1?2.25:kind===2?2.01:2.16;
   box(g,foundation,0,-.32,0,w+.12,.83,d+.12);
   const siding=plaster?cream:cedar;
   fitRoom(g,{w,d,h,siding,roof,planters:plaster,kind});
   houses.push({g,w,d,h,kind,town,name:town?['Bauernhaus','Forsthaus','Fischerhütte'][kind]+' · '+town:['Bauernhaus','Forsthaus','Almhütte'][kind]});
   // Towns mix path posts, wall lanterns and dark porches.
   if(i%4!==2){
    const tall=Boolean(town)&&i%4===0,lx=tall?-w*.64:-w*.29,lz=d/2+(tall?1.26:.13),ly=tall?2.61:1.62;
    if(tall)box(g,lampMetal,lx,ly*.5,lz,.082,ly,.082);
    else box(g,lampMetal,lx,ly+.07,lz-.078,.045,.045,.225);
    box(g,lampMetal,lx,ly+.12,lz,.224,.068,.207);
    box(g,lampGlass,lx,ly,lz,.125,.178,.117,false);
    registerGlare?.(g,[lx,ly-.055,lz+.061],null,0xffce8b,'lantern');
    box(g,lampMetal,lx,ly-.102,lz,.143,.032,.136);
    outside.push({from:g.localToWorld(new THREE.Vector3(lx,ly-.13,lz)),aim:g.localToWorld(new THREE.Vector3(lx,.08,lz+.92)),power:tall?19:8});
   }

   box(g,foundation,0,.04,d/2+.20,.71,.22,.37);
   const chimneyX=w*.26,chimneyZ=-d*.19;
   box(g,dark,chimneyX,h+.42,chimneyZ,.28,.82,.29);
   box(g,foundation,chimneyX,h+.83,chimneyZ,.34,.13,.35);
   if(i%3===0)chimneys.push({x:x+s*(chimneyX*Math.cos(r)+chimneyZ*Math.sin(r)),z:z+s*(-chimneyX*Math.sin(r)+chimneyZ*Math.cos(r)),y:y+s*(h+.90)});
   for(let j=0;j<4;j++){
    const bend=Math.sin(j*.29)*.32,t=(d/2+.47+j*.40)*s;
    const px=x+Math.cos(r)*bend+Math.sin(r)*t,pz=z-Math.sin(r)*bend+Math.cos(r)*t;
    if(!canPlace(px,pz))continue;
    for(const shift of [-.24,0,.24]){
     const tx=px+Math.cos(r)*shift,tz=pz-Math.sin(r)*shift;
     paths.push([tx,height(tx,tz)+.031,tz,.21,.076,.31,r+j*.27,j%2?0xa9a188:0xb8ab8e]);
    }
   }
   // Yard objects sit on the actual terrain. Styled clusters vary with
   // house type: food gardens, wood piles, repair bench, or a wash line.
   const yard=(type,a,b,h,w,sy,d,color,yaw=0)=>{
    const px=x+Math.cos(r)*a*s+Math.sin(r)*b*s,pz=z-Math.sin(r)*a*s+Math.cos(r)*b*s;
    if(!canPlace(px,pz))return;
    type.push([px,height(px,pz)+h*s,pz,w*s,sy*s,d*s,r+yaw,color]);
   };
   const yardSide=i%2?1:-1;
   if(kind===0){
    // Fence the kitchen garden, not a random side of the house. The
    // opening faces the front path; never leave partial fences on slopes.
    const fromLocal=(ax,az)=>[x+Math.cos(r)*ax*s+Math.sin(r)*az*s,z-Math.sin(r)*ax*s+Math.cos(r)*az*s];
    const c=yardSide*(w*.5+1.55);
    const corners=[[c-.53,-.25],[c+.53,-.25],[c+.53,2.50],[c-.53,2.50]].map(([a,b])=>fromLocal(a,b));
    const enclosure=AlpenbahnEnclosure.build({corners,height,clear:canPlace,gate:{edge:2,center:.5,width:.57},spacing:.80,postHeight:.49,railHeights:[.16,.33]});
    AlpenbahnEnclosure.render({THREE,box,parent:scene,postMaterial:dark,railMaterial:cedar,enclosure});
   }
   for(let row=0;row<3;row++)for(let log=0;log<5-row;log++){
    const lx=-w*.63+(log-.5*(4-row))*.16,lz=-d*.53-.46,y=.09+row*.14;
    yard(stacks,lx,lz,y,.143,.146,.54,0x795b43);
    for(const edge of [-1,1])yard(stacks,lx,lz+edge*.268,y,.128,.131,.02,0xc3a17a);
   }
   for(const n of [0,1,2]){
    const bx=yardSide*(w*.5+1.55),bz=.37+n*.72;
    if(kind===0){
     yard(stacks,bx,bz,.088,.54,.16,.56,0x785946);
     for(const a of [-.12,.12])for(const b of [-.13,.13])yard(stacks,bx+a,bz+b,.19,.106,.133,.114,n===2?0xa9a44f:0x68804c);
    }else if(kind===1){
     yard(stacks,bx,bz,.21,.38,.42,.40,n===2?0x656b63:0x9a7850);
     yard(stacks,bx,bz,.428,.404,.051,.421,0x65523b);
    }else{
     yard(stacks,bx,bz,.075,.36,.14,.48,0xb2946d);
     yard(stacks,bx-.08,bz+.03,.17,.14,.08,.28,0x677956);
    }
   }
   if(i%3===0){
    const zz=d*.5+2.6;
    for(const a of [-1.25,1.23])yard(stacks,a,zz,.62,.068,1.24,.068,0x876b4d);
    yard(stacks,0,zz,1.19,2.52,.019,.019,0x998365);
    for(const [a,c] of [[-.71,0xe9dbc0],[.02,0xb16858],[.72,0x829397]])yard(stacks,a,zz,.985,.41,.42,.026,c);
   }
  }
  // At each lowland lake find a gentle shoreline with wet land ahead and
  // a clear walk back from it, then lay the jetty across the actual waterline.
  for(const [li,l] of lakes.slice(0,2).entries()){
   const candidates=[];
   for(let j=0;j<52;j++){
    const a=2*Math.PI*j/52,dx=Math.cos(a),dz=Math.sin(a);
    for(let k=9;k<27;k++){
     const x=l.x+dx*l.rx*k/22,z=l.z+dz*l.rz*k/22;
     const y=height(x,z);
     if(terrain.waterAt(x,z,y)||!canPlace(x,z)||Math.abs(y-l.y)>.68)continue;
     if(terrain.waterAt(x-dx*2.35,z-dz*2.35)!==l)continue;
     candidates.push({x,z,dx,dz,score:Math.abs(y-l.y)+.27*Math.abs(dx)+(dz<0?1:0)});
    }
   }
   candidates.sort((a,b)=>a.score-b.score);
   if(!candidates.length)continue;
   const {x,z,dx,dz}=candidates[0], pier=new THREE.Group();
   pier.userData.staticArchitecture=true;
   pier.position.set(x,l.y+.20,z);pier.rotation.y=Math.atan2(-dx,-dz);scene.add(pier);
   for(let i=0;i<11;i++)box(pier,i%3===0?dark:cedar,0,.025,i*.33,1.26,.105,.315);
   for(const side of [-1,1])for(const d of [.29,1.8,3.35]){
    box(pier,dark,side*.54,-.27,d,.11,.73,.11);
    if(d>2)box(pier,trim,side*.53,.17,d,.11,.24,.11);
   }
   box(pier,dark,0,.11,3.56,1.21,.085,.10);
   if(li===1){
    const rowboat=box(pier,tiles[0],1.13,-.126,2.52,.46,.17,1.12,false);
    rowboat.rotation.y=.17;
    box(pier,trim,1.12,-.03,2.50,.39,.042,.65,false);
   }
  }
  batch(new THREE.BoxGeometry(),snow.collect(mat(0xffffff),{slope:.42}),stacks);
  batch(solidGeo,snow.collect(mat(0xffffff),{amount:.64,slope:.45}),paths,false);
  const ducks=[],body=mat(0x9c8d70),wing=mat(0x777566),white=mat(0xdfd5b9),green=mat(0x537360),beak=mat(0xd3a354),ring=mat(0xf0e0b0),eye=mat(0x28362a);
  const duckGeo=new THREE.IcosahedronGeometry(1,1);
  function ellipsoid(g,material,x,y,z,w,h,d){
   const part=new THREE.Mesh(duckGeo,material);part.scale.set(w,h,d);part.position.set(x,y,z);g.add(part);
  }
  for(const [li,l] of lakes.filter(l=>!l.sea).entries()){
   for(let j=0;j<(li===1?6:4);j++){
    const g=new THREE.Group();scene.add(g);
    const duckling=j>1, hen=j===1;
    g.scale.setScalar(duckling?.60+j*.031:1.14);
    ellipsoid(g,hen||duckling?body:white,0,.175,0,.235,.173,.40);
    ellipsoid(g,wing,0,.212,-.169,.234,.100,.275);
    ellipsoid(g,hen||duckling?body:green,0,.353,.229,.121,.133,.137);
    ellipsoid(g,ring,0,.28,.222,.102,.040,.104);
    box(g,beak,0,.32,.363,.107,.041,.134,false);
    for(const x of [-.096,.096])ellipsoid(g,eye,x,.378,.281,.029,.028,.021);
    const wakeMat=new THREE.MeshBasicMaterial({color:0x9fcbbe,transparent:true,opacity:.43,depthWrite:false,side:THREE.DoubleSide});
    const wake=new THREE.Mesh(geometry([-.06,0,.07,-.32,0,-.67,-.37,0,-.64,.06,0,.07,.37,0,-.64,.32,0,-.67]),wakeMat);
    scene.add(wake);
    ducks.push({g,l,j,li,wake});
   }
  }
  const smokeMat=new THREE.MeshBasicMaterial({color:0xcdc6b6,transparent:true,opacity:.24,depthWrite:false});
  const smoke=new THREE.InstancedMesh(solidGeo,smokeMat,chimneys.length*5);
  smoke.frustumCulled=false;scene.add(smoke);
  const puff=new THREE.Object3D();
  let night=-1;
  return {fitRoom,houses,update(time,power,focus){
   if(power>0&&focus){
    outside.sort((a,b)=>a.from.distanceToSquared(focus)-b.from.distanceToSquared(focus));
    for(let i=0;i<lightPool.length;i++){
     const lamp=lightPool[i],source=outside[i];
     if(source&&source.from.distanceToSquared(focus)<115**2){lamp.position.copy(source.from);lamp.target.position.copy(source.aim);lamp.intensity=source.power*power;}
     else lamp.intensity=0;
    }
   }else for(const lamp of lightPool)lamp.intensity=0;
   if(power!==night){
    lampShade.emissive.setHex(0xffbf73);lampShade.emissiveIntensity=power*1.65;
    lampGlass.emissive.setHex(0xffbc73);lampGlass.emissiveIntensity=power*1.25;night=power;
   }
   for(const {g,l,j,li,wake} of ducks){
    const rate=(.077-li*.009)*(1+(j%3-1)*.19),phase=li*1.6-j*.13;
    const a=time*rate+phase,rx=l.rx*(li===1?.36:.48)+j*.17,rz=l.rz*.31+j*.19;
    const weave=.54+j*.16,b=time*(.31+j*.043)+j*2.7;
    const dx=Math.cos(a)*rx+Math.sin(b)*weave,dz=Math.sin(a)*rz+Math.cos(b)*weave;
    const x=l.x+dx,z=l.z+dz-((li===1)?6:0);
    const wet=terrain.waterAt(x,z,terrain.height(x,z));
    g.visible=wake.visible=wet===l;
    g.position.set(x,l.y+.012+Math.sin(time*2.7+j)*.024,z);
    g.rotation.y=Math.atan2(-Math.sin(a)*rx*rate+Math.cos(b)*weave*(.31+j*.043),Math.cos(a)*rz*rate-Math.sin(b)*weave*(.31+j*.043));
    g.rotation.z=Math.sin(time*2.1+j)*.045;
    wake.position.set(x,l.y+.022,z);wake.rotation.y=g.rotation.y;wake.scale.setScalar(j>1?.62:1.08);
   }
   for(const [j,c] of chimneys.entries())for(let i=0;i<5;i++){
    const f=(time*.24+i*.2+j*.37)%1;
    puff.position.set(c.x+f*f*1.21,c.y+f*2.63,c.z+f*.42);
    puff.scale.setScalar((.104+.25*f)*Math.sin(f*Math.PI));puff.updateMatrix();smoke.setMatrixAt(j*5+i,puff.matrix);
   }
   smoke.instanceMatrix.needsUpdate=true;
  }};
 }
 root.AlpenbahnVillage={create};
})(globalThis);
