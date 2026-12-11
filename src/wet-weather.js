(function(root){
 'use strict';
 function advance(wet,dt,rain,sun){
  const rate=rain*.067-(1-rain)*(.008+.011*sun);
  return Math.max(0,Math.min(1,wet+dt*rate));
 }
 function create(THREE,scene,height,clear,route,stock,vehicles,sill,lintel){
  const rainLevel={value:0},wetness={value:0},clock={value:0};
  const vertex=`
   varying vec2 p;
   #include <common>
   #include <fog_pars_vertex>
   void main(){
    p=uv;vec4 local=vec4(position,1.);
    #ifdef USE_INSTANCING
     local=instanceMatrix*local;
    #endif
    vec4 mvPosition=modelViewMatrix*local;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
   }`;
  const shader=(code,uniforms)=>new THREE.ShaderMaterial({
   uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,uniforms]),
   vertexShader:vertex,fragmentShader:code,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true
  });
  const puddle=shader(`
   varying vec2 p;
   uniform float wet,light,time,rain;
   #include <common>
   #include <fog_pars_fragment>
   void main(){
    vec2 v=p*2.-1.;
    float a=atan(v.y,v.x),r=length(v);
    float rim=(.58+.08*sin(4.*a)+.06*cos(3.*a-.7)+.048*sin(7.*a+1.9))*(.60+.49*wet);
    float mask=(1.-smoothstep(rim-.04,rim+.018,r))*smoothstep(.10,.51,wet);
    if(mask<.004)discard;
    vec2 ripple=v+vec2(.11,-.18);
    float d=length(ripple),pulse=fract(time*.75+r*.09);
    float wave=(1.-smoothstep(.018,.056,abs(d-pulse*.80)))*(1.-pulse)*rain;
    vec3 col=mix(vec3(.12,.19,.23),vec3(.50,.60,.63),light*.83);
    col+=.13*wave+.15*smoothstep(rim-.05,rim,r);
    gl_FragColor=vec4(col,mask*(.49+.32*light));
    #include <fog_fragment>
    #include <colorspace_fragment>
   }`,{wet:wetness,light:{value:.4},time:clock,rain:rainLevel});
  let seed=43721;
  const rand=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296;};
  const places=[];
  for(let i=0;i<route.length;i+=9){
   const a=route[i],b=route[(i+2)%route.length],angle=Math.atan2(b.x-a.x,b.z-a.z);
   for(const side of [-1,1]){
    const offset=side*(2.5+rand()*19);
    const x=a.x+Math.cos(angle)*offset,z=a.z-Math.sin(angle)*offset,y=height(x,z);
    if(!clear(x,z,y))continue;
    const sx=.65+rand()*2.2,sz=.48+rand()*1.55;
    const heights=[height(x-sx*.46,z),height(x+sx*.46,z),height(x,z-sz*.46),height(x,z+sz*.46),y];
    // Water pools horizontally. Skip slopes and keep the waterline just
    // above the sampled depression instead of painting a wet decal uphill.
    if(Math.max(...heights)-Math.min(...heights)>.17)continue;
    places.push([x,Math.max(...heights)+.014,z,sx,sz,rand()*6.28]);
   }
  }
  const geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
  const pools=new THREE.InstancedMesh(geo,puddle,places.length),dummy=new THREE.Object3D();
  for(const [i,[x,y,z,sx,sz,a]] of places.entries()){
   dummy.position.set(x,y,z);dummy.scale.set(sx,1,sz);dummy.rotation.y=a;dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix);
  }
  pools.visible=false;scene.add(pools);
  const glass=shader(`
   varying vec2 p;
   uniform float wet,time,light;
   #include <common>
   #include <fog_pars_fragment>
   float hashWet(vec2 x){return fract(sin(dot(x,vec2(57.7,103.1)))*43758.5453);}
   float drops(vec2 uv,vec2 grid,float key,float speed){
    vec2 id=floor(uv*grid),f=fract(uv*grid);
    float r=hashWet(id+key),s=hashWet(id-key);
    float age=fract(time*(speed+s*.145)+r),run=smoothstep(.30,.97,age);
    vec2 c=vec2(.16+.67*r,.88-run*.71);
    float dx=f.x-c.x+.09*run,dy=f.y-c.y;
    float bead=1.-smoothstep(.047,.100,length(vec2(dx,dy*.85)));
    float shine=1.-smoothstep(.021,.055,length(vec2(dx+.024,(dy-.036)*.8)));
    float trail=(1.-smoothstep(.021,.054,abs(dx-(dy*.09))))*smoothstep(.02,.07,dy)*(1.-smoothstep(.10,.38,dy))*run;
    return (bead*.39+shine*.45+trail*.27)*(1.-smoothstep(.90,1.,age))*smoothstep(.03,.16,age)*step(.15,r);
   }
   void main(){
    float rim=smoothstep(0.,.018,min(min(p.x,p.y),min(1.-p.x,1.-p.y)));
    float d=drops(p,vec2(9.,6.),10.,.15)+drops(p,vec2(17.,10.),26.,.26)*.76;
    float a=wet*rim*d;
    if(a<.009)discard;
    gl_FragColor=vec4(vec3(.63,.75,.80)*( .46+.54*light),a*.79);
    #include <fog_fragment>
    #include <colorspace_fragment>
   }`,{wet:{value:0},light:{value:1},time:clock});
  const pane=new THREE.PlaneGeometry(1,1);
  const banks=vehicles.map(car=>{const bank=new THREE.Group();bank.visible=false;car.add(bank);return bank;});
  function add(i,x,y,z,w,h,angle){
   const mesh=new THREE.Mesh(pane,glass);mesh.position.set(x,y,z);mesh.scale.set(w,h,1);mesh.rotation.y=angle;
   mesh.renderOrder=3;banks[i].add(mesh);
  }
  for(const [i,{w,windows}] of stock.entries()){
   if(i===0){
    for(const side of [-1,1]){
     add(0,side*(w/2-.080),1.586,-1.51,1.30,.58,Math.PI/2);
     add(0,side*.33,1.529,-.815,.49,.50,0);
    }
   }else for(const side of [-1,1])for(const z of windows)
    add(i,side*(w/2-.041),(sill+lintel)*.5,z,.728,lintel-sill-.085,Math.PI/2);
  }
  let previous=null,surfaceWet=0,windowWet=0;
  return {update(time,rain,sun,cabin,tunnel){
   const dt=previous===null?0:Math.min(1,time-previous);previous=time;
   surfaceWet=advance(surfaceWet,dt,rain,sun);
   windowWet=advance(windowWet,dt*(tunnel?.80:1.55),tunnel?0:rain,sun);
   puddle.uniforms.time.value=time;puddle.uniforms.wet.value=surfaceWet;puddle.uniforms.light.value=sun;puddle.uniforms.rain.value=rain;
   pools.visible=surfaceWet>.11;
   glass.uniforms.time.value=time;glass.uniforms.wet.value=windowWet;glass.uniforms.light.value=.35+.65*sun;
   for(const [i,bank] of banks.entries())bank.visible=cabin?.car===i&&windowWet>.018;
  }};
 }
 const api={create,advance};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWet=api;
})(globalThis);
