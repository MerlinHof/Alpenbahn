(function(root){
 'use strict';
 // Three kinds of places to spot from the window. Keep them close enough to
 // see from a carriage, but build on the surveyed terrain, not the track bed.
 const places=[
  ['Alpensee','picnic'],['Uferweid','hide'],['Silberalpsee','picnic'],
  ['Lärchensee','hide'],['Gratwies','lookout'],['Hintergrat','lookout'],
  ['Waldhöhe','picnic'],['Seewind','hide']
 ];
 const timber=0x8c6247, dark=0x685044, iron=0x537067, roof=0x785348, stone=0xaaa18b;
 const colors=[0xb85646,0xd1a762,0x67938d,0xb47d8b];

 function projects(stops,loc,length,height,clear,waterAt){
  const found=[];
  for(const [town,kind] of places){
   const st=stops.find(s=>s.name===town);
   if(!st)continue;
   let best=null,score=Infinity;
   for(const along of [-35,11,18,-42,25,-49,32,-56,39,-63]){
    for(const offset of [9,13,17,21,25]){
     const u=(st.at+along)/length;
     const p=loc(u,st.side*offset),q=loc(u,st.side*(offset+1));
     if(found.some(s=>(s.x-p.x)**2+(s.z-p.z)**2<18**2))continue;
     // Local +z faces out from the track toward the view; route and bench
     // visitors approach from local -z.
     const a=Math.atan2(q.x-p.x,q.z-p.z),c=Math.cos(a),s=Math.sin(a);
     const world=(x,z)=>[p.x+c*x+s*z,p.z-s*x+c*z];
     const hs=[];
     for(const x of [-3,0,3])for(const z of [-3,-1,1,3]){
      const [xx,zz]=world(x,z);
      if(clear(xx,zz))hs.push(height(xx,zz));
     }
     if(hs.length!==12)continue;
     const relief=Math.max(...hs)-Math.min(...hs);
     if(relief>1.3)continue;
     let view=0,wet=0;
     for(const d of [7,15,28]){
      const [x,z]=world(0,d), h=height(x,z);
      view+=Math.max(-2,Math.min(3,height(p.x,p.z)-h));
      if(waterAt(x,z,h))wet++;
     }
     const cost=relief*7+Math.abs(along+10)*.055+offset*.22-view*.56-(kind==='hide'?wet*4:0);
     if(cost<score){score=cost;best={town,kind,x:p.x,z:p.z,a,world};}
    }
   }
   if(best)found.push(best);
  }
  return found;
 }

 function create({THREE,loc,length,stops,height,clear,waterAt,chunked,mat,snow,boxGeo,mobile}){
  const dry=[], exposed=[], low=[], boulders=[];
  const set=(out,x,y,z,w,h,d,a,color)=>out.push([x,y,z,w,h,d,a,color]);
  const sites=projects(stops,loc,length,height,clear,waterAt);
  const paths=[],benches=[];
  for(const site of sites){
   const {world,a,town,kind}=site;
   const y=Math.max(...[-1.85,0,1.85].flatMap(x=>[-1.3,0,1.9].map(z=>height(...world(x,z)))));
   const p=(out,x,z,h,w,t,d,c,rot=0)=>{
    const [xx,zz]=world(x,z);set(out,xx,y+h,zz,w,t,d,a+rot,c);
   };
   const foot=(x,z,w,top,c)=>{
    const [xx,zz]=world(x,z),bottom=height(xx,zz)-.07,upper=y+top;
    if(upper>bottom)set(dry,xx,(upper+bottom)/2,zz,w,upper-bottom,w,a,c);
   };
   const bench=(x,z,back=1)=>{
    p(exposed,x,z,.49,1.58,.088,.43,timber);
    for(const u of [-.61,.61]){
     foot(x+u,z,.09,.48,dark);foot(x+u,z+back*.16,.065,.81,dark);
    }
    p(exposed,x,z+back*.17,.78,1.59,.18,.064,timber);
    const [xx,zz]=world(x,z),g=new THREE.Object3D();
    g.position.set(xx,y,zz);g.rotation.y=a+(back===1?Math.PI:0);
    benches.push({g,name:'Holzbank · '+town});
   };
   const [x,z]=world(0,-2.8);
   paths.push({town,x,z});
   if(kind==='picnic'){
    bench(0,-.52,-1);bench(0,1.16);
    p(exposed,0,.37,.79,1.69,.097,.72,timber);
    for(const u of [-.63,.63])for(const v of [.13,.61])foot(u,v,.09,.78,dark);
    // Flask, two enamel mugs and a folded cloth on the table.
    p(dry,-.35,.43,.936,.13,.22,.13,0x557668);
    p(dry,-.35,.43,1.05,.10,.045,.10,dark);
    p(dry,.13,.24,.89,.105,.12,.105,0xc3b091);
    p(dry,.47,.48,.89,.105,.12,.105,0xb85646);
    p(dry,.43,.41,.843,.45,.024,.35,0xc6a567,.17);
   }else if(kind==='lookout'){
    bench(-.48,.08,-1);
    // An Alpine panorama board and a split-rail fence at the edge.
    for(const u of [-2,-.68,.74,2])foot(u,1.87,.104,1.02,timber);
    p(exposed,0,1.87,.42,4.0,.068,.072,timber);
    p(exposed,0,1.87,.83,4.0,.077,.081,timber);
    for(const u of [.55,1.70])foot(u,.32,.10,1.12,dark);
    p(exposed,1.13,.32,1.07,1.38,.29,.15,iron);
    p(dry,1.13,.235,1.105,1.19,.055,.031,0xd1b995);
    for(let i=0;i<6;i++)p(dry,.67+.178*i,.217,1.02,.10,.070+(i%3)*.033,.019,0x819084);
    for(const u of [-2.32,2.29]){
     const [xx,zz]=world(u,1.16),hh=height(xx,zz);
     for(let i=0;i<4;i++){const w=.41-.074*i;set(boulders,xx,hh+.14+i*.145,zz,w,.20,w,a+i*.61,stone);}
    }
   }else{
    // An open-backed bird hide: the slit sits on the side facing the view.
    const bottom=Math.min(...[-1.40,1.40].flatMap(u=>[-.70,.96].map(v=>height(...world(u,v)))))-y-.12;
    const floor=Math.max(...[-1.4,1.4].flatMap(u=>[-.7,.96].map(v=>height(...world(u,v)))))-y+.06;
    for(const u of [-1.4,1.4])for(const v of [-.68,.96])foot(u,v,.095,floor+1.90,dark);
    p(dry,0,.12,(floor+bottom)*.5,2.92,floor-bottom,1.94,dark);
    p(dry,0,.94,floor+.43,2.82,.81,.083,timber);
    p(dry,0,.96,floor+1.60,2.82,.39,.083,timber);
    for(const u of [-1.37,1.37])p(dry,u,.15,floor+.74,.083,1.42,1.60,timber);
    p(exposed,0,.18,floor+1.89,3.16,.128,2.20,roof);
    p(dry,0,.62,floor+.85,2.78,.082,.30,dark);
    for(const u of [-.56,.63]){
     p(dry,u,.13,floor+.49,1.02,.074,.29,timber);
     const [wx,wz]=world(u,.13),g=new THREE.Object3D();
     g.position.set(wx,y+floor,wz);g.rotation.y=a;
     benches.push({g,name:'Vogelbeobachtung · '+town,w:1.02,d:.38,h:.57,eye:[0,1.17,.03]});
     for(const v of [-.40,.40])p(dry,u+v,.13,floor+.225,.081,.45,.085,dark);
    }
   }
  }

  for(const [i,st] of stops.entries()){
   const put=(out,along,inset,h,w,t,d,c)=>{
    const u=(st.at+along)/length,p=loc(u,st.side*(st.width-inset));
    const q=loc(u,st.side*(st.width-inset+1));
    set(out,p.x,p.y+.31+h,p.z,w,t,d,Math.atan2(q.x-p.x,q.z-p.z),c);
   };
   // Group the little props under the sign, clear of the platform access.
   if(i%3===0){
    for(const v of [-.22,.21])put(dry,-8.6+v,.43,.22,.35,.44,.40,timber);
    put(exposed,-8.60,.43,.42,.90,.062,.46,dark);
    put(dry,-8.61,.43,.47,.85,.063,.42,0x687a48);
    for(let k=0;k<6;k++){
     const along=-8.94+k*.137,inset=.44+Math.sin(k*2)*.111,h=.56+.07*(k%3);
     put(low,along,inset,.52,.094,.19,.09,0x748849);
     put(low,along,inset,h+.035,.126,.079,.13,colors[(i+k)%colors.length]);
    }
   }else if(i%3===1){
    put(dry,-9.08,.43,.48,.25,.96,.25,dark);
    put(dry,-9.08,.43,.86,.27,.25,.26,0x8a6e53);
    put(exposed,-9.08,.43,1.015,.38,.085,.37,roof);
    put(dry,-9.08,.287,.88,.17,.078,.031,iron);
   }else{
    for(const v of [-.235,.235])put(dry,-8.7+v,.45,.22,.075,.44,.079,dark);
    put(exposed,-8.70,.45,.405,.58,.082,.37,timber);
    put(dry,-8.80,.43,.515,.26,.159,.26,0x936947);
    put(dry,-8.54,.46,.54,.19,.207,.22,iron);
    put(dry,-8.54,.46,.641,.079,.048,.077,dark);
   }
  }
  const paint=mat(0xffffff),winter=snow.collect(mat(0xffffff),{amount:.87,slope:.43,grain:.8});
  const meshes=[
   ...chunked(boxGeo,paint,dry,true,64),
   ...chunked(boxGeo,winter,exposed,true,64),
   ...chunked(new THREE.IcosahedronGeometry(.63,0),paint,low,!mobile,64),
   ...chunked(new THREE.DodecahedronGeometry(.61,0),winter,boulders,true,64)
  ];
  return {paths,sites,benches,meshes,instances:dry.length+exposed.length+low.length+boulders.length};
 }
 const api={places,projects,create};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnWaysides=api;
})(globalThis);
