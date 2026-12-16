(async () => {
'use strict';
const q=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), mix=(a,b,t)=>a+(b-a)*t, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
let seed=684235;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}
const range=(a,b)=>mix(a,b,rand());
const world=q('world');
let lastLoadYield=0;
async function loadStep(value,label){
 window.alpenbahnProgress?.(value,label);
 await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 lastLoadYield=performance.now();
}
const mobile=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||
 (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const perf=AlpenbahnPerformance;
perf.installLightFastPath(THREE.ShaderChunk);
perf.installShadowEdge(THREE.ShaderChunk);
const initialPreset=AlpenbahnGraphics.choose(mobile);
let quality=perf.profile(initialPreset);
const resolution=perf.resolutionBudget(mobile);
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});} catch {q('assist').hidden=false;window.alpenbahnReady?.();return;}

renderer.setClearColor(0xa6bbb3);renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
world.append(renderer.domElement);
const shadowBudget=renderer.capabilities.maxTextures>=16?3:0;
const renderErrors=new Set();
renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
 renderErrors.add([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].filter(Boolean).join(' '));
};
renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();q('assist').hidden=false;});
const shadowLights=[];
renderer.domElement.addEventListener('webglcontextrestored',()=>{
 q('assist').hidden=true;
 lighting.invalidate();renderer.shadowMap.needsUpdate=true;
 for(const {shadow} of shadowLights){
  shadow.map?.dispose();shadow.map=null;shadow.needsUpdate=true;
 }
});
const scene=new THREE.Scene();
const scenery=AlpenbahnScenery.create(THREE);
scene.fog=new THREE.FogExp2(0xacc2bc,.00215);
const camera=new THREE.PerspectiveCamera(42,1,.28,1750);
const lighting=AlpenbahnLight.create(THREE,scene,camera,quality,renderer.capabilities.maxTextureSize);
const snow=AlpenbahnSnowCover.create();
const weather=AlpenbahnWeather.create(THREE,scene,camera,quality,q('weather-badge'));
const {waypoints,stations,lakes,lakeDistance,world:extent,streams}=AlpenbahnRoute;
const {MAX_EARTHWORK}=AlpenbahnAlignment;
const terrain=AlpenbahnTerrain;
await loadStep(21,'Strecke und Tunnel werden vermessen …');
const track=AlpenbahnAlignment.survey(THREE,waypoints,terrain,AlpenbahnRoute);
track.arcLengthDivisions=12000;track.updateArcLengths();
const length=track.getLength(),samples=Math.ceil(length/.84);
const route=Array.from({length:samples},(_,i)=>track.getPointAt(i/samples));
const tunnel=AlpenbahnTunnel.create(THREE,track,length,AlpenbahnRoute.tunnels,terrain);
const aperture=AlpenbahnAperture.create(THREE);
const glare=AlpenbahnGlare.create(THREE,scene,camera);
// Index track segments. Interpolating height across each segment keeps the
// clearance profile continuous, including where grade changes.
const corridor=new Map(),cell=10,key=(x,z)=>x*65536+z;
for(const [i,p] of route.entries()){
 const b=route[(i+1)%route.length],k=key(Math.floor(p.x/cell),Math.floor(p.z/cell));
 if(!corridor.has(k))corridor.set(k,[]);const ex=b.x-p.x,ez=b.z-p.z,span=Math.hypot(ex,ez);
 corridor.get(k).push([p,b,i,ex,ez,1/(ex*ex+ez*ez||1),1/(span||1)]);
}
// Ground sampling asks about the same empty corridor cells hundreds of
// thousands of times. Reject them before scanning up to 49 map entries.
const trackRegion=new Set();
for(const k of corridor.keys())for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++)trackRegion.add(k+key(dx,dz));
function nearTrack(x,z,radius=19){
 const cx=Math.floor(x/cell),cz=Math.floor(z/cell);let d2=radius*radius,railY=null,along=null,signed=0;
 const rings=Math.ceil(radius/cell);
 if(rings<=3&&!trackRegion.has(key(cx,cz)))return {dist:radius,railY,along,signed};
 for(let dz=-rings;dz<=rings;dz++)for(let dx=-rings;dx<=rings;dx++){
  const bin=corridor.get(key(cx+dx,cz+dz));if(!bin)continue;
  for(const [a,b,i,ex,ez,invLength2,invLength] of bin){
   const u=clamp(((x-a.x)*ex+(z-a.z)*ez)*invLength2,0,1);
   const d=(a.x+u*ex-x)**2+(a.z+u*ez-z)**2;
   if(d<d2){d2=d;railY=mix(a.y,b.y,u);along=(i+u)*length/samples;signed=(ex*(z-a.z)-ez*(x-a.x))*invLength;}
  }
 }
 return {dist:Math.sqrt(d2),railY,along,signed};
}
const dtrack=(x,z)=>nearTrack(x,z).dist;
let surface;
const height=(x,z)=>surface.sample(x,z);
function gradeGround(x,z){
 const raw=terrain.height(x,z),near=nearTrack(x,z,27),{dist,railY}=near;
 const portal=tunnel.approach(near.along),keep=tunnel.cover(near.along);
 // Do not change the terrain resolution, folds or shading simply because
 // the track passes a hundred metres below a summit.
 const buried=railY!==null&&(raw-railY>10)&&(keep>.99);
 const folds=1.65*Math.sin(x*.050+z*.035)+.9*Math.cos(z*.073-x*.038)+.36*Math.sin((x-z)*.124);
 let fade=buried?1:smooth(16,26,dist);
 for(const l of lakes)if(Math.abs(x-l.x)<l.rx*1.76&&Math.abs(z-l.z)<l.rz*1.76)
  fade*=smooth(1.44,1.76,lakeDistance(l,x,z));
 for(const r of streams)if(z>=r.from-12&&z<=r.to+12)
  fade*=1-(1-smooth(r.width*2.9,r.width*4.6,Math.abs(x-r.x(z))))*
   smooth(r.from-12,r.from+9,z)*(1-smooth(r.to-9,r.to+12,z));
 const y=raw+folds*fade;
 if(dist>16||keep===1||terrain.waterAt(x,z,raw))return y;
 const cut=(1-keep)*(1-smooth(2.42,5.1+portal*3,dist));
 let ground=mix(y,Math.min(y,railY-.47),cut);
 const bay=stationBay(near);
 if(bay)ground=mix(ground,Math.min(ground,railY-.07),bay);
 return ground;
}
const stops=stations.map(st=>{
 const [x,z]=st.point;
 const index=route.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(route[best].x-x)**2+(route[best].z-z)**2?i:best,0);
 return {...st,at:index*length/samples};
}).sort((a,b)=>a.at-b.at);
const service=AlpenbahnMotion.service(length,stops.map(st=>st.at),stops[0].at-AlpenbahnMotion.CRUISE*AlpenbahnMotion.BRAKE_SECONDS/2-13);
const departureKey='alpenbahn.departureStation';
let previousDeparture;
try{previousDeparture=localStorage.getItem(departureKey);}catch{}
const departure=AlpenbahnMotion.chooseDeparture(stops,previousDeparture);
const throttle=AlpenbahnMotion.playback(service,departure.at),speedometer=AlpenbahnSpeedometer.create(q('speed-button'));
function stationBay({along,signed}){
 if(along===null)return 0;
 let mask=0;
 for(const st of stops){
  const delta=((along-st.at+length*1.5)%length)-length*.5;
  if(delta< -34.5||delta>8.5)continue;
  const side=signed*st.side;
  if(side<.30||side>st.width+2.9)continue;
  mask=Math.max(mask,smooth(-34.5,-30.8,delta)*(1-smooth(4.8,8.5,delta))*
   smooth(.30,.86,side)*(1-smooth(st.width+.62,st.width+2.9,side)));
 }
 return mask;
}
const platformSite=(x,z)=>stationBay(nearTrack(x,z))>.04;
const clr=c=>new THREE.Color(c);
const paletteWeights=AlpenbahnLandform.build(lakes,lakeDistance),paperColors=new Map();
function shade(x,y,z,slope,jitter,swatch,tone=1){
 const color=clr(0);
 for(const [palette,weight] of paletteWeights(x,y,z,slope,jitter)){
  if(weight<=.001)continue;
  const ink=palette[swatch];
  if(!paperColors.has(ink))paperColors.set(ink,clr(ink));
  const c=paperColors.get(ink);
  color.r+=c.r*weight;color.g+=c.g*weight;color.b+=c.b*weight;
 }
 return color.multiplyScalar(tone);
}
const terrainPalette=(x,y,z,slope)=>[shade(x,y,z,slope,0,0).getHex()];
function faceColor(a,b,c,detail){
 const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
 const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2];
 const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
 const slope=1-Math.abs(ny)/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
 return shade(x,y,z,slope,range(-1.8,1.8),Math.floor(rand()*4),range(.976,1.024));
}
async function ground(){
 const incomingSeed=seed;
 surface=AlpenbahnSurface.create(extent,gradeGround,(x,z)=>{
  const near=nearTrack(x,z);
  const portal=tunnel.approach(near.along);
  const deep=tunnel.cover(near.along)>.99&&terrain.height(x,z)-near.railY>11;
  return (near.dist<11&&!deep)||portal>.30&&near.dist<9||stationBay(near)>0||
   streams.some(r=>z>=r.from-5&&z<=r.to+5&&Math.abs(x-r.x(z))<r.width*2.9+5)||
   lakes.some(l=>Math.abs(x-l.x)<l.rx*1.35&&Math.abs(z-l.z)<l.rz*1.35&&Math.abs(lakeDistance(l,x,z)-1)<.19);
 });
 const {nx,nz,cell}=surface,across=Math.ceil(nx/18);
 const cellWidth=(extent.right-extent.left)/nx,cellDepth=(extent.back-extent.front)/nz;
 const floor=scenery.ground(extent,nx,nz);
 const batches=Array.from({length:across*Math.ceil(nz/18)},()=>({pos:[],col:[]}));
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  if(i===0&&j%8===0&&performance.now()-lastLoadYield>68)await loadStep(29+20*j/nz,'Berge und Täler werden aufgebaut …');
  const batch=batches[Math.floor(j/18)*across+Math.floor(i/18)];
  let bottom=Infinity;
  cell(i,j,(a,b,c)=>{
   bottom=Math.min(bottom,a[1],b[1],c[1]);
   const color=faceColor(a,b,c,true);batch.pos.push(...a,...b,...c);
   for(let n=0;n<3;n++)batch.col.push(color.r,color.g,color.b);
  });
  const x=extent.left+i*cellWidth,z=extent.front+j*cellDepth;
  if(!tunnel.overlaps({min:{x,z},max:{x:x+cellWidth,z:z+cellDepth}}))floor[j*nx+i]=bottom;
 }
 const material=()=>aperture.enable(AlpenbahnPaper.finish(new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),.12));
 const terrainSnow={slope:.25,grain:1};
 const paper=snow.collect(material(),terrainSnow),bore=snow.collect(tunnel.clip(material()),terrainSnow);
 const depth=tunnel.clip(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking}));
 for(const {pos,col} of batches){
  const shape=geometry(pos,col);shape.computeBoundingBox();
  const intersects=tunnel.overlaps(shape.boundingBox);
  const m=new THREE.Mesh(shape,intersects?bore:paper);m.receiveShadow=true;
  m.castShadow=true;if(intersects)m.customDepthMaterial=depth;
  scene.add(m);freezeMesh(m);
 }
 seed=incomingSeed;
}
function geometry(pos,col){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(col)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;}
await loadStep(29,'Berge und Täler werden aufgebaut …');
await ground();
await loadStep(51,'Gewässer, Gleise und Brücken entstehen …');
const waterFx=AlpenbahnWater.create(THREE),mapRivers=[];
for(const lake of lakes){
 const g=lake.shoreLimit?geometry(AlpenbahnWater.lakeFan(lake,AlpenbahnRoute.boundary)):
  new THREE.PlaneGeometry(lake.rx*2.7,lake.rz*2.7,24,24).rotateX(-Math.PI/2);
 const m=new THREE.Mesh(g,waterFx.material(lake.color));
 m.position.set(lake.x,lake.y,lake.z);m.receiveShadow=true;scene.add(m);waterFx.register(m,{lake});
}
for(const stream of streams){
 const ribbon=AlpenbahnWater.ribbon(stream,height);mapRivers.push(ribbon);
 const m=new THREE.Mesh(geometry(ribbon),waterFx.material(lakes.find(l=>l.name===stream.lakeOutlet&&stream.lakeOutlet)?.color??0x648f94));
 m.receiveShadow=true;scene.add(m);waterFx.register(m,{stream});
}

