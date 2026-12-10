(function(root){
 'use strict';
 // The west ridge is crossed rather than flattened. This bore is surveyed
 // along the same spline as the track, not a second approximate path.
 function create(THREE,track,length){
  const points=[];
  let start=0,end=0;
  for(let d=0;d<length;d+=.5){
   const p=track.getPointAt(d/length);
   if(p.x< -142&&p.z>=-107&&p.z<=-71){if(!start)start=d;end=d;}
  }
  const n=Math.ceil((end-start)/3);
  for(let i=0;i<=n;i++)points.push(track.getPointAt((start+i*(end-start)/n)/length));
  const coords=points.map(p=>`vec3(${p.x.toFixed(5)},${p.y.toFixed(5)},${p.z.toFixed(5)})`);
  let loX=Infinity,hiX=-loX,loZ=loX,hiZ=-loX;
  for(const p of points){loX=Math.min(loX,p.x);hiX=Math.max(hiX,p.x);loZ=Math.min(loZ,p.z);hiZ=Math.max(hiZ,p.z);}
  const lines=coords.slice(1).map((b,i)=>`if(inBore(p,${coords[i]},${b})) discard;`).join('\n');
  const fragment=`
   varying vec3 boreWorld;
   bool inBore(vec3 p,vec3 a,vec3 b){
     vec2 e=b.xz-a.xz;
     float u=clamp(dot(p.xz-a.xz,e)/dot(e,e),0.,1.);
     vec3 q=p-mix(a,b,u);
     float n=length(q.xz), r=max(0.,q.y-1.42);
     return q.y>-.68 && n*n+r*r<2.14*2.14;
   }
   void clipBore(vec3 p){
     if(p.x<${(loX-2.2).toFixed(4)}||p.x>${(hiX+2.2).toFixed(4)}||p.z<${(loZ-2.2).toFixed(4)}||p.z>${(hiZ+2.2).toFixed(4)}) return;
     ${lines}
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
  const inside=p=>p.x>loX-2.25&&p.x<hiX+2.25&&p.z>loZ+.55&&p.z<hiZ-.55;
  function build(scene,geometry,mat,box,loc){
   const ring=[[-1.85,-.29],[-1.85,1.42]];
   for(let j=1;j<=9;j++){const a=Math.PI*j/9;ring.push([-1.85*Math.cos(a),1.42+1.85*Math.sin(a)]);}
   ring.push([1.85,-.29]);
   const point=(d,[x,y])=>{const p=loc(d/length,x);return [p.x,p.y+y,p.z];};
   const coords=[];
   // A narrow overlap beyond each portal covers the seam at the rock face.
   for(let d=start;d<end;d+=1.35){
    for(let i=1;i<ring.length;i++){
     const a=point(d,ring[i-1]),b=point(d,ring[i]),c=point(Math.min(end,d+1.35),ring[i-1]),e=point(Math.min(end,d+1.35),ring[i]);
     coords.push(...a,...c,...b,...c,...e,...b);
    }
   }
   const ballast=[];
   for(let d=start-.8;d<end+.8;d+=.65){
    const t=Math.min(end+.8,d+.65),a=point(d,[-2.23,-.27]),b=point(d,[2.23,-.27]),c=point(t,[-2.23,-.27]),e=point(t,[2.23,-.27]);
    ballast.push(...a,...c,...b,...c,...e,...b);
   }
   const floorMat=mat(0x615849);floorMat.side=THREE.DoubleSide;
   const floor=new THREE.Mesh(geometry(ballast),floorMat);floor.receiveShadow=true;scene.add(floor);
   const lining=mat(0x65594d);lining.side=THREE.DoubleSide;
   const bore=new THREE.Mesh(geometry(coords),lining);bore.castShadow=true;bore.receiveShadow=true;scene.add(bore);
   const stones=[mat(0x9b8e77),mat(0xab997f),mat(0x8c816f)],coping=mat(0xb4a58c),plaque=mat(0x59604d);
   for(const d of [start,end]){
    const p=loc(d/length),t=track.getTangentAt(d/length),g=new THREE.Group();
    g.position.copy(p);g.rotation.y=Math.atan2(t.x,t.z);scene.add(g);
    for(const side of [-1,1])for(let i=0;i<4;i++)box(g,stones[i%3],side*2.0,.07+i*.40,0,.37,.40,.62);
    for(let j=0;j<11;j++){
     const a=(j+.5)/11*Math.PI;
     const m=box(g,stones[j%3],2.01*Math.cos(a),1.42+2.01*Math.sin(a),0,.41,.42,.64);
     m.rotation.z=a-Math.PI/2;
    }
    box(g,coping,0,3.54,0,1.86,.19,.75);
    box(g,plaque,0,3.38,-.37,.64,.20,.045);
   }
  }
  function approaching(p){
   if(p.x<loX-11||p.x>hiX+11)return 0;
   const t=Math.max(0,Math.min(1,(Math.min(p.z-loZ,hiZ-p.z)+5)/5));
   return t*t*(3-2*t);
  }
  return {clip,build,inside,approaching,start,end};
 }
 root.AlpenbahnTunnel={create};
})(globalThis);
