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
const camera=new THREE.PerspectiveCamera(42,1,.25,680);
const lighting=AlpenbahnLight.create(THREE,scene,camera);
const points=[[-29,30],[-5,32],[17,28],[35,19],[47,5],[49,-10],[38,-25],[17,-32],[-8,-31],[-30,-23],[-47,-10],[-49,9],[-43,22]];
const track=new THREE.CatmullRomCurve3(points.map(([x,z])=>V(x,0,z)),true,'centripetal');track.arcLengthDivisions=1200;track.updateArcLengths();
const length=track.getLength(), route=Array.from({length:400},(_,i)=>track.getPointAt(i/400));
const dtrack=(x,z)=>{let b=1e8;for(let i=0;i<route.length;i+=3){const p=route[i],d=(p.x-x)**2+(p.z-z)**2;if(d<b)b=d}return Math.sqrt(b)};
const stop=route.reduce((best,p,i)=>Math.hypot(p.x-4,p.z-32)<Math.hypot(route[best].x-4,route[best].z-32)?i:best,0)*length/400;
const service=AlpenbahnMotion.service(length,stop,stop-AlpenbahnMotion.CRUISE*AlpenbahnMotion.BRAKE_SECONDS/2-12);
const lakeLevel=-1.38;
const lakeRadius=(x,z)=>{const a=Math.atan2((z+11)/8,x/14);return (1+.075*Math.cos(3*a+.4)+.065*Math.sin(5*a-.7));};
const lakeDistance=(x,z)=>Math.hypot(x/14,(z+11)/8)/lakeRadius(x,z);
const platformSite=(x,z)=>x>-30&&x<10&&z>29&&z<40;
const peaks=[
 [-100,-105,83,56,48,.8],[-54,-91,92,48,53,2.6],[-24,-113,100,56,50,5.1],[12,-116,94,44,55,1.0],[40,-102,99,58,50,3.8],[89,-102,92,51,59,2.2],[132,-107,102,64,61,1.1],
 [-104,-22,54,49,49,4.0],[-127,18,37,55,58,5.1],[114,-33,64,48,45,2.7],[142,15,51,63,59,1.4],[-144,-170,114,80,68,1.3],[-73,-176,133,78,67,3.8],[4,-186,128,73,71,5.8],[73,-175,137,79,64,2.2],[144,-179,125,81,69,4.4],[-202,-170,109,91,74,.4],[-161,-246,147,94,83,2.1],[-64,-256,157,92,81,1.3],[50,-269,149,103,87,3.8],[173,-255,158,92,95,5.1],[212,-99,88,83,74,2.1],[-192,-64,83,71,68,.4],[128,122,39,71,54,1.1],[-126,139,61,83,68,4.1]
];
function height(x,z){
 let base=-2+.9*Math.sin(x*.076+z*.08)+.8*Math.sin(z*.106)+.7*Math.cos(x*.059-z*.057);
 base+=8*Math.exp(-((x+87)**2/1130+(z-16)**2/820))+5*Math.exp(-((x-77)**2/1300+(z+4)**2/900));
 let h=0;
 for(const [cx,cz,a,wx,wz,p] of peaks){const X=(x-cx)/wx,Z=(z-cz)/wz,r=Math.hypot(X,Z);if(r>1.55)continue;const angle=Math.atan2(Z,X);
 const profile=r*(1+.19*Math.sin(5*angle+p)+.08*Math.sin(9*angle-p));const ridge=Math.max(0,1-profile);
 h=Math.max(h,a*(.65*ridge**1.05+.35*ridge**2.5)+Math.max(0,1-r)*2*Math.sin(x*.59+z*.24));
 }
 let y=base+h;
 if (Math.abs(x)<60&&Math.abs(z)<43){const dist=dtrack(x,z);y=mix(-.29,y,smooth(1.7,10,dist));}
 if(platformSite(x,z))y=mix(-.29,y,.55*smooth(4.5,8,dtrack(x,z)));
 const lake=lakeDistance(x,z);
 if(lake<1.38)y=mix(lakeLevel+(lake-1)*3.2,Math.max(lake<1.22?lakeLevel+.4:-100,y),smooth(1,1.38,lake));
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
 if(lakeDistance(x,z)<1.07 && y<lakeLevel+.38)list=palette.scree;
 else if(y>snowline+(slope>.56?7:0))list=palette.snow;
 else if(y>25+3*Math.sin(z*.24)||(y>11&&slope>.43))list=palette.rock;
 else if(y>15 || (y>7 && slope>.29))list=palette.scree;
 const col=clr(list[Math.floor(rand()*list.length)]);return col.multiplyScalar(range(.98,1.023)+(detail?.065*Math.sin(x*.057+z*.051)*Math.cos(z*.090):0));
}
function ground(){
 const X=216,Z=190, left=-284,front=-332, step=2.65, pts=[];
 for(let j=0;j<=Z;j++)for(let i=0;i<=X;i++){const x=left+i*step+(i&&i<X?range(-.88,.88):0), z=front+j*step+(j&&j<Z?range(-.88,.88):0);pts.push([x,height(x,z),z]);}
 const batches=Array.from({length:Math.ceil(X/24)*Math.ceil(Z/24)},()=>({pos:[],col:[]}));
 const across=Math.ceil(X/24);
 function tri(batch,a,b,c){const color=faceColor(a,b,c,true);batch.pos.push(...a,...b,...c);for(let n=0;n<3;n++)batch.col.push(color.r,color.g,color.b);}
 for(let j=0;j<Z;j++)for(let i=0;i<X;i++){const k=j*(X+1)+i,a=pts[k],b=pts[k+1],c=pts[k+X+1],d=pts[k+X+2],batch=batches[Math.floor(j/24)*across+Math.floor(i/24)];if(rand()>.5){tri(batch,a,c,b);tri(batch,c,d,b)}else{tri(batch,a,c,d);tri(batch,a,d,b)}}
 const material=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
 for(const [index,{pos,col}] of batches.entries()){
  const x=left+(index%across)*24*step,z=front+Math.floor(index/across)*24*step;
  const m=new THREE.Mesh(geometry(pos,col),material);m.receiveShadow=true;
  m.castShadow=x<132&&x+24*step>-132&&z<105&&z+24*step>-155;
  scene.add(m);
 }
}
function geometry(pos,col){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(col)g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g;}
ground();
{
 const pos=[],col=[];
 for(let i=0;i<64;i++){
  const a=i/64*Math.PI*2,b=(i+1)/64*Math.PI*2;
  const shore=t=>[14*Math.cos(t)*1.13,lakeLevel,-11+8*Math.sin(t)*1.13];
  pos.push(0,lakeLevel,-11,...shore(b),...shore(a));
  for(let j=0;j<3;j++){const c=clr(0x5c9093).multiplyScalar(.98+.045*Math.sin(i*.68));col.push(c.r,c.g,c.b);}
 }
 const m=new THREE.Mesh(geometry(pos,col),new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true}));
 m.receiveShadow=true;scene.add(m);
}
const mat=(color)=>new THREE.MeshLambertMaterial({color,flatShading:true});
const boxGeo=new THREE.BoxGeometry(1,1,1);function box(parent,material,x,y,z,w,h,d,shadow=true){const m=new THREE.Mesh(boxGeo,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=shadow;m.receiveShadow=shadow;parent.add(m);return m;}
const dummy=new THREE.Object3D();
function batch(geo,material,items,shadow=true){const m=new THREE.InstancedMesh(geo,material,items.length);for(let i=0;i<items.length;i++){const [x,y,z,sx,sy,sz,a,color]=items[i];dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,a||0,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(color!==undefined)m.setColorAt(i,clr(color));}m.castShadow=shadow;m.receiveShadow=true;scene.add(m);return m;}
const wrap=u=>((u%1)+1)%1;
function loc(u,offset=0){const p=track.getPointAt(wrap(u)),t=track.getTangentAt(wrap(u));return p.add(V(-t.z*offset,0,t.x*offset));}
function strip(offset,width,y,color){
 const pos=[];for(let i=0;i<400;i++){const u=i/400,v=(i+1)/400;
 const [a,b,c,d]=[loc(u,offset-width/2),loc(u,offset+width/2),loc(v,offset-width/2),loc(v,offset+width/2)];
 for(const p of [a,b,c,b,d,c])pos.push(p.x,y,p.z);}
 const m=new THREE.Mesh(geometry(pos),new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));m.receiveShadow=true;scene.add(m);
}
strip(0,2.12,-.14,0x6d6251);strip(0,1.82,-.119,0x807460);
const ties=[];for(let s=0;s<length;s+=1.17){const p=loc(s/length),t=track.getTangentAt(s/length);ties.push([p.x,-.045,p.z,1.86,.13,.20,Math.atan2(t.x,t.z),rand()<.25?0x736047:0x5c4c3b]);}
batch(boxGeo,mat(0xffffff),ties,false);strip(.59,.105,.093,0xaaa79a);strip(-.59,.105,.093,0xaaa79a);
const trees=[], trunks=[], treeColors=[0x304a30,0x3e5936,0x405636,0x485c3a,0x314934,0x4c6039];
const groves=[[-28,48,16,10,65],[-63,15,12,24,68],[-15,-47,30,11,113],[61,12,10,26,73],[59,-33,17,14,57],[-76,-41,18,26,88],[86,-47,18,16,58],[-9,9,13,9,29],[25,3,9,12,30],[-102,-64,28,21,75],[101,-31,20,19,69],[-55,83,27,21,75],[39,80,31,20,81],[-112,69,24,28,87],[91,64,15,26,54]];
const placed=[];
for(const [cx,cz,rx,rz,n] of groves){for(let i=0;i<n;i++){const a=range(0,Math.PI*2),r=Math.sqrt(rand()),x=cx+Math.cos(a)*rx*r,z=cz+Math.sin(a)*rz*r,y=height(x,z);if(y>35||lakeDistance(x,z)<1.14||platformSite(x,z)||dtrack(x,z)<3.3||placed.some(p=>(p[0]-x)**2+(p[1]-z)**2<2.8))continue;
 placed.push([x,z]);const h=range(1.8,5.9),w=h*range(.28,.44),phase=range(0,6.28),color=treeColors[Math.floor(rand()*treeColors.length)];
 trees.push([x,y+h*.54,z,w,h,w,phase,color]);trunks.push([x,y+h*.14,z,.14,h*.28,.14,phase,0x665342]);
}}
batch(new THREE.ConeGeometry(.52,1,5),mat(0xffffff),trees);batch(boxGeo,mat(0xffffff),trunks);
const rocks=[];for(let i=0;i<125;i++){const x=range(-101,101),z=range(-83,61),y=height(x,z);if(dtrack(x,z)<2.9||lakeDistance(x,z)<1.08||platformSite(x,z)||y>30)continue;const s=range(.25,1.35);rocks.push([x,y+.05,z,s,s*.57,s*.81,range(0,6.28),rand()>.5?0x9c9b7a:0x8c8a6e]);}batch(new THREE.DodecahedronGeometry(1,0),mat(0xffffff),rocks);
const red=mat(0xbb4030), roof=mat(0xc9523e), redShade=mat(0xa63628), sill=mat(0x482f29), glass=mat(0x39464a), windowTrim=mat(0xe4cfad), tyre=mat(0x343936), head=mat(0xffe6a3), tail=mat(0x682b25), cabin=mat(0x524139);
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
 car.children.forEach(mesh=>{
  const key=mesh.material.uuid+":"+mesh.castShadow+":"+mesh.receiveShadow;
  if(!groups.has(key))groups.set(key,{material:mesh.material,cast:mesh.castShadow,receive:mesh.receiveShadow,pos:[],norm:[]});
  const group=groups.get(key),g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  for(const n of g.attributes.position.array)group.pos.push(n);
  for(const n of g.attributes.normal.array)group.norm.push(n);
  g.dispose();
 });
 car.clear();
 for(const {material,cast,receive,pos,norm} of groups.values()){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));
  const mesh=new THREE.Mesh(g,material);mesh.castShadow=cast;mesh.receiveShadow=receive;car.add(mesh);
 }
}
// The waist is open at every window. The upper and lower shells and the
// narrow pillars form the frame; a softly lit interior sits behind the openings.
function windowBand(car,material,w,d,windows){
 const half=d/2-.24, end=d/2, x=w/2, z=windows.map(n=>[n-.228,n+.228]);
 for(const side of [-1,1]){
  let from=-half;
  for(const [a,b] of [...z,[half,half]]){
   if(a>from)box(car,material,side*(x-.027),1.065,(from+a)/2,.054,.31,a-from);
   from=b;
  }
 }
 const vertices=[];
 const corners=[[-x,-half],[-x+.24,-end],[x-.24,-end],[x,-half],[x,half],[x-.24,end],[-x+.24,end],[-x,half]];
 for(const i of [0,1,2,4,5,6]){
  const a=corners[i],b=corners[(i+1)%8];
  for(const [p,y] of [[a,.91],[b,1.22],[b,.91],[a,.91],[a,1.22],[b,1.22]])vertices.push(p[0],y,p[1]);
 }
 const shell=new THREE.Mesh(geometry(vertices),material);shell.castShadow=true;shell.receiveShadow=true;car.add(shell);
 box(car,cabin,0,1.07,0,w*.71,.23,d-.54,false);
}
const vehicles=[], windowLayout=[];
for(let i=0;i<6;i++){
 const loco=i===0,w=loco?1.77:1.67,d=loco?4.00:3.64;
 const car=new THREE.Group();scene.add(car);vehicles.push(car);
 box(car,sill,0,.37,0,w*.85,.23,d-.10);
 const material=loco?redShade:red, windows=Array.from({length:loco?3:4},(_,j)=>(j-(loco?2:3)/2)*(loco?.87:.70));
 windowLayout.push({w,windows});
 body(car,chamfer(w,d,.24),material,.46,.45);
 body(car,chamfer(w,d,.24),material,1.22,.23);
 windowBand(car,material,w,d,windows);
 body(car,chamfer(w-.09,d-.03,.27),roof,1.43,.17);
 body(car,chamfer(w-.26,d-.26,.27),roof,1.59,.065);
 for(const side of [-1,1]){
  for(const z of windows){
   for(const y of [.91,1.22])box(car,windowTrim,side*(w/2+.003),y,z,.022,.032,.50,false);
   for(const dz of [-.24,.24])box(car,windowTrim,side*(w/2+.003),1.065,z+dz,.022,.31,.024,false);
  }
  box(car,redShade,side*(w/2+.011),.775,0,.024,.044,d-.55,false);
  for(const z of [-1.12,1.12]){const m=new THREE.Mesh(wheelGeo,tyre);m.position.set(side*.68,.30,z);car.add(m);}
 }
 if(loco){box(car,glass,0,1.085,d*.504,w*.65,.35,.035,false);for(const s of [-1,1])box(car,head,s*.48,.69,d*.51,.20,.14,.05,false);}
 if(i===5)for(const side of [-1,1])box(car,tail,side*.54,.72,-d*.507,.13,.11,.06,false);
 if(i<5)box(car,sill,0,.35,-d*.56,.31,.16,.51,false);
 weldVehicle(car);
}
let azimuth=0,elevation=0,zoom=1,panX=0,panY=0,timeOffset=0;
const guide=V(),desired=V(),look=V(),camPos=V(),trainDir=V(),offset=V();
let initialized=false;
q('clock-button').addEventListener('click',()=>{timeOffset=(timeOffset+AlpenbahnSolar.DAY_SECONDS/24)%AlpenbahnSolar.DAY_SECONDS;});
const pointers=new Map(),canvas=renderer.domElement;
function pinch(){const p=[...pointers.values()];return p.length===2?Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y):0}
canvas.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2||e.button===1||e.shiftKey});canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(!p)return;const d=pinch(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(pointers.size===2){if(d>4){zoom=clamp(zoom*d/Math.max(4,pinch()),.43,1.64);panX=clamp(panX-dx*.0014,-.17,.17);panY=clamp(panY+dy*.0014,-.12,.12);}}
 else if(pointers.size===1){if(p.pan||e.shiftKey){panX=clamp(panX-dx*.003,-.17,.17);panY=clamp(panY+dy*.003,-.12,.12);}else{azimuth-=dx*.006;elevation=clamp(elevation+dy*.004,-.20,.52);}}
});
for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,ev=>pointers.delete(ev.pointerId));
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0011),.43,1.64);},{passive:false});
let compact=false;function resize(){const w=world.clientWidth,h=world.clientHeight;compact=w/h<.9;camera.aspect=w/Math.max(h,1);camera.fov=compact?51:45;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,compact?1.65:1.75,Math.sqrt(2350000/(w*h))));renderer.setSize(w,h,false);}
window.addEventListener('resize',resize);resize();
function place(i,u){const p=loc(u),t=track.getTangentAt(wrap(u)),m=vehicles[i];m.position.set(p.x,.02,p.z);m.rotation.y=Math.atan2(t.x,t.z);}
function update(dt,elapsed){
 const u=service.at(elapsed).distance/length;
 for(let i=0;i<vehicles.length;i++)place(i,u-(i*4.13)/length);
 trainDir.copy(track.getTangentAt(u));
 const mid=loc(u-9.9/length);
 guide.set(mid.x,1.5,mid.z);
 const a=azimuth-.12+trainDir.x*.14,b=.24+elevation;
 const r=(compact?82:75)*zoom;
 offset.set(Math.sin(a)*Math.cos(b)*r,Math.max(4,Math.sin(b)*r),Math.cos(a)*Math.cos(b)*r);
 desired.copy(guide).add(offset);
 desired.y=Math.max(desired.y,height(desired.x,desired.z)+6);
 if(!initialized){camPos.copy(desired);look.copy(guide);initialized=true;}
 camPos.lerp(desired,1-Math.exp(-dt*3.0));look.lerp(guide,1-Math.exp(-dt*4.4));
 camera.position.copy(camPos);camera.lookAt(look);
 // Shift the composition, not the orbit pivot: every mode remains train-relative.
 camera.updateProjectionMatrix();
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
 const {w,windows}=windowLayout[i];
 for(const side of [-1,1])for(const z of windows){
  const edge=(w/2+.021)*side;
  lamps.push(lamp(car,0xffcb8b,4.3,5.3,.235,[edge,1.055,z],[edge+side*2.7,-.29,z],0,.36));
 }
}
for(const side of [-1,1]){
 lamps.push(lamp(vehicles[0],0xffe5b7,650,39,.154,[side*.48,.69,2.075],[side*1.8,-1.2,17],1024,.44));
 lamps.push(lamp(vehicles.at(-1),0xff291b,2.9,3.7,.35,[side*.54,.72,-1.89],[side*.65,-.2,-4.8]));
}
const platform=mat(0xb9a68a), platformFace=mat(0x8e7962), curb=mat(0xe4d2ad);
const lampPost=mat(0x4c554d), lampBulb=mat(0xffe4a4);
function platformStrip(inner,outer,y,color,edges=false){
 const pos=[];
 for(let i=0;i<32;i++){
  const a=(stop-25+i*29/32)/length,b=(stop-25+(i+1)*29/32)/length;
  const [p,r,s,t]=[loc(a,inner),loc(a,outer),loc(b,inner),loc(b,outer)];
  const put=(v,h)=>pos.push(v.x,h,v.z);
  for(const v of [p,r,s,r,t,s])put(v,y);
  if(edges)for(const [c,d] of [[p,s],[t,r]]){put(c,y);put(d,y);put(c,-.44);put(d,y);put(d,-.44);put(c,-.44);}
  if(edges&&(i===0||i===31)){const [c,d]=i===0?[r,p]:[s,t];put(c,y);put(d,y);put(c,-.44);put(d,y);put(d,-.44);put(c,-.44);}
 }
 const m=new THREE.Mesh(geometry(pos),new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
 m.castShadow=true;m.receiveShadow=true;scene.add(m);
}
platformStrip(1.11,4.05,.29,platformFace.color,true);
platformStrip(1.13,3.98,.303,platform.color);
platformStrip(1.19,1.30,.31,curb.color);
const stationGroup=(along,side)=>{
 const u=(stop+along)/length,p=loc(u,side),t=track.getTangentAt(wrap(u)),g=new THREE.Group();
 g.position.set(p.x,.31,p.z);g.rotation.y=Math.atan2(t.x,t.z);scene.add(g);return g;
};
for(const along of [-19,-4]){
 const g=stationGroup(along,3.63);
 box(g,lampPost,0,1.38,0,.085,2.76,.085);
 box(g,lampPost,0,2.73,0,.38,.08,.28);
 box(g,lampBulb,0,2.65,0,.24,.085,.20,false);
 lamps.push(lamp(g,0xffcb8c,62,11,.70,[0,2.60,0],[1.10,-.14,0],768,.48));
}
{
 const g=stationGroup(-11.5,3.48),wood=mat(0x80634c),enamel=mat(0x567469);
 for(const z of [-.72,.72]){box(g,lampPost,0,.19,z,.36,.38,.08);box(g,lampPost,-.18,.44,z,.065,.69,.08);}
 box(g,wood,0,.42,0,.46,.095,1.73);box(g,wood,-.20,.69,0,.075,.22,1.73);
 const sign=stationGroup(-11.5,3.82);
 for(const z of [-.6,.6])box(sign,lampPost,0,.84,z,.06,1.68,.06);
 const board=document.createElement('canvas');board.width=512;board.height=112;
 const ctx=board.getContext('2d');ctx.fillStyle='#557269';ctx.fillRect(0,0,512,112);
 ctx.strokeStyle='#e3ddbd';ctx.lineWidth=4;ctx.strokeRect(10,10,492,92);
 ctx.font='600 42px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff0cc';ctx.fillText('ALPENSEE',256,57);
 const texture=new THREE.CanvasTexture(board);texture.colorSpace=THREE.SRGBColorSpace;
 box(sign,enamel,0,1.65,0,.071,.42,1.91);
 const plate=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.415),new THREE.MeshLambertMaterial({map:texture}));
 plate.position.set(.038,1.65,0);plate.rotation.y=Math.PI/2;sign.add(plate);
}
cabin.emissive.setHex(0xfbc283);head.emissive.setHex(0xffdfac);tail.emissive.setHex(0xff3020);lampBulb.emissive.setHex(0xffca7d);
let previousAmount=0, goal=0, fadeTime=1.05, power=0;
function render(elapsed,dt){
 const elevation=lighting.update(elapsed+timeOffset);
 const wanted=1-smooth(-5,5,elevation);
 // Ease hour skips over about one real second, while ordinary dusk drifts
 // smoothly through the whole twilight range with no threshold pop.
 if(Math.abs(wanted-goal)>.15){previousAmount=power;fadeTime=0;}
 goal=wanted;fadeTime=Math.min(1.05,fadeTime+dt);
 power=mix(previousAmount,goal,smooth(0,1.05,fadeTime));
 cabin.emissiveIntensity=power*.40;head.emissiveIntensity=power*2.65;tail.emissiveIntensity=power*.64;lampBulb.emissiveIntensity=power*1.6;
 for(const {light,power:peak} of lamps){
  light.intensity=peak*power;
  if(light.castShadow&&power>0&&light.parent===vehicles[0])light.shadow.needsUpdate=true;
 }
 renderer.render(scene,camera);
}
const start=performance.now();let last=start,motionTime=0;
function frame(now){
 const dt=Math.min(.15,Math.max(0,(now-last)/1000));last=now;
 motionTime+=dt;update(dt,motionTime);render((now-start)/1000,dt);requestAnimationFrame(frame);
}
update(0,0);render(0,0);requestAnimationFrame(frame);
})();
