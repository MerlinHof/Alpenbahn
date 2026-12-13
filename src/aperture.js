(function(root){
 'use strict';
 function create(THREE){
  const {stock,lightBand,sill,lintel}=root.AlpenbahnInterior;
  const gl=n=>n.toFixed(5);
  const frames=Array.from({length:5},()=>new THREE.Matrix4()),power={value:0},placePower={value:0};
  const frameUniform={value:frames};
  const boundsMin=new THREE.Vector3(),boundsMax=new THREE.Vector3();
  const low={value:boundsMin},high={value:boundsMax};
  const houses=[], maxRooms=4;
  const roomFrames={value:Array.from({length:maxRooms},()=>new THREE.Matrix4())};
  const roomShape={value:Array.from({length:maxRooms},()=>new THREE.Vector4())};
  const roomWindows={value:Array.from({length:maxRooms},()=>new THREE.Vector4())};
  const roomCount={value:0},roomMin={value:new THREE.Vector3()},roomMax={value:new THREE.Vector3()};
  function registerHouse(g,{w,d,lampY,centers,bottom,top,half}){
   g.updateWorldMatrix(true,false);
   houses.push({point:g.getWorldPosition(new THREE.Vector3()),
    frame:g.matrixWorld.clone().invert(),
    shape:new THREE.Vector4(w/2,lampY-.064,bottom,top),
    windows:new THREE.Vector4(centers[0],centers[1],half,d/2)});
  }
  const nearest=Array(maxRooms),scores=new Float64Array(maxRooms);
  function updateHouses(camera,focus){
   nearest.fill(null);scores.fill(150**2);
   for(const h of houses){
    const d=Math.min(h.point.distanceToSquared(camera),h.point.distanceToSquared(focus));
    let i=maxRooms-1;if(d>scores[i]||(d===scores[i]&&nearest[i]))continue;
    while(i&&d<scores[i-1]){scores[i]=scores[i-1];nearest[i]=nearest[i-1];i--;}
    scores[i]=d;nearest[i]=h;
   }
   roomCount.value=0;
   roomMin.value.set(Infinity,Infinity,Infinity);roomMax.value.set(-Infinity,-Infinity,-Infinity);
   for(const h of nearest){
    if(!h)break;
    const i=roomCount.value;
    roomFrames.value[i].copy(h.frame);roomShape.value[i].copy(h.shape);roomWindows.value[i].copy(h.windows);
    roomMin.value.min(h.point);roomMax.value.max(h.point);roomCount.value++;
   }
   roomMin.value.addScalar(-9);roomMax.value.addScalar(9);
  }
  const stationSize=root.AlpenbahnRoute?.stations.length??6, fixtures=9;
  const stationCenters={value:Array.from({length:stationSize},()=>new THREE.Vector4())};
  const stationLamps={value:Array.from({length:stationSize*fixtures},()=>new THREE.Vector4())};
  const stationStyles={value:Array.from({length:stationSize*fixtures},()=>new THREE.Vector4())};
  let stationCount=0;
  // All fixture positions stay fixed. Group bounds avoid testing every lamp
  // on every landscape fragment; the train is not involved in selection.
  function registerStation(bank){
   const slot=stationCount++;
   if(slot>=stationSize||bank.length>fixtures)throw new RangeError('Station light capacity exceeded');
   const c=new THREE.Vector3();
   for(const lamp of bank)c.add(lamp.position);
   c.divideScalar(bank.length);
   const radius=Math.max(...bank.map(l=>c.distanceTo(l.position)+l.distance));
   stationCenters.value[slot].set(c.x,c.z,radius**2,bank.length);
   for(const [i,l] of bank.entries()){
    const k=slot*fixtures+i,d=l.target.clone().sub(l.position).normalize();
    stationLamps.value[k].set(l.position.x,l.position.y,l.position.z,l.power);
    stationStyles.value[k].set(d.x,d.y,d.z,Math.cos(l.angle));
   }
  }
  function enable(material){
   const old=material.onBeforeCompile,key=material.customProgramCacheKey.bind(material)();
   material.onBeforeCompile=shader=>{
    old.call(material,shader);
    shader.uniforms.cabinFrames=frameUniform;shader.uniforms.cabinPower=power;shader.uniforms.placePower=placePower;
    shader.uniforms.cabinMin=low;shader.uniforms.cabinMax=high;
    Object.assign(shader.uniforms,{roomFrames,roomShape,roomWindows,roomCount,roomMin,roomMax,stationCenters,stationLamps,stationStyles});
    shader.vertexShader='varying vec3 railWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     vec4 railPoint=vec4(transformed,1.0);
     #ifdef USE_INSTANCING
       railPoint=instanceMatrix*railPoint;
     #endif
     railWorld=(modelMatrix*railPoint).xyz;
     #include <project_vertex>
    `);
    shader.fragmentShader=`
     varying vec3 railWorld;
     uniform mat4 cabinFrames[5];
     uniform float cabinPower,placePower;
     uniform vec3 cabinMin,cabinMax;
     uniform mat4 roomFrames[${maxRooms}];
     uniform vec4 roomShape[${maxRooms}], roomWindows[${maxRooms}];
     uniform int roomCount;
     uniform vec3 roomMin,roomMax;
     uniform vec4 stationCenters[${stationSize}];
     uniform vec4 stationLamps[${stationSize*fixtures}],stationStyles[${stationSize*fixtures}];
     float houseWindow(vec3 local,vec4 shape,vec4 windows){
      float extent=abs(local.x);
      if(extent<shape.x||extent>8.0||abs(local.z)>8.0||abs(local.y-shape.y)>7.0)return 0.0;
      // The room lamp is inside the wall. Only rays that clear the
      // rectangular opening and its central mullion reach the outdoors.
      vec2 entry=mix(vec2(shape.y,0.),local.yz,shape.x/extent);
      float y=smoothstep(shape.z-.035,shape.z+.035,entry.x)*(1.-smoothstep(shape.w-.035,shape.w+.035,entry.x));
      float dz=min(abs(entry.y-windows.x),abs(entry.y-windows.y));
      float pane=(1.-smoothstep(windows.z-.035,windows.z+.035,dz))*mix(.18,1.,smoothstep(.006,.035,dz));
      return y*pane;
     }
     float stripTransport(vec3 p,float w,float halfBand,vec4 windows,out vec3 local){
      float y=${gl(lightBand.y)};
      float extent=abs(p.x);
      if(extent<w){
       local=vec3(0.,y,clamp(p.z,-halfBand,halfBand))-p;
       return 0.0;
      }
      float f=w/extent;
      float h=mix(y,p.y,f);
      float opening=smoothstep(${gl(sill-.005)},${gl(sill+.04)},h)*
                    (1.0-smoothstep(${gl(lintel-.06)},${gl(lintel+.003)},h));
      if(opening<.001)return 0.0;
      // Back-project the rectangular window onto the luminous strip. The
      // intersection length is the portion of the strip seen by this point.
      // Unlike sampled point lights this is continuous at the aperture edges.
      float g=max(.00001,1.0-f), visible=0.0, weightedZ=0.0;
      for(int k=0;k<4;k++){
       float center=windows[k]-p.z*f;
       float a=max(-halfBand,(center-.385)/g);
       float b=min(halfBand,(center+.385)/g);
       float width=max(0.0,b-a);
       visible+=width;weightedZ+=width*(a+b)*.5;
      }
      if(visible<.00001)return 0.0;
      local=vec3(0.,y,weightedZ/visible)-p;
      return opening*visible/(2.0*halfBand);
     }
    `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     if(cabinPower>.001&&all(greaterThan(railWorld,cabinMin))&&all(lessThan(railWorld,cabinMax))){
      for(int cabin=0;cabin<5;cabin++){
       vec3 q=(cabinFrames[cabin]*vec4(railWorld,1.0)).xyz;
       if(abs(q.x)>6.5||abs(q.z)>6.2||q.y < -2.7||q.y>2.9) continue;
       vec3 local;
       float mask=stripTransport(q,${gl(stock[1].w/2)},${gl(stock[1].d/2-lightBand.inset)},vec4(${stock[1].windows.map(gl).join(',')}),local);
       if(mask<.001) continue;
       float r2=max(.21,dot(local,local));
       // Transpose the inverse rotation explicitly, to stay WebGL 1 compatible.
       mat4 f=cabinFrames[cabin];
       vec3 worldDir=vec3(dot(f[0].xyz,local),dot(f[1].xyz,local),dot(f[2].xyz,local));
       vec3 lightDir=normalize(mat3(viewMatrix)*worldDir);
       float facing=max(0.0,dot(normal,lightDir));
       float rangeFade=1.0-smoothstep(13.0,39.0,r2);
       reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.61,.29)*cabinPower*mask*facing*rangeFade*4.4/r2;
      }
     }
     if(placePower>.001)for(int i=0;i<${stationSize};i++){
      vec4 site=stationCenters[i];
      vec2 distanceToSite=railWorld.xz-site.xy;
      if(dot(distanceToSite,distanceToSite)>site.z)continue;
      for(int j=0;j<${fixtures};j++){
       if(float(j)>=site.w)break;
       int k=i*${fixtures}+j;
       vec4 lamp=stationLamps[k],style=stationStyles[k];
       vec3 delta=lamp.xyz-railWorld;
       float r2=max(.05,dot(delta,delta));
       float range=style.w>.9?4.2:13.0;
       if(r2>range*range)continue;
       vec3 direction=delta*inversesqrt(r2);
       float cone=smoothstep(style.w,mix(style.w,1.,.51),dot(-direction,style.xyz));
       float facing=max(0.,dot(normal,mat3(viewMatrix)*direction));
       float falloff=1.-smoothstep(.48,1.,r2/(range*range));
       reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.69,.38)*placePower*cone*facing*falloff*lamp.w/(3.8*r2);
      }
     }
     if(placePower>.001&&all(greaterThan(railWorld,roomMin))&&all(lessThan(railWorld,roomMax))){
      for(int room=0;room<${maxRooms};room++){
       if(room>=roomCount)break;
       mat4 f=roomFrames[room];
       vec3 local=(f*vec4(railWorld,1.0)).xyz;
       vec4 shape=roomShape[room];
       vec4 windows=roomWindows[room];
       bool indoors=abs(local.x)<shape.x-.09&&abs(local.z)<windows.w-.085&&local.y>.18&&local.y<shape.y+.26;
       float mask=indoors?.58:houseWindow(local,shape,windows);
       if(mask<.001)continue;
       vec3 delta=vec3(0.,shape.y,0.)-local;
       float r2=max(.25,dot(delta,delta));
       vec3 worldDir=vec3(dot(f[0].xyz,delta),dot(f[1].xyz,delta),dot(f[2].xyz,delta));
       float facing=max(0.0,dot(normal,normalize(mat3(viewMatrix)*worldDir)));
       reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.61,.29)*placePower*mask*facing*(1.-smoothstep(20.,59.,r2))*6.0/r2;
      }
     }
    `);
   };
   material.customProgramCacheKey=()=>key+':window-transport';
   return material;
  }
  return {enable,registerHouse,registerStation,update(cars,level,camera,focus,trainLevel=level){
   power.value=trainLevel;placePower.value=level;
   if(level>0)updateHouses(camera,focus);
   if(trainLevel<=0)return;
   boundsMin.set(Infinity,Infinity,Infinity);boundsMax.set(-Infinity,-Infinity,-Infinity);
   cars.forEach((car,i)=>{
    if(i===0)return;
    car.updateWorldMatrix(true,false);frames[i-1].copy(car.matrixWorld).invert();
    boundsMin.min(car.position);boundsMax.max(car.position);
   });
   // The cabin shader already rejects fragments outside its local volume.
   // Reject the whole train first; most of the landscape never sees this light.
   boundsMin.addScalar(-10);boundsMax.addScalar(10);
  }};
 }
 root.AlpenbahnAperture={create};
})(globalThis);