const mat=(color)=>aperture.enable(AlpenbahnPaper.finish(new THREE.MeshLambertMaterial({color,flatShading:true})));
const boxGeo=new THREE.BoxGeometry(1,1,1);function box(parent,material,x,y,z,w,h,d,shadow=true){const m=new THREE.Mesh(boxGeo,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=shadow;parent.add(m);return m;}
function freezeMesh(mesh){
 mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=false;mesh.matrixWorldAutoUpdate=false;
}
function batchArchitecture(){
 scene.updateMatrixWorld(true);
 const clusters=new Map();
 const white=mat(0xffffff),plain=white.customProgramCacheKey();
 const scale=V();
 // Keep shells, posts and beams. Suppress subpixel trim in distant towns.
 function structural(mesh){
  if(mesh.userData.trim)return false;
  scale.setFromMatrixScale(mesh.matrixWorld);
  const {x,y,z}=scale;
  return Math.max(x,y,z)>.95||x*y+y*z+z*x>.19;
 }
 scene.traverse(mesh=>{
  if(!mesh.isMesh||mesh.isInstancedMesh)return;
  if(mesh.geometry!==boxGeo&&!mesh.geometry.userData.repeat)return;
  if(mesh.parent!==scene&&!mesh.parent.userData.staticArchitecture)return;
  const x=mesh.matrixWorld.elements[12],z=mesh.matrixWorld.elements[14];
  const m=mesh.material;
  const tint=mesh.geometry===boxGeo&&m.isMeshLambertMaterial&&!m.map&&!m.transparent&&m.side===THREE.FrontSide&&
   !m.userData.lit&&m!==lampBulb&&m.customProgramCacheKey()===plain;
  const cell=mesh.geometry.userData.repeat?128:48;
  const key=[mesh.geometry.id,Math.floor(x/cell),Math.floor(z/cell),tint?'paper':m.id,mesh.castShadow,mesh.receiveShadow].join(':');
  if(!clusters.has(key))clusters.set(key,[]);
  clusters.get(key).push(mesh);
 });
 for(const [key,meshes] of clusters){
  const tint=key.includes(':paper:');
  if(!tint&&meshes.length<2)continue;
  const shell=[],trim=[];
  for(const mesh of meshes)(structural(mesh)?shell:trim).push(mesh);
  const {material,castShadow,receiveShadow}=meshes[0];
  const m=new THREE.InstancedMesh(meshes[0].geometry,tint?white:material,meshes.length);
  m.castShadow=castShadow;m.receiveShadow=receiveShadow;
  shell.concat(trim).forEach((mesh,i)=>{
   m.setMatrixAt(i,mesh.matrixWorld);
   if(tint)m.setColorAt(i,mesh.material.color);
   mesh.removeFromParent();
  });
  if(tint)scenery.architecture(m,shell.length);
  scene.add(m);freezeMesh(m);
 }
}
const dummy=new THREE.Object3D();
function batch(geo,material,items,shadow=true){const m=new THREE.InstancedMesh(geo,material,items.length);for(let i=0;i<items.length;i++){const [x,y,z,sx,sy,sz,a,color,pitch=0]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(pitch,a||0,0,'YXZ');dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(color!==undefined)m.setColorAt(i,clr(color));}m.castShadow=shadow;m.receiveShadow=true;scene.add(m);m.updateMatrixWorld();m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;return m;}
const wrap=u=>((u%1)+1)%1;
// Reuse the surveyed route and a lazy tangent for repeated rail cross-sections.
// Arbitrary positions still use the original spline, including moving stock.
const routeTangents=new Array(samples);
function loc(u,offset=0){
 const fraction=wrap(u),index=Math.round(fraction*samples),atSample=Math.abs(fraction*samples-index)<1e-8;
 const slot=index%samples;
 const p=atSample?route[slot].clone():track.getPointAt(fraction);
 if(offset===0)return p;
 const t=atSample?(routeTangents[slot]??=track.getTangentAt(slot/samples)):track.getTangentAt(fraction);
 const m=Math.hypot(t.x,t.z)||1;
 p.x-=t.z*offset/m;p.z+=t.x*offset/m;return p;
}
function partition(items,cell){
 const bins=new Map();
 for(const item of items){
  const k=Math.floor(item[0]/cell)+':'+Math.floor(item[2]/cell);
  if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item);
 }
 return [...bins.values()];
}
// Wildflowers, stacked wood and paving used to span the entire map.
function localBatch(geo,material,items,shadow=true){
 for(const mesh of chunked(geo,material,items,shadow,56))scenery.local(mesh,190);
}
function chunked(geo,material,items,shadow=true,cell=64){
 return partition(items,cell).map(items=>batch(geo,material,items,shadow));
}
// The cross-section stays just below the sleepers; its shoulders taper
// into the actual rendered terrain. Bridges and bores keep their own decks.
const ballast=AlpenbahnBallast;
const bedOnLand=ballast.grade(route,terrain.height,p=>tunnel.inside(p),terrain.waterAt,MAX_EARTHWORK);
const ballastFinish=snow.collect(ballast.material(THREE),{amount:.96,slope:.34,grain:.72,geometric:true});
const bedDeck=new THREE.MeshLambertMaterial({color:0x736855,side:THREE.DoubleSide});
const openBedDeck=snow.collect(bedDeck.clone(),{amount:.79,slope:.39,grain:.7});
const bedTints=[0xbab3a4,0xbfb8ab,0xb9b1a3,0xbeb9ad,0xbdb7a9].map(clr);
const random=ballast.noise;
function bedRow(i){
 const u=i/samples,center=route[i%samples],s=i%samples*length/samples;
 return ballast.profile(s,x=>{const p=loc(u,x);return height(p.x,p.z)-center.y;})
  .map(([x,y])=>{const p=loc(u,x);return [p.x,p.y+y,p.z];});
}
let ballastPos=[],ballastCol=[],deckPos=[],coveredDeck=[],row=bedRow(0);
for(let i=0;i<samples;i++){
 const next=bedRow(i+1);
 if(bedOnLand[i]){
  for(let k=0;k<row.length-1;k++){
   const tone=bedTints[Math.floor(random(i*5+k)*bedTints.length)],shade=k===0||k===4?.85:1;
   for(const p of [row[k],next[k],row[k+1],row[k+1],next[k],next[k+1]]){
    ballastPos.push(...p);ballastCol.push(tone.r*shade,tone.g*shade,tone.b*shade);
   }
  }
 }else{
  const a=loc(i/samples,-1.05),b=loc(i/samples,1.05),c=loc((i+1)/samples,-1.05),d=loc((i+1)/samples,1.05);
  const points=tunnel.cover((i+.5)*length/samples)>.99?coveredDeck:deckPos;
  for(const p of [a,c,b,b,c,d])points.push(p.x,p.y-.126,p.z);
 }
 if(i%128===127||i===samples-1){
  for(const [pos,col,finish] of [[ballastPos,ballastCol,ballastFinish],[deckPos,null,openBedDeck],[coveredDeck,null,bedDeck]])if(pos.length){
   const shape=geometry(pos,col);
   if(finish===ballastFinish){
    const uv=new Float32Array(pos.length/3*2);
    for(let i=0,j=0;i<pos.length;i+=3){uv[j++]=pos[i]*.80;uv[j++]=pos[i+2]*.80;}
    shape.setAttribute('uv',new THREE.BufferAttribute(uv,2));
   }
   const mesh=new THREE.Mesh(shape,finish);mesh.receiveShadow=true;scene.add(mesh);freezeMesh(mesh);
  }
  ballastPos=[];ballastCol=[];deckPos=[];coveredDeck=[];
 }
 row=next;
}
const ties=[],coveredTies=[];for(let s=0;s<length;s+=1.17){const p=loc(s/length),t=track.getTangentAt(s/length);(tunnel.cover(s)>.99?coveredTies:ties).push([p.x,p.y-.045,p.z,1.86,.13,.20,Math.atan2(t.x,t.z),rand()<.25?0x736047:0x5c4c3b]);}
chunked(boxGeo,snow.collect(mat(0xffffff),{amount:.73,slope:.48}),ties,false);
chunked(boxGeo,mat(0xffffff),coveredTies,false);
const railProfile=AlpenbahnGear.RAIL_PROFILE;
const railFinish=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
const railColors=[0xa8aaa3,0x676f6a,0x79817a,0x626963].map(clr);
const railSections=side=>Array.from({length:samples},(_,i)=>
 railProfile.map(([x,y])=>{const p=loc(i/samples,side+x);return [p.x,p.y+y,p.z];}));
