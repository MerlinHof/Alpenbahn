(function(root){
 'use strict';
 const {lakes,lakeDistance,streams}=typeof module==='object'?require('./route.js'):root.AlpenbahnRoute;
 const mix=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const peaks=[
 [1207,122,120,164,159,1.6],[1360,337,153,129,161,2.7],[1370,580,172,140,159,1.2],[1321,837,159,170,152,4.7],
 [1130,956,164,181,137,2.1],[930,933,86,109,91,3.8],[-990,-762,167,213,181,1.9],[-1182,-989,216,197,225,2.7],
 [-731,-1000,190,204,208,3.9],[-349,-1110,222,238,156,.7],[98,-1034,216,226,204,5.3],
 [570,-1052,210,259,203,.8],[968,-890,193,240,184,1.7],[1203,-696,213,181,237,2.6],
 [-1100,100,131,171,162,4.1],[-844,160,63,123,98,1.7],[-499,186,57,104,75,1.3],
 [-337,151,35,69,87,2.9],[242,276,66,119,99,3.1],[572,594,66,125,122,2.6],[420,688,36,64,78,5.1],
 [-1150,523,204,290,177,1.3],[-989,711,218,237,192,3.8],[-794,854,180,167,158,5.2],
 [-351,1040,182,200,113,2.4],[-87,1086,202,166,135,5.3],[162,1047,152,179,128,1.8],
 [365,989,120,128,121,3.9],[581,957,110,161,123,3.7],[720,868,56,94,83,4.6],
 [-304,589,74,171,163,1.4],[-69,595,105,143,225,2.2],[450,500,108,159,257,5.7],
 [565,348,49,139,112,4.4],[-515,144,122,157,138,3.1],[-769,-52,186,172,212,1.8],
 [-907,-517,195,206,283,4.4],[-551,-586,220,229,199,5.3],[-193,-728,239,181,264,1.0],
 [117,-667,164,215,201,.7],[449,-605,198,254,175,3.3],[633,-374,141,180,212,4.9],
 [742,-121,98,152,147,.6],[1015,-293,125,180,160,1.7],[1090,930,74,114,156,5.7],
 [-107,-93,72,49,47,.8],[-46,-95,85,51,60,2.6],[6,-99,77,51,57,1.2],[60,-74,79,49,46,3.8],
 [116,-195,107,54,55,2.2],[166,-218,120,70,69,5.1],[244,-163,116,76,80,2.1],
 [260,-75,90,67,61,1.4],[251,41,76,69,58,4.0],[162,108,48,69,65,2.2],[22,104,30,73,55,1.7],
 [-107,115,53,79,68,4.1],[-201,80,83,79,77,.4],[-224,-30,105,73,69,5.1],
 [-225,-132,117,83,82,1.1],[-207,-220,128,81,75,1.5],[-159,-319,139,92,69,2.1],
 [-65,-351,151,84,71,1.3],[37,-364,155,100,81,3.8],[160,-340,135,81,88,5.1],
 [282,-317,151,95,95,2.4],[-316,-289,127,99,81,5.1],[-315,-106,105,92,83,1.1],
 [361,-206,113,97,96,2.6],[351,-24,86,90,86,3.8],[-270,134,74,92,72,1.2]
];
// A peak contributes only inside its 1.55-radius ellipse. Bin the
// conservative bounding rectangles once, preserving the original peak order.
const PEAK_CELL=128, peakBins=new Map(), noPeaks=[];
for(const peak of peaks){
 const [cx,cz,,wx,wz]=peak;
 for(let iz=Math.floor((cz-1.55*wz)/PEAK_CELL);iz<=Math.floor((cz+1.55*wz)/PEAK_CELL);iz++)
  for(let ix=Math.floor((cx-1.55*wx)/PEAK_CELL);ix<=Math.floor((cx+1.55*wx)/PEAK_CELL);ix++){
   const k=ix+':'+iz;
   if(!peakBins.has(k))peakBins.set(k,[]);
   peakBins.get(k).push(peak);
  }
}
function height(x,z){
 let base=-2+.85*Math.sin(x*.076+z*.08)+.75*Math.sin(z*.106)+.7*Math.cos(x*.059-z*.057);
 base+=15*Math.exp(-((x+44)**2/8500+(z+261)**2/7800))
      +7*Math.exp(-((x+91)**2/4900+(z+153)**2/5200));
 const north=smooth(125,360,z);
 base+=north*(6+4*Math.sin(x*.006+z*.007)+2.5*Math.cos(x*.011-z*.006));
 const margin=smooth(180,420,Math.hypot(x*.88,(z+65)*.77));
 const hills=(Math.sin(x*.019+z*.016)+Math.cos(z*.026-x*.011)*.6+Math.sin(z*.012-x*.018)*.55);
 base+=margin*(2.5+hills*1.65);
 let h=0;
 const candidates=peakBins.get(Math.floor(x/PEAK_CELL)+':'+Math.floor(z/PEAK_CELL))||noPeaks;
 for(const [cx,cz,a,wx,wz,p] of candidates){const X=(x-cx)/wx,Z=(z-cz)/wz;
 if(X*X+Z*Z>1.55*1.55)continue;
 const r=Math.hypot(X,Z);if(r>1.55)continue;const angle=Math.atan2(Z,X);
 const profile=r*(1+.19*Math.sin(5*angle+p)+.08*Math.sin(9*angle-p));const ridge=Math.max(0,1-profile);
 h=Math.max(h,a*(.65*ridge**1.05+.35*ridge**2.5)+Math.max(0,1-r)*2*Math.sin(x*.59+z*.24));
 }
 // Glacial shelves on the outer loop. Broad, irregular basins separate
 // the summits; these are watershed features, not a cut along the rails.
 const upperShelf=Math.hypot((x-102+(z+850)*.29)/235,(z+862)/119);
 const hangingValley=Math.hypot((x+44-(z+675)*.115)/90,(z+659)/183);
 h*=1-.88*(1-smooth(.25,1.05,upperShelf));
 h*=1-.80*(1-smooth(.20,1.05,hangingValley));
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
  const island=lake.alpine?17*Math.exp(-((x-lake.x+27)**2/4000+(z-lake.z-69)**2/2600)):
   lake.bridge?5.8*Math.exp(-((x-lake.x+20)**2/102+(z-lake.z-14)**2/53)):0;
  const basin=lake.y-4.1+4.4*d*d+relief+island;
  y=mix(basin,y,smooth(1.16,1.67,d));
  const bank=smooth(.99,1.22,d)*(1-smooth(1.45,1.78,extent));
  y=mix(y,Math.max(y,lake.y+1.6),bank);
 }
 for(const river of streams){
  if(z<river.from||z>river.to)continue;
  const dx=Math.abs(x-river.x(z)),w=river.width;
  if(dx>=w*3)continue;
  const fade=smooth(river.from,river.from+25,z)*(1-smooth(river.to-25,river.to,z));
  const bed=river.y(z)-.66;
  // Build shallow wet gravel inside the banks, even where an
  // adjacent valley floor falls lower than the river waterline.
  const blend=smooth(w*.65,w*2.95,dx);
  const channel=mix(bed,Math.max(y,river.y(z)+.28),blend);
  y=mix(y,channel,fade);
 }
 return y;
}

 function waterAt(x,z,y){
  // Defer the full terrain evaluation until the query reaches actual water.
  for(const l of lakes){
   if(Math.abs(x-l.x)>=l.rx*1.35||Math.abs(z-l.z)>=l.rz*1.35)continue;
   if(l.shoreLimit&&lakeDistance(l,x,z)>=l.shoreLimit)continue;
   if(y===undefined)y=height(x,z);
   if(y<l.y)return l;
  }
  for(const r of streams){
   if(z<=r.from+7||z>=r.to-7||Math.abs(x-r.x(z))>=r.width*1.2)continue;
   if(y===undefined)y=height(x,z);
   if(y<r.y(z))return r;
  }
 }
 const api={height,waterAt};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnTerrain=api;
})(globalThis);
