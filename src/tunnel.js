(function(root){
 'use strict';
 const RADIUS=2.58, PAD=3.15;
 const block=(q,p)=>p.x>q.minX&&p.x<q.maxX&&p.z>=q.minZ&&p.z<=q.maxZ;
 function spans(track,length,definitions,terrain){
  const at=d=>track.getPointAt(d/length);
  const runs=definitions.flatMap(def=>{
   const full=[];
   let start=null;
   for(let d=0;d<=length;d+=.25){
    if(block(def,at(d))){if(start===null)start=d;}
    else if(start!==null){full.push([start,d-.25]);start=null;}
   }
   return full.flatMap(([low,high])=>{
    let start=low,end=high;
    if(def.level&&terrain){
     // Stop the masonry just inside the rock face instead of a floating
     // portal in the meadow. Extend the profile outside for short approaches.
     const covered=d=>{const p=at(d);return terrain.height(p.x,p.z)-p.y>=4.2;};
     while(start<end&&!covered(start))start+=.25;
     while(end>start&&!covered(end))end-=.25;
    }
    return end-start>1?[{name:def.name,start,end}]:[];
   });
  });
  return runs;
 }
 // Terrain clipping, train lighting and masonry all share the rail spline.
 function create(THREE,track,length,definitions,terrain){
  const bores=spans(track,length,definitions,terrain).map(run=>{
   const {start,end}=run,n=Math.ceil((end-start)/3),points=[];
   for(let i=0;i<=n;i++)points.push(track.getPointAt((start+i*(end-start)/n)/length));
   const bounds=new THREE.Box3().setFromPoints(points);
   const coords=points.map(p=>`vec3(${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)})`);
   // Prefix the projected segment checks with a 3D box. A long deep bore
   // should not run dozens of SDF fragment checks on the mountain above it.
   const {min,max}=bounds;
   const box=(p,pad,vertical)=>p.x>=min.x-pad&&p.x<=max.x+pad&&p.z>=min.z-pad&&p.z<=max.z+pad&&
    (!vertical||(p.y>=min.y-.89&&p.y<=max.y+1.42+RADIUS));
   const query=p=>{
    let d=Infinity;
    for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],x=b.x-a.x,z=b.z-a.z;
     const u=((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z);
     if((i===1&&u<0)||(i===points.length-1&&u>1))continue;
     const t=Math.max(0,Math.min(1,u));
     d=Math.min(d,Math.hypot(p.x-a.x-t*x,p.z-a.z-t*z));
    }
    return d;
   };
   const fmt=v=>v.toFixed(5);
   const glsl=`if(p.x>=${fmt(min.x-PAD)}&&p.x<=${fmt(max.x+PAD)}&&p.z>=${fmt(min.z-PAD)}&&p.z<=${fmt(max.z+PAD)}
       &&p.y>=${fmt(min.y-.89)}&&p.y<=${fmt(max.y+1.42+RADIUS)}){
       ${coords.slice(1).map((b,i)=>`if(inBore(p,${coords[i]},${b},${i===0},${i===coords.length-2})) discard;`).join('\n')}
     }`;
   return {...run,box,query,bounds,glsl};
  });
  const fragment=`
   varying vec3 boreWorld;
   bool inBore(vec3 p,vec3 a,vec3 b,bool entry,bool exit){
     vec2 e=b.xz-a.xz;
     float u=dot(p.xz-a.xz,e)/dot(e,e);
     // Keep the clipping plane flush to the two dressed portal faces.
     if((entry&&u<-1.05)||(exit&&u>2.05))return false;
     bool approach=(entry&&u<-.19)||(exit&&u>1.19);
     if(approach&&p.y>mix(a.y,b.y,clamp(u,0.,1.))+.18)return false;
     vec3 q=p-mix(a,b,clamp(u,0.,1.));
     float n=approach?abs(q.x*e.y-q.z*e.x)/length(e):length(q.xz), r=max(0.,q.y-1.42);
     return q.y>-.89 && n*n+r*r<${(RADIUS*RADIUS).toFixed(5)};
   }
   void clipBore(vec3 p){
     ${bores.map(b=>b.glsl).join('\n')}
   }
  `;
  function clip(material){
   const key=material.customProgramCacheKey.bind(material)(),old=material.onBeforeCompile;
   material.onBeforeCompile=shader=>{
    old.call(material,shader);
    shader.vertexShader='varying vec3 boreWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','boreWorld=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nclipBore(boreWorld);');
   };
   material.customProgramCacheKey=()=>key+':ridgeBore';
   return material;
  }
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
  function portalCut(d){
   if(d===null)return 0;
   let a=0;
   for(const {start,end} of bores){
    const fromStart=d-start,fromEnd=end-d;
    for(const delta of [fromStart,fromEnd]){
     // Preserve the hillside above the dressed stonework. The shader
     // covers the half-metre overlap with the excavated approach.
     if(delta>=-13&&delta<=2.45)a=Math.max(a,smooth((delta+13)/7)*(1-smooth((delta-.80)/1.65)));
    }
   }
   return a;
  }
  function cover(d){
   if(d===null)return 0;
   let a=0;
   for(const b of bores){
    const from=Math.min(d-b.start,b.end-d);
    if(from>=0)a=Math.max(a,smooth(from/.9));
   }
   return a;
  }
  function focusWeight(d){
   return bores.reduce((a,b)=>Math.max(a,
    smooth((d-b.start+6)/28)*smooth((b.end-d+6)/28)),0);
  }
  function approach(d){
   if(d===null)return 0;
   return bores.reduce((a,b)=>Math.max(a,1-smooth(Math.min(Math.abs(d-b.start),Math.abs(d-b.end))/26)),0);
  }
  const inside=(p,vertical=false)=>bores.some(b=>b.box(p,PAD,vertical)&&b.query(p)<PAD);
  function build(scene,geometry,mat,box,loc){
   const ring=radius=>{
    const out=[[-radius,-.36],[-radius,1.42]];
    for(let j=1;j<=16;j++){const a=Math.PI*j/16;out.push([-radius*Math.cos(a),1.42+radius*Math.sin(a)]);}
    out.push([radius,-.36]);return out;
   };
   const inner=ring(2.14),outer=ring(3.08);
   const point=(d,[x,y])=>{const p=loc(d/length,x);return [p.x,p.y+y,p.z];};
   for(const {start,end} of bores){
   const coords=[],masonry=[];
   const quad=(mesh,a,b,c,d)=>mesh.push(...a,...c,...b,...c,...d,...b);
   for(let d=start;d<end;d+=1){
    const t=Math.min(end,d+1);
    for(let i=1;i<inner.length;i++){
     quad(coords,point(d,inner[i-1]),point(d,inner[i]),point(t,inner[i-1]),point(t,inner[i]));
     if(d<start+4||t>end-4)quad(masonry,point(d,outer[i-1]),point(d,outer[i]),point(t,outer[i-1]),point(t,outer[i]));
    }
   }
   for(const d of [start,end]){
    // Close the arch between the inner and outer rings; the outer edge overlaps uncut rock.
    for(let i=1;i<inner.length;i++)quad(masonry,point(d,inner[i-1]),point(d,inner[i]),point(d,outer[i-1]),point(d,outer[i]));
   }
   const stoneMat=mat(0x887d6a);stoneMat.side=THREE.DoubleSide;
   const stoneShell=new THREE.Mesh(geometry(masonry),stoneMat);stoneShell.castShadow=true;stoneShell.receiveShadow=true;scene.add(stoneShell);
   const ballast=[],footing=[];
   for(let d=start-2.6;d<end+2.6;d+=.65){
    const t=Math.min(end+2.6,d+.65),edge=d<start||d>end?2.36:2.68,next=t<start||t>end?2.36:2.68;
    const a=point(d,[-edge,-.25]),b=point(d,[edge,-.25]),c=point(t,[-next,-.25]),e=point(t,[next,-.25]);
    ballast.push(...a,...c,...b,...c,...e,...b);
    // Conceal the excavated sides and any gap between the last face and
    // the uneven terrain, without a wide raised mat outside the portal.
    quad(footing,point(d,[-3.08,-1.03]),point(d,[3.08,-1.03]),point(t,[-3.08,-1.03]),point(t,[3.08,-1.03]));
   }
   const floorMat=mat(0x615849);floorMat.side=THREE.DoubleSide;
   const floor=new THREE.Mesh(geometry(ballast.concat(footing)),floorMat);floor.receiveShadow=true;scene.add(floor);
   const lining=mat(0x65594d);lining.side=THREE.DoubleSide;
   const bore=new THREE.Mesh(geometry(coords),lining);bore.castShadow=true;bore.receiveShadow=true;scene.add(bore);
   const stones=[mat(0x9b8e77),mat(0xab997f),mat(0x8c816f)],coping=mat(0xb4a58c),plaque=mat(0x59604d);
   for(const d of [start-.48,end+.48]){
    const p=loc(d/length),t=track.getTangentAt(d/length),g=new THREE.Group();
    g.position.copy(p);g.rotation.y=Math.atan2(t.x,t.z);scene.add(g);
    for(const side of [-1,1])for(let i=0;i<4;i++)box(g,stones[i%3],side*2.36,.07+i*.40,0,.37,.40,.62);
    for(let j=0;j<11;j++){
     const a=(j+.5)/11*Math.PI;
     const m=box(g,stones[j%3],2.34*Math.cos(a),1.42+2.34*Math.sin(a),0,.41,.42,.64);
     m.rotation.z=a-Math.PI/2;
    }
    box(g,coping,0,3.97,0,1.86,.19,.75);
    box(g,plaque,0,3.81,d<start?-.37:.37,.64,.20,.045);
   }
  }
  }
  function approaching(p){
   let d=Infinity;
   for(const b of bores){if(!b.box(p,11,false))continue;
    const a=track.getPointAt(b.start/length),z=track.getPointAt(b.end/length);
    d=Math.min(d,b.query(p),Math.hypot(p.x-a.x,p.z-a.z),Math.hypot(p.x-z.x,p.z-z.z));
   }
   const t=Math.max(0,Math.min(1,(10-d)/7));
   return t*t*(3-2*t);
  }
  const overlaps=box=>bores.some(({bounds:{min,max}})=>box.min.x<max.x+PAD&&box.max.x>min.x-PAD&&box.min.z<max.z+PAD&&box.max.z>min.z-PAD);
  return {clip,build,inside,approaching,overlaps,bores,portalCut,cover,approach,focusWeight};
 }
 const api={create,spans};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnTunnel=api;
})(globalThis);
