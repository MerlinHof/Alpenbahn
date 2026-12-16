(function(root){
  'use strict';
  function create(THREE,scene,camera,quality,limit){
    const vector=()=>new THREE.Vector3(), sunDir=vector(),moonDir=vector();
    const ambient=new THREE.HemisphereLight(0xfff4db,0x73917d,1.06);
    const sun=new THREE.DirectionalLight(0xffe9c8,2.4);
    const moon=new THREE.DirectionalLight(0xc3d0e7,0);
    sun.target.position.set(0,0,-20);
    sun.castShadow=true;sun.shadow.mapSize.setScalar(quality.sunSize);sun.shadow.autoUpdate=false;
    Object.assign(sun.shadow.camera,{left:-119,right:119,top:119,bottom:-119,near:3,far:410});
    sun.shadow.bias=-.00043;sun.shadow.normalBias=.10;
    scene.add(ambient,sun,sun.target);
    scene.add(moon);
    const uniforms={low:{value:new THREE.Color()},high:{value:new THREE.Color()},tint:{value:new THREE.Color()},sun:{value:sunDir},moon:{value:moonDir},moonDisk:{value:0},night:{value:0},glow:{value:0},disk:{value:0},cloud:{value:0},flow:{value:0},veil:{value:0},veilColor:{value:new THREE.Color()}};
    const sky=new THREE.Mesh(new THREE.SphereGeometry(850,32,20),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,uniforms,
      vertexShader:`varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:`
varying vec3 p;uniform vec3 low;uniform vec3 high;uniform vec3 tint;uniform vec3 sun;uniform vec3 moon;uniform float moonDisk;uniform float night;uniform float glow;uniform float disk;uniform float cloud;uniform float flow; uniform float veil; uniform vec3 veilColor;
vec2 hash2(vec2 v){return fract(sin(vec2(dot(v,vec2(147.1,312.7)),dot(v,vec2(269.5,183.3))))*43758.5453);}
// Polynomial hash avoids the expensive transcendental hash for every cloud tap.
float cloudHash(vec2 v){
 vec3 p=fract(vec3(v.xyx)*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float mist(vec3 v){
 vec3 i=floor(v),f=fract(v); f=f*f*f*(f*(f*6.-15.)+10.);
 vec4 a=vec4(cloudHash(i.xy+i.z*vec2(23.,17.)),cloudHash(i.xy+vec2(1.,0.)+i.z*vec2(23.,17.)),
 cloudHash(i.xy+vec2(0.,1.)+i.z*vec2(23.,17.)),cloudHash(i.xy+1.+i.z*vec2(23.,17.)));
 vec2 j=i.xy+(i.z+1.)*vec2(23.,17.);
 vec4 b=vec4(cloudHash(j),cloudHash(j+vec2(1.,0.)),cloudHash(j+vec2(0.,1.)),cloudHash(j+1.));
 return mix(mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y),
            mix(mix(b.x,b.y,f.x),mix(b.z,b.w,f.x),f.y),f.z);
}
void main(){
 vec3 n=normalize(p);float g=smoothstep(-.075,.64,n.y);
 vec3 c=mix(low,high,g);
 if(cloud>.001){
  vec3 uv=vec3(n.x*3.4,n.y*5.3,n.z*3.4)+vec3(flow,1.6,-flow*.38);
  vec3 bend=vec3(mist(uv*.78+16.),mist(uv*.69-18.),mist(uv*.75+2.))-.5;
  uv+=bend*1.8;
  float mask=mist(uv)*.64+mist(uv*2.13+3.1)*.25+mist(uv*4.01-1.6)*.11;
  vec3 base=mix(low,high,.39);
  float silver=smoothstep(.1,.98,dot(n,sun))*smoothstep(.32,.68,mask);
  vec3 cover=mix(base*.70,base*1.15,smoothstep(.22,.82,mask));
  cover+=tint*silver*glow*.105;
  c=mix(c,cover,cloud*smoothstep(-.10,.19,n.y)*.87);
 }
 if(night>.001&&n.y>.04){
  vec2 grid=vec2(atan(n.z,n.x)*46.,asin(n.y)*68.);
  vec2 r=hash2(floor(grid));vec2 d=fract(grid)-(.18+.64*r);
  float star=(1.-smoothstep(.028,.100,length(d)))*step(.81,r.y);
  c+=vec3(.56,.68,.94)*star*night*smoothstep(.04,.25,n.y)*(.24+r.x*.62);
 }
 if(moonDisk>.001){
  // Chord distance is stable at tiny angular sizes; deriving the tangent
  // basis also lets the sun light the correct side of the lunar disk.
  vec3 right=normalize(cross(vec3(0.,1.,0.),moon)),up=cross(moon,right);
  vec2 uv=vec2(dot(n,right),dot(n,up))/.0062;
  float r2=dot(uv,uv),m2=dot(n-moon,n-moon);
  c+=vec3(.28,.38,.55)*moonDisk*(.032*exp(-m2*230.)+.065*exp(-m2*3500.));
  float edge=clamp(fwidth(r2),.12,.52);
  if(r2<1.+edge&&dot(n,moon)>0.){
   vec3 normal=right*uv.x+up*uv.y-moon*sqrt(max(0.,1.-r2));
   float phase=smoothstep(-.075,.055,dot(normal,sun));
   float maria=mist(vec3(uv*3.1,2.4))*.65+mist(vec3(uv*7.5,4.2))*.35;
   vec3 face=mix(vec3(.052,.073,.11),vec3(.94,.89,.76)*(.55+.43*maria),phase);
   c=mix(c,face,moonDisk*(1.-smoothstep(1.-edge,1.+edge,r2)));
  }
 }
 if(glow>.001){
  float s2=dot(n-sun,n-sun);
  // Wide warm scattering outside a brighter, feathered corona. Compress
  // the hot core into white instead of clipping the whole halo flat.
  float aureole=.20*exp(-s2*6.)+.29*exp(-s2*31.)+
     .79*exp(-s2*270.)+1.6*exp(-s2*2650.);
  vec3 scatter=mix(tint,vec3(1.,.94,.81),exp(-s2*620.)*.72);
  c=mix(c,vec3(1.),1.-exp(-scatter*aureole*glow));
  float rim=max(fwidth(s2),.000011);
  float core=(1.-smoothstep(.000164-rim,.000164+rim,s2))*disk;
  c=mix(c,vec3(1.,.986,.93),core);
 }
 gl_FragColor=vec4(mix(c,veilColor,veil),1.);
 #include <colorspace_fragment>
}`}));
    // Render the expensive cloud shader only where opaque scenery leaves sky visible.
    sky.renderOrder=1000;scene.add(sky);scene.userData.skyDome=sky;
    const color=x=>new THREE.Color(x), nightLow=color(0x253550), dayLow=color(0xdce5d8), twilightLow=color(0xef8466);
    const nightHigh=color(0x0d152b),dayHigh=color(0x709ebd),twilightHigh=color(0x536d9c);
    const nightAmb=color(0x92a6d9), dayAmb=color(0xfff4db), duskAmb=color(0xf6c1a8), groundNight=color(0x384867), groundDay=color(0x728a80);
    const sunWhite=color(0xffedda), sunRed=color(0xff7041), glowDay=color(0xffe0a4), glowDusk=color(0xff8049);
    const fogDay=color(0xacc2bc),grayDay=color(0xa6b5b7),grayNight=color(0x344351),mistAir=color(0x849498),mistNight=color(0x232e3c),weatherSky=color(0xffffff),fogTint=color(0xffffff),waterSky=color(0xffffff);
    const smooth=(a,b,x)=>{const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
    let lastMinute=-1,wasNight=false,previousTime=-Infinity,previousRender=-Infinity,sunWasUp=false,cabinView=false,detail=-1,dirty=true;
    let refresh=AlpenbahnPerformance.cadence(quality.sunInterval);
    const right=vector(),upAxis=vector(),worldUp=vector().set(0,1,0);
    function projection(light,span,size,bias,normalBias){
      const standOff=Math.max(125,span*1.28);
      Object.assign(light.shadow.camera,{left:-span,right:span,top:span,bottom:-span,
       near:2,far:standOff+Math.max(155,span*1.45+66)});
      light.shadow.camera.userData.standOff=standOff;
      light.shadow.camera.updateProjectionMatrix();
      light.shadow.bias=bias;light.shadow.normalBias=normalBias;
      AlpenbahnPerformance.sizeShadow(light.shadow,size,limit);
    }
    function place(light,focus){
      const map=light.shadow,c=map.camera,texel=2*c.right/map.mapSize.x;
      if(focus){
       const x=focus.dot(right),y=focus.dot(upAxis);
       light.target.position.copy(focus)
        .addScaledVector(right,Math.round(x/texel)*texel-x)
        .addScaledVector(upAxis,Math.round(y/texel)*texel-y);
      }
      light.position.copy(sunDir).multiplyScalar(c.userData.standOff).add(light.target.position);
      map.needsUpdate=true;
    }
    function configure(preset){
      quality=preset;refresh=AlpenbahnPerformance.cadence(quality.sunInterval);dirty=true;
    }
    const clock=document.getElementById('clock');
    function update(elapsed,focus,inside=false,air,renderTime=elapsed,zoom=1){
      const hour=root.AlpenbahnSolar.clockAt(elapsed),p=root.AlpenbahnSolar.solarAt(hour);
      // The valley has a northwest-facing axis: rotate geographic ENU to world coordinates.
      const yaw=2.15,s=Math.sin(yaw),c=Math.cos(yaw);
      sunDir.set(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
      const l=root.AlpenbahnSolar.lunarAt(elapsed);
      moonDir.set(l.x*c+l.z*s,l.y,-l.x*s+l.z*c);
      moon.position.copy(moonDir).multiplyScalar(110);
      const h=p.elevation, day=smooth(-8,16,h), warm=1-smooth(1,21,Math.abs(h)), dusk=warm*smooth(-10,-2,h);
      uniforms.low.value.copy(nightLow).lerp(dayLow,day).lerp(twilightLow,dusk*.84);
      uniforms.high.value.copy(nightHigh).lerp(dayHigh,day).lerp(twilightHigh,dusk*.52);
      uniforms.tint.value.copy(glowDay).lerp(glowDusk,warm);
      uniforms.night.value=1-smooth(-13,-3,h);
      uniforms.glow.value=smooth(-10,1,h)*(.96+.61*warm);
      uniforms.disk.value=smooth(-1,1,h);
      sun.color.copy(sunWhite).lerp(sunRed,(1-smooth(0,27,h))*.83);
      sun.intensity=2.38*smooth(-.3,15,h);
      const cloud=air?.cloud||0, haze=air?.fog||0;
      const isDay=smooth(-10,14,h);
      weatherSky.copy(grayNight).lerp(grayDay,isDay);
      fogTint.copy(mistNight).lerp(mistAir,isDay);
      uniforms.low.value.lerp(weatherSky,Math.min(.94,cloud*.65+haze*.30));
      uniforms.high.value.lerp(weatherSky,cloud*.81);
      uniforms.night.value*=1-cloud*.97;
      const lunarVisibility=smooth(-1,6,l.elevation)*(1-smooth(-12,-2,h));
      uniforms.moonDisk.value=lunarVisibility*(1-cloud*.96);
      uniforms.glow.value*=1-cloud*.91;
      uniforms.disk.value*=1-cloud;
      uniforms.cloud.value=cloud;
      uniforms.flow.value=elapsed*.010;
      sun.intensity*=1-cloud*.90;
      // Two zoom thresholds with hysteresis keep the texel grid still
      // between zoom gestures. Ultra uses the same safe 4K allocation as
      // High and spends it on the subject, not a wider patch of valley.
      const close=zoom<(detail===1?.71:.62)?1:0;
      const up=h>-.3,changed=inside!==cabinView||dirty||detail!==close;
      if(changed){
        detail=close;
        const size=Math.min(limit,4096,inside?quality.cabinSunSize:quality.sunSize);
        const span=inside?23:close?42:Math.min(quality.sunRange*.39,quality.reflectWater?86:104);
        const texel=2*span/size;
        const depth=Math.max(125,span*1.28)+Math.max(155,span*1.45+66)-2;
        projection(sun,span,size,-.44*texel/depth,Math.min(.06,.52*texel));
        cabinView=inside;dirty=false;
      }
      const force=changed||!sunWasUp||Math.abs((elapsed-previousTime)-(renderTime-previousRender))>.4;
      if(up&&refresh(renderTime,force)){
       right.crossVectors(worldUp,sunDir).normalize();
       upAxis.crossVectors(sunDir,right).normalize();
       place(sun,focus);
      }
      previousTime=elapsed;previousRender=renderTime;sunWasUp=up;
      ambient.intensity=THREE.MathUtils.lerp(.47,1.07,day);
      ambient.color.copy(nightAmb).lerp(dayAmb,day).lerp(duskAmb,dusk*.28);
      ambient.groundColor.copy(groundNight).lerp(groundDay,day);
      ambient.color.lerp(weatherSky,cloud*.39);
      ambient.intensity*=1-cloud*.17;
      const lunarPhase=(1-sunDir.dot(moonDir))*.5;
      moon.intensity=.38*lunarVisibility*lunarPhase*(1-cloud*.74);
      scene.fog.color.copy(uniforms.low.value).lerp(fogDay,day*.72);
      scene.fog.color.lerp(fogTint,haze*.72);
      const thick=smooth(.52,.98,haze), precipitation=Math.max(air?.rain??0,air?.snow??0);
      scene.fog.density=.00168+.0011*(1-day)+cloud*.00095+haze*.006+thick*.016+precipitation*.0043;
      uniforms.veil.value=Math.max(thick,precipitation*.33);
      uniforms.veilColor.value.copy(scene.fog.color);
      sky.position.copy(camera.position);
      const minute=Math.floor(hour*60);
      if(minute!==lastMinute){
        lastMinute=minute;clock.textContent=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
      }
      const dark=h< -3;if(dark!==wasNight){wasNight=dark;document.body.dataset.night=String(dark);}
      return h;
    }
    return {update,configure,sunDirection:sunDir,invalidate(){dirty=true;},reflect(water,time){water.update(time,waterSky.copy(uniforms.high.value).lerp(scene.fog.color,uniforms.veil.value),sunDir,sun.intensity*.35);}};
  }
  root.AlpenbahnLight={create};
})(globalThis);
