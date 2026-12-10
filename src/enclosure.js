(function(root){
 'use strict';
 function build({corners,gate,height,clear,spacing=1.05,railHeights=[.25,.48],postHeight=.63}){
  const posts=[],rails=[];
  const point=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const count=corners.length;
  for(let i=0;i<count;i++){
   const a=corners[i],b=corners[(i+1)%count],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
   const cuts=gate?.edge===i?[0,gate.center-gate.width/length/2,gate.center+gate.width/length/2,1]:[0,1];
   for(let j=0;j<cuts.length-1;j++){
    if(cuts.length===4&&j===1)continue;
    const min=cuts[j],max=cuts[j+1];
    if(min<0||max>1||max<=min)return null;
    const n=Math.max(1,Math.ceil(length*(max-min)/spacing));
    for(let k=0;k<=n;k++){
     const [x,z]=point(a,b,min+(max-min)*k/n),y=height(x,z);
     if(!clear(x,z))return null;
     if(!posts.some(p=>Math.hypot(p.x-x,p.z-z)<.05))posts.push({x,y,z,postHeight});
     if(k===n)continue;
     const [u,v]=point(a,b,min+(max-min)*(k+1)/n),h=height(u,v);
     if(!clear((x+u)/2,(z+v)/2)||Math.abs(h-y)>.55)return null;
     for(const lift of railHeights)rails.push({a:[x,y+lift,z],b:[u,h+lift,v]});
    }
   }
  }
  return {posts,rails};
 }
 function render({THREE,box,parent,postMaterial,railMaterial,enclosure}){
  if(!enclosure)return;
  for(const p of enclosure.posts)box(parent,postMaterial,p.x,p.y+p.postHeight/2,p.z,.076,p.postHeight,.083);
  const direction=new THREE.Vector3(),forward=new THREE.Vector3(0,0,1);
  for(const {a,b} of enclosure.rails){
   direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const length=direction.length();
   const beam=box(parent,railMaterial,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,.056,.067,length+.075);
   beam.quaternion.setFromUnitVectors(forward,direction.normalize());
  }
 }
 const api={build,render};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnEnclosure=api;
})(globalThis);
