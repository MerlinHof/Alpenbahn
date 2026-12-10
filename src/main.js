(() => {
'use strict';
const q=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), mix=(a,b,t)=>a+(b-a)*t, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
let seed=684235;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}
const range=(a,b)=>mix(a,b,rand());
const world=q('world');
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});} catch {q('assist').hidden=false;return;}
renderer.setClearColor(0xa6bbb3);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
world.append(renderer.domElement);
renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();q('assist').hidden=false;});
renderer.domElement.addEventListener('webglcontextrestored',()=>{q('assist').hidden=true;});
const scene=new THREE.Scene();
scene.fog=new THREE.FogExp2(0xacc2bc,.00215);
const camera=new THREE.PerspectiveCamera(42,1,.045,1100);
const lighting=AlpenbahnLight.create(THREE,scene,camera);
const {waypoints,stations,lakes,lakeDistance}=AlpenbahnRoute;
const track=new THREE.CatmullRomCurve3(waypoints.map(([x,z,y])=>V(x,y,z)),true,'centripetal');
track.arcLengthDivisions=3600;track.updateArcLengths();
const length=track.getLength(),samples=Math.ceil(length/.84);
const route=Array.from({length:samples},(_,i)=>track.getPointAt(i/samples));
// Index the corridor once so the larger terrain does not scan the whole railway
// for every triangle, tree or camera position.
const corridor=new Map(),cell=10,key=(x,z)=>x+':'+z;
for(const p of route){
 const k=key(Math.floor(p.x/cell),Math.floor(p.z/cell));
 if(!corridor.has(k))corridor.set(k,[]);corridor.get(k).push(p);
}
function nearTrack(x,z){
 const cx=Math.floor(x/cell),cz=Math.floor(z/cell);let d2=19*19,rail=null;
 for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
  const bin=corridor.get(key(cx+dx,cz+dz));if(!bin)continue;
  for(const p of bin){const d=(p.x-x)**2+(p.z-z)**2;if(d<d2){d2=d;rail=p;}}
 }
 return {dist:Math.sqrt(d2),rail};
}
const dtrack=(x,z)=>nearTrack(x,z).dist;
const stops=stations.map(st=>{
 const [x,z]=st.point;
 const index=route.reduce((best,p,i)=>(p.x-x)**2+(p.z-z)**2<(route[best].x-x)**2+(route[best].z-z)**2?i:best,0);
 return {...st,at:index*length/samples};
});
const service=AlpenbahnMotion.service(length,stops.map(st=>st.at),stops[0].at-AlpenbahnMotion.CRUISE*AlpenbahnMotion.BRAKE_SECONDS/2-13);
const platformSite=(x,z)=>stops.some(st=>Math.hypot(x-st.point[0],z-st.point[1])<26&&dtrack(x,z)<9);
const peaks=[
 [-107,-93,72,49,47,.8],[-46,-95,85,51,60,2.6],[6,-99,77,51,57,1.2],[60,-74,79,49,46,3.8],
 [116,-195,107,54,55,2.2],[166,-218,120,70,69,5.1],[244,-163,116,76,80,2.1],
 [260,-75,90,67,61,1.4],[251,41,76,69,58,4.0],[162,108,48,69,65,2.2],[22,104,30,73,55,1.7],
 [-107,115,53,79,68,4.1],[-201,80,83,79,77,.4],[-224,-30,105,73,69,5.1],
 [-225,-132,117,83,82,1.1],[-207,-220,128,81,75,1.5],[-159,-319,139,92,69,2.1],
 [-65,-351,151,84,71,1.3],[37,-364,155,100,81,3.8],[160,-340,135,81,88,5.1],
 [282,-317,151,95,95,2.4],[-316,-289,127,99,81,5.1],[-315,-106,105,92,83,1.1],
 [361,-206,113,97,96,2.6],[351,-24,86,90,86,3.8],[-270,134,74,92,72,1.2]
];
function height(x,z){
 let base=-2+.85*Math.sin(x*.076+z*.08)+.75*Math.sin(z*.106)+.7*Math.cos(x*.059-z*.057);
 base+=15*Math.exp(-((x+44)**2/8500+(z+261)**2/7800))
      +7*Math.exp(-((x+91)**2/4900+(z+153)**2/5200));
 let h=0;
 for(const [cx,cz,a,wx,wz,p] of peaks){const X=(x-cx)/wx,Z=(z-cz)/wz,r=Math.hypot(X,Z);if(r>1.55)continue;const angle=Math.atan2(Z,X);
 const profile=r*(1+.19*Math.sin(5*angle+p)+.08*Math.sin(9*angle-p));const ridge=Math.max(0,1-profile);
 h=Math.max(h,a*(.65*ridge**1.05+.35*ridge**2.5)+Math.max(0,1-r)*2*Math.sin(x*.59+z*.24));
 }
 let y=base+h;
 const {dist,rail}=nearTrack(x,z);
 if(rail)y=mix(rail.y-.30,y,smooth(3.2,rail.y>8?16:12,dist));
 // Shape the dry watershed first. The lakes below are flat planes; the
 // triangulated heightfield, not a drawn shoreline, hides the plane on land.
 for(const lake of lakes){
  if(Math.abs(x-lake.x)>lake.rx*2||Math.abs(z-lake.z)>lake.rz*2)continue;
  const d=lakeDistance(lake,x,z);
  // The watershed rim stays above the plane even at its buried rectangular edge.
  const extent=Math.max(Math.abs(x-lake.x)/lake.rx,Math.abs(z-lake.z)/lake.rz);
  y=mix(y,Math.max(y,lake.y+1.25),(1-smooth(1.45,1.82,extent))*smooth(.91,1.23,d));
  if(d>1.67)continue;
  const relief=.52*Math.sin(x*.103+z*.14)+.40*Math.cos(z*.32-x*.082)+.34*Math.sin(x*.19);
  const island=lake.bridge?5.8*Math.exp(-((x-lake.x+20)**2/102+(z-lake.z-14)**2/53)):0;
  let basin=lake.y-4.1+4.4*d*d+relief+island;
  if(!lake.bridge&&rail)basin=mix(rail.y-.30,basin,smooth(1.8,7.5,dist));
  y=mix(basin,y,smooth(1.16,1.67,d));
  const bank=smooth(.99,1.22,d)*(1-smooth(1.45,1.78,extent));
  y=mix(y,Math.max(y,lake.y+1.6),bank);
 }
 if(rail)y=mix(Math.min(y,rail.y-.30),y,smooth(2.5,6.8,dist));
 return y;
}
const palette={grass:[0x899d5d,0x8c9f5e,0x8b9e5d,0x90a262,0x869b5b,0x8da05e,0x87995b], rock:[0xb09677,0xab9b82,0xb6a48b,0xbeaa8f,0x948878,0xc0ad92],snow:[0xf6efdc,0xf5ecd9,0xeee7d7,0xe4e9e3],scree:[0x9b9f70,0xa8ac80,0xa2a07a,0xa8a184]};
const clr=c=>new THREE.Color(c);
function faceColor(a,b,c,detail){
 const x=(a[0]+b[0]+c[0])/3,y=(a[1]+b[1]+c[1])/3,z=(a[2]+b[2]+c[2])/3;
 const h1=V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),h2=V(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
 const slope=1-Math.abs(h1.cross(h2).normalize().y);
 let list=palette.grass;
 const snowline=57+5*Math.sin(x*.26)+5*Math.sin((x+z)*.34)+range(-3,4);
 if(lakes.some(lake=>Math.abs(y-lake.y)<.64&&lakeDistance(lake,x,z)<1.18))list=palette.scree;
 else if(y>snowline+(slope>.56?7:0))list=palette.snow;
 else if(y>25+3*Math.sin(z*.24)||(y>11&&slope>.43))list=palette.rock;
 else if(y>15 || (y>7 && slope>.29))list=palette.scree;
 const col=clr(list[Math.floor(rand()*list.length)]);return col.multiplyScalar(range(.98,1.023)+(detail?.065*Math.sin(x*.057+z*.051)*Math.cos(z*.090):0));
}
function ground(){
 const X=216,Z=187, left=-432,front=-495, step=4, pts=[];
 for(let j=0;j<=Z;j++)for(let i=0;i<=X;i++){const x=left+i*step+(i&&i<X?range(-.88,.88):0), z=front+j*step+(j&&j<Z?range(-.88,.88):0);pts.push([x,height(x,z),z]);}
 const batches=Array.from({length:Math.ceil(X/24)*Math.ceil(Z/24)},()=>({pos:[],col:[]}));
 const across=Math.ceil(X/24);
 function tri(batch,a,b,c){const color=faceColor(a,b,c,true);batch.pos.push(...a,...b,...c);for(let n=0;n<3;n++)batch.col.push(color.r,color.g,color.b);}
 for(let j=0;j<Z;j++)for(let i=0;i<X;i++){const k=j*(X+1)+i,a=pts[k],b=pts[k+1],c=pts[k+X+1],d=pts[k+X+2],batch=batches[Math.floor(j/24)*across+Math.floor(i/24)];if(rand()>.5){tri(batch,a,c,b);tri(batch,c,d,b)}else{tri(batch,a,c,d);tri(batch,a,d,b)}}
 const material=AlpenbahnPaper.finish(new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}),.12);
 for(const {pos,col} of batches){
  const m=new THREE.Mesh(geometry(pos,col),material);m.receiveShadow=true;
  m.castShadow=true;
  scene.add(m);
 }
}
function geometry(pos,col){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(col)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;}
ground();
for(const lake of lakes){
 // Subdivide for vertex lighting, with no texture and no per-face colors.
 // The perimeter of the rectangular mesh is buried under the hills.
 const g=new THREE.PlaneGeometry(lake.rx*2.7,lake.rz*2.7,20,16);g.rotateX(-Math.PI/2);
 const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:lake.color}));
 m.position.set(lake.x,lake.y,lake.z);m.receiveShadow=true;scene.add(m);
}
const mat=(color)=>AlpenbahnPaper.finish(new THREE.MeshLambertMaterial({color,flatShading:true}));
const boxGeo=new THREE.BoxGeometry(1,1,1);function box(parent,material,x,y,z,w,h,d,shadow=true){const m=new THREE.Mesh(boxGeo,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=shadow;parent.add(m);return m;}
const dummy=new THREE.Object3D();
function batch(geo,material,items,shadow=true){const m=new THREE.InstancedMesh(geo,material,items.length);for(let i=0;i<items.length;i++){const [x,y,z,sx,sy,sz,a,color]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,a||0,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(color!==undefined)m.setColorAt(i,clr(color));}m.castShadow=shadow;m.receiveShadow=true;scene.add(m);return m;}
const wrap=u=>((u%1)+1)%1;
function loc(u,offset=0){
 const p=track.getPointAt(wrap(u)),t=track.getTangentAt(wrap(u)),m=Math.hypot(t.x,t.z)||1;
 p.x-=t.z*offset/m;p.z+=t.x*offset/m;return p;
}
function strip(offset,width,y,color){
 const pos=[];for(let i=0;i<samples;i++){const u=i/samples,v=(i+1)/samples;
 const [a,b,c,d]=[loc(u,offset-width/2),loc(u,offset+width/2),loc(v,offset-width/2),loc(v,offset+width/2)];
 for(const p of [a,b,c,b,d,c])pos.push(p.x,p.y+y,p.z);}
 const m=new THREE.Mesh(geometry(pos),new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));m.receiveShadow=true;scene.add(m);
}
strip(0,2.12,-.14,0x6d6251);strip(0,1.82,-.119,0x807460);
const ties=[];for(let s=0;s<length;s+=1.17){const p=loc(s/length),t=track.getTangentAt(s/length);ties.push([p.x,p.y-.045,p.z,1.86,.13,.20,Math.atan2(t.x,t.z),rand()<.25?0x736047:0x5c4c3b]);}
batch(boxGeo,mat(0xffffff),ties,false);strip(.59,.105,.093,0xaaa79a);strip(-.59,.105,.093,0xaaa79a);
// A masonry viaduct takes the railway over Seebrugg reservoir.
const deck=mat(0x7d786b),stone=mat(0x9a8f7e),cap=mat(0xab9c83);
let span=0;
for(let i=0;i<route.length;i+=3){
 const a=route[i],b=route[(i+3)%samples];
 if(a.y-height(a.x,a.z)<1.1||lakeDistance(lakes[1],a.x,a.z)>1.38){span=0;continue;}
 const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2,bottom=height(x,z);
 const angle=Math.atan2(b.x-a.x,b.z-a.z),d=Math.hypot(b.x-a.x,b.z-a.z);
 const obj=box(scene,deck,x,y-.41,z,2.52,.62,d+.05);obj.rotation.y=angle;
 for(const side of [-1,1]){
  const rail=box(scene,cap,x+side*Math.cos(angle)*1.17,y-.04,z-side*Math.sin(angle)*1.17,.18,.28,d+.06);rail.rotation.y=angle;
 }
 if(span++%3===0){const pier=box(scene,stone,x,(bottom+y-.54)/2,z,1.86,y-.54-bottom,.94);pier.rotation.y=angle;}
}
const trees=[], trunks=[], treeColors=[0x304a30,0x3e5936,0x405636,0x485c3a,0x314934,0x4c6039];
const groves=[[-28,48,16,10,65],[-63,15,12,24,68],[-15,-47,30,11,113],[61,12,10,26,73],[59,-33,17,14,57],[-76,-41,18,26,88],[86,-47,18,16,58],[-9,9,13,9,29],[25,3,9,12,30],[-102,-64,28,21,75],[101,-31,20,19,69],[-55,83,27,21,75],[39,80,31,20,81],[-112,69,24,28,87],[91,64,15,26,54],[141,63,38,19,100],[211,2,24,44,86],[194,-108,20,35,110],[90,-164,37,18,115],[14,-196,27,42,110],[-120,-282,29,28,95],[-155,-181,30,40,107],[-190,-81,34,32,90],[-118,-34,22,32,76],[-31,-250,24,22,70],[-17,-312,39,22,66],[253,-123,32,31,86]];
const placed=[];
for(const [cx,cz,rx,rz,n] of groves){for(let i=0;i<n;i++){const a=range(0,Math.PI*2),r=Math.sqrt(rand()),x=cx+Math.cos(a)*rx*r,z=cz+Math.sin(a)*rz*r,y=height(x,z);if(y>35||lakes.some(l=>y<l.y+.2&&lakeDistance(l,x,z)<1.4)||platformSite(x,z)||dtrack(x,z)<3.3||placed.some(p=>(p[0]-x)**2+(p[1]-z)**2<2.8))continue;
 placed.push([x,z]);const h=range(1.8,5.9),w=h*range(.28,.44),phase=range(0,6.28),color=treeColors[Math.floor(rand()*treeColors.length)];
 trees.push([x,y+h*.54,z,w,h,w,phase,color]);trunks.push([x,y+h*.14,z,.14,h*.28,.14,phase,0x665342]);
}}
const crown=batch(new THREE.ConeGeometry(.52,1,5),mat(0xffffff),trees);
crown.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
crown.computeBoundingSphere();crown.boundingSphere.radius+=1;
const breeze=AlpenbahnPaper.wind(THREE,crown,trees);
batch(boxGeo,mat(0xffffff),trunks);
const rocks=[];for(let i=0;i<360;i++){const x=range(-238,238),z=range(-322,105),y=height(x,z);if(dtrack(x,z)<2.9||lakes.some(l=>y<l.y+.2&&lakeDistance(l,x,z)<1.4)||platformSite(x,z)||y>30)continue;const s=range(.25,1.35);rocks.push([x,y+.05,z,s,s*.57,s*.81,range(0,6.28),rand()>.5?0x9c9b7a:0x8c8a6e]);}batch(new THREE.DodecahedronGeometry(1,0),mat(0xffffff),rocks);
const red=mat(0xad4938), roof=mat(0x9b5140), redShade=mat(0x963c32), sill=mat(0x482f29),  windowTrim=mat(0xe4cfad), tyre=mat(0x343936), head=mat(0xffe6a3), tail=mat(0x682b25);
function chamfer(w,d,b){
 const s=new THREE.Shape(),a=w/2,k=d/2;
 s.moveTo(-a+b,-k);s.lineTo(a-b,-k);s.lineTo(a,-k+b);s.lineTo(a,k-b);s.lineTo(a-b,k);s.lineTo(-a+b,k);s.lineTo(-a,k-b);s.lineTo(-a,-k+b);s.closePath();
 const geo=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});geo.rotateX(-Math.PI/2);return geo;
}
function body(parent,geo,material,y,h){const m=new THREE.Mesh(geo,material);m.position.y=y;m.scale.y=h;m.castShadow=true;m.receiveShadow=true;parent.add(m);}
const wheelGeo=new THREE.CylinderGeometry(.235,.235,.145,10);wheelGeo.rotateZ(Math.PI/2);
function weldVehicle(car){
 const groups=new Map();
 car.updateMatrixWorld(true);
 const separate=[];
 car.children.forEach(mesh=>{
  if(mesh.material.map){separate.push(mesh);return;}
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
// The waist is open at every window. The upper and lower shells and the
// narrow pillars form the frame; a softly lit interior sits behind the openings.
const {stock,sill:windowSill,lintel,ceiling,spacing}=AlpenbahnInterior;
const paneWidth=.78,windowY=(windowSill+lintel)/2;
function windowBand(car,material,w,d,windows,loco){
 const half=d/2-.24, end=d/2, x=w/2, z=windows.map(n=>[n-paneWidth/2,n+paneWidth/2]);
 for(const side of [-1,1]){
  let from=-half;
  for(const [a,b] of [...z,[half,half]]){
   if(a>from)box(car,material,side*(x-.027),windowY,(from+a)/2,.054,lintel-windowSill,a-from);
   from=b;
  }
 }
 const vertices=[];
 const corners=[[-x,-half],[-x+.24,-end],[x-.24,-end],[x,-half],[x,half],[x-.24,end],[-x+.24,end],[-x,half]];
 for(const i of [0,1,2,4,5,6]){
  if(loco&&i===5)continue;
  const a=corners[i],b=corners[(i+1)%8];
  for(const [p,y] of [[a,windowSill],[b,lintel],[b,windowSill],[a,windowSill],[a,lintel],[b,lintel]])vertices.push(p[0],y,p[1]);
 }
 const shell=new THREE.Mesh(geometry(vertices),material);shell.castShadow=true;shell.receiveShadow=true;car.add(shell);

}
const vehicles=[], liningStripe=mat(0xcfaa76), roofEdge=mat(0x773b31), folds=mat(0x853b32), hub=mat(0x827363);
for(const [i,{w,d,windows}] of stock.entries()){
 const loco=i===0,end=d/2;
 const car=new THREE.Group();scene.add(car);vehicles.push(car);
 box(car,sill,0,.37,0,w*.84,.23,d-.10);
 const material=loco?redShade:red;
 body(car,chamfer(w,d,.24),material,.46,windowSill-.46);
 body(car,chamfer(w,d,.24),material,lintel,ceiling+.017-lintel);
 windowBand(car,material,w,d,windows,loco);
 body(car,chamfer(w+.04,d+.045,.27),roofEdge,ceiling,.075);
 body(car,chamfer(w-.02,d-.05,.28),roof,ceiling+.073,.083);
 body(car,chamfer(w-.33,d-.18,.29),roof,ceiling+.152,.075);
 for(const side of [-1,1]){
  const x=side*(w/2+.011);
  for(const z of windows){
   for(const y of [windowSill,lintel])box(car,windowTrim,x,y,z,.027,.039,paneWidth+.042,false);
   for(const dz of [-paneWidth/2,paneWidth/2])box(car,windowTrim,x,windowY,z+dz,.027,lintel-windowSill,.032,false);
  }
  box(car,liningStripe,x,windowSill-.10,0,.025,.024,d-.51,false);
  box(car,folds,x,.60,0,.024,.044,d-.51,false);
  for(const z of [-end+.32,end-.32])box(car,folds,x,.78,z,.022,.31,.019,false);
  for(const z of [-1.52,1.52]){
   const m=new THREE.Mesh(wheelGeo,tyre);m.position.set(side*.68,.30,z);car.add(m);
   box(car,hub,side*.758,.30,z,.036,.115,.115,false);
  }
 }
 if(loco){
  for(const y of [windowSill,lintel])box(car,windowTrim,0,y,end+.006,w-.49,.044,.032,false);
  for(const x of [-.737,0,.737])box(car,windowTrim,x,windowY,end+.008,.035,lintel-windowSill,.038,false);
  for(const side of [-1,1]){
   box(car,roofEdge,side*.53,.80,end,.25,.175,.094);
   box(car,head,side*.53,.81,end+.061,.18,.115,.044,false);
  }
  box(car,liningStripe,0,.67,end+.013,1.40,.037,.038,false);
 }
 if(i===5)for(const side of [-1,1])box(car,tail,side*.57,.76,-end-.027,.13,.11,.06,false);
 if(i<stock.length-1)box(car,sill,0,.35,-end-.16,.31,.16,.51,false);
}
const interior=AlpenbahnInterior.create(THREE,box,mat,vehicles);
for(const vehicle of vehicles)weldVehicle(vehicle);
let view=0,yaw=0,pitch=0;
const names=['Außenansicht','Führerstand','Fenster links','Fenster rechts'];
const cameraButton=q('camera-button');
cameraButton.addEventListener('click',()=>{
 view=(view+1)%interior.views.length;yaw=0;pitch=0;initialized=false;
 q('view-name').textContent=names[view];
 cameraButton.title=names[view]+' · Nächste Ansicht: '+names[(view+1)%names.length];
 cameraButton.setAttribute('aria-label','Kamera wechseln. Aktuell: '+names[view]);
});
let azimuth=0,elevation=0,zoom=1,panX=0,panY=0,timeOffset=0;
const guide=V(),desired=V(),look=V(),camPos=V(),trainDir=V(),offset=V();
let initialized=false;
q('clock-button').addEventListener('click',()=>{timeOffset=(timeOffset+AlpenbahnSolar.DAY_SECONDS/24)%AlpenbahnSolar.DAY_SECONDS;});
const pointers=new Map(),canvas=renderer.domElement;
function pinch(){const p=[...pointers.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0}
canvas.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2||e.button===1||e.shiftKey});canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(!p)return;const d=pinch(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(view){if(pointers.size===1){yaw=clamp(yaw-dx*.003,-.58,.58);pitch=clamp(pitch+dy*.003,-.25,.25);}return;}
 if(pointers.size===2){if(d>4){zoom=clamp(zoom*d/Math.max(4,pinch()),.43,1.64);panX=clamp(panX-dx*.0014,-.17,.17);panY=clamp(panY+dy*.0014,-.12,.12);}}
 else if(pointers.size===1){if(p.pan||e.shiftKey){panX=clamp(panX-dx*.003,-.17,.17);panY=clamp(panY+dy*.003,-.12,.12);}else{azimuth-=dx*.006;elevation=clamp(elevation+dy*.004,-.20,.52);}}
});
for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,ev=>pointers.delete(ev.pointerId));
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();if(!view)zoom=clamp(zoom*Math.exp(e.deltaY*.0011),.43,1.64);},{passive:false});
let compact=false;function resize(){const w=world.clientWidth,h=world.clientHeight;compact=w/h<.9;camera.aspect=w/Math.max(h,1);camera.fov=compact?51:45;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,compact?1.65:1.75,Math.sqrt(2350000/(w*h))));renderer.setSize(w,h,false);}
window.addEventListener('resize',resize);resize();
function place(i,u){
 const p=loc(u),m=vehicles[i];
 const halfTruck=1.52/length,a=loc(u-halfTruck),b=loc(u+halfTruck);
 m.position.set(p.x,.02+p.y,p.z);
 m.rotation.set(-Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),Math.atan2(b.x-a.x,b.z-a.z),0,'YXZ');
}
const aim=V(),seatEye=V(),seatDirection=V(),up=V(0,1,0);
function update(dt,elapsed){
 const u=service.at(elapsed).distance/length;
 for(let i=0;i<vehicles.length;i++)place(i,u-(i*spacing)/length);
 const mid=loc(u-2.5*spacing/length);
 guide.set(mid.x,mid.y+1.5,mid.z);
 const v=interior.views[view];
 if(v){
  const car=vehicles[v.car];car.updateMatrixWorld(true);
  camera.position.copy(car.localToWorld(seatEye.set(...v.eye)));
  seatDirection.set(...v.aim).sub(seatEye).applyAxisAngle(up,yaw);
  seatDirection.y+=pitch;
  camera.lookAt(car.localToWorld(aim.copy(seatEye).add(seatDirection)));
  camera.fov=v.fov+(compact?7:0);camera.updateProjectionMatrix();return;
 }
 trainDir.copy(track.getTangentAt(u));
 const a=azimuth-.12+trainDir.x*.14,b=.24+elevation;
 const r=(compact?82:75)*zoom;
 offset.set(Math.sin(a)*Math.cos(b)*r,Math.max(4,Math.sin(b)*r),Math.cos(a)*Math.cos(b)*r);
 desired.copy(guide).add(offset);
 desired.y=Math.max(desired.y,height(desired.x,desired.z)+6);
 if(!initialized){camPos.copy(desired);look.copy(guide);initialized=true;}
 camPos.lerp(desired,1-Math.exp(-dt*3.0));look.lerp(guide,1-Math.exp(-dt*4.4));
 camera.position.copy(camPos);camera.lookAt(look);
 // Shift the composition, not the orbit pivot: every mode remains train-relative.
 camera.fov=compact?51:45;camera.updateProjectionMatrix();
 camera.projectionMatrix.elements[8]+=panX;camera.projectionMatrix.elements[9]+=panY+.35;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
// Keep every light in the scene at zero intensity by day. Neither the shader
// light count nor its shadow-map bindings change when the sun sets.
function lamp(parent,color,power,range,angle,position,target,resolution=0,penumbra=.45){
 const light=new THREE.SpotLight(color,0,range,angle,penumbra,2);
 light.position.set(...position);light.target.position.set(...target);
 if(resolution){
  light.castShadow=true;light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
  light.shadow.mapSize.set(resolution,resolution);
  Object.assign(light.shadow.camera,{near:.16,far:range});
  light.shadow.bias=-.0002;light.shadow.normalBias=.025;light.shadow.radius=.65;
 }
 parent.add(light,light.target);
 return {light,power};
}
const lamps=[];
for(const [i,car] of vehicles.entries()){
 const {w,windows}=stock[i];
 for(const side of [-1,1])for(const z of windows){
  const edge=(w/2+.021)*side;
  lamps.push(lamp(car,0xffcb8b,4.3,5.8,.235,[edge,windowY,z],[edge+side*2.7,-.29,z],0,.36));
 }
}
for(const side of [-1,1]){
 lamps.push(lamp(vehicles[0],0xffe5b7,415,39,.154,[side*.53,.81,stock[0].d/2+.11],[side*1.8,-1.2,17],1024,.44));
 lamps.push(lamp(vehicles.at(-1),0xff291b,2.9,3.7,.35,[side*.57,.76,-stock.at(-1).d/2-.06],[side*.65,-.2,-4.8]));
}
const platform=mat(0xb9a68a), platformFace=mat(0x8e7962), curb=mat(0xe4d2ad);
const lampPost=mat(0x4c554d), lampBulb=mat(0xffe4a4);
function platformStrip(st,inner,outer,y,color,edges=false){
 const pos=[];
 for(let i=0;i<32;i++){
  const a=(st.at-30+i*34/32)/length,b=(st.at-30+(i+1)*34/32)/length;
  const [p,r,s,t]=[loc(a,st.side*inner),loc(a,st.side*outer),loc(b,st.side*inner),loc(b,st.side*outer)];
  const put=(v,h)=>pos.push(v.x,v.y+h,v.z);
  for(const v of [p,r,s,r,t,s])put(v,y);
  if(edges)for(const [c,d] of [[p,s],[t,r]]){put(c,y);put(d,y);put(c,-.44);put(d,y);put(d,-.44);put(c,-.44);}
  if(edges&&(i===0||i===31)){const [c,d]=i===0?[r,p]:[s,t];put(c,y);put(d,y);put(c,-.44);put(d,y);put(d,-.44);put(c,-.44);}
 }
 const m=new THREE.Mesh(geometry(pos),new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
 m.castShadow=true;m.receiveShadow=true;scene.add(m);
}
const signFace=mat(0x567469),wood=mat(0x80634c),wall=mat(0xdac6a0),shingle=mat(0x774632);
for(const st of stops){
 platformStrip(st,1.19,st.width,.29,platformFace.color,true);
 platformStrip(st,1.21,st.width-.06,.303,platform.color);
 platformStrip(st,1.24,1.35,.31,curb.color);
 const place=(along,side)=>{
  const u=(st.at+along)/length,p=loc(u,side*st.side),t=track.getTangentAt(wrap(u)),g=new THREE.Group();
  g.position.set(p.x,p.y+.31,p.z);g.rotation.y=Math.atan2(t.x,t.z);scene.add(g);return g;
 };
 for(const along of [-19,-4]){
  const g=place(along,st.width-.33);
  box(g,lampPost,0,1.38,0,.085,2.76,.085);box(g,lampPost,0,2.73,0,.38,.08,.28);
  box(g,lampBulb,0,2.65,0,.24,.085,.20,false);
  lamps.push(lamp(g,0xffcb8c,62,11,.70,[0,2.60,0],[st.side*.9,-.14,0],768,.48));
 }
 const bench=place(-10.8,st.width-.65);
 for(const z of [-.72,.72]){box(bench,lampPost,0,.19,z,.36,.38,.08);box(bench,lampPost,-st.side*.18,.44,z,.065,.69,.08);}
 box(bench,wood,0,.42,0,.46,.095,1.73);box(bench,wood,-st.side*.20,.69,0,.075,.22,1.73);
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
  box(shelter,wood,-st.side*.64,.95,0,.09,1.85,3.3);
  const roof=box(shelter,shingle,0,2.07,0,1.76,.12,3.8);roof.rotation.z=-st.side*.12;
 }else if(st.style==='chalet'){
  const house=place(-14,st.width-1.42);
  box(house,wall,0,1.05,0,2.6,2.1,4.8);box(house,wood,0,.28,0,2.7,.58,4.85);
  for(const side of [-1,1]){
   const roof=box(house,shingle,side*.73,2.29,0,1.70,.13,5.10);roof.rotation.z=-side*.43;
   for(const z of [-1.35,1.35])box(house,lampBulb,side*1.314,1.29,z,.035,.43,.70,false);
  }
  box(house,wood,st.side*1.323,.76,0,.065,1.52,.64);
 }
}
head.emissive.setHex(0xffdfac);tail.emissive.setHex(0xff3020);lampBulb.emissive.setHex(0xffca7d);
const lightFade=AlpenbahnLamps.fade(AlpenbahnSolar.clockAt(0));
let lit=-1;
function render(elapsed){
 const solarTime=elapsed+timeOffset;
 lighting.update(solarTime,guide);
 const power=lightFade(AlpenbahnSolar.clockAt(solarTime),elapsed);
 if(power!==lit){
  head.emissiveIntensity=power*1.6;tail.emissiveIntensity=power*.59;lampBulb.emissiveIntensity=power*.92;
  interior.night(power);
  for(const lamp of lamps)lamp.light.intensity=lamp.power*power;
  lit=power;
 }
 for(const {light} of lamps){
  if(power>0&&light.castShadow&&light.parent===vehicles[0])light.shadow.needsUpdate=true;
 }
 breeze(elapsed);
 renderer.render(scene,camera);
}
const start=performance.now();let last=start,motionTime=0;
function frame(now){
 const dt=Math.min(.15,Math.max(0,(now-last)/1000));last=now;
 motionTime+=dt;update(dt,motionTime);render((now-start)/1000);requestAnimationFrame(frame);
}
update(0,0);render(0);requestAnimationFrame(frame);
})();