let railVertices=[],railTint=[];
for(const side of [-.59,.59]){
 const sections=railSections(side);
 let edges=[],colors=[];
 for(let i=0;i<samples;i++){
  const a=sections[i],b=sections[(i+1)%samples];
  for(let k=0;k<railProfile.length;k++){
   const j=(k+1)%railProfile.length,color=railColors[railProfile[k][2]];
   for(const v of [a[k],b[k],a[j],a[j],b[k],b[j]]){
    edges.push(...v);colors.push(color.r,color.g,color.b);
   }
  }
  if(i%128===127||i===samples-1){
   if(side<0){railVertices.push(edges);railTint.push(colors);}
   else{
    const n=Math.floor(i/128);
    const mesh=new THREE.Mesh(geometry(railVertices[n].concat(edges),railTint[n].concat(colors)),railFinish);
    mesh.receiveShadow=true;scene.add(mesh);freezeMesh(mesh);scenery.rails(mesh);
   }
   edges=[];colors=[];
  }
 }
}
railVertices=railTint=null;
// Keep the stone lake viaduct, and span smaller dry hollows with open timber
// supports rather than changing the relief to prop up the ballast.
const deck=mat(0x7d786b),stone=mat(0x9a8f7e),cap=mat(0xab9c83),timber=mat(0x715741);
const supports=[], woodDeck=[],woodRails=[],woodPiers=[],lakeDeck=[],lakeRails=[],lakePiers=[],lakeCaps=[],tarnDeck=[],tarnRails=[],tarnPiers=[],tarnCaps=[];
for(let i=0;i<route.length;i+=2){
 const a=route[i],b=route[(i+2)%samples];
 const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2,bottom=terrain.height(x,z);
 const gap=y-bottom, wet=terrain.waterAt(x,z,bottom);
 if(gap<.15)continue;
 const angle=Math.atan2(b.x-a.x,b.z-a.z),d=Math.hypot(b.x-a.x,b.z-a.z);
 if(!wet&&gap<MAX_EARTHWORK+.20){
  // Low stone embankment, tapered to a ground-relative toe.
  const bodyBottom=y-Math.min(gap+.12,MAX_EARTHWORK+.152);
  supports.push([x,(bodyBottom+y-.152)/2,z,1.93,Math.max(.05,y-.152-bodyBottom),d+.09,angle,0x897d66]);
  continue;
 }
 const longBridge=wet===AlpenbahnRoute.greatLake||(x>824&&x<934&&z>290&&z<469&&gap>1.3);
 const overLake=longBridge||!!wet?.bridge;
 if(longBridge)lakeDeck.push([x,y-.38,z,2.52,.46,d+.08,angle]);
 else if(overLake)tarnDeck.push([x,y-.285,z,2.50,.28,d+.055,angle]);
 else woodDeck.push([x,y-.285,z,2.50,.28,d+.055,angle]);
 for(const side of [-1,1]){
  const railX=x+side*Math.cos(angle)*1.15,railZ=z-side*Math.sin(angle)*1.15;
  if(longBridge)lakeRails.push([railX,y-.070,railZ,.13,.19,d+.075,angle]);
  else if(overLake)tarnRails.push([railX,y-.058,railZ,.135,.18,d+.065,angle]);
  else woodRails.push([railX,y-.058,railZ,.135,.18,d+.065,angle]);
 }
 if(i%(longBridge?18:overLake?10:4)===0){
  if(longBridge){
   const base=height(x,z)-.23,top=y-.60;
   lakePiers.push([x,(base+top)/2,z,1.57,top-base,1.13,angle]);
   lakeCaps.push([x,y-.58,z,2.31,.27,1.65,angle]);
  }else if(overLake){
   tarnPiers.push([x,(bottom+y-.40)/2,z,1.76,y-.4-bottom,.80,angle]);
   tarnCaps.push([x,y-.49,z,2.15,.22,1.14,angle]);
  }else{
   for(const side of [-1,1]){
    const px=x+side*Math.cos(angle)*.84,pz=z-side*Math.sin(angle)*.84,base=height(px,pz);
    if(base<y-.35)woodPiers.push([px,(base+y-.33)/2,pz,.19,y-.33-base,.19,angle]);
   }
  }
 }
}
chunked(boxGeo,mat(0xffffff),supports);
for(const [pieces,material] of [[lakeDeck,deck],[lakeRails,cap],[lakePiers,stone],[lakeCaps,cap],[tarnDeck,deck],[tarnRails,cap],[tarnPiers,stone],[tarnCaps,cap]])chunked(boxGeo,material,pieces);
for(const pieces of [woodDeck,woodRails,woodPiers])chunked(boxGeo,timber,pieces);
tunnel.build(scene,geometry,mat,box,loc);
await loadStep(63,'Dörfer und alpines Gelände werden eingerichtet …');
const village=AlpenbahnVillage.create({THREE,scene,height,terrain,lakes,dtrack,platformSite,stops,length,loc,mat,box,geometry,batch:localBatch,snow,registerHouse:aperture.registerHouse,registerGlare:glare.add});
const nearHouse=perf.proximity(village.houses.map(({g})=>({x:g.position.x,z:g.position.z,radius:Math.sqrt(27)})));
const insideHouseFootprint=perf.proximity(village.houses.map(({g,w})=>({x:g.position.x,z:g.position.z,radius:w*.43})));
// Surface placement must not treat a deep bore as an exposed railway.
// Check vertical separation against the same track used for placement.
function surfaceTrackDistance(x,z,y=height(x,z)){
 const near=nearTrack(x,z,24);
 if(near.along!==null&&tunnel.cover(near.along)>.99&&y>near.railY+5.25)return 24;
 return near.dist;
}
const waysides=AlpenbahnWaysides.create({THREE,loc,length,stops,height,waterAt:terrain.waterAt,chunked,mat,snow,boxGeo,mobile,
 clear:(x,z)=>surfaceTrackDistance(x,z)>6.2&&!nearHouse(x,z)&&!platformSite(x,z)&&!terrain.waterAt(x,z,height(x,z))});
const lookoutBenches=AlpenbahnBenches.create({THREE,scene,height,box,mat,snow,geometry,
 clear:(x,z)=>surfaceTrackDistance(x,z)>6.5&&!nearHouse(x,z)&&!platformSite(x,z)&&!terrain.waterAt(x,z,height(x,z))&&
 !waysides.sites.some(b=>(b.x-x)**2+(b.z-z)**2<36)});
