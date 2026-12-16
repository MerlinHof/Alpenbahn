(function(root){
 'use strict';
 const buildings=[
  {name:'Bauernhaus',skin:'clapboard',w:3.72,d:4.54,h:2.41,pitch:.42,roof:0},
  {name:'Forsthaus',skin:'planks',w:3.29,d:4.05,h:2.28,pitch:.60,roof:1},
  {name:'Almhütte',skin:'logs',w:2.72,d:3.14,h:1.98,pitch:.44,roof:2},
  {name:'Chalet',skin:'timber',w:3.76,d:4.26,h:2.53,pitch:.37,roof:0},
  {name:'Sennhütte',skin:'planks',w:2.58,d:2.90,h:1.94,pitch:.53,roof:1},
  {name:'Seehaus',skin:'logs',w:3.15,d:3.98,h:2.25,pitch:.34,roof:2}
 ];
 function create({THREE,scene,height,terrain,lakes,dtrack,platformSite,stops,length,loc,mat,box,geometry,batch,snow,registerHouse,registerGlare}){
  const cream=mat(0xcdb795),cedar=mat(0x886047),dark=mat(0x634638),trim=mat(0xe4c895);
  const tiles=[mat(0x985442),mat(0x6d6453),mat(0x8e6e4c)], foundation=mat(0x948975), lampShade=mat(0xe4c893), shutter=mat(0x637656);
  const aging=[mat(0x986b4e),mat(0xa77b57),mat(0x856047),mat(0x795742)];
  const endGrain=mat(0xb08a62), mortar=mat(0x756d5d);
  const homes=[
   [-13,43,.22,.85],[26,47,-.25,1.10],[49,45,.34,.81],[52,50,.29,.69],
   [155,-78,0,.92],[178,-37,-.31,1.08],[184,-29,.45,.82],[172,-30,.30,.67],
   [-60,-253,-.35,1.02],[-51,-255,-.29,.75],[-71,-245,.70,.78],[-122,-202,.28,.84]
  ];
  const chimneys=[],houses=[],benches=[],outside=[];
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
  const loopNames=new Set(['Silberalpsee','Hintergrat','Uferweid','Gratwies','Lärchensee']);
  const hamlets={
   Uferweid:[[-23,13,.83],[-12,23,.82],[4,12,1.0],[15,26,.76],[28,19,.89]],
   Gratwies:[[-28,13,1.10],[-18,23,.86],[-8,14,.91],[4,27,.87],[13,17,1.04],[24,28,.78],[34,19,.91]],
   Lärchensee:[[-36,15,.88],[-19,11,1.01],[-5,14,.80],[5,18,.90],[18,11,.77]]
  };
  // A second lane or a small outlying farm, rather than a uniform ring.
  const secondLanes={
   Uferweid:[[-36,33,.88],[-19,38,.78],[8,37,.82],[25,32,1.05],[39,18,.76]],
   Gratwies:[[-36,39,1.1],[-20,38,.92],[0,44,.99],[19,41,1.14],[40,31,.86]],
   Lärchensee:[[-27,29,.92],[-8,33,.78],[9,27,.91],[34,21,.75],[44,14,.91]],
   Tannenried:[[-31,39,1.22],[-13,36,.94],[9,41,1.13],[27,33,1.20]],
   Hintergrat:[[-39,29,.82],[-15,33,.79],[18,33,.90],[32,20,.81]]
  };
  // These towns have grown around a second street. The high stations
  // intentionally keep their smaller hamlets and isolated farmsteads.
  const townExpansion={
   Tannenried:[[-52,22,1.05],[-46,36,1.12],[-37,53,.94],[-26,59,1.13],[-10,52,1.04],[7,62,.91],[18,51,1.18],[31,51,1.09],[47,32,.98],[49,47,1.15]],
   Uferweid:[[-49,24,.93],[-48,38,.85],[-40,47,1.07],[-26,54,1.05],[-12,51,.88],[4,53,1.17],[18,48,.94],[35,43,.87],[47,30,1.13],[49,46,.97]],
   Waldhöhe:[[-43,21,1.07],[-35,39,.94],[-24,45,1.02],[-10,42,1.14],[6,45,.96],[19,49,1.08],[30,35,1.12],[43,24,1.16],[35,51,.94]]
  };
  lampShade.userData.lit=lampGlass.userData.lit=true;
  const extraHomes=[],expansionHomes=[];
  for(const st of stops){
   for(const [plots,destination] of [[secondLanes[st.name],extraHomes],[townExpansion[st.name],expansionHomes]]){
    for(const [along,across,scale] of plots??[]){
     const u=(st.at+along)/length,p=loc(u,st.side*(st.width+across));
     const q=loc((st.at+along*.72-3)/length,st.side*(st.width+9));
     destination.push([p.x,p.z,Math.atan2(q.x-p.x,q.z-p.z),scale,st.name]);
    }
   }
   if(loopNames.has(st.name)){
    // A compact group of buildings on either side of the approach path.
    // These are candidates, not fixed foundations: the footprint survey below
    // discards wet, steep, or overlapping plots.
    for(const [along,across,scale] of hamlets[st.name]??[[-45,17,.94],[-29,11,.99],[-21,20,.82],[-12,14,1.08],[-5,24,.87],[3,12,.94],[10,21,1.04],[24,18,.84],[-24,32,.89],[11,35,.90]]){
     const u=(st.at+along)/length;
     const p=loc(u,st.side*(st.width+across)),q=loc((st.at+along*.7-3)/length,st.side*(st.width+6));
     homes.push([p.x,p.z,Math.atan2(q.x-p.x,q.z-p.z),scale,st.name]);
    }
    continue;
   }
   for(let row=0;row<3;row++)for(const along of [-29,-15,2,16]){
    const u=(st.at+along+row*3.8)/length;
    const p=loc(u,st.side*(st.width+11+row*8)),q=loc(u,st.side*(st.width+4));
    homes.push([p.x,p.z,Math.atan2(q.x-p.x,q.z-p.z),.9+row*.085,st.name]);
   }
  }
  homes.push(...extraHomes,...expansionHomes);
  const solidGeo=new THREE.IcosahedronGeometry(1,0);
  const canPlace=(x,z)=>dtrack(x,z)>6&&!platformSite(x,z)&&!terrain.waterAt(x,z,height(x,z));
  const gable=geometry([-.5,0,0,.5,0,0,0,1,0]);
  gable.userData.repeat=true;
  function fitRoom(g,{w,d,h,siding,roof,centers=[-d*.26,d*.26],planters=false,kind=0,style=null}){
   // Keep the solid envelope available after the drawing meshes are batched.
   const envelopeStart=g.children.length;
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
   const envelope=g.children.slice(envelopeStart);
   g.userData.haloEnvelope=envelope;
   const detailStart=g.children.length;
   if(style){
    // Fit siding around each opening, rather than drawing over the glass.
    const clad=(side,a,b,lo,hi,front=false)=>{
     const width=b-a;
     if(width<.055||hi-lo<.08)return;
     const at=(lane,y,cross,band,rows,thickness,color,cast=false)=>front?
      box(g,color,lane,y,side*cross,band,rows,thickness,cast):
      box(g,color,side*cross,y,lane,thickness,rows,band,cast);
     const face=(front?d:w)*.5;
     const boards=style.skin==='planks'||style.skin==='timber';
     const span=boards?width:hi-lo;
     const n=Math.max(1,Math.ceil(span/(boards ? .19 : style.skin==='logs' ? .136 : .125)));
     const unit=span/n,round=style.skin==='logs';
     for(let k=0;k<n;k++){
      const lane=boards?a+(k+.5)*unit:(a+b)/2;
      const y=boards?(lo+hi)/2:lo+(k+.5)*unit;
      const color=aging[(k*7+Math.round(a*13)+91)%aging.length];
      at(lane,y,face+.012,boards?unit-.014:width,boards?hi-lo:unit-(round ? .006 : .014),round?.075:.048,color);
      if(round){
       const rim=at(lane,y,face+.049,width,.043,.061,color);
       if(front)rim.rotation.x=.25;else rim.rotation.z=.25;
      }
     }
    };
    for(const side of [-1,1]){
     clad(side,-d/2,d/2,.045,bottom);clad(side,-d/2,d/2,top,h-.05);
     let from=-d/2;
     for(const z of centers){clad(side,from,z-half,bottom,top);from=z+half;}
     clad(side,from,d/2,bottom,top);
     clad(-1,-w/2+.065,w/2-.065,.045,h-.03,true);
     clad(1,-w/2+.065,-.401,.045,h-.03,true);
     clad(1,.401,w/2-.065,.045,h-.03,true);
     clad(1,-.401,.401,1.574,h-.03,true);
     for(const z of [-d/2+.075,d/2-.075]){
      if(style.skin==='logs'){
       for(let row=0;row<Math.floor(h/.155);row++){
        const y=.12+row*.155,stop=Math.sign(z);
        if(row%2){
         box(g,aging[row%4],side*(w/2+.041),y,z+stop*.043,.16,.104,.121);
         box(g,endGrain,side*(w/2+.126),y,z+stop*.043,.015,.082,.081,false);
        }else{
         box(g,aging[row%4],side*(w/2-.051),y,z+stop*.117,.123,.104,.18);
         box(g,endGrain,side*(w/2-.051),y,z+stop*.213,.08,.079,.014,false);
        }
       }
      }else box(g,dark,side*(w/2+.022),h*.5,z,.111,h+.04,.121);
     }
    }
    if(style.skin==='timber'){
     for(const side of [-1,1]){
      box(g,dark,side*(w/2+.064),h-.29,0,.063,.12,d+.12);
      for(const z of [-d*.37,d*.37]){
       const brace=box(g,dark,side*(w/2+.062),h-.28,z,.04,.55,.09);
       brace.rotation.x=z>0?-.69:.69;
      }
     }
    }
   }
   box(g,dark,0,.14,0,w-.21,.10,d-.21);
   if(style)for(let i=0;i<Math.floor(w/.205)-1;i++){
    const dx=(i+.5)*(w-.25)/(Math.floor(w/.205)-1)-(w-.25)/2;
    box(g,aging[i%4],dx,.194,0,(w-.25)/(Math.floor(w/.205)-1)-.012,.018,d-.26,false);
   }
   for(let i=detailStart;i<g.children.length;i++)g.children[i].userData.trim=true;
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
   if(style){
    if(kind===3){
     // Balcony chalet: an upholstered bench, open shelves and plants.
     box(g,shutter,-w*.31,.53,-d*.29,.57,.53,1.2);
     box(g,trim,-w*.30,.82,-d*.29,.54,.07,1.17);
     for(const p of [-.40,.23])box(g,tiles[0],-w*.31,.94,-d*.29+p,.19,.20,.20);
    }
    if(kind===4||kind===5){
     // Small working huts have a peg rail and tools / oars above a chest.
     box(g,dark,w*.29,.37,-d*.28,.40,.41,.69);
     box(g,trim,w*.29,.584,-d*.28,.42,.055,.72);
     box(g,trim,w*.38,1.48,-d*.26,.08,.08,.81);
     for(const z of [-d*.26-.20,-d*.26+.16]){
      const tool=box(g,cedar,w*.36,1.16,z,.05,.62,.053);tool.rotation.x=.16;
      box(g,kind===5?trim:lampMetal,w*.36,.87,z-.048,.074,.13,.115);
     }
    }
    if(kind===0||kind===3){
     box(g,cedar,w*.31,.61,d*.29,.36,.83,.80);
     for(const y of [.339,.602,.868]){
      box(g,trim,w*.27,y,d*.29,.39,.04,.77);
      for(const z of [-.23,-.063,.16])box(g,z>0?cream:shutter,w*.19,y+.067,d*.29+z,.082,.093,.092,false);
     }
    }
   }
   const roofDX=w*.55,pitch=style?.pitch??(kind===2?.29:kind===1?.59:.45);
   for(const e of [-1,1]){
    const panel=style
     ?box(g,roof,e*roofDX*.50,h+roofDX*.5*Math.tan(pitch),0,roofDX/Math.cos(pitch)+.015,.12,d+.42)
     :box(g,roof,e*roofDX*.51,h+roofDX*.51*Math.tan(pitch),0,roofDX*1.18,.12,d+.42);
    panel.rotation.z=-e*pitch;envelope.push(panel);
    if(style){
     // Raised battens and visibly separate eaves catch low evening sun.
     const eave=roofDX;
     box(g,dark,e*eave,h+.05,0,.084,.085,d+.48);
     const rafters=Math.floor(d/.51);
     for(let i=0;i<=rafters;i++){
      const z=(i/rafters-.5)*(d+.24);
      box(g,cedar,e*(eave-.07),h-.001,z,.20,.08,.065);
     }
    }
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
    const face=new THREE.Mesh(gable,roof);
    face.position.set(0,h,side*d/2);
    face.scale.set(w,roofDX*(style?1:1.04)*Math.tan(pitch),1);
    face.material.side=THREE.DoubleSide;face.castShadow=true;g.add(face);
   }
  }
  const snowyTiles=tiles.map(material=>snow.collect(mat(material.color.clone()),{slope:.49}));
  const paths=[],stacks=[],heaps=[];
  const houseStyles={Gratwies:[4,0,2,2,3],Uferweid:[5,5,0,3],Lärchensee:[1,5,2,1],Tannenried:[0,0,3,4],Waldhöhe:[2,3,1,0,4],Hintergrat:[2,4,2,0]};
  for(const [i,[x,z,r,s,town]] of homes.entries()){
   if(!canPlace(x,z))continue;
   const styles=houseStyles[town],kind=styles?styles[i%styles.length]:i%buildings.length,style=buildings[kind],{w,d,h}=style;
   const footprint=(ax,az)=>[x+Math.cos(r)*ax*s+Math.sin(r)*az*s,z-Math.sin(r)*ax*s+Math.cos(r)*az*s];
   const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2],[0,d/2]].map(([a,b])=>footprint(a,b));
   const ground=corners.map(([a,b])=>height(a,b)),y=Math.max(height(x,z),...ground);
   if(ground.some(top=>y-top>.88)||corners.some(([a,b])=>!canPlace(a,b)))continue;
   if(houses.some(other=>Math.hypot(x-other.g.position.x,z-other.g.position.z)<(Math.max(w,d)*s+Math.max(other.w,other.d)*other.g.scale.x)*.54))continue;
   const g=new THREE.Group();
   g.userData.staticArchitecture=true;
   // Seat on the surveyed footprint, with a masonry plinth stepped into slopes.
   g.position.set(x,y+.04,z);g.rotation.y=r;g.scale.setScalar(s);scene.add(g);
   const roof=snowyTiles[style.roof];
   const footing=Math.max(.56,(y-Math.min(...ground)+.08)/s);
   box(g,foundation,0,(.095-footing)/2,0,w+.12,footing+.095,d+.12);
   for(const side of [-1,1]){
    for(let j=0;j<Math.ceil(d/.47);j++){
     const n=Math.ceil(d/.47),z=(j+.5)*d/n-d/2;
     box(g,j%3===0?mortar:foundation,side*(w/2+.067),.039,z,.07,.131,d/n-.032);
    }
   }
   fitRoom(g,{w,d,h,siding:cedar,roof,planters:kind===0||kind===3,kind,style});
   const house={g,w,d,h,kind,town,name:style.name+(town?' · '+town:''),yardPaths:[]};
   houses.push(house);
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

   for(let j=0;j<3;j++){
    const run=d/2+.19+j*.24,[px,pz]=footprint(0,run);
    const base=(height(px,pz)-g.position.y)/s;
    const top=Math.max(base+.045,.18-j*.115);
    box(g,j===0?foundation:mortar,0,(base+top)/2-.036,run,.80+j*.062,top-base+.083,.245);
   }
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
    const fromLocal=footprint;
    const c=yardSide*(w*.5+1.55);
    const corners=[[c-.53,-.25],[c+.53,-.25],[c+.53,2.50],[c-.53,2.50]].map(([a,b])=>fromLocal(a,b));
    const enclosure=AlpenbahnEnclosure.build({corners,height,clear:canPlace,gate:{edge:2,center:.5,width:.57},spacing:.80,postHeight:.49,railHeights:[.16,.33]});
    AlpenbahnEnclosure.render({THREE,box,parent:scene,postMaterial:dark,railMaterial:cedar,enclosure});
    if(enclosure){
     house.yardPaths.push([c,2.77]);
     yard(stacks,c,2.47,.37,.53,.077,.06,0x927453,.89);
     yard(stacks,c+.62,2.72,.34,.09,.68,.09,0x745741);
     yard(stacks,c+.62,2.72,.61,.17,.13,.06,0xb9a17c);
    }
   }
   if(kind===3){
    // Chalet balcony: weather-darkened joists carry the neat upper rails.
    box(g,dark,0,1.59,d*.5+.228,w*.84,.102,.47);
    for(const a of [-w*.31,0,w*.31])box(g,cedar,a,1.50,d*.5+.19,.072,.118,.41);
    for(let j=0;j<13;j++)box(g,aging[j%4],(j-6)*w*.063,1.76,d*.5+.438,.057,.27,.043,false);
    box(g,dark,0,1.91,d*.5+.446,w*.86,.062,.07);
   }
   // Give each threshold a distinct use and a real destination, rather
   // than scattering identical props around the entire village.
   if(kind===0||kind===3){
    const a=yardSide*(w*.39),b=d/2+.63;
    yard(stacks,a,b,.30,.68,.092,.25,0x9b7854);
    for(const sign of [-1,1])yard(stacks,a+sign*.25,b,.139,.068,.28,.18,0x69543e);
    yard(stacks,a,b-.104,.44,.68,.076,.055,0x8c6b47);
    for(const sign of [-1,1])yard(stacks,a+sign*.25,b-.104,.36,.055,.29,.05,0x77583e);
   }else if(kind===1||kind===4){
    const a=yardSide*(w*.54+.35),b=d/2+.34;
    yard(stacks,a,b,.20,.64,.42,.33,0x796248);
    yard(stacks,a,b,.39,.69,.07,.37,0x9b7955);
    yard(stacks,a+.18,b-.08,.49,.18,.16,.17,0x747a68);
   }else{
    const a=yardSide*(w*.58+.30),b=d*.50+.34;
    yard(stacks,a,b,.19,.70,.38,.51,0x816043);
    for(const n of [-.20,.06,.22])yard(stacks,a+n,b,.399,.18,.042,.53,0xa1845f);
    yard(heaps,a+.17,b+.04,.445,.255,.135,.271,0x686b55,.43);
   }
   for(let n=0;n<11;n++){
    const u=n*2.399+i*.705, radius=2.8+(n%4)*.26;
    const a=Math.sin(u)*radius,b=Math.cos(u)*radius;
    if(Math.abs(a)<.77&&b>0||Math.abs(a)<w/2+.15&&Math.abs(b)<d/2+.22)continue;
    const size=.07+(n%4)*.034;
    yard(heaps,a,b,size*.29,size,size*.8,size*.97,n%3?0x877b65:0xb1a990,u);
    if(n%2){
     const x=a+.12*Math.cos(u),z=b+.12*Math.sin(u);
     yard(heaps,x,z,.098,.067,.20,.061,n%3?0x778958:0x62784b,u);
     yard(heaps,x,z,.21,.076,.063,.071,n%3?0xc1a570:0xa2727c,u+.43);
    }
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
    const fabric=[0xe9dbc0,0xb16858,0x829397,0xd0a76e,0x9c9b73];
    for(const [j,a] of [-.77,-.08,.64].entries()){
     const c=fabric[(i+j)%fabric.length],wide=.29+((i*3+j)%5)*.045,drop=.24+((i+j*3)%6)*.042;
     yard(stacks,a,zz,1.18-drop*.5,wide,drop,.026,c,.045*(j-1));
     for(const side of [-1,1])yard(stacks,a+side*wide*.35,zz,1.177,.027,.063,.045,0x947855);
    }
   }
  }
  // Shared spaces sit at real path destinations between neighbouring homes.
  // A spring trough and a seat tell a different story than repetitive props.
  const townGroups=new Map();
  for(const house of houses)if(house.town){
   if(!townGroups.has(house.town))townGroups.set(house.town,[]);
   townGroups.get(house.town).push(house);
  }
  for(const [town,group] of townGroups){
   if(group.length<3)continue;
   const centroid=group.reduce((p,{g})=>p.add(g.position),new THREE.Vector3()).divideScalar(group.length);
   const spots=[];
   for(let j=0;j<20;j++){
    const a=2.39996*j,r=2+j*.25,x=centroid.x+Math.sin(a)*r,z=centroid.z+Math.cos(a)*r;
    const steps=[[-1.2,-1],[1.2,-1],[-1.2,1],[1.2,1],[0,0]];
    const platform=steps.map(([dx,dz])=>height(x+dx,z+dz));
    const spread=Math.max(...platform)-Math.min(...platform);
    const clear=steps.every(([dx,dz])=>canPlace(x+dx,z+dz)&&houses.every(h=>
     Math.hypot(x+dx-h.g.position.x,z+dz-h.g.position.z)>Math.max(h.w,h.d)*h.g.scale.x*.56+.6));
    if(clear&&spread<.26)spots.push({x,z,y:Math.max(...platform),score:spread*9+r*.11});
   }
   if(!spots.length)continue;
   spots.sort((a,b)=>a.score-b.score);
   const {x,y,z}=spots[0], plaza=new THREE.Group();
   plaza.userData.staticArchitecture=true;plaza.position.set(x,y,z);
   scene.add(plaza);
   // Masonry basin, interior water, and an inlet perched on a timber post.
   box(plaza,foundation,-.62,.16,-.28,1.14,.33,.32);
   box(plaza,foundation,-.62,.27,-.052,1.21,.36,.15);
   box(plaza,mortar,-.62,.27,-.522,1.24,.36,.15);
   for(const a of [-1.199,-.041])box(plaza,foundation,a,.27,-.285,.14,.36,.44);
   box(plaza,lampMetal,-.62,.318,-.285,1.024,.018,.32,false);
   box(plaza,dark,-.62,.53,-.534,.10,1.06,.105);
   box(plaza,lampMetal,-.62,.65,-.403,.044,.052,.25);
   box(plaza,lampMetal,-.62,.61,-.278,.036,.091,.039);
   for(const a of [.26,1.01])box(plaza,mortar,a,.152,.43,.115,.305,.25);
   box(plaza,cedar,.63,.338,.43,.99,.075,.29);
   for(const a of [.28,.98])box(plaza,dark,a,.45,.551,.045,.30,.05);
   box(plaza,cedar,.63,.56,.58,.98,.109,.05);
   const seat=new THREE.Object3D();
   seat.position.set(x+.63,y,z+.43);seat.rotation.y=Math.PI;
   benches.push({g:seat,name:'Dorfbrunnen · '+town,w:1.04,d:.54,h:.67,eye:[0,1.10,.02]});
   const closest=group.reduce((a,b)=>a.g.position.distanceToSquared(plaza.position)<b.g.position.distanceToSquared(plaza.position)?a:b);
   const trail=closest.g.worldToLocal(new THREE.Vector3(x,y,z+.98));
   closest.yardPaths.push([trail.x,trail.z]);
  }
  // At each lowland lake find a gentle shoreline with wet land ahead and
  // a clear walk back from it, then lay the jetty across the actual waterline.
  const jettyLakes=[...lakes.slice(0,2),...lakes.filter(l=>l.jetty||l.name==='Silberalpsee')];
  for(const [li,l] of jettyLakes.entries()){
   const town=townGroups.get(l.name);
   const candidates=[];
   for(let j=0;j<52;j++){
    const a=2*Math.PI*j/52,dx=Math.cos(a),dz=Math.sin(a);
    for(let k=9;k<27;k++){
     const x=l.x+dx*l.rx*k/22,z=l.z+dz*l.rz*k/22;
     const y=height(x,z);
     if(terrain.waterAt(x,z,y)||!canPlace(x,z)||Math.abs(y-l.y)>.68)continue;
     if(terrain.waterAt(x-dx*2.35,z-dz*2.35)!==l)continue;
     if(town&&!Array.from({length:6},(_,i)=>i*.72).every(t=>
      [-.62,.62].every(side=>height(x-dx*t+dz*side,z-dz*t-dx*side)<l.y+.20)))continue;
     const landX=x+dx*2.15,landZ=z+dz*2.15;
     if(town&&!canPlace(landX,landZ))continue;
     const walk=town?Math.min(...town.map(({g})=>Math.hypot(g.position.x-landX,g.position.z-landZ))):0;
     candidates.push({x,z,dx,dz,landX,landZ,score:Math.abs(y-l.y)+.27*Math.abs(dx)+(town?walk*.14:(dz<0?1:0))});
    }
   }
   candidates.sort((a,b)=>a.score-b.score);
   if(!candidates.length)continue;
   const {x,z,dx,dz,landX,landZ}=candidates[0], pier=new THREE.Group();
   pier.userData.staticArchitecture=true;
   pier.position.set(x,l.y+.20,z);pier.rotation.y=Math.atan2(-dx,-dz);scene.add(pier);
   for(let i=0;i<11;i++)box(pier,i%3===0?dark:cedar,0,.025,i*.33,1.26,.105,.315);
   for(const side of [-1,1])for(const d of [.29,1.8,3.35]){
    box(pier,dark,side*.54,-.27,d,.11,.73,.11);
    if(d>2)box(pier,trim,side*.53,.17,d,.11,.24,.11);
   }
   box(pier,dark,0,.11,3.56,1.21,.085,.10);
   if(town){
    // Lead a short dry approach into the existing connected stone footpath
    // network. The last few loose stone slabs climb to the jetty deck.
    const closest=town.reduce((a,b)=>a.g.position.distanceToSquared(pier.position)<b.g.position.distanceToSquared(pier.position)?a:b);
    const trail=closest.g.worldToLocal(new THREE.Vector3(landX,height(landX,landZ),landZ));
    closest.yardPaths.push([trail.x,trail.z]);
    for(let i=1;i<=5;i++){
     const px=x+dx*i*.40,pz=z+dz*i*.40;
     paths.push([px,height(px,pz)+.035,pz,.97,.12,.43,Math.atan2(-dx,-dz),i%2?0xa9a188:0xb8ab8e]);
    }
   }
   if(li>=1){
    const rowboat=box(pier,tiles[0],1.13,-.126,2.52,.46,.17,1.12,false);
    rowboat.rotation.y=.17;
    box(pier,trim,1.12,-.03,2.50,.39,.042,.65,false);
   }
  }
  batch(new THREE.BoxGeometry(),snow.collect(mat(0xffffff),{slope:.42}),stacks);
  batch(solidGeo,snow.collect(mat(0xffffff),{amount:.64,slope:.45}),paths,false);
  batch(solidGeo,snow.collect(mat(0xffffff),{amount:.47,slope:.45}),heaps,false);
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
  const nearest=Array(lightPool.length),scores=new Float64Array(lightPool.length);
  return {fitRoom,houses,benches,ducks:ducks.map(o=>o.g),light(power,focus){
   if(power>0&&focus){
    nearest.fill(null);scores.fill(115**2);
    for(const source of outside){
     const d=source.from.distanceToSquared(focus);
     let i=scores.length-1;if(d>=scores[i])continue;
     while(i>0&&d<scores[i-1]){scores[i]=scores[i-1];nearest[i]=nearest[i-1];i--;}
     scores[i]=d;nearest[i]=source;
    }
    for(let i=0;i<lightPool.length;i++){
     const lamp=lightPool[i],source=nearest[i];
     if(source){lamp.position.copy(source.from);lamp.target.position.copy(source.aim);lamp.intensity=source.power*power;}
     else lamp.intensity=0;
    }
   }else for(const lamp of lightPool)lamp.intensity=0;
   if(power!==night){
    lampShade.emissive.setHex(0xffbf73);lampShade.emissiveIntensity=power*1.65;
    lampGlass.emissive.setHex(0xffbc73);lampGlass.emissiveIntensity=power*1.25;night=power;
   }
  },animate(time,focus){
   for(const {g,l,j,li,wake} of ducks){
    // Swim at roughly the same ground speed on big and small lakes.
    // Previously the last lake's rate was negative, and the next-to-last
    // almost motionless. Ellipse size should set angular speed, not list order.
    const mean=(l.rx+l.rz)*.5;
    const rate=(1.34/(10+mean))*(1+(j%3-1)*.13),phase=li*1.6-j*.16;
    const a=time*rate+phase,rx=l.rx*(li===1?.36:.48)+j*.17,rz=l.rz*.31+j*.19;
    const weave=.54+j*.16,b=time*(.31+j*.043)+j*2.7;
    const dx=Math.cos(a)*rx+Math.sin(b)*weave,dz=Math.sin(a)*rz+Math.cos(b)*weave;
    const x=l.x+dx,z=l.z+dz-((li===1)?6:0);
    const nearby=(x-focus.x)**2+(z-focus.z)**2<270**2;
    const wet=nearby&&terrain.waterAt(x,z,height(x,z));
    g.visible=wake.visible=wet===l;
    if(!g.visible)continue;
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
 const api={create,buildings};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnVillage=api;
})(globalThis);
