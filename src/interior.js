(function(root){
 'use strict';
 function create(THREE,box,mat,vehicles){
  const [cream,walnut,green,piping,iron,instrument,frost,brass,lining,darkWood]=[
   0xd7c8a9,0x76513a,0x315e53,0x609482,0x333e3b,0x202e2c,0xf6dc9e,0xb38a51,0xc1ac88,0x563e33
  ].map(mat);
  const trim=(car,material,x,y,z,w,h,d)=>box(car,material,x,y,z,w,h,d,false);
  const dialGeo=new THREE.CircleGeometry(.051,20);
  const markings=document.createElement('canvas');markings.width=256;markings.height=256;
  const ctx=markings.getContext('2d');ctx.fillStyle='#21312f';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='#eee0a9';ctx.lineWidth=5;
  for(let i=0;i<9;i++){const a=(.75+i*.1875)*Math.PI;ctx.beginPath();ctx.moveTo(128+Math.cos(a)*83,128+Math.sin(a)*83);ctx.lineTo(128+Math.cos(a)*100,128+Math.sin(a)*100);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(169,67);ctx.strokeStyle='#eb8e5e';ctx.stroke();
  const texture=new THREE.CanvasTexture(markings);texture.colorSpace=THREE.SRGBColorSpace;
  const dialMat=new THREE.MeshLambertMaterial({map:texture});
  function seat(car,x,z){
   trim(car,iron,x,.55,z,.21,.17,.24);
   trim(car,green,x,.69,z,.42,.13,.35);
   trim(car,green,x,.84,z-.19,.42,.35,.095);
   trim(car,piping,x,1.005,z-.189,.41,.023,.099);
   for(const side of [-1,1])trim(car,walnut,x+side*.208,.78,z,.026,.037,.27);
  }
  for(const [i,car] of vehicles.entries()){
   trim(car,walnut,0,.49,0,i===0?1.55:1.48,.06,3.35);
   trim(car,cream,0,1.225+(.14),0,1.49,.045,i===0?3.77:3.37);
   for(const side of [-1,1]){
    const x=(i===0?.85:.80)*side;
    trim(car,lining,x*.95,.718,0,.049,.309,3.28);
    trim(car,walnut,x*.945,.865,0,.058,.050,3.28);
    trim(car,lining,x*.961,1.283,0,.036,.101,3.25);
    for(const z of i===0?[-1.42,-.45,.45,1.42]:[-1.46,-.70,0,.70,1.46]){
     trim(car,lining,x*.972,1.065,z,.043,.31,.149);
     trim(car,darkWood,x*.942,1.065,z,.019,.31,.026);
    }
    trim(car,cream,x,1.232,0,.04,.040,3.19);
   }
   if(i===0){
    seat(car,-.32,.53);
    trim(car,instrument,0,.87,1.72,1.30,.16,.34);
    trim(car,walnut,0,.783,1.71,1.18,.06,.36);
    trim(car,lining,0,.68,1.865,1.24,.32,.053);
    trim(car,cream,0,1.236,1.876,1.22,.029,.21);
    trim(car,cream,0,1.264,1.79,1.23,.030,.15);
    for(const x of [-.40,-.22,-.04,.21]){
     const m=new THREE.Mesh(dialGeo,dialMat);m.rotation.x=-Math.PI*.65;m.position.set(x,.972,1.64);car.add(m);
    }
    for(const x of [.37,.48])trim(car,brass,x,.970,1.63,.042,.032,.06);
    const lever=trim(car,iron,.46,.99,1.76,.035,.15,.035);lever.rotation.x=-.24;
    trim(car,green,.46,1.066,1.74,.073,.035,.058);
    for(const x of [-.58,0,.58])trim(car,walnut,x,1.065,1.994,.032,.34,.041);
   }else{
    trim(car,darkWood,0,.51,0,.39,.033,3.42);
    trim(car,brass,0,.532,0,.30,.009,.022);
    for(const x of [-.49,.49])for(const z of [-1.04,-.34,.35,1.04])seat(car,x,z);
    for(const side of [-1,1]){
     trim(car,walnut,side*.62,1.36,0,.32,.034,2.77);
     for(const z of [-1.16,0,1.16])trim(car,brass,side*.62,1.322,z,.29,.035,.034);
     trim(car,walnut,side*.67,.803,.354,.31,.033,.31);
    }
   }
   for(const z of [-.96,.96])trim(car,frost,0,1.374,z,.12,.028,.25);
  }
  function night(power){
   frost.emissive.setHex(0xffcc89);frost.emissiveIntensity=.08+power*.82;
   cream.emissive.setHex(0xdc985b);cream.emissiveIntensity=power*.18;
   woodGlow(walnut,power);woodGlow(lining,power*.85);green.emissive.setHex(0x876b42);green.emissiveIntensity=power*.17;
  }
  function woodGlow(m,k){m.emissive.setHex(0xb2794d);m.emissiveIntensity=k*.37;}
  const views=[
   null,
   {car:0,eye:[-.35,1.078,1.17],aim:[-.28,1.01,2.44],fov:59},
   {car:3,eye:[.36,1.081,.315],aim:[1.32,1.045,.515],fov:59},
   {car:3,eye:[-.36,1.081,.315],aim:[-1.32,1.045,.515],fov:59}
  ];
  return {views,night};
 }
 root.AlpenbahnInterior={create};
})(globalThis);