const makeBench=AlpenbahnBenches.target;
const benches=[...lookoutBenches.benches,...waysides.benches.map(({g,name,eye,w,d,h})=>makeBench(g,name,eye??[0,1.22,.025],[0,-.045,1],w??1.66,d??.61,h??.90))];
const nearWayside=perf.proximity([...waysides.sites.map(({x,z})=>({x,z,radius:3.85})),...lookoutBenches.sites.map(({x,z})=>({x,z,radius:2.55}))]);
const trees=[], larches=[], birches=[], trunks=[], treeColors=[0x304a30,0x3e5936,0x405636,0x485c3a,0x314934,0x4c6039];
const groves=[[-28,48,16,10,65],[-63,15,12,24,68],[-15,-47,30,11,113],[61,12,10,26,73],[59,-33,17,14,57],[-76,-41,18,26,88],[86,-47,18,16,58],[-9,9,13,9,29],[25,3,9,12,30],[-102,-64,28,21,75],[101,-31,20,19,69],[-55,83,27,21,75],[39,80,31,20,81],[-934,-134,49,32,280],[-873,197,58,27,370],[-746,311,55,49,430],[-1075,115,47,37,278],[-1010,363,46,74,330],[-883,465,52,34,292],[-778,438,34,26,192],[-895,248,44,41,183],[823,579,43,33,210],[843,248,34,21,145],[-308,366,38,28,192],[-442,790,56,30,225],[-112,69,24,28,87],[91,64,15,26,54],[141,63,38,19,100],[211,2,24,44,86],[194,-108,20,35,110],[90,-164,37,18,115],[14,-196,27,42,110],[-120,-282,29,28,95],[-155,-181,30,40,107],[-190,-81,34,32,90],[-118,-34,22,32,76],[-31,-250,24,22,70],[-17,-312,39,22,66],[253,-123,32,31,86]];
const placed=new Map(),sampleGrove=AlpenbahnBackcountry.grovePoint;
function crowd(x,z){
 const gx=Math.floor(x/2),gz=Math.floor(z/2);
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
  const p=placed.get(key(gx+i,gz+j));
  if(p&&(p[0]-x)**2+(p[1]-z)**2<2.8)return true;
 }
 return placed.has(key(gx,gz));
}
for(const [cx,cz,rx,rz,n] of groves){for(let i=0;i<n*5.2;i++){
 const point=sampleGrove(rand,cx,cz,rx,rz);if(!point)continue;
 const [x,z]=point,y=height(x,z);
 if(y>35||nearHouse(x,z)||nearWayside(x,z)||terrain.waterAt(x,z,y)||platformSite(x,z)||surfaceTrackDistance(x,z,y)<3.3||crowd(x,z))continue;
 placed.set(key(Math.floor(x/2),Math.floor(z/2)),point);const h=range(1.8,5.9),w=h*range(.28,.44),phase=range(0,6.28),color=treeColors[Math.floor(rand()*treeColors.length)];
 const kind=(i+Math.round(cx*31))%9;
 if(kind===1||kind===-1){
  birches.push([x,y+h*.66,z,w*1.14,h*.70,w*.92,phase,[0x889c5d,0x9ea763,0x7d985c][i%3]]);
  trunks.push([x,y+h*.27,z,.115,h*.54,.115,phase,0x785941]);
 }else if(Math.abs(kind)===3||Math.abs(kind)===5){
  larches.push([x,y+h*.54,z,w,h,w,phase,[0x637b42,0x788749,0x586e3c][i%3]]);
  trunks.push([x,y+h*.18,z,.14,h*.36,.14,phase,0x665342]);
 }else{
  trees.push([x,y+h*.54,z,w,h,w,phase,color]);trunks.push([x,y+h*.14,z,.14,h*.28,.14,phase,0x665342]);
 }
}}
const moreForest=[
 [-318,366,125,94,1520],[-511,480,112,75,1180],[-579,621,86,127,1640],[-441,792,139,92,1450],
 [-128,822,137,104,1010],[135,813,142,88,860],[469,774,131,105,990],[691,578,111,113,1390],
 [633,265,131,74,850],[381,143,148,72,920],[-179,315,94,55,480],[253,719,93,61,660],
 // Irregular treelines frame the new views without obscuring the lakes.
 [585,35,111,85,395],[823,-152,144,107,475],[978,-471,121,172,590],
 [485,-906,159,81,285],[294,-763,156,78,300],[-17,-753,74,164,335],
 [379,-429,59,106,180],[553,-348,59,98,253],[481,-211,81,67,255]
];
const moss=new Map(),bigFir=[],highPine=[],newBark=[],deadwood=[],twigs=[];
for(const [cx,cz,rx,rz,count] of moreForest){
 for(let i=0;i<count*(mobile?3.5:5.0);i++){
  const point=sampleGrove(rand,cx,cz,rx,rz);if(!point)continue;
  const [x,z]=point,a=range(0,Math.PI*2);
  const gx=Math.floor(x/2.5),gz=Math.floor(z/2.5),k=key(gx,gz);
  if(moss.has(k)||crowd(x,z)||nearHouse(x,z)||nearWayside(x,z)||platformSite(x,z))continue;
  const y=height(x,z);if(y>64||surfaceTrackDistance(x,z,y)<3.15||terrain.waterAt(x,z,y)||Math.abs(y-height(x+1.15,z+.9))>1.3)continue;
  moss.set(k,true);
  const h=range(2.4,8.0),w=h*range(.28,.37),color=treeColors[Math.floor(rand()*treeColors.length)];
  (i%6===0?highPine:bigFir).push([x,y+h*.63,z,w,h,w,a,color]);
  newBark.push([x,y+h*.23,z,.13+h*.027,h*.46,.13+h*.027,a,[0x614534,0x725440,0x514333][i%3]]);
  if(i%12===0){
   const log=range(.8,2.4);
   const x0=x+.3,z0=z+.2;
   const ex=Math.sin(a)*log*.5,ez=Math.cos(a)*log*.5;
   if(Math.abs(height(x0-ex,z0-ez)-height(x0+ex,z0+ez))<.22){
    const base=Math.min(height(x0-ex,z0-ez),height(x0,z0),height(x0+ex,z0+ez))+.105;
    deadwood.push([x0,base,z0,.22,.21,log,a,0x69543e],[x0+ex*.99,base,z0+ez*.99,.206,.193,.026,a,0xb68b5e]);
   }
   for(let j=0;j<3;j++){
    const xx=x+range(-.6,.6),zz=z+range(-.7,.7);
    twigs.push([xx,height(xx,zz)+.019,zz,.052,.063,range(.25,.68),a+j*1.6,0x594531]);
   }
  }
 }
}
const forestMat=mat(0xffffff), snowyFir=snow.collect(mat(0xffffff),{amount:1,slope:-.12,grain:.35});
chunked(new THREE.ConeGeometry(.52,1,6),snowyFir,bigFir);
chunked(new THREE.ConeGeometry(.59,1,7),snowyFir,highPine);
chunked(boxGeo,forestMat,newBark);
chunked(boxGeo,forestMat,deadwood,false);
chunked(boxGeo,forestMat,twigs,false);
const tiered=new THREE.LatheGeometry([
 new THREE.Vector2(.03,-.49),new THREE.Vector2(.49,-.40),new THREE.Vector2(.28,-.35),
 new THREE.Vector2(.44,-.15),new THREE.Vector2(.22,-.13),new THREE.Vector2(.34,.08),
 new THREE.Vector2(.15,.10),new THREE.Vector2(.23,.25),new THREE.Vector2(.0,.50)
],7);
const winds=[[new THREE.ConeGeometry(.52,1,5),trees],[tiered,larches],[new THREE.IcosahedronGeometry(.55,0),birches]].map(([geo,items])=>{
 const material=snow.collect(mat(0xffffff),{amount:1,slope:-.08,grain:.38});
 return partition(items,96).map(items=>{
  const crown=batch(geo,material,items);crown.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  crown.computeBoundingSphere();crown.boundingSphere.radius+=1;
  return {bounds:crown.boundingSphere,animate:AlpenbahnPaper.wind(THREE,crown,items)};
 });
}).flat();
const breeze=(time,focus)=>{
 for(const {bounds,animate} of winds)
  if(focus.distanceToSquared(bounds.center)<(bounds.radius+145)**2)animate(time);
};
chunked(boxGeo,mat(0xffffff),trunks,true,80);
const rocks=[];for(let i=0;i<360;i++){const x=range(-238,238),z=range(-322,105),y=height(x,z);if(dtrack(x,z)<2.9||lakes.some(l=>y<l.y+.2&&!l.sea&&lakeDistance(l,x,z)<1.4)||platformSite(x,z)||y>30)continue;const s=range(.25,1.35);rocks.push([x,y-.025,z,s,s*.57,s*.81,range(0,6.28),rand()>.5?0x9c9b7a:0x8c8a6e]);}chunked(new THREE.DodecahedronGeometry(1,0),snow.collect(mat(0xffffff),{slope:.34}),rocks,true,96);
const updateLandscapeDetail=AlpenbahnLandscapeDetail.create({THREE,height,waterAt:terrain.waterAt,lakes,route,batch,geometry,mobile,snow,
 clear:(x,z)=>surfaceTrackDistance(x,z)>5.2&&!nearHouse(x,z)&&!nearWayside(x,z)&&!platformSite(x,z)});
const updateBackcountry=AlpenbahnBackcountry.create({THREE,extent,height,waterAt:terrain.waterAt,chunked,mat,geometry,mobile,lakes,streams,route,snow,
 clear:(x,z)=>surfaceTrackDistance(x,z)>6.5&&!nearHouse(x,z)&&!nearWayside(x,z)&&!platformSite(x,z)});
for(const {g,name,eye,w,d,h} of [...village.benches,...updateBackcountry.benches])benches.push(makeBench(g,name,eye,undefined,w,d,h));
const animateWildlife=AlpenbahnWildlife.create({THREE,scene,height,waterAt:terrain.waterAt,
 clear:(x,z)=>surfaceTrackDistance(x,z)>2.8&&!nearWayside(x,z)&&!platformSite(x,z),box,mat,geometry,batch:localBatch,snow});
const hamletDetail=AlpenbahnHamletDetails.create({THREE,scene,height,loc,length,stops,chunked,mat,box,snow,mobile,
 clear:(x,z)=>surfaceTrackDistance(x,z)>6.4&&!nearHouse(x,z)&&!nearWayside(x,z)&&!platformSite(x,z)&&!terrain.waterAt(x,z,height(x,z)),
 lineClear:(x,z)=>dtrack(x,z)>3.1&&!nearHouse(x,z)&&!platformSite(x,z)&&!tunnel.inside({x,z})&&!terrain.waterAt(x,z,height(x,z))});
// A little railway history: lineside huts and red-tipped boundary posts.
const post=[];for(let d=38;d<length;d+=52){
 const p=loc(d/length,-2.14),y=height(p.x,p.z);
 if(!terrain.waterAt(p.x,p.z,y)&&!tunnel.inside(p)&&Math.abs(y-p.y)<.8){
  post.push([p.x,y+.26,p.z,.12,.52,.12,0,0x927c5d]);
  post.push([p.x,y+.53,p.z,.144,.082,.135,0,0xb64f37]);
 }
}
chunked(boxGeo,mat(0xffffff),post,true,96);

await loadStep(75,'Lok und Wagen werden zusammengesetzt …');
const red=mat(0xad4938), roof=mat(0x9b5140), redShade=mat(0x963c32), sill=mat(0x482f29),  windowTrim=mat(0xe4cfad), tyre=mat(0x343936), head=mat(0xffc079), tail=mat(0x682b25);
function chamfer(w,d,b){
 const s=new THREE.Shape(),a=w/2,k=d/2;
 s.moveTo(-a+b,-k);s.lineTo(a-b,-k);s.lineTo(a,-k+b);s.lineTo(a,k-b);s.lineTo(a-b,k);s.lineTo(-a+b,k);s.lineTo(-a,k-b);s.lineTo(-a,-k+b);s.closePath();
 const geo=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});geo.rotateX(-Math.PI/2);return geo;
}
function body(parent,geo,material,y,h){const m=new THREE.Mesh(geo,material);m.position.y=y;m.scale.y=h;m.castShadow=true;m.receiveShadow=true;parent.add(m);}
const {COACH_RADIUS,RAIL_Y}=AlpenbahnGear;
const coachWheels=[];let coachRoll=0;
const wheelGeo=new THREE.CylinderGeometry(COACH_RADIUS,COACH_RADIUS,.145,14);wheelGeo.rotateZ(Math.PI/2);
function weldVehicle(car){
 const groups=new Map();
 car.updateMatrixWorld(true);
 const separate=[];
 car.children.forEach(mesh=>{
  if(!mesh.isMesh||mesh.material.map||mesh.material.isShaderMaterial){separate.push(mesh);return;}
  const key=mesh.material.uuid+":"+mesh.castShadow+":"+mesh.receiveShadow;
  if(!groups.has(key))groups.set(key,{material:mesh.material,cast:mesh.castShadow,receive:mesh.receiveShadow,pos:[],norm:[]});
  const group=groups.get(key),g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  for(const n of g.attributes.position.array)group.pos.push(n);
  for(const n of g.attributes.normal.array)group.norm.push(n);
  g.dispose();
 });
 car.clear();
 if(separate.length)car.add(...separate);
 for(const {material,cast,receive,pos,norm} of groups.values()){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
  const mesh=new THREE.Mesh(g,material);mesh.castShadow=cast;mesh.receiveShadow=receive;car.add(mesh);
 }
}
// A continuous roof-to-floor coach shell with openings only at the windows.
const {stock,sill:windowSill,lintel,ceiling,spacing,paneWidth,bevel,windowFrame}=AlpenbahnInterior;
const windowY=(windowSill+lintel)/2;

