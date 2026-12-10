(function(root){
 'use strict';
 const {lakes,lakeDistance}=typeof module==='object'?require('./route.js'):root.AlpenbahnRoute;
 const mix=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const peaks=[
 [-107,-93,72,49,47,.8],[-46,-95,85,51,60,2.6],[6,-99,77,51,57,1.2],[60,-74,79,49,46,3.8],
 [116,-195,107,54,55,2.2],[166,-218,120,70,69,5.1],[244,-163,116,76,80,2.1],
 [260,-75,90,67,61,1.4],[251,41,76,69,58,4.0],[162,108,48,69,65,2.2],[22,104,30,73,55,1.7],
 [-107,115,53,79,68,4.1],[-201,80,83,79,77,.4],[-224,-30,105,73,69,5.1],
 [-225,-132,117,83,82,1.1],[-207,-220,128,81,75,1.5],[-159,-319,139,92,69,2.1],
 [-65,-351,151,84,71,1.3],[37,-364,155,100,81,3.8],[160,-340,135,81,88,5.1],
 [282,-317,151,95,95,2.4],[-316,-289,127,99,81,5.1],[-315,-106,105,92,83,1.1],
 [361,-206,113,97,96,2.6],[351,-24,86,90,86,3.8],[-270,134,74,92,72,1.2]
];
function height(x,z){
 let base=-2+.85*Math.sin(x*.076+z*.08)+.75*Math.sin(z*.106)+.7*Math.cos(x*.059-z*.057);
 base+=15*Math.exp(-((x+44)**2/8500+(z+261)**2/7800))
      +7*Math.exp(-((x+91)**2/4900+(z+153)**2/5200));
 let h=0;
 for(const [cx,cz,a,wx,wz,p] of peaks){const X=(x-cx)/wx,Z=(z-cz)/wz,r=Math.hypot(X,Z);if(r>1.55)continue;const angle=Math.atan2(Z,X);
 const profile=r*(1+.19*Math.sin(5*angle+p)+.08*Math.sin(9*angle-p));const ridge=Math.max(0,1-profile);
 h=Math.max(h,a*(.65*ridge**1.05+.35*ridge**2.5)+Math.max(0,1-r)*2*Math.sin(x*.59+z*.24));
 }
 let y=base+h;
 // Shape the dry watershed first. The lakes below are flat planes; the
 // triangulated heightfield, not a drawn shoreline, hides the plane on land.
 for(const lake of lakes){
  if(Math.abs(x-lake.x)>lake.rx*2||Math.abs(z-lake.z)>lake.rz*2)continue;
  const d=lakeDistance(lake,x,z);
  // The watershed rim stays above the plane even at its buried rectangular edge.
  const extent=Math.max(Math.abs(x-lake.x)/lake.rx,Math.abs(z-lake.z)/lake.rz);
  y=mix(y,Math.max(y,lake.y+1.25),(1-smooth(1.45,1.82,extent))*smooth(.91,1.23,d));
  if(d>1.67)continue;
  const relief=.52*Math.sin(x*.103+z*.14)+.40*Math.cos(z*.32-x*.082)+.34*Math.sin(x*.19);
  const island=lake.bridge?5.8*Math.exp(-((x-lake.x+20)**2/102+(z-lake.z-14)**2/53)):0;
  const basin=lake.y-4.1+4.4*d*d+relief+island;
  y=mix(basin,y,smooth(1.16,1.67,d));
  const bank=smooth(.99,1.22,d)*(1-smooth(1.45,1.78,extent));
  y=mix(y,Math.max(y,lake.y+1.6),bank);
 }
 return y;
}

 function waterAt(x,z,y=height(x,z)){
  return lakes.find(l=>Math.abs(x-l.x)<l.rx*1.35&&Math.abs(z-l.z)<l.rz*1.35&&y<l.y);
 }
 const api={height,waterAt};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnTerrain=api;
})(globalThis);
