(function(root){
 'use strict';
 const stock=Array.from({length:6},(_,i)=>i===0?
  {w:1.98,d:4.85,windows:[-1.42,-.49,.62,1.50]}:
  {w:1.92,d:4.64,windows:[-1.51,-.51,.51,1.51]});
 const floor=.51, sill=1.02, lintel=1.77, ceiling=2.06, seatZ=.29, spacing=4.98;
 const lightBand={y:ceiling-.074,width:.15,inset:.28};
 function create(THREE,box,mat,vehicles){
  const [cream,walnut,green,piping,iron,instrument,frost,brass,lining,darkWood,upholstery]=[
   0xe9dbc0,0x956346,0x426b5d,0x6da391,0x384442,0x263839,0xffe6aa,0xc0975c,0xceb893,0x624438,0xb6b590
  ].map(mat);
  const trim=(car,material,x,y,z,w,h,d)=>box(car,material,x,y,z,w,h,d,false);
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
  function seat(car,x,z){
   trim(car,iron,x,.62,z,.23,.22,.33);
   trim(car,green,x,.77,z,.51,.145,.45);
   const back=trim(car,green,x,.98,z-.215,.51,.47,.12);back.rotation.x=.075;
   trim(car,piping,x,1.202,z-.221,.50,.037,.119);
   trim(car,upholstery,x,1.127,z-.156,.30,.104,.018);
   for(const side of [-1,1])trim(car,walnut,x+side*.245,.907,z,.032,.037,.31);
  }
  for(const [i,car] of vehicles.entries()){
   const {w,d,windows}=stock[i],loco=i===0,end=d/2;
   trim(car,walnut,0,floor,0,w-.12,.06,d-.37);
   trim(car,cream,0,ceiling,0,w-.33,.046,d-.37);
   for(const side of [-1,1]){
    const x=(w/2-.055)*side;
    trim(car,lining,x,.782,0,.038,.434,d-.35);
    trim(car,walnut,x*.973,1.003,0,.075,.043,d-.34);
    trim(car,cream,x,1.90,0,.045,.24,d-.36);
    trim(car,walnut,x,1.784,0,.058,.036,d-.35);
    for(const z of windows.slice(1).map((z,i)=>(z+windows[i])/2)){
     trim(car,lining,x,(sill+lintel)/2,z,.046,lintel-sill,.139);
     trim(car,darkWood,x*.964,(sill+lintel)/2,z,.017,lintel-sill,.023);
    }
   }
   trim(car,lining,0,1.29,-end+.10,w-.43,1.51,.048);
   trim(car,walnut,0,1.20,-end+.13,.53,1.30,.046);
   if(loco){
    seat(car,-.36,1.03);
    trim(car,instrument,0,1.10,1.97,1.38,.16,.50);
    const panel=trim(car,walnut,-.26,1.228,1.94,.97,.027,.31);panel.rotation.x=-.34;
    trim(car,walnut,0,1.008,1.98,1.34,.075,.47);
    trim(car,lining,0,.79,2.185,1.38,.40,.051);
    trim(car,cream,0,1.79,2.195,1.49,.033,.24);
    for(const x of [-.64,-.42,-.20,.02]){
     const m=new THREE.Mesh(dialGeo,dialMat);m.rotation.x=-Math.PI*.5-.34;m.position.set(x,1.257,1.94);car.add(m);
    }
    for(const x of [.36,.49])trim(car,brass,x,1.197,1.83,.051,.035,.067);
    const lever=trim(car,iron,.51,1.257,2,.042,.17,.041);lever.rotation.x=-.24;
    trim(car,green,.51,1.34,1.98,.081,.036,.064);
   }else{
    trim(car,darkWood,0,.547,0,.45,.022,d-.65);
    for(const x of [-.54,.54])for(const z of [-1.52,-.58,seatZ,1.27])seat(car,x,z);
    for(const side of [-1,1]){
     trim(car,walnut,side*.70,1.912,0,.35,.035,d-.70);
     for(const z of [-1.46,0,1.46])trim(car,brass,side*.70,1.879,z,.32,.034,.038);
     trim(car,walnut,side*.81,.981,.65,.24,.046,.38);
     trim(car,brass,side*.89,1.34,.09,.024,.15,.032);
    }
   }
   const bandLength=d-2*lightBand.inset;
   trim(car,walnut,0,lightBand.y+.040,0,lightBand.width+.075,.062,bandLength+.048);
   trim(car,frost,0,lightBand.y+.011,0,lightBand.width,.022,bandLength);
  }
  function night(power){
   frost.emissive.setHex(0xffcc89);frost.emissiveIntensity=power*.91;
   cream.emissive.setHex(0xdc985b);cream.emissiveIntensity=.08+power*.22;
   for(const [m,base,gain] of [[walnut,.11,.44],[lining,.08,.28],[green,.07,.29],[piping,.06,.22],[instrument,.11,.17]]){
    m.emissive.setHex(m===green||m===piping||m===instrument?0x81a892:0xcb9b6b);m.emissiveIntensity=base+power*gain;
   }
  }
  const views=[
   null,
   {car:0,eye:[-.34,1.53,1.105],aim:[-.28,1.28,2.81],fov:65},
   {car:3,eye:[.38,1.43,.39],aim:[1.45,1.33,.75],fov:72},
   {car:3,eye:[-.38,1.43,.39],aim:[-1.45,1.33,.75],fov:72}
  ];
  return {views,night};
 }
 root.AlpenbahnInterior={create,stock,sill,lintel,ceiling,spacing,lightBand};
})(globalThis);
