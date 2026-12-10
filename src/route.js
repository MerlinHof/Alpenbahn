(function(root){
 'use strict';
 // Horizontal alignment through the meadows, reservoir crossing and high valley.
 // Elevation is calculated separately from the terrain.
 const world={left:-1368,right:1368,front:-1290,back:1074};
 const coast={x:1110,z:545,rx:350,rz:563,y:-2.2,color:0x538790,phase:2.4,sea:true};
 const highLake={x:270,z:618,rx:86,rz:47,y:1.55,color:0x659798,phase:4.7};
 function coastline(z){return 857+70*Math.sin((z-218)*.007)+32*Math.sin((z+65)*.016)+15*Math.cos(z*.035);}
 const waypoints=[
  [-39,36],[-13,35],[19,31],[46,21],[75,26],[105,51],[121,87],[116,136],[69,196],
  [13,256],[-102,316],[-248,343],[-373,375],[-498,450],[-571,543],[-581,644],
  [-550,725],[-464,800],[-325,852],[-184,887],[-40,895],[108,853],[241,813],
  [395,782],[544,780],[677,738],[740,658],[766,553],[769,463],[746,381],[708,287],
  [660,229],[600,185],[493,145],[374,104],[284,64],[231,53],[207,40],[190,20],[179,-1],[173,-15],[188,-36],[194,-57],[192,-73],[181,-94],
  [164,-106],[145,-116],[107,-120],[72,-121],[45,-132],[35,-153],
  [29,-177],[32,-199],[54,-223],[64,-242],[56,-256],[32,-270],
  [4,-274],[-26,-275],[-58,-271],[-83,-256],[-104,-234],[-119,-207],[-126,-179],
  [-132,-157],[-140,-143],[-149,-134],[-153,-121],[-156,-110],[-153,-100],
  [-146,-91],[-143,-77],[-142,-60],[-128,-47],[-112,-38],[-109,-19],
  [-115,4],[-107,25],[-88,33],[-67,35]
 ];
 const stations=[
  {name:'Alpensee',point:[21,31],side:-1,width:3.3,style:'bench'},
  {name:'Seebrugg',point:[210,45],side:1,width:4.7,style:'shelter'},
  {name:'Tannenried',point:[-373,375],side:1,width:4.2,style:'shelter'},
  {name:'Waldhöhe',point:[-476,792],side:1,width:4.8,style:'chalet'},
  {name:'Seewind',point:[769,463],side:1,width:4.9,style:'shelter'},
  {name:'Hochalm',point:[-56,-270],side:-1,width:5.7,style:'chalet'}
 ];
 const lakes=[
  {x:-4,z:-7,rx:23,rz:14,y:-1.4,color:0x649b9c,phase:.7},
  {x:116,z:-121,rx:66,rz:35,y:.55,color:0x427e89,phase:2.1,bridge:true},
  {x:-53,z:-222,rx:25,rz:14,y:6.1,color:0x568b91,phase:4.0},highLake,coast
 ];
 const boundary=(lake,t)=>1+.105*Math.cos(3*t+lake.phase)+.074*Math.sin(5*t-lake.phase);
 function lakeDistance(lake,x,z){
  const u=(x-lake.x)/lake.rx,v=(z-lake.z)/lake.rz;
  return Math.hypot(u,v)/boundary(lake,Math.atan2(v,u));
 }
 // Geographic infrastructure corridors are map data; grade, clearance and
 // station fit rules are shared by every railway using the planner.
 const crossings=[{minX:39,maxX:176,minZ:-137,maxZ:-100,deck:2.45}];
 const tunnels=[{minX:-Infinity,maxX:-139,minZ:-110,maxZ:-67,ceilingProfile:5.25}];
 const api={world,coast,coastline,waypoints,stations,lakes,boundary,lakeDistance,crossings,tunnels};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnRoute=api;
})(globalThis);