const vehicles=[], vehicleEnvelopes=[], liningStripe=mat(0xcfaa76), roofEdge=mat(0x773b31), folds=mat(0x853b32), hub=mat(0x827363);
const coal=mat(0x32443e), iron=mat(0x454947), brass=mat(0xc5a36d), brick=mat(0x9f4d39);
let animateGear,previousDistance=null,crank=0;
function steamEngine(car,w,d){
 const end=d/2;
 const tank=mat(0x416456),gold=mat(0xc2a570), enamel=mat(0x273b34), warm=mat(0xdac6a0);
 const turned=(material,x,y,z,top,bottom,h,n=12)=>{
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,n),material);
  mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;car.add(mesh);return mesh;
 };
 const pipe=(material,points,r)=>{
  const curve=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,12,r,5,false),material);
  mesh.castShadow=true;car.add(mesh);
 };
 const axial=(material,x,y,z,r,h,n=14)=>{const m=turned(material,x,y,z,r,r,h,n);m.rotation.x=Math.PI/2;return m;};
 // Short Alpine tank engine: jade saddle tanks, red running plate and
 // black smokebox, with restrained cream lining to tie it to the coaches.
 box(car,brick,0,.77,0,w,.17,d-.04);
 box(car,iron,0,.86,.63,1.93,.085,3.54);
 axial(coal,0,1.31,.67,.514,2.77,18);
 axial(enamel,0,1.31,1.87,.509,.89,18);
 for(const z of [-.47,.12,.87,1.18,1.45])axial(z===1.45?iron:gold,0,1.31,z,.525,.036,18);
 axial(iron,0,1.31,2.305,.472,.095,18);
 axial(enamel,0,1.31,2.354,.419,.038,18);
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5;axial(gold,.372*Math.cos(a),1.31+.372*Math.sin(a),2.376,.024,.024,7);
 }
 axial(brass,0,1.31,2.39,.069,.056,10);
 box(car,brass,.037,1.358,2.426,.154,.034,.025,false).rotation.z=.62;
 for(const y of [1.115,1.504])box(car,iron,-.355,y,2.39,.18,.047,.05);
 // Tapered chimney with a rolled lip, two domes and twin safety valves.
 // Lower the saddle into the round smokebox: the flange meets the
 // surface across its full width, not just at the top centerline.
 turned(enamel,0,1.820,1.79,.195,.242,.23);
 turned(iron,0,1.751,1.79,.246,.254,.067);
 turned(enamel,0,2.251,1.79,.131,.184,.69);
 turned(iron,0,2.596,1.79,.191,.144,.105);
 turned(enamel,0,2.658,1.79,.193,.193,.029);
 const lip=new THREE.Mesh(new THREE.RingGeometry(.128,.194,16),iron);
 lip.rotation.x=-Math.PI/2;lip.position.set(0,2.675,1.79);car.add(lip);
 turned(mat(0x171d1a),0,2.648,1.79,.124,.124,.012);
 turned(tank,0,1.972,.38,.163,.239,.28);
 turned(gold,0,2.135,.38,.149,.169,.059);
 turned(tank,0,1.945,-.25,.134,.21,.23);
 for(const x of [-.085,.085])turned(brass,x,2.097,-.30,.034,.047,.135,8);
 const cabRoof=snow.collect(mat(0x273b34),{amount:.94,grain:.61,layer:"train"});
 // Cab and coal bunker: folded roof, window frames, step treads and grab rails.
 const roofShell=new THREE.Mesh(geometry(AlpenbahnInterior.cabRoof()),cabRoof);
 roofShell.castShadow=roofShell.receiveShadow=true;car.add(roofShell);car.userData.cabRoof=cabRoof;
 for(const side of [-1,1])box(car,tank,side*(w/2-.046),1.01,-1.53,.092,.40,1.69);
 box(car,tank,0,1.47,-2.36,w-.07,1.25,.092);
 box(car,tank,0,1.99,-.75,1.77,.16,.11);
 box(car,tank,0,1.001,-.75,1.77,.28,.11);
 for(const side of [-1,1]){
  const x=side*.884;
  box(car,tank,x,1.293,-.095,.256,.716,1.40);
  box(car,warm,side*1.019,1.515,-.095,.012,.024,1.32,false);
  box(car,warm,side*1.019,1.035,-.095,.012,.024,1.32,false);
  for(const z of [-.748,.56])box(car,warm,side*1.019,1.275,z,.012,.48,.023,false);
  box(car,enamel,side*.797,1.675,.274,.25,.065,.26);
  turned(brass,side*.81,1.742,.23,.09,.116,.085);
  box(car,gold,side*1.029,1.292,-.12,.014,.134,.42,false);
  box(car,enamel,side*1.04,1.292,-.12,.013,.103,.384,false);
  // Raised numerals made of paper strips keep the model texture-free.
  const label=side*1.049;
  for(const z of [-.238,-.172])box(car,warm,label,1.292,z,.009,.071,.013,false);
  for(const y of [1.259,1.325])box(car,warm,label,y,-.205,.009,.012,.079,false);
  box(car,warm,label,1.292,-.075,.009,.074,.013,false);
  box(car,warm,label,1.324,-.09,.009,.012,.044,false);
  for(const z of [-2.26,-.77])box(car,tank,x,1.4925,z,.13,.715,.133);
  box(car,tank,x,1.95,-1.515,.13,.20,1.623);
  box(car,warm,side*.954,1.197,-1.51,.025,.044,1.47,false);
  box(car,tank,side*.768,1.62,-.759,.272,.56,.11);
  box(car,iron,side*.994,2.060,-1.50,.028,.058,1.83);
  for(const y of [.426,.619])box(car,iron,side*.991,y,-1.91,.261,.048,.29);
  pipe(gold,[[side*.97,1.14,-1.73],[side*1.052,1.20,-1.73],[side*1.052,1.70,-1.73],[side*.97,1.75,-1.73]],.020);
  pipe(gold,[[side*.363,1.46,2.09],[side*.486,1.51,1.91],[side*.517,1.55,1.39],[side*.489,1.55,.97],[side*.46,1.53,.81]],.018);
  pipe(iron,[[side*.49,1.10,1.82],[side*.66,1.01,1.75],[side*.68,.69,1.93]],.061);
  const hood=axial(iron,side*.57,1.004,end-.013,.147,.165,12);
  hood.castShadow=true;
  axial(brass,side*.57,1.004,end+.067,.128,.045,12);
  const glass=axial(head,side*.57,1.004,end+.093,.094,.035,12);
  glass.castShadow=false;
  axial(enamel,side*.59,.708,end+.089,.097,.24,10);
  turned(iron,side*.64,.787,-2.36,.097,.103,.071,9);
 }
 box(car,gold,0,2.283,-1.55,.198,.039,.66);
 box(car,brick,0,.773,end+.038,1.91,.15,.145);
 box(car,warm,0,.813,end+.114,1.78,.036,.014,false);
 box(car,iron,0,.668,end+.18,.187,.109,.275);
 box(car,iron,0,.64,-end-.18,.23,.12,.58);
 animateGear=AlpenbahnGear.create(THREE,car,box,mat,weldVehicle);
}
const carriageSkin=mat(red.color);carriageSkin.side=THREE.DoubleSide;
const plate=document.createElement('canvas');plate.width=512;plate.height=100;
const plateInk=plate.getContext('2d');
plateInk.fillStyle='#9c4939';plateInk.fillRect(0,0,512,100);
plateInk.strokeStyle='#ecc78c';plateInk.lineWidth=4;plateInk.strokeRect(4,4,504,92);
plateInk.font='bold 54px Georgia';plateInk.fillStyle='#f0d7a4';plateInk.textAlign='center';plateInk.textBaseline='middle';
plateInk.fillText('ALPENBAHN',256,53,446);
const plateTexture=new THREE.CanvasTexture(plate);plateTexture.colorSpace=THREE.SRGBColorSpace;
plateTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
const plateMaterial=new THREE.MeshLambertMaterial({map:plateTexture});
const plateGeometry=new THREE.PlaneGeometry(1.09,.213);
for(const [i,{w,d,windows}] of stock.entries()){
 const loco=i===0,end=d/2;
 const car=new THREE.Group();scene.add(car);vehicles.push(car);
 if(loco){
  steamEngine(car,w,d);
  vehicleEnvelopes.push(car.children.filter(m=>m.isMesh&&m.castShadow&&(m.geometry===boxGeo||m.material===car.userData.cabRoof)));
  continue;
 }
 const startShell=car.children.length;
 const frame=AlpenbahnInterior.underframe;
 body(car,chamfer(w,d,bevel),sill,frame.bottom,frame.top-frame.bottom);
 const skin=new THREE.Mesh(geometry(AlpenbahnInterior.shell(w,d,windows)),carriageSkin);
 skin.castShadow=skin.receiveShadow=true;car.add(skin);
 body(car,chamfer(w+.04,d+.045,.27),roofEdge,ceiling,.075);
 vehicleEnvelopes.push(car.children.slice(startShell));
 const frostedRoof=snow.collect(mat(roof.color),{amount:.94,grain:.79,layer:"train",vehicle:i});
 body(car,chamfer(w-.02,d-.05,.28),frostedRoof,ceiling+.076,.076);
 body(car,chamfer(w-.33,d-.18,.29),frostedRoof,ceiling+.153,.075);
 for(const side of [-1,1]){
  const x=side*(w/2-windowFrame.inset);
  for(const z of windows){
   for(const y of [windowSill,lintel])box(car,windowTrim,x,y,z,windowFrame.depth,windowFrame.railHeight,paneWidth+.068);
   for(const dz of [-paneWidth/2,paneWidth/2])box(car,windowTrim,x,windowY,z+dz,windowFrame.depth,lintel-windowSill-windowFrame.railHeight,windowFrame.jambWidth);
   box(car,windowTrim,side*(w/2+.026),windowSill-.027,z,.066,.029,paneWidth+.092,false);
  }
  box(car,liningStripe,side*(w/2+.002),windowSill-.101,0,.026,.023,d-.51,false);
  box(car,folds,side*(w/2+.002),.54,0,.026,.048,d-.51,false);
  box(car,redShade,side*(w*.5+.006),.735,0,.031,.236,1.115,false);
  const label=new THREE.Mesh(plateGeometry,plateMaterial);
  label.position.set(side*(w*.5+.030),.735,0);label.rotation.y=side*Math.PI/2;
  label.receiveShadow=true;car.add(label);
  for(const z of [-end+.32,end-.32]){
   box(car,folds,side*(w/2+.006),.727,z,.038,.325,.025);
   for(const y of [.60,.855])box(car,liningStripe,side*(w/2+.020),y,z,.025,.023,.058,false);
  }
  for(const z of [-1.52,1.52]){
   const wheel=new THREE.Group();wheel.position.set(side*.62,RAIL_Y+COACH_RADIUS,z);car.add(wheel);
   const m=new THREE.Mesh(wheelGeo,tyre);wheel.add(m);
   for(let j=0;j<5;j++){
    const a=j*Math.PI*2/5;
    const spoke=box(wheel,hub,side*.077,Math.cos(a)*.11,Math.sin(a)*.11,.023,.20,.030,false);
    spoke.rotation.x=a;
   }
   box(wheel,hub,side*.090,0,0,.045,.112,.112,false);
   coachWheels.push(wheel);
  }
 }
 for(const side of [-1,1]){
  const z=side*(end+.012);
  box(car,folds,0,1.165,z,.576,1.322,.052);
  box(car,redShade,0,1.165,z+side*.027,.484,1.22,.023);
  for(const x of [-.31,.31]){
   box(car,liningStripe,x,1.073,z+side*.04,.021,.373,.060);
   for(const y of [.899,1.24])box(car,liningStripe,x,y,z+side*.020,.036,.035,.060,false);
  }
  box(car,sill,0,.460,z+side*.072,.67,.085,.20);
 }
 if(i===5)for(const side of [-1,1])box(car,tail,side*.57,.76,-end-.027,.13,.11,.06,false);
 if(i<stock.length-1)box(car,sill,0,.35,-end-.16,.31,.16,.51,false);
}
const interior=AlpenbahnInterior.create(THREE,box,mat,vehicles,scene,shadowBudget>0);
for(let car=0;car<vehicles.length;car++){
 const band=AlpenbahnInterior.lightBand;
 const z=car===0?-1.49:0,length=car===0?1.34:stock[car].d-2*band.inset-.168;
 glare.add(vehicles[car],[0,car===0?1.911:band.y-.049,z],null,0xffcb8b,'strip',length);
}
const occlusion=glare.occlusion;
for(const [i,vehicle] of vehicles.entries()){
 occlusion.add(vehicle,vehicleEnvelopes[i],true);
 weldVehicle(vehicle);
}
const wet=AlpenbahnWet.create(THREE,scene,height,(x,z,y)=>dtrack(x,z)>2.35&&!terrain.waterAt(x,z,y)&&!tunnel.inside({x,z})&&!platformSite(x,z)&&!nearHouse(x,z),route,stock,vehicles,windowSill,lintel);
const drawSteam=AlpenbahnSteam.create(THREE,scene,tunnel);
let view=0,room=null;const seatLook=AlpenbahnLook.create();
const names=['Außenansicht','Führerstand','Fenster links','Fenster rechts'];
const cameraButton=q('camera-button');
cameraButton.addEventListener('click',()=>setView(room?0:(view+1)%interior.views.length));
function setView(next,house=null){
 view=next;room=house;gestures.reset();seatLook.reset();initialized=false;
 soundscape.reset();
 document.body.dataset.view=room?.kind==='bench'?"bench":room?"house":view?"inside":"outside";
 canvas.classList.remove("house-target");
 q('view-name').textContent=room?room.name:names[view];
 cameraButton.title=names[view]+' · Nächste Ansicht: '+names[(view+1)%names.length];
 cameraButton.setAttribute('aria-label',room?'Zurück zum Zug':'Kamera wechseln. Aktuell: '+names[view]);
 if(room)cameraButton.title='Zurück zum Zug';
}
const zoomLimits=[.205,3.55];
let azimuth=0,elevation=0,zoom=1,panX=0,panY=0,timeOffset=0;
const guide=V(),surfaceFocus=V(),desired=V(),look=V(),camPos=V(),trainDir=V(),offset=V();
let initialized=false;
await loadStep(83,'Die Karte wird vorbereitet …');
const minimap=AlpenbahnMinimap.create(q('minimap'),extent,height,terrain.waterAt,route,
 stops.map(s=>({...s,total:length})),u=>{
  if(room)setView(0);
  initialized=false;previousDistance=null;drawSteam.reset();soundscape.reset();lighting.invalidate();
  update(0,throttle.seek(u*length));
 },THREE,{terrainPalette,forests:[trees,larches,birches,bigFir,highPine,updateBackcountry.trees].filter(Boolean),houses:village.houses,lakes,rivers:mapRivers});
