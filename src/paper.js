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
  // Trigonometric addition: cache each tree's spatial phase once.
  const phases=new Float64Array(items.length*6);
  for(let i=0;i<items.length;i++){
   const [x,,z]=items[i],a=x*.047+z*.025,b=z*.031-x*.016,c=x*.028+z*.067,j=i*6;
   phases[j]=Math.sin(a);phases[j+1]=Math.cos(a);
   phases[j+2]=Math.sin(b);phases[j+3]=Math.cos(b);
   phases[j+4]=Math.sin(c);phases[j+5]=Math.cos(c);
  }
  let last=-1;
  return time=>{
   if(time-last<.045)return;
   last=time;
   const sa=Math.sin(time*.93),ca=Math.cos(time*.93),sb=Math.sin(time*.46),cb=Math.cos(time*.46),
    sc=Math.sin(time*.75),cc=Math.cos(time*.75);
   for(let i=0;i<items.length;i++){
    const [x,y,z,sx,sy,sz,a]=items[i],j=i*6;
    const breath=sa*phases[j+1]+ca*phases[j];
    const gust=sb*phases[j+3]+cb*phases[j+2];
    const tip=.027+.031*breath+.014*gust;
    const cross=.017*(cc*phases[j+5]-sc*phases[j+4]);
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
