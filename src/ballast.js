(function(root){
 'use strict';
 const fract=x=>x-Math.floor(x);
 const noise=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);
 function profile(s,ground){
  const lo=1.58+.14*Math.sin(s*.38)+.075*Math.sin(s*1.23);
  const hi=1.58+.14*Math.sin(s*.41+1.4)+.075*Math.sin(s*1.13);
  function toe(x){return [x,Math.min(-.20,Math.max(-.51,ground(x)-.025))];}
  return [toe(-lo),[-1.035,-.135],[-.65,-.121],[.62,-.121],[1.035,-.135],toe(hi)];
 }
 function grade(route,height,isTunnel,waterAt,earthwork){
  return route.map((a,i)=>{
   const b=route[(i+1)%route.length],x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2;
   const bed=height(x,z);
   return !isTunnel(a)&&!isTunnel(b)&&!waterAt(x,z,bed)&&y-bed<earthwork+.13;
  });
 }
 // Irregular, partly buried chips, spaced in staggered rows. The
 // shader underneath still fills the much smaller gaps with fine gravel.
 function chips(segment){
  const out=[];
  for(let lane=0;lane<12;lane++)for(let row=0;row<3;row++){
   const k=segment*71+lane*5+row;
   const x=-1.24+lane*(2.48/11)+(noise(k)-.5)*.12;
   const t=(row+.12+noise(k+289)*.73)/3;
   const size=.064+.088*noise(k+47);
   out.push({x,t,size,height:.055+noise(k+18)*.025,yaw:noise(k+91)*6.283,color:Math.floor(noise(k+775)*6)});
  }
  return out;
 }
 function point(row,next,x,t,offsets){
  let lane=1;while(lane<offsets.length-1&&x>offsets[lane])lane++;
  const f=Math.max(0,Math.min(1,(x-offsets[lane-1])/(offsets[lane]-offsets[lane-1])));
  const a=row[lane-1],b=row[lane],c=next[lane-1],d=next[lane];
  return a.map((v,k)=>(v+(b[k]-v)*f)*(1-t)+(c[k]+(d[k]-c[k])*f)*t);
 }
 function material(THREE){
  const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 ballastWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    ballastWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    #include <project_vertex>`);
   shader.fragmentShader=`varying vec3 ballastWorld;
    vec2 stoneSite(vec2 x){
     return fract(sin(vec2(dot(x,vec2(127.1,311.7)),dot(x,vec2(269.5,183.3))))*43758.5453);
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    // Faceted gravel in two tones; fade the detail before it can shimmer.
    vec2 st=(ballastWorld.xz+ballastWorld.y*vec2(.17,.28))*13.5;
    float crisp=1.-smoothstep(.40,1.3,max(fwidth(st.x),fwidth(st.y)));
    if(crisp>.005){
     vec2 cell=floor(st),p=fract(st);
     float a=100.,b=100.,ink=.5;
     vec2 normal=vec2(0.);
     for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 n=vec2(float(i),float(j)),r=stoneSite(cell+n);
      vec2 v=n+.16+.68*r-p;
      float d=dot(v,v)+.12*abs(v.x+v.y);
      if(d<a){b=a;a=d;ink=r.x;normal=v;}else b=min(b,d);
     }
     float gap=smoothstep(.018,.105,b-a);
     float facet=smoothstep(-.4,.34,dot(normal,vec2(.5,.75)));
     diffuseColor.rgb*=mix(1.,mix(.63,.86+.34*ink+.16*facet,gap),crisp*.93);
    }
   `);
  };
  return m;
 }
 const api={profile,grade,noise,chips,point,material};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnBallast=api;
})(globalThis);
