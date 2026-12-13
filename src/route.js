(function(root){
 'use strict';
 // Horizontal alignment through the meadows, reservoir crossing and high valley.
 // Elevation is calculated separately from the terrain.
 const world={left:-1368,right:1368,front:-1290,back:1074};
 const greatLake={name:'Silbersee',x:1070,z:507,rx:225,rz:363,y:-2.2,color:0x538e97,phase:2.4,alpine:true,bridge:true};
 const tarns=[
  {x:-755,z:323,rx:91,rz:47,y:1.55,color:0x659399,phase:.81},
  {x:-1020,z:-180,rx:148,rz:81,y:1.3,color:0x4d8991,phase:4.7},
  {name:'Silberalpsee',x:-368,z:-480,rx:94,rz:64,y:3.85,color:0x5c8e91,phase:2.7,shoreLimit:1.22},
  {name:'Lärchensee',jetty:true,x:480,z:-298,rx:111,rz:54,y:3.45,color:0x5c9199,phase:1.9,bridge:true},
  {name:'Spiegelsee',x:-911,z:40,rx:68,rz:42,y:2.4,color:0x639ca1,phase:2.1}
 ];
 const streams=[
  {from:50,to:455,x:z=>-231+40*Math.sin(z*.012)+20*Math.sin(z*.024),y:z=>3.65-z*.0055,width:3.15},
  {from:-465,to:-205,x:z=>-360+65*Math.sin((z+425)*.009)+7*Math.cos(z*.035),
   y:z=>{const d=Math.max(0,z+397),t=Math.min(1,d/35);return 3.85-(.71+d*.0085)*t*t*(3-2*t);},
   width:3.8,lakeOutlet:'Silberalpsee'},
  {from:150,to:353,x:z=>393+58*Math.cos(z*.008)+14*Math.sin(z*.035),y:z=>4.8-z*.006,width:2.8},
  {from:-412,to:-218,x:z=>-786+36*Math.sin((z+400)*.012),y:z=>3.7-(z+412)*.006,width:3.3}
 ];
 const highLake={name:'Uferweid',jetty:true,x:270,z:618,rx:86,rz:47,y:1.55,color:0x659798,phase:4.7};
 const waypoints=[
  [-39,36],[-13,35],[19,31],[46,21],[75,26],[105,51],[121,87],[116,136],[69,196],
  [13,256],[-102,316],[-248,343],[-373,375],
  [-474,385],[-555,358],
  // Spiegelgrat panorama: follow the inner valley, pass the high tarn,
  // round the back of the massif, and rejoin the western chain of lakes.
  [-620,301],[-642,284],[-668,264],[-694,243],[-709,206],[-695,166],[-624,131],
  [-614,93],[-615,63],[-619,37],[-622,1],[-618,-21],[-607,-47],[-582,-95],
  [-566,-119],[-547,-145],[-526,-169],[-506,-193],[-490,-219],[-478,-250],[-475,-282],
  [-461,-320],[-432,-341],[-404,-351],[-381,-354],[-336,-366],[-297,-394],[-283,-408],
  [-265,-431],[-254,-448],[-249,-457],[-240,-478],[-243,-507],[-268,-534],[-309,-554],
  [-323,-577],[-323,-591],[-319,-605],[-315,-635],[-340,-678],[-355,-704],[-376,-728],
  [-389,-740],[-411,-757],[-465,-796],[-489,-813],[-514,-828],[-544,-838],[-574,-840],
  [-602,-832],[-624,-813],[-639,-790],[-660,-760],[-692,-740],[-733,-734],[-760,-704],
  [-755,-664],[-753,-640],[-748,-610],[-741,-578],[-734,-530],[-731,-475],[-726,-453],
  [-723,-444],[-721,-435],[-719,-423],[-719,-410],[-727,-382],[-758,-304],[-786,-277],
  [-796,-273],[-803,-270],[-817,-267],[-849,-256],[-860,-231],[-849,-209],[-828,-184],
  [-838,-140],[-902,-102],[-912,-97],[-939,-76],[-961,-35],[-985,-10],[-997,31],
  [-973,61],[-954,84],[-926,106],
  [-911,137],[-900,174],[-895,211],[-886,244],[-877,277],
  [-866,313],[-850,357],[-828,407],[-799,448],[-711,468],[-630,472],[-575,500],[-559,534],[-566,567],[-581,644],
  [-550,725],[-464,800],[-325,852],[-184,887],[-108,885],[-38,871],[45,824],[112,759],
  // The shorter diversion takes the railway past the south bank of the high lake.
  [179,714],[226,700],[281,698],[335,705],[392,732],[455,759],[518,772],[580,767],[629,752],[677,738],
  [740,658],[766,553],[787,505],[825,464],[881,429],[920,394],[928,352],
  // The western panorama replaces the direct run from Silbersee to Seebrugg.
  // Three very different stretches: the wooded shore, high meadows, and the tarn.
  [927,306],[920,247],[938,176],[963,103],[960,21],[936,-60],[923,-130],
  [890,-213],[845,-257],[825,-314],[838,-381],[872,-452],[893,-531],
  [882,-617],[834,-699],[758,-768],[690,-805],[624,-832],[575,-839],[510,-842],
  [415,-836],[323,-834],[234,-865],[157,-890],[85,-892],[27,-873],[-24,-840],[-43,-790],
  [-64,-739],[-69,-683],[-57,-630],[-48,-583],[-48,-532],[-48,-481],
  [-25,-451],[25,-455],[87,-476],[169,-484],[252,-491],[326,-483],
  [365,-470],[382,-432],[394,-400],[416,-381],[449,-376],[473,-374],[487,-365],[497,-348],[508,-275],
  [524,-233],[545,-179],[553,-112],[548,-49],[528,12],[491,67],[445,104],[406,111],[390,106],
  [374,100],[346,84],[316,67],[281,47],[247,28],[212,9],[185,-6],[179,-14],[184,-29],[188,-36],[194,-57],[192,-73],[181,-94],
  [164,-106],[145,-116],[107,-120],[72,-121],[45,-132],[35,-153],
  [29,-177],[32,-199],[54,-223],[64,-242],[56,-256],[32,-270],
  [4,-274],[-26,-275],[-58,-271],[-83,-256],[-104,-234],[-119,-207],[-126,-179],
  [-132,-157],[-140,-143],[-149,-134],[-153,-121],[-156,-110],[-153,-100],
  [-146,-91],[-143,-77],[-142,-60],[-128,-47],[-112,-38],[-109,-19],
  [-115,4],[-107,25],[-88,33],[-67,35]
 ];
 const stations=[
  {name:'Alpensee',point:[21,31],side:-1,width:3.3,style:'bench'},
  {name:'Seebrugg',point:[390,106],side:-1,width:4.7,style:'shelter'},
  {name:'Tannenried',point:[-373,375],side:1,width:4.2,style:'shelter'},
  {name:'Waldhöhe',point:[-476,792],side:1,width:4.8,style:'chalet'},
  {name:'Uferweid',point:[281,698],side:1,width:3.5,style:'shelter'},
  {name:'Seewind',point:[746,570],side:-1,width:4.2,style:'shelter'},
  {name:'Silberalpsee',point:[-290,-401],side:-1,width:3.55,style:'shelter'},
  {name:'Hintergrat',point:[-622,-811],side:-1,width:4.6,style:'chalet'},
  {name:'Gratwies',point:[557,-840],side:-1,width:4.15,style:'chalet'},
  {name:'Lärchensee',point:[454,-374],side:1,width:3.8,style:'shelter'},
  {name:'Spiegelalp',point:[-776,455],side:-1,width:3.5,style:'shelter'},
  {name:'Hochalm',point:[-56,-270],side:-1,width:5.7,style:'chalet'}
 ];
 const lakes=[
  {x:-4,z:-7,rx:23,rz:14,y:-1.4,color:0x649b9c,phase:.7},
  {x:116,z:-121,rx:66,rz:35,y:.55,color:0x427e89,phase:2.1,bridge:true},
  {x:-53,z:-222,rx:25,rz:14,y:6.1,color:0x568b91,phase:4.0},highLake,greatLake,...tarns
 ];
 const boundary=(lake,t)=>1+.105*Math.cos(3*t+lake.phase)+.074*Math.sin(5*t-lake.phase);
 function lakeDistance(lake,x,z){
  const u=(x-lake.x)/lake.rx,v=(z-lake.z)/lake.rz;
  return Math.hypot(u,v)/boundary(lake,Math.atan2(v,u));
 }
 // Geographic infrastructure corridors are map data; grade, clearance and
 // station fit rules are shared by every railway using the planner.
 const crossings=[{minX:39,maxX:176,minZ:-137,maxZ:-100,deck:2.45},{minX:816,maxX:957,minZ:270,maxZ:480,deck:.40},{minX:477,maxX:531,minZ:-356,maxZ:-244,deck:5.25}];
 const tunnels=[
  {name:'Western ridge',minX:-162,maxX:-136,minZ:-110,maxZ:-67,ceilingProfile:5.25},
  {name:'Seebrugg mountain',minX:182,maxX:317,minZ:-9,maxZ:72,ceilingProfile:.45,level:true}
 ];
 const api={world,greatLake,streams,waypoints,stations,lakes,boundary,lakeDistance,crossings,tunnels};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnRoute=api;
})(globalThis);