q('clock-button').addEventListener('click',()=>{timeOffset+=AlpenbahnSolar.DAY_SECONDS/24;});
const canvas=renderer.domElement;
const savePostcard=AlpenbahnGraphics.postcard(q('postcard'),canvas,q('clock'));
canvas.setAttribute('aria-label','Zugansicht. Ziehen zum Umschauen, Häuser oder Holzbänke antippen zum Besuchen.');
canvas.tabIndex=0;
const gestures=AlpenbahnGestures.create(canvas,{move({dx,dy,pointerType,before,after,pan,count,primary}){
 if(view||room){
  if(primary)seatLook.drag(dx,dy,Math.min(canvas.clientWidth,canvas.clientHeight),view===1,pointerType,!room);
 }else if(count===2&&before>4){
  zoom=clamp(zoom*before/Math.max(4,after),...zoomLimits);
  const [px,py]=AlpenbahnLook.exteriorPan(dx,dy,pointerType,.0014);
  panX=clamp(panX+px,-.17,.17);panY=clamp(panY+py,-.12,.12);
 }else if(count===1){
  if(pan){
   const [px,py]=AlpenbahnLook.exteriorPan(dx,dy,pointerType,.003);
   panX=clamp(panX+px,-.17,.17);panY=clamp(panY+py,-.12,.12);
  }
  else{
   const [da,de]=AlpenbahnLook.orbitDelta(dx,dy);
   azimuth+=da;elevation=AlpenbahnLook.orbitPitch(.24+elevation+de)-.24;
  }
 }
}});
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented)return;
 if(e.key==='Escape'&&room&&q('graphics-panel').hidden&&!e.defaultPrevented){setView(0);return;}
 if((!view&&!room)||!q('graphics-panel').hidden||e.altKey||e.ctrlKey||e.metaKey)return;
 const step={ArrowLeft:[-28,0],ArrowRight:[28,0],ArrowUp:[0,-28],ArrowDown:[0,28]}[e.key];
 if(!step&&e.key!=='Home')return;
 e.preventDefault();
 if(step)seatLook.drag(...step,390,view===1);else seatLook.reset();
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{
 if((view||room)&&e.ctrlKey)return;
 e.preventDefault();
 if(view||room){
  const px=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
  seatLook.drag(-e.deltaX*px,-e.deltaY*px,Math.min(canvas.clientWidth,canvas.clientHeight),view===1);
 }else zoom=clamp(zoom*Math.exp(e.deltaY*.0011),...zoomLimits);
},{passive:false});
let compact=false,priorProjection,renderWidth=0,renderHeight=0;
function resize(){
 renderWidth=Math.max(1,world.clientWidth);renderHeight=Math.max(1,world.clientHeight);
 compact=renderWidth/renderHeight<.9;
 camera.aspect=renderWidth/Math.max(renderHeight,1);priorProjection=null;camera.updateProjectionMatrix();
 resizeBuffer();
}
function resizeBuffer(){
 const dpr=perf.pixelRatio(renderWidth,renderHeight,window.devicePixelRatio,quality);
 renderer.setDrawingBufferSize(renderWidth,renderHeight,resolution.ratio(dpr));
}
window.addEventListener('resize',resize);resize();
const truckA=V(),truckB=V(),stockPoint=V();
function place(i,u){
 const p=track.getPointAt(wrap(u),stockPoint),m=vehicles[i];
 const halfTruck=1.52/length,a=track.getPointAt(wrap(u-halfTruck),truckA),b=track.getPointAt(wrap(u+halfTruck),truckB);
 m.position.set(p.x,.02+p.y,p.z);
 m.rotation.set(-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),Math.atan2(b.x-a.x,b.z-a.z),0,'YXZ');
}
const aim=V(),seatEye=V(),seatDirection=V();
function projection(near,fov,x=0,y=0){
 if(priorProjection&&priorProjection[0]===near&&priorProjection[1]===fov&&priorProjection[2]===x&&priorProjection[3]===y&&priorProjection[4]===camera.aspect)return;
 priorProjection=[near,fov,x,y,camera.aspect];camera.near=near;camera.fov=fov;camera.updateProjectionMatrix();
 if(x||y){camera.projectionMatrix.elements[8]+=x;camera.projectionMatrix.elements[9]+=y;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();}
}
let soundRide={distance:0,phase:"stop"},soundDelta=0;
function update(dt,ride){
 soundRide=ride;
 const u=ride.distance/length;
 speed=ride.speed;speedometer.update(speed*AlpenbahnMotion.KMH_PER_UNIT);
 const rolled=previousDistance===null?0:wrap((ride.distance-previousDistance)/length)*length;
 soundDelta=rolled;
 // Station dwells do not change the vehicle or running-gear transforms.
 if(previousDistance===null||rolled!==0){
  crank=animateGear(rolled);
  coachRoll=AlpenbahnGear.advance(coachRoll,rolled,COACH_RADIUS);
  for(const wheel of coachWheels)wheel.rotation.x=coachRoll;
 }
 if(previousDistance!==ride.distance)
  for(let i=0;i<vehicles.length;i++)place(i,u-(i*spacing)/length);
 previousDistance=ride.distance;
 const engine=vehicles[0].position;
 guide.set(engine.x,engine.y+1.35,engine.z);
 if(room){
  seatEye.set(...(room.eye??[-room.w*.22,1.35,-room.d*.29]));
  seatDirection.set(...seatLook.direction(dt,...(room.heading??[.73,-.08,.54])));
  AlpenbahnLook.aimFromSeat(camera,room.g,seatEye,seatDirection,aim);
  projection(.10,room.kind==='bench'?(compact?65:57):(compact?75:67));return;
 }
 const v=interior.views[view];
 if(v){
  const car=vehicles[v.car];car.updateWorldMatrix(true,false);
  seatEye.set(...v.eye);
  seatDirection.set(...v.aim).sub(seatEye);
  seatDirection.set(...seatLook.direction(dt,seatDirection.x,seatDirection.y,seatDirection.z));
  AlpenbahnLook.aimFromSeat(camera,car,seatEye,seatDirection,aim);
  projection(.10,v.fov+(compact?7:0));return;
 }
 track.getTangentAt(wrap(u),trainDir);
 const a=azimuth-.12+trainDir.x*.14,b=.24+elevation;
 const r=(compact?82:75)*zoom;
 offset.set(...AlpenbahnLook.orbitOffset(a,b,r));
 // Outside a tunnel, follow the train's position on the mountainside,
 // not its underground altitude. Otherwise the ridge-clearance loop can
 // lift the camera hundreds of units or point it straight into solid rock.
 surfaceFocus.copy(guide);
 const underground=tunnel.focusWeight(wrap(u)*length);
 if(underground>0){
  surfaceFocus.y=mix(guide.y,Math.max(guide.y,height(guide.x,guide.z)+2.5),underground);
 }
 desired.copy(surfaceFocus).add(offset);
 desired.y=Math.max(desired.y,height(desired.x,desired.z)+1.15);
 // Keep the following camera above intervening ridges at every screen size.
 for(let i=2;i<=10;i++){
  const t=i/11, x=mix(surfaceFocus.x,desired.x,t),z=mix(surfaceFocus.z,desired.z,t);
  const ceiling=height(x,z)+.82;
  desired.y=Math.max(desired.y,surfaceFocus.y+(ceiling-surfaceFocus.y)/t);
 }
 if(!initialized){camPos.copy(desired);look.copy(surfaceFocus);initialized=true;}
 camPos.lerp(desired,1-Math.exp(-dt*3.0));look.lerp(surfaceFocus,1-Math.exp(-dt*4.4));
 camera.position.copy(camPos);camera.lookAt(look);
 // Shift the composition, not the orbit pivot: every mode remains train-relative.
 projection(.65,compact?51:45,panX,panY);
}
// Keep every light in the scene at zero intensity by day. Neither the shader
// light count nor its shadow-map bindings change when the sun sets.
function lamp(parent,color,power,range,angle,position,target,resolution=0,penumbra=.45){
 const light=new THREE.SpotLight(color,0,range,angle,penumbra,2);
 light.position.set(...position);light.target.position.set(...target);
 if(resolution&&(shadowBudget||parent===vehicles[0])){
  light.castShadow=true;light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
  light.shadow.mapSize.set(resolution,resolution);
  Object.assign(light.shadow.camera,{near:.16,far:range});
  light.shadow.bias=-.0002;light.shadow.normalBias=.025;light.shadow.radius=.65;
 }
 parent.add(light,light.target);
 return {light,power};
}
const lamps=[];
for(const side of [-1,1]){
 const front=stock[0].d/2,back=-stock.at(-1).d/2;
 glare.add(vehicles[0],[side*.57,1.004,front+.132],[side*.61,.91,front+4],0xffba70,'head');
 glare.add(vehicles.at(-1),[side*.57,.76,back-.08],[side*.57,.67,back-3],0xff5238,'tail');
}
for(const side of [-1,1]){
 lamps.push(lamp(vehicles[0],0xffbd78,415,39,.154,[side*.57,1.004,stock[0].d/2+.12],[side*1.8,-1.2,17],quality.headSize,.44));
 lamps.push(lamp(vehicles.at(-1),0xff291b,2.9,3.7,.35,[side*.57,.76,-stock.at(-1).d/2-.06],[side*.65,-.2,-4.8]));
}
const platform=mat(0xb9a68a), platformFace=mat(0x8e7962), curb=mat(0xe4d2ad);
const lampPost=mat(0x4c554d), lampBulb=mat(0xffe4a4);
const downlightTrim=new THREE.CylinderGeometry(.123,.101,.047,10);
const downlightGlass=new THREE.CylinderGeometry(.077,.085,.028,10);
downlightGlass.userData.repeat=downlightTrim.userData.repeat=true;
function platformLamp(bank,parent,{power=51,distance=13,angle=.83,position,target,penumbra=.59}){
 glare.add(parent,position,target,0xffd995,distance<5?'downlight':'platform');
 bank.push({power,distance,angle,penumbra,position:parent.localToWorld(V(...position)),target:parent.localToWorld(V(...target))});
}
function ceilingLights(bank,parent,x,y,span,slope,side){
 // Each lens has its own focused pool; bank lights are reused per station.
 for(const fraction of [-1,-.5,0,.5,1]){
  const z=fraction*span;
  for(const [geo,material,drop] of [[downlightTrim,lampPost,0],[downlightGlass,lampBulb,.030]]){
   const dot=new THREE.Mesh(geo,material);
   dot.position.set(x,y-drop,z);dot.rotation.z=slope;dot.receiveShadow=true;parent.add(dot);
  }
  platformLamp(bank,parent,{power:12,distance:4.2,angle:.28,penumbra:.68,position:[x,y-.068,z],target:[x+side*.25,.11,z]});
 }
}
function platformStrip(st,inner,outer,y,color,edges=false){
 const pos=[];
 for(let i=0;i<32;i++){
  const a=(st.at-30+i*34/32)/length,b=(st.at-30+(i+1)*34/32)/length;
  const [p,r,s,t]=[loc(a,st.side*inner),loc(a,st.side*outer),loc(b,st.side*inner),loc(b,st.side*outer)];
  const put=(v,h)=>pos.push(v.x,h===-.44?Math.min(v.y-.22,height(v.x,v.z)-.07):v.y+h,v.z);
  for(const v of [p,r,s,r,t,s])put(v,y);
  if(edges)for(const [c,d] of [[p,s],[t,r]]){put(c,y);put(d,y);put(c,-.44);put(d,y);put(d,-.44);put(c,-.44);}
  if(edges&&(i===0||i===31)){const [c,d]=i===0?[r,p]:[s,t];put(c,y);put(d,y);put(c,-.44);put(d,y);put(d,-.44);put(c,-.44);}
 }
 const m=new THREE.Mesh(geometry(pos),new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
 m.castShadow=true;m.receiveShadow=true;aperture.enable(m.material);snow.collect(m.material,{amount:.68,slope:.45});scene.add(m);
}
const lampShapes=new Map();
const signFace=mat(0x567469),wood=mat(0x80634c),wall=mat(0xdac6a0),shingle=snow.collect(mat(0x774632),{slope:.49});
for(const st of stops){
 const bank=[];
 platformStrip(st,1.19,st.width,.29,platformFace.color,true);
 platformStrip(st,1.21,st.width-.06,.303,platform.color);
 platformStrip(st,1.24,1.35,.31,curb.color);
 const place=(along,side)=>{
  const u=(st.at+along)/length,p=loc(u,side*st.side),t=track.getTangentAt(wrap(u)),g=new THREE.Group();
  g.userData.staticArchitecture=true;g.position.set(p.x,p.y+.31,p.z);g.rotation.y=Math.atan2(t.x,t.z);scene.add(g);return g;
 };
 const roofed=st.style==='shelter'||st.style==='chalet';
 const posts=roofed?[-27,-20,-5,2]:[-27,-20,-15,-5,2];
 for(const along of posts){
  const g=place(along,st.width-.43);
  const round=(material,x,y,top,bottom,h,casts=true)=>{
   const key=[top,bottom,h].join(':');
   if(!lampShapes.has(key)){
    const shape=new THREE.CylinderGeometry(top,bottom,h,12);
    shape.userData.repeat=true;lampShapes.set(key,shape);
   }
   const m=new THREE.Mesh(lampShapes.get(key),material);
   m.position.set(x,y,0);m.castShadow=casts;m.receiveShadow=true;g.add(m);
  };
  round(lampPost,0,.13,.087,.135,.26);round(lampPost,0,1.43,.040,.057,2.52);
  // Overhang the platform rather than placing the lamp directly over its post.
  box(g,lampPost,st.side*.21,2.67,0,.44,.049,.048,false);
  const x=st.side*.44;
  round(lampPost,x,2.655,.105,.23,.105);round(lampBulb,x,2.576,.177,.14,.057,false);
  platformLamp(bank,g,{position:[x,2.51,0],target:[st.side*.85,-.22,0]});
 }
 const bench=place(-10.8,st.width-.65);
 for(const z of [-.72,.72]){box(bench,lampPost,0,.19,z,.36,.38,.08);box(bench,lampPost,-st.side*.18,.44,z,.065,.69,.08);}
 box(bench,wood,0,.42,0,.46,.095,1.73);box(bench,wood,-st.side*.20,.69,0,.075,.22,1.73);
 const seat=new THREE.Object3D();
 seat.position.copy(bench.position);seat.rotation.y=bench.rotation.y+st.side*Math.PI/2;
 benches.push(makeBench(seat,'Bahnsteigbank · '+st.name,[0,1.19,.02],[0,-.045,1],1.73,.63,.87));
 const sign=place(-7.3,st.width-.24);
 for(const z of [-.6,.6])box(sign,lampPost,0,.84,z,.06,1.68,.06);
 const board=document.createElement('canvas');board.width=512;board.height=112;
 const ctx=board.getContext('2d');ctx.fillStyle='#557269';ctx.fillRect(0,0,512,112);
 ctx.strokeStyle='#e3ddbd';ctx.lineWidth=4;ctx.strokeRect(10,10,492,92);
 ctx.font='600 42px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff0cc';ctx.fillText(st.name.toUpperCase(),256,57);
 const texture=new THREE.CanvasTexture(board);texture.colorSpace=THREE.SRGBColorSpace;
 box(sign,signFace,0,1.65,0,.071,.42,1.91);
 const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.415),new THREE.MeshLambertMaterial({map:texture,side:THREE.DoubleSide}));
 plate.position.set(.038*st.side,1.65,0);plate.rotation.y=Math.PI/2*st.side;sign.add(plate);
 if(st.style==='shelter'){
  const shelter=place(-13.5,st.width-.89);
  for(const x of [-.65,.65])for(const z of [-1.6,1.6])box(shelter,lampPost,x,1.01,z,.092,2.02,.09);
  const sideWall=box(shelter,wood,-st.side*.64,.95,0,.09,1.85,3.3);
  const roof=box(shelter,shingle,0,2.07,0,1.76,.12,3.8);roof.rotation.z=-st.side*.12;shelter.userData.haloEnvelope=[sideWall,roof];
  const x=-st.side*.23;
  ceilingLights(bank,shelter,x,2.07-st.side*x*.12-.085,1.45,-st.side*.12,-st.side);
 }else if(st.style==='chalet'){
  const house=place(-14,st.width-1.12);
  // Local +X always faces the track (the platform side varies).
  if(st.side===-1)house.rotation.y+=Math.PI;
  const waitingRoom=new THREE.Group();
  waitingRoom.rotation.y=Math.PI/2;waitingRoom.userData.staticArchitecture=true;house.add(waitingRoom);
  village.fitRoom(waitingRoom,{w:4.8,d:2.6,h:2.1,siding:wall,roof:shingle,centers:[-.71,.71]});
  box(house,wood,0,.16,0,2.7,.32,4.85);
  const porch=1;

  const canopy=box(house,shingle,porch*1.79,1.99,0,1.15,.095,4.87);
  canopy.rotation.z=-porch*.17;house.userData.haloEnvelope=[canopy];
  for(const z of [-2.27,2.27])box(house,wood,porch*2.22,.93,z,.084,1.86,.084);
  ceilingLights(bank,house,porch*1.88,1.90,1.92,-porch*.17,porch);
 }
 aperture.registerStation(bank);
}
AlpenbahnVisit.create({THREE,canvas,camera,houses:village.houses,benches,ground:height,
 canEnter:()=>!room&&!view&&q('graphics-panel').hidden,
 onEnter:place=>setView(0,place)});
