(function(root){
 'use strict';
 function create({THREE,extent,height,waterAt,clear,chunked,mat,geometry,mobile,lakes,streams}){
  let seed=491725;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const a=()=>rand()*Math.PI*2,choice=v=>v[(rand()*v.length)|0];
  const bough=[],bark=[],boulder=[],shrub=[],debris=[],grass=[],flower=[],stonebanks=[];
  const timber=[0x67503c,0x77583e,0x5e4937],greens=[0x405a38,0x4c603b,0x536741,0x64734e];
  const rocks=[0x998e78,0xb0a38b,0x888976,0xb3a38e],petals=[0xf1df9d,0xc988a0,0xede0c5,0xa98aba];
  const dry=(x,z,max=1.35)=>{
   if(!clear(x,z))return null;
   const y=height(x,z);
   if(waterAt(x,z,y)||Math.abs(y-height(x+1.6,z+.7))>max)return null;
   return y;
  };
  function props(x,z,zone){
   const y=dry(x,z);if(y===null)return;
   const n=rand(),r=a();
   if(n<zone&&y<52){
    const h=2+rand()*5.6,d=h*(.25+rand()*.10);
    bough.push([x,y+h*.68,z,d,h,d,r,choice(greens)]);
    bark.push([x,y+h*.24,z,.095+h*.021,h*.48,.095+h*.021,r,choice(timber)]);
    if(rand()<.12)debris.push([x+.66,y+.14,z-.64,.20,.21,.9+rand()*1.8,a(),choice(timber)]);
   }else if(n>.72||y>52){
    const h=.29+rand()*(y>40?2.45:1.55);
    boulder.push([x,y+h*.16,z,h,h*.49,h*(.78+rand()*.4),r,choice(rocks)]);
   }else if(n<.37&&y<39){
    const h=.25+rand()*.65;
    shrub.push([x,y+h*.30,z,h,h*.57,h,r,choice([0x71834d,0x657947,0x87965b])]);
   }else if(y<41){
    const h=.14+rand()*.40;
    grass.push([x,y-.025,z,.51,h,.51,r,choice([0x79894e,0x8b9b52,0xa3a35b])]);
    if(rand()<.38)flower.push([x+.037,y+h*.77,z,.105,.104,.105,r,choice(petals)]);
   }
  }
  // Seed the entire map in cells: broad forest belts, breaks in meadows,
  // rock fields higher up, with larger clumps and small local variation.
  for(let tz=extent.front+24;tz<extent.back;tz+=48)for(let tx=extent.left+24;tx<extent.right;tx+=48){
   const zone=Math.max(.08,Math.min(.78,.32+.30*Math.sin(tx*.012+tz*.013)*Math.sin(tz*.019)+.16*Math.cos((tx-tz)*.006)));
   for(let i=0;i<(mobile?8:12);i++)props(tx+(rand()-.5)*47,tz+(rand()-.5)*47,zone);
  }
  // Rocky lake bays, mixed young woodland, reeds and boulders on the river banks.
  for(const lake of lakes)for(let i=0;i<(lake.alpine?320:76);i++){
   const angle=a(),u=.87+rand()*.46,x=lake.x+Math.cos(angle)*lake.rx*u,z=lake.z+Math.sin(angle)*lake.rz*u;
   props(x,z,.43);
  }
  for(const r of streams)for(let z=r.from+16;z<r.to-14;z+=2.6){
   for(const side of [-1,1]){
    const x=r.x(z)+side*(r.width*1.35+rand()*5);
    props(x,z,.35);
    const y=dry(x,z,3.8);if(y===null)continue;
    const h=.20+rand()*.41;
    stonebanks.push([x,y+.07,z,h,h*.48,h*.7,a(),choice(rocks)]);
    grass.push([x+side*.37,y,z,.61,.41+rand()*.27,.61,a(),0x79834e]);
   }
  }
  const tint=mat(0xffffff),box=new THREE.BoxGeometry(),stone=new THREE.IcosahedronGeometry(1,0);
  const visibility=[];
  const place=(geo,mat,items,shadows,cell,reach)=>{
   for(const mesh of chunked(geo,mat,items,shadows,cell)){
    mesh.computeBoundingSphere();
    visibility.push({mesh,center:mesh.boundingSphere.center,reach:(reach+mesh.boundingSphere.radius)**2});
   }
  };
  place(new THREE.ConeGeometry(.54,1,6),tint,bough,true,180,725);
  place(box,tint,bark,true,180,260);
  place(stone,tint,boulder,true,180,390);
  place(stone,tint,shrub,false,155,190);
  place(box,tint,debris,false,155,120);
  place(stone,tint,stonebanks,false,155,250);
  place(new THREE.ConeGeometry(.52,1,5),tint,flower,false,155,118);
  const fronds=mat(0xffffff);fronds.side=THREE.DoubleSide;
  place(geometry([-.28,0,0,.24,0,0,.02,1,.05, 0,0,-.26,0,0,.24,.14,.82,0]),fronds,grass,false,155,132);
  return camera=>{
   for(const {mesh,center,reach} of visibility)mesh.visible=camera.distanceToSquared(center)<reach;
  };

 }
 root.AlpenbahnBackcountry={create};
})(globalThis);
