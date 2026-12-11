(function(root){
 'use strict';
 const TAU=2*Math.PI, RADIUS=.46, PILOT_RADIUS=.245, RAIL_Y=.073, THROW=.14, AXLE_Y=RAIL_Y+RADIUS, ROD=.97;
 const COACH_RADIUS=.235;
 const RAIL_PROFILE=[[-.045,.093,0],[.045,.093,1],[.045,.066,2],[.019,.063,1],[.019,.004,2],[.061,-.005,3],
 [ .061,-.028,3],[-.061,-.028,3],[-.061,-.005,2],[-.019,.004,1],[-.019,.063,2],[-.045,.066,1]];
 const AXLES=[-1.42,-.39,.64], PISTON_Y=.56;
 function advance(angle,distance,radius=RADIUS){
  // Vehicle forward is +Z. Positive X rotation moves the bottom tread
  // toward -Z, cancelling the locomotive’s forward displacement.
  return ((angle+distance/radius)%TAU+TAU)%TAU;
 }
 function linkage(angle,side){
  // Quarter the cranks so the two cylinders never share a dead center.
  const roll=angle+(side===1?Math.PI/2:0);
  const dy=THROW*Math.cos(roll), dz=THROW*Math.sin(roll);
  const y=AXLE_Y+dy,z=AXLES[2]+dz;
  return {roll,dy,dz,y,z,pistonZ:z+Math.sqrt(ROD**2-(PISTON_Y-y)**2)};
 }
 function create(THREE,car,box,mat,weld){
  const red=mat(0xb24e3a),iron=mat(0x424744),steel=mat(0xae9e87),brass=mat(0xc29d5e);
  const rim=new THREE.TorusGeometry(RADIUS-.026,.026,4,20);rim.rotateY(Math.PI/2);
  const web=new THREE.CylinderGeometry(.13,.13,.115,12);web.rotateZ(Math.PI/2);
  const pilotRim=new THREE.TorusGeometry(PILOT_RADIUS-.021,.021,4,16);pilotRim.rotateY(Math.PI/2);
  const pilotHub=new THREE.CylinderGeometry(.072,.072,.118,10);pilotHub.rotateZ(Math.PI/2);
  const pilotZ=2.045, pilotY=RAIL_Y+PILOT_RADIUS;
  box(car,iron,0,pilotY,pilotZ,1.19,.071,.071);
  box(car,iron,0,pilotY+.17,pilotZ,.70,.34,.19);
  const gear=[];
  const place=(rod,y1,z1,y2,z2)=>{
   rod.position.y=(y1+y2)/2;rod.position.z=(z1+z2)/2;
   rod.scale.z=Math.hypot(y2-y1,z2-z1);
   rod.rotation.x=-Math.atan2(y2-y1,z2-z1);
  };
  for(const side of [-1,1]){
   const wheels=AXLES.map(z=>{
    const wheel=new THREE.Group();
    wheel.add(new THREE.Mesh(rim,iron),new THREE.Mesh(web,red));
    for(let i=0;i<8;i++){
     const a=i*TAU/8;
     box(wheel,red,0,Math.cos(a)*.247,Math.sin(a)*.247,.075,.34,.058,false).rotation.x=a;
    }
    const counterweight=box(wheel,red,.025,-.278,0,.088,.24,.31,false);
    counterweight.rotation.x=.07;
    box(wheel,brass,side*.166,THROW,0,.288,.089,.089,false);
    weld(wheel);wheel.position.set(side*.61,AXLE_Y,z);car.add(wheel);return wheel;
   });
   const pilot=new THREE.Group();
   pilot.add(new THREE.Mesh(pilotRim,iron),new THREE.Mesh(pilotHub,red));
   for(let i=0;i<6;i++){
    const a=i*TAU/6;
    box(pilot,red,0,Math.cos(a)*.125,Math.sin(a)*.125,.052,.174,.034,false).rotation.x=a;
   }
   weld(pilot);pilot.position.set(side*.59,pilotY,pilotZ);car.add(pilot);
   const motion=new THREE.Group();car.add(motion);
   const coupling=box(motion,steel,side*.828,0,0,.066,.094,1,false);
   const connecting=box(motion,steel,side*.900,0,0,.065,.114,1,false);
   const piston=box(motion,steel,side*.900,PISTON_Y,0,.054,.064,1,false);
   const shoe=box(motion,brass,side*.902,PISTON_Y,0,.11,.129,.15,false);
   box(car,iron,side*.77,.565,1.96,.29,.298,.42);
   box(car,brass,side*.919,.565,1.96,.020,.223,.326,false);
   for(const y of [.487,.633])box(car,iron,side*.906,y,1.46,.050,.035,.68);
   gear.push({side,wheels,pilot,coupling,connecting,piston,shoe});
  }
  let angle=0,pilotAngle=0;
  return distance=>{
   angle=advance(angle,distance);
   pilotAngle=advance(pilotAngle,distance,PILOT_RADIUS);
   for(const {side,wheels,pilot,coupling,connecting,piston,shoe} of gear){
    pilot.rotation.x=pilotAngle;
    const {roll,dy,dz,y,z,pistonZ}=linkage(angle,side);
    for(const wheel of wheels)wheel.rotation.x=roll;
    place(coupling,AXLE_Y+dy,AXLES[0]+dz,y,z);
    place(connecting,y,z,PISTON_Y,pistonZ);
    place(piston,PISTON_Y,pistonZ,PISTON_Y,1.76);
    shoe.position.z=pistonZ;
   }
   return angle;
  };
 }
 const api={COACH_RADIUS,RAIL_PROFILE,RAIL_Y,create,advance,linkage,TAU,RADIUS,PILOT_RADIUS,ROD,PISTON_Y};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnGear=api;
})(globalThis);
