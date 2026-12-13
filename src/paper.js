(function(root){
 'use strict';
 function finish(material,amount=.13){
  material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 paperPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n paperPosition=position;');
   shader.fragmentShader='varying vec3 paperPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    `#include <color_fragment>
     vec3 sheet=paperPosition*42.0;
     vec3 freq=fwidth(sheet);
     // Keep the fibers subtle, and filter them out before they can shimmer.
     float crisp=1.0-smoothstep(.22,1.4,max(freq.x,max(freq.y,freq.z)));
     float grain=0.0;
     if(crisp>0.0){
     float fine=sin(dot(sheet,vec3(3.1,7.3,1.7)))*sin(dot(sheet,vec3(5.3,-1.7,4.1)));
     float fiber=sin(dot(sheet,vec3(.39,4.1,1.3))+sin(sheet.x*.73)*1.3);
     grain=crisp*(.23*fine+.26*fiber);
     }
     float coarse=1.0-smoothstep(2.0,12.0,max(freq.x,max(freq.y,freq.z)));
     float broad=0.0;
     if(coarse>0.0) broad=sin(dot(paperPosition,vec3(6.7,7.1,4.3)))*sin(dot(paperPosition,vec3(2.1,5.3,-3.3)))*coarse;
     diffuseColor.rgb*=1.0+${amount.toFixed(3)}*(grain+.14*broad);
    `);
  };
  material.customProgramCacheKey=()=>`paper:${amount}`;
  return material;
 }
 function wind(THREE,mesh,items){
  const twig=new THREE.Object3D();
  let last=-1;
  return time=>{
   if(time-last<.045)return;
   last=time;
   for(const [i,[x,y,z,sx,sy,sz,a]] of items.entries()){
    const breath=Math.sin(time*.93+x*.047+z*.025);
    const gust=Math.sin(time*.46+z*.031-x*.016);
    const tip=.027+.031*breath+.014*gust;
    const cross=.017*Math.cos(time*.75+x*.028+z*.067);
    const lever=sy*.5;
    twig.position.set(x+tip*lever,y,z+cross*lever);
    twig.rotation.set(cross,a,-tip,'ZXY');
    twig.scale.set(sx,sy,sz);twig.updateMatrix();
    mesh.setMatrixAt(i,twig.matrix);
   }
   mesh.instanceMatrix.needsUpdate=true;
  };
 }
 root.AlpenbahnPaper={finish,wind};
})(globalThis);
