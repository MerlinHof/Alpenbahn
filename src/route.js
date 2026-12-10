(function(root){
 'use strict';
 // x, z, elevation: meadow line, lake crossing, climbing horseshoe and high valley.
 const waypoints=[
  [-39,36,0],[-13,35,0],[19,31,0],[46,21,0],[75,26,1],[111,44,2],[151,46,3],
  [185,24,4],[199,-9,4],[197,-39,4],[191,-69,4],[178,-101,4],
  [145,-116,4],[107,-120,4],[72,-121,4],[45,-132,5],[29,-159,7],
  [34,-193,10],[66,-222,14],[57,-254,18],[21,-272,19],[-21,-275,19],
  [-61,-270,19],[-93,-252,18],[-115,-222,15],[-115,-189,12],[-91,-161,8],
  [-87,-131,6],[-109,-105,4],[-143,-91,3],[-167,-63,2],[-164,-30,1],
  [-143,0,0],[-112,17,0],[-88,36,0],[-66,42,0]
 ];
 const stations=[
  {name:'Alpensee',point:[21,31],side:1,width:3.3,style:'bench'},
  {name:'Seebrugg',point:[192,-57],side:1,width:4.7,style:'shelter'},
  {name:'Hochalm',point:[-56,-270],side:-1,width:5.7,style:'chalet'}
 ];
 const lakes=[
  {x:-4,z:-7,rx:23,rz:14,y:-1.4,color:0x649b9c,phase:.7},
  {x:116,z:-121,rx:66,rz:35,y:.55,color:0x427e89,phase:2.1,bridge:true},
  {x:-53,z:-222,rx:25,rz:14,y:6.1,color:0x568b91,phase:4.0}
 ];
 const boundary=(lake,t)=>1+.105*Math.cos(3*t+lake.phase)+.074*Math.sin(5*t-lake.phase);
 function lakeDistance(lake,x,z){
  const u=(x-lake.x)/lake.rx,v=(z-lake.z)/lake.rz;
  return Math.hypot(u,v)/boundary(lake,Math.atan2(v,u));
 }
 const api={waypoints,stations,lakes,boundary,lakeDistance};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnRoute=api;
})(globalThis);