await loadStep(89,'Bahnhöfe und Dorfwege werden verbunden …');
const connectedPaths=AlpenbahnPaths.create({THREE,stops,loc,length,houses:village.houses,pastures:[...animateWildlife.pastures,...hamletDetail.paths,...waysides.paths,...lookoutBenches.paths.filter(p=>p.town)],
 height,clear:(x,z)=>dtrack(x,z)>2.35&&!terrain.waterAt(x,z,height(x,z))&&!tunnel.inside({x,z})&&
 !insideHouseFootprint(x,z),
 geometry,mat,scene,snow});
scene.traverse(node=>{if(node.userData.haloEnvelope)occlusion.add(node,node.userData.haloEnvelope);});
batchArchitecture();
// The buildings and platforms are finished. Keep the local transforms for
// hit testing, but do not rebuild their entire hierarchy every render pass.
scene.traverse(o=>{if(o.userData.staticArchitecture){
 o.updateWorldMatrix(true,true);
 o.traverse(child=>{child.matrixAutoUpdate=false;child.matrixWorldAutoUpdate=false;});
}});
scene.traverse(o=>{if(o.isLight&&o.castShadow)shadowLights.push(o);});
// The identity root is fixed. Keep dynamic children on normal world updates.
scene.matrixAutoUpdate=false;scene.updateMatrixWorld(true);
scenery.seal(scene);
head.emissive.setHex(0xffb36b);tail.emissive.setHex(0xff3020);lampBulb.emissive.setHex(0xffca7d);
const {ambient:ambientBrightness,fade:fadeLamps}=AlpenbahnLamps;
const firstLight=ambientBrightness(AlpenbahnSolar.solarAt(AlpenbahnSolar.clockAt(0)).elevation);
const lightFade=fadeLamps(firstLight),trainFade=fadeLamps(firstLight);
let lit=-1,headWasOn=false,speed=0;
let refreshHead=perf.cadence(quality.headInterval);
const headlights=lamps.filter(({light})=>light.parent===vehicles[0]);
function applyGraphics(name){
 quality=perf.profile(name);
 waterFx.configure(quality);
 const limit=renderer.capabilities.maxTextureSize;
 lighting.configure(quality);weather.configure(quality);interior.configure(quality,limit);
 for(const {light} of headlights)if(light.castShadow){
  perf.sizeShadow(light.shadow,quality.headSize,limit);
 }
 refreshHead=perf.cadence(quality.headInterval);headWasOn=false;
 resolution.reset();document.body.dataset.graphics=name;resize();
}
applyGraphics(initialPreset);
const measureFps=AlpenbahnGraphics.bind(q('graphics-button'),q('graphics-panel'),initialPreset,applyGraphics);
const soundscape=AlpenbahnSound.create({THREE,vehicles,spacing,lakes,streams,boundary:AlpenbahnRoute.boundary,
 houses:village.houses.map(h=>h.g),ducks:village.ducks,birds:animateWildlife.birds,cattle:animateWildlife.cattle,
 trees:[...trees,...birches,...larches,...bigFir,...highPine],mute:q('mute-sound'),music:q('music-sound'),button:q('sound-button')});
