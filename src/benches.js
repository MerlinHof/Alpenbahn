(function(root){
 'use strict';
 // The face of each bench points at a real landmark, not a compass heading.
 const viewpoints=[
  ['Silbersee · Uferbank',902,478,1070,507,'Seewind'],
  ['Lärchensee · Waldrand',507,-254,480,-298,'Lärchensee'],
  ['Uferweid · Seeblick',348,664,270,618,'Uferweid'],
  ['Waldhöhe · Sonnenbank',-456,824,-180,762,'Waldhöhe'],
  ['Gratwies · Almblick',576,-805,469,-698,'Gratwies'],
  ['Hintergrat · Talblick',-659,-810,-465,-690,'Hintergrat'],
  ['Spiegelsee · Stiller Winkel',-858,55,-911,40],
  ['Silberalpsee · Uferwinkel',-420,-439,-368,-480],
  ['Silbersee · Fernblick',1237,761,1070,507],
  ['Westhang · Abendbank',-1087,440,-776,455],
  ['Östliche Alm · Ruhebank',790,-554,671,-725],
  ['Nordgrat · Bergblick',128,-925,125,-1034],
  ['Tannenried · Wiesenbank',-344,405,-358,514,'Tannenried'],
  ['Hochalm · Hangbank',-95,-243,-158,-316,'Hochalm'],
  ['Seebrugg · Talbank',424,117,344,259,'Seebrugg']
 ];
 function survey(x,z,tx,tz,{height,clear},reserved=[]){
  let best=null,score=Infinity;
  for(let dz=-30;dz<=30;dz+=3)for(let dx=-30;dx<=30;dx+=3){
   const u=x+dx,v=z+dz,y=height(u,v),yaw=Math.atan2(tx-u,tz-v);
   if(reserved.some(b=>(b.x-u)**2+(b.z-v)**2<49))continue;
   const c=Math.cos(yaw),s=Math.sin(yaw);
   const world=(a,b)=>[u+c*a+s*b,v-s*a+c*b];
   const ground=[];
   for(const a of [-1.25,0,1.25])for(const b of [-.65,.32,1.65]){
    const [p,q]=world(a,b);if(clear(p,q))ground.push(height(p,q));
   }
   if(ground.length!==9)continue;
   const drift=Math.max(...ground)-Math.min(...ground);
   if(drift>.59)continue;
   // Prefer an open foreground: the view should not start inside the hill.
   let blockage=0;
   for(const n of [2.4,4,8,16]){
    const [p,q]=world(0,n);blockage+=Math.max(0,height(p,q)-y-.58-n*.09);
   }
   const cost=Math.hypot(dx,dz)*.12+drift*4+blockage*3;
   if(cost<score){score=cost;best={x:u,y,z:v,yaw,world};}
  }
  return best;
 }
 function target(g,name,eye=[0,1.20,.04],heading=[0,-.045,1],w=1.94,d=.85,h=.90){
  return {kind:'bench',g,name,w,d,h,eye,heading};
 }
 function create({THREE,scene,height,clear,box,mat,snow,geometry}){
  const benches=[],paths=[],sites=[];
  const timber=snow.collect(mat(0x986842),{amount:.81,slope:.42,grain:.72});
  const grain=snow.collect(mat(0xb18859),{amount:.77,slope:.42,grain:.72});
  const shadow=mat(0x694e37),feet=mat(0x8c8672),trail=snow.collect(mat(0xa1977d),{amount:.80,slope:.44});
  for(const [name,x,z,tx,tz,town] of viewpoints){
   const site=survey(x,z,tx,tz,{height,clear},sites);
   if(!site)continue;
   sites.push(site);
   const {world,yaw}=site;
   const y=Math.max(...[-.64,.64].flatMap(a=>[-.225,.17].map(b=>height(...world(a,b)))))+.018;
   const g=new THREE.Group();
   g.userData.staticArchitecture=true;g.position.set(site.x,y,site.z);g.rotation.y=yaw;scene.add(g);
   const part=(material,x,y,z,w,h,d)=>box(g,material,x,y,z,w,h,d);
   // Three chamfer-free slats are spaced just enough to catch the light; grey
   // found-stone pads follow the ground independently below each leg.
   for(const a of [-.66,.66]){
    const foot=height(...world(a,0))-y-.035;
    part(feet,a,foot+.07,0,.32,.14,.56);
    part(shadow,a,(.45+foot)/2,-.18,.096,.45-foot,.095);
    part(shadow,a,(.44+foot)/2,.18,.091,.44-foot,.091);
    const stave=part(shadow,a,.60,-.221,.084,.50,.078);stave.rotation.x=-.13;
   }
   for(const z of [-.176,0,.176])part(z?timber:grain,0,.445,z,1.83,.061,.16);
   for(const h of [.65,.807]){
    const slat=part(h>.7?grain:timber,0,h,-.232-(h-.65)*.126,1.84,.124,.06);slat.rotation.x=-.13;
   }
   const [px,pz]=world(0,1.62);paths.push({town,x:px,z:pz});
   // The final few uneven stones reach the bench even at isolated overlooks.
   const pos=[];
   for(let i=0;i<5;i++){
    const z=.42+i*.243;
    for(const a of [-.20,.21]){
     const [wx,wz]=world(a+i*.019,z);
     const ring=Array.from({length:6},(_,k)=>{
      const theta=k*Math.PI/3+i*.35,rx=wx+.16*Math.cos(theta),rz=wz+.128*Math.sin(theta);
      return [rx,height(rx,rz)+.025,rz];
     });
     for(let k=0;k<6;k++)pos.push(wx,height(wx,wz)+.068,wz,...ring[(k+1)%6],...ring[k]);
    }
   }
   const mesh=new THREE.Mesh(geometry(pos),trail);mesh.receiveShadow=true;scene.add(mesh);
   benches.push(target(g,name));
  }
  return {benches,paths,sites};
 }
 const api={viewpoints,survey,target,create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnBenches=api;
})(globalThis);
