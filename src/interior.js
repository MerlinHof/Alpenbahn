(function(root){
 'use strict';
 const stock=Array.from({length:6},(_,i)=>i===0?
  {w:1.98,d:4.85,windows:[-1.42,-.49,.62,1.50]}:
  {w:1.92,d:4.64,windows:[-1.51,-.51,.51,1.51]});
 const underframe={bottom:.405,top:.495};
 const floor=.51, sill=1.02, lintel=1.77, ceiling=2.06, seatZ=.29, spacing=4.98;
 const paneWidth=.78, bevel=.24;
 const windowFrame=Object.freeze({inset:.002,depth:.082,railHeight:.046,jambWidth:.043});
 function shell(w,d,windows){
  const x=w/2,end=d/2,corner=end-bevel, pos=[];
  const ring=[[-x,-corner],[-x+bevel,-end],[x-bevel,-end],[x,-corner],[x,corner],[x-bevel,end],[-x+bevel,end],[-x,corner]];
  function face(a,b,lo,hi){
   for(const [p,y] of [[a,lo],[b,hi],[b,lo],[a,lo],[a,hi],[b,hi]])pos.push(p[0],y,p[1]);
  }
  for(const [i,a] of ring.entries()){
   const b=ring[(i+1)%ring.length],side=i===3||i===7;
   if(!side){face(a,b,underframe.top,ceiling+.017);continue;}
   face(a,b,underframe.top,sill);face(a,b,lintel,ceiling+.017);
   // Follow ring winding on both sides; do not insert corner seams.
   const dir=i===3?1:-1, centers=dir===1?windows:windows.slice().reverse();
   let from=a[1];
   for(const z of centers){
    face([a[0],from],[a[0],z-dir*paneWidth/2],sill,lintel);
    from=z+dir*paneWidth/2;
   }
   face([a[0],from],b,sill,lintel);
  }
  return pos;
 }
 // End caps and both slopes are one shell. No overlapping roof panels
 // share the front plane at the ridge.
 function cabRoof(){
  const ring=[[-.985,2.025],[0,2.181],[.985,2.025],[.985,2.124],[0,2.280],[-.985,2.124]];
  const back=-2.43,front=-.57,pos=[];
  const tri=(a,za,b,zb,c,zc)=>pos.push(...a,za,...b,zb,...c,zc);
  for(let i=0;i<ring.length;i++){
   const a=ring[i],b=ring[(i+1)%ring.length];
   tri(a,back,b,back,b,front);tri(a,back,b,front,a,front);
  }
  for(const [a,b,c] of [[0,1,4],[0,4,5],[1,2,3],[1,3,4]]){
   tri(ring[a],front,ring[b],front,ring[c],front);
   tri(ring[c],back,ring[b],back,ring[a],back);
  }
  return pos;
 }
 const lightBand={y:ceiling-.074,width:.15,inset:.28};
 function create(THREE,box,mat,vehicles,scene,shadows){
  const stripPower={value:0};
  function interiorMaterial(color,sky=.27){
   const material=mat(color),old=material.onBeforeCompile,key=material.customProgramCacheKey();
   material.onBeforeCompile=shader=>{
    old.call(material,shader);
    shader.uniforms.stripPower=stripPower;
    // The wagon meshes are welded in carriage-local coordinates. Evaluate
    // the ceiling strip there so every wagon stays lit from any camera.
    shader.vertexShader='varying vec3 coachLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
     '#include <begin_vertex>\ncoachLocal=position;');
    shader.fragmentShader='varying vec3 coachLocal;\nuniform float stripPower;\nuniform mat4 modelMatrix;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
      irradiance *= ${sky.toFixed(2)};
      #include <lights_fragment_end>
      if(stripPower>.001){
       vec3 d=vec3(-coachLocal.x,1.934-coachLocal.y,clamp(coachLocal.z,-1.80,1.80)-coachLocal.z);
       vec3 toward=normalize(mat3(viewMatrix)*mat3(modelMatrix)*d+vec3(0.,.0001,0.));
       float r2=max(.28,dot(d,d));
       float bounce=.22+.27*max(0.0,dot(normal,toward))/r2;
       reflectedLight.directDiffuse+=diffuseColor.rgb*stripPower*bounce*vec3(1.,.68,.37);
      }`);
   };
   material.customProgramCacheKey=()=>key+':interior-strip:'+sky;
   return material;
  }
  const lamp=new THREE.SpotLight(0xffcc88,0,3.8,1.34,.83,2);
  lamp.castShadow=shadows;lamp.shadow.mapSize.set(512,512);lamp.shadow.autoUpdate=false;
  lamp.shadow.camera.near=.055;lamp.shadow.camera.far=3.8;
  lamp.shadow.bias=-.00015;lamp.shadow.normalBias=.007;lamp.shadow.radius=1.4;
  scene.add(lamp,lamp.target);
  const local=(car,point,x,y,z)=>car.localToWorld(point.set(x,y,z));
  const [cream,walnut,green,piping,iron,instrument,frost,brass,lining,darkWood,upholstery]=[
   0xe9dbc0,0x956346,0x426b5d,0x6da391,0x384442,0x263839,0xffe6aa,0xc0975c,0xceb893,0x624438,0xb6b590
  ].map(color=>interiorMaterial(color));
  const ceilingLiner=interiorMaterial(0xf0dfbb,.80);
  const veneer=[0x88593d,0x966347,0x9c6a4d,0x906144].map(c=>interiorMaterial(c));
  const tableTop=interiorMaterial(0xb98756), porcelain=interiorMaterial(0xece1c3), curtain=interiorMaterial(0xa37052);
  const trim=(car,material,x,y,z,w,h,d,casts=false)=>{
   const part=box(car,material,x,y,z,w,h,d,false);
   part.receiveShadow=true;part.castShadow=casts;
   return part;
  };
  const dialGeo=new THREE.CircleGeometry(.078,24);
  const dial=document.createElement('canvas');dial.width=256;dial.height=256;
  const ctx=dial.getContext('2d');ctx.fillStyle='#283936';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='#e6c684';ctx.lineWidth=7;ctx.beginPath();ctx.arc(128,128,119,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='#eee0a9';ctx.lineWidth=5;
  for(let i=0;i<9;i++){const a=(.75+i*.1875)*Math.PI;ctx.beginPath();ctx.moveTo(128+Math.cos(a)*83,128+Math.sin(a)*83);ctx.lineTo(128+Math.cos(a)*100,128+Math.sin(a)*100);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(169,67);ctx.strokeStyle='#eb8e5e';ctx.stroke();
  ctx.fillStyle='#e6c684';ctx.beginPath();ctx.arc(128,128,9,0,Math.PI*2);ctx.fill();
  const texture=new THREE.CanvasTexture(dial);texture.colorSpace=THREE.SRGBColorSpace;
  const dialMat=new THREE.MeshLambertMaterial({map:texture});
  const leather=interiorMaterial(0x9a6844), ink=interiorMaterial(0x4c5d54), wool=interiorMaterial(0x9a5c4c);
  const poster=document.createElement('canvas');poster.width=256;poster.height=320;
  const pc=poster.getContext('2d');pc.fillStyle='#efe2b9';pc.fillRect(0,0,256,320);
  pc.fillStyle='#43574a';pc.font='bold 31px Georgia';pc.textAlign='center';pc.fillText('ALPENBAHN',128,280);
  pc.font='13px Georgia';pc.fillText('ALPENSEE · HOCHALM',128,303);
  const posterTex=new THREE.CanvasTexture(poster);posterTex.colorSpace=THREE.SRGBColorSpace;
  // The wall print and first-paint loading card use the same illustration.
  const mark=document.getElementById('steam-mark');
  if(mark){
   const paintMark=()=>{
    if(!mark.naturalWidth)return;
    pc.fillStyle='#97adab';pc.fillRect(15,35,226,209);
    pc.drawImage(mark,15,68,226,176);
    posterTex.needsUpdate=true;
   };
   if(mark.complete)paintMark();else mark.addEventListener('load',paintMark,{once:true});
  }
  const posterMat=new THREE.MeshLambertMaterial({map:posterTex,emissive:0x9b8054,emissiveIntensity:.02});
  function wallPrint(car,side,z){
   trim(car,darkWood,side*.855,1.47,z,.030,.28,.216);
   const p=new THREE.Mesh(new THREE.PlaneGeometry(.184,.239),posterMat);p.position.set(side*.838,1.47,z);p.rotation.y=-side*Math.PI/2;car.add(p);
  }
  function caseOnRack(car,side,z,material){
   const x=side*.685;
   trim(car,material,x,1.958,z,.239,.089,.40);
   for(const dz of [-.128,.134])trim(car,brass,x,2.009,z+dz,.236,.014,.022);
   trim(car,darkWood,x,2.018,z,.10,.018,.026);
  }
  function seat(car,x,z){
   trim(car,iron,x,.62,z,.23,.22,.33);
   trim(car,green,x,.77,z,.51,.145,.45,true);
   const back=trim(car,green,x,.98,z-.215,.51,.47,.12,true);back.rotation.x=.075;
   trim(car,piping,x,1.202,z-.221,.50,.037,.119);
   for(const d of [-.15,0,.15])trim(car,piping,x+d,.985,z-.152,.009,.245,.01);
   trim(car,upholstery,x,1.127,z-.156,.30,.104,.018);
   trim(car,walnut,x,1.094,z-.281,.28,.027,.014);
   for(const side of [-1,1])trim(car,brass,x+side*.165,1.095,z-.289,.019,.045,.009);
   trim(car,darkWood,x,.646,z-.233,.30,.095,.052);
   for(const side of [-1,1])trim(car,walnut,x+side*.245,.907,z,.032,.037,.31);
  }
  for(const [i,car] of vehicles.entries()){
   const {w,d,windows}=stock[i],loco=i===0,end=d/2;
   if(loco){
    const fire=mat(0xe2954e);fire.emissive.setHex(0xf38132);fire.emissiveIntensity=.9;
    trim(car,walnut,0,.875,-1.54,w-.16,.045,1.64);
    trim(car,ceilingLiner,0,1.989,-1.53,w-.15,.032,1.67);
    trim(car,lining,0,1.47,-2.295,w-.18,1.165,.049,true);
    trim(car,walnut,0,1.46,-2.259,.69,1.10,.033);
    trim(car,brass,.23,1.34,-2.227,.09,.04,.027);
    for(const side of [-1,1]){
     trim(car,walnut,side*.878,1.03,-1.54,.038,.29,1.60);
     trim(car,walnut,side*.877,1.21,-1.53,.086,.073,1.49);
    }
    trim(car,walnut,-.58,1.02,-1.88,.34,.28,.37,true);
    trim(car,green,-.58,1.162,-1.88,.39,.062,.39,true);
    trim(car,iron,0,.97,-.77,1.30,.65,.26);
    trim(car,brass,0,.89,-.908,.47,.29,.06);
    trim(car,fire,0,.89,-.943,.33,.13,.016);
    for(const x of [-.25,.04,.32]){
     const m=new THREE.Mesh(dialGeo,dialMat);m.rotation.y=Math.PI;m.position.set(x,1.27,-.915);car.add(m);
    }
    for(const x of [-.57,.54]){
     const lever=trim(car,iron,x,1.30,-1.06,.042,.28,.044);lever.rotation.x=.30;
     trim(car,brass,x,1.43,-1.10,.09,.045,.089);
    }
    trim(car,brass,0,1.962,-1.49,.22,.037,1.42);
    trim(car,frost,0,1.933,-1.49,.164,.034,1.34);
    continue;
   }
   trim(car,walnut,0,floor,0,w-.16,.06,d-.51);
   trim(car,ceilingLiner,0,ceiling-.032,0,w-.16,.045,d-.51);
   for(const z of [-1.76,-.88,0,.88,1.76])trim(car,lining,0,ceiling-.068,z,w-.18,.025,.039);
   for(const side of [-1,1])trim(car,walnut,side*.857,ceiling-.082,0,.06,.076,d-.55);
   for(const side of [-1,1]){
    const x=(w/2-.055)*side;
    trim(car,lining,x-.021*side,.772,0,.022,.394,d-.53);
    for(let n=0;n<25;n++){
     const z=(n-12)*.163;
     trim(car,veneer[(n*3+i*2+Math.floor(n/3))%veneer.length],side*.865,.766,z,.024,.401,.161);
    }
    trim(car,walnut,x*.973,1.003,0,.075,.043,d-.53);
    trim(car,cream,x-.022*side,1.909,0,.025,.221,d-.53);
    trim(car,walnut,x,1.784,0,.058,.036,d-.53);
    for(const z of windows.slice(1).map((z,i)=>(z+windows[i])/2)){
     trim(car,lining,x,(sill+lintel)/2,z,.046,lintel-sill,.139);
     // Keep the central jamb behind the framed print, rather than across it.
     if(Math.abs(z)>.2)trim(car,darkWood,x*.964,(sill+lintel)/2,z,.017,lintel-sill,.023);
    }
    for(const z of windows){
     trim(car,brass,side*.901,lintel-.067,z,.022,.020,.73);
     for(const sg of [-1,1]){
      const zz=z+sg*.357, drape=trim(car,curtain,side*.909,1.538,zz,.049,.334,.061);
      drape.rotation.x=sg*.105;
      trim(car,brass,side*.884,1.426,zz,.014,.025,.069);
     }
    }
   }
   for(const side of [-1,1]){
    const z=side*(end-.12);
    trim(car,lining,0,1.28,z,w-.37,1.56,.084,true);
    // Taper inside the diagonal body corners; these pieces are entirely
    // inside the coach instead of protruding past its chamfer.
    for(const x of [-.783,.783])trim(car,lining,x,1.278,side*(end-.385),.195,1.536,.158);
    trim(car,walnut,0,1.23,z-side*.064,.59,1.34,.048);
    trim(car,brass,.202,1.22,z-side*.098,.078,.040,.026);
   }
   trim(car,darkWood,0,.547,0,.45,.022,d-.65);
   for(const side of [-1,1])trim(car,brass,side*.196,.56,0,.016,.005,d-.72);
   for(const side of [-1,1]){
    wallPrint(car,side,0);
    caseOnRack(car,side,side>0?-1.26:.96,side>0?leather:ink);
    const z=side>0?.77:-.94;
    trim(car,wool,side*.66,.85,z,.16,.063,.20);
   }
   const routeCard=new THREE.Mesh(new THREE.PlaneGeometry(.31,.387),posterMat);
   routeCard.position.set(-.57,1.50,-end+.181);car.add(routeCard);

   for(const x of [-.54,.54])for(const z of [-1.52,-.58,seatZ,1.27])seat(car,x,z);
   for(const side of [-1,1]){
    trim(car,walnut,side*.70,1.912,0,.35,.035,d-.70);
    for(const z of [-1.46,0,1.46])trim(car,brass,side*.70,1.879,z,.32,.034,.038);
    trim(car,walnut,side*.81,.981,.65,.24,.046,.38);
    trim(car,brass,side*.89,1.34,.09,.024,.15,.032);
   }
   for(const side of [-1,1]){
    for(const z of [-1.01,1.067]){
     trim(car,tableTop,side*.786,.936,z,.259,.052,.317,true);
     trim(car,darkWood,side*.823,.846,z,.105,.13,.076);
    }
    const z=side>0?-1.021:1.04;
    const vessel=new THREE.Mesh(new THREE.CylinderGeometry(.040,.034,.071,10),porcelain);
    vessel.position.set(side*.797,.996,z);vessel.receiveShadow=true;car.add(vessel);
    trim(car,porcelain,side*.755,1.001,z,.025,.042,.016);
    for(const z of [-1.63,-1.15,-.67,-.19,.29,.77,1.25,1.73]){
     trim(car,brass,side*.711,1.884,z,.279,.018,.014);
    }
   }
   for(let j=0;j<20;j++){
    const z=(j-9.5)*.168;
    for(const x of [-.658,.658])trim(car,veneer[(j+i)%veneer.length],x,.544,z,.442,.007,.166);
   }
   const bandLength=d-2*lightBand.inset;
   trim(car,walnut,0,lightBand.y+.021,0,lightBand.width+.11,.046,bandLength+.05);
   const cap=.080;
   trim(car,frost,0,lightBand.y-.028,0,lightBand.width+.016,.032,bandLength-2*cap-.008);
   for(const side of [-1,1])trim(car,brass,0,lightBand.y-.025,side*(bandLength-cap)/2,.198,.039,cap);
  }
  function night(power){
   stripPower.value=power;
   // Approximate the warm light reflected back up by the floor and seats.
   // The directional window light and the lamp itself still cast shadows.
   ceilingLiner.emissive.setHex(0xdbc29a);ceilingLiner.emissiveIntensity=power*.34;
   frost.emissive.setHex(0xffcf90);frost.emissiveIntensity=.018+power*1.38;
  }
  let refresh=()=>true, lastCar=null, wasOn=false;
  function configure(quality,limit){
   root.AlpenbahnPerformance.sizeShadow(lamp.shadow,quality.cabinSize,limit);
   refresh=root.AlpenbahnPerformance.cadence(quality.cabinInterval);lastCar=null;
  }
  function illuminate(view,power,time){
   lamp.intensity=view?1.9*power:0;
   if(!view||power<=0){wasOn=false;return;}
   const car=vehicles[view.car],cab=view.car===0;
   const z=cab?-1.49:0;
   local(car,lamp.position,0,cab?1.910:lightBand.y-.051,z);
   local(car,lamp.target.position,0,cab?.88:.51,z);
   if(lamp.castShadow&&refresh(time,!wasOn||lastCar!==car))lamp.shadow.needsUpdate=true;
   lastCar=car;wasOn=true;
  }
  const views=[
   null,
   {car:0,eye:[-.68,1.67,-1.72],aim:[-.99,1.65,2.81],fov:65},
   {car:3,eye:[.38,1.43,.39],aim:[1.45,1.33,.75],fov:72},
   {car:3,eye:[-.38,1.43,.39],aim:[-1.45,1.33,.75],fov:72}
  ];
  return {views,night,illuminate,configure};
 }
 const api={underframe,cabRoof,create,stock,sill,lintel,ceiling,spacing,lightBand,paneWidth,bevel,windowFrame,shell};
 if(typeof module==='object')module.exports=api;root.AlpenbahnInterior=api;
})(globalThis);