const soundBridge=p=>!!terrain.waterAt(p.x,p.z);
const shadowFocus=V();
const updateScenery=perf.cadence(mobile?1/30:1/60);
const updateBatches=perf.cadence(1/12);
const lastBatchFocus=V(Infinity,Infinity,Infinity);
function haloBlocked(eye,point,emitter,probe){
 if(occlusion.blocked(eye,point))return true;
 const count=Math.ceil(Math.min(42,eye.distanceTo(point)/.85));
 for(let k=1;k<count;k++){
  probe.copy(eye).lerp(point,k/count);
  if(probe.y<height(probe.x,probe.z)+.035&&!tunnel.inside(probe))return true;
 }
 return false;
}
function render(elapsed){
 const solarTime=elapsed+timeOffset;
 const cabin=interior.views[view];
 const focus=room?camera.position:cabin?shadowFocus.copy(vehicles[cabin.car].position).setY(vehicles[cabin.car].position.y+1):guide;
 const inTunnel=tunnel.inside(vehicles[0].position);
 const viewerInTunnel=tunnel.inside(camera.position,true);
 const enclosed=Boolean(cabin||room&&room.kind!=='bench');
 const air=weather.update(elapsed,viewerInTunnel?'tunnel':enclosed);
 const sunAngle=lighting.update(solarTime,focus,enclosed,air,elapsed,room?1:zoom);
 if(quality.reflectWater)lighting.reflect(waterFx,elapsed);
 const snowDepth=snow.update(elapsed,air,sunAngle,i=>tunnel.inside(vehicles[i].position));
 const ambient=ambientBrightness(sunAngle,air);
 const power=lightFade(ambient,elapsed);
 const trainPower=trainFade(inTunnel?0:ambient,elapsed);
 if(power!==lit){
  lampBulb.emissiveIntensity=power*1.1;
  lit=power;
 }
 tail.emissiveIntensity=trainPower*.72;
 interior.night(trainPower);
 for(const lamp of lamps)lamp.light.intensity=lamp.power*trainPower;
 const beam=Math.max(trainPower,.85*tunnel.approaching(vehicles[0].position));
 const headOn=beam>0,updateHead=headOn&&refreshHead(elapsed,!headWasOn);
 for(const {light,power:peak} of headlights){
  light.intensity=peak*beam;
  if(updateHead)light.shadow.needsUpdate=true;
 }
 head.emissiveIntensity=beam*2.35;
 headWasOn=headOn;
 if(power>.001||trainPower>.001||headOn)occlusion.refresh();
 glare.update(power,trainPower,beam,air,mobile,cabin?vehicles[cabin.car]:null,haloBlocked);
 wet.update(elapsed,air.rain,ambient,cabin,cabin?tunnel.inside(vehicles[cabin.car].position):inTunnel,speed*AlpenbahnMotion.KMH_PER_UNIT);
 minimap.update(elapsed,soundRide.distance/length,sunAngle,air,snowDepth);

 aperture.update(vehicles,power,camera.position,guide,trainPower);
 interior.illuminate(cabin,trainPower,elapsed);
 const batchTravel=camera.position.distanceToSquared(lastBatchFocus);
 if(batchTravel>7**2&&updateBatches(elapsed,batchTravel>16**2)){
  lastBatchFocus.copy(camera.position);updateBackcountry(camera.position);updateLandscapeDetail(camera.position);
 }
 if(updateScenery(elapsed)){
  breeze(elapsed,camera.position);
  animateWildlife(elapsed,sunAngle< -4,room?camera.position:guide,air);
  hamletDetail.update(elapsed,room?camera.position:guide);
  village.animate(elapsed,room?camera.position:guide);
 }
 village.light(power,room?camera.position:guide);
 drawSteam(elapsed,vehicles[0],speed,camera,crank);
 soundscape.update({time:elapsed,camera,cabin,room:room?.kind==='bench'?null:room,phase:soundRide.phase,distance:soundRide.distance,delta:soundDelta,
  speed,air,night:sunAngle< -4,tunnel:viewerInTunnel,engineTunnel:inTunnel,
  bridge:soundBridge});
 camera.updateMatrixWorld();
 scenery.update(camera,scene.fog.density,quality,focus,viewerInTunnel);
 waterFx.capture(renderer,scene,camera,focus,mobile,quality,enclosed);
 renderer.shadowMap.needsUpdate=shadowLights.some(light=>light.shadow.needsUpdate);
 renderer.render(scene,camera);
 savePostcard();
}
const diagnostics=perf.diagnostics(renderer,document,new URLSearchParams(location.search).get('diagnostics')==='1');
let start=performance.now(),last=start;
let frameId=0,hiddenAt=null,pausedTime=0;
function scheduleFrame(){if(!frameId&&!document.hidden)frameId=requestAnimationFrame(frame);}
document.addEventListener('visibilitychange',()=>{
 resolution.forget();diagnostics?.reset();
 if(document.hidden){
  hiddenAt=performance.now();
  if(frameId)cancelAnimationFrame(frameId);
  frameId=0;
 }else{
  const now=performance.now();
  if(hiddenAt!==null)pausedTime+=now-hiddenAt;
  hiddenAt=null;last=now;scheduleFrame();
 }
});
function frame(now){
 frameId=0;
 if(document.hidden)return;
 const dt=Math.min(.15,Math.max(0,(now-last)/1000));last=now;
 if(now-start>3800&&quality!==perf.profile('ultra')&&resolution.sample(now))resizeBuffer();
 const cpuStart=diagnostics?performance.now():0;
 diagnostics?.begin();
 update(dt,throttle.step(dt,speedometer.held()));render((now-start-pausedTime)/1000);measureFps(now);
 if(diagnostics)diagnostics.end(now,performance.now()-cpuStart);
 scheduleFrame();
}
await loadStep(96,'Licht, Schatten und das erste Bild werden vorbereitet …');
update(0,throttle.state());render(0);
if(renderErrors.size){
 console.warn('Alpenbahn: using the simpler WebGL lighting path',...renderErrors);
 renderer.shadowMap.enabled=false;renderErrors.clear();render(0);
}
if(renderErrors.size){
 console.error('Alpenbahn: WebGL shader initialization failed',...renderErrors);
 q('assist').hidden=false;world.hidden=true;window.alpenbahnReady?.();return;
}
try{localStorage.setItem(departureKey,departure.name);}catch{}
// First-frame shader compilation can take longer than a station dwell.
start=last=performance.now();pausedTime=0;
window.alpenbahnReady?.();scheduleFrame();
})().catch(error=>window.alpenbahnFailed?.(error));
