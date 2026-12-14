(function(root){
 'use strict';
 // The lighting model defines world +Z as south. Raise the north edge of
 // every panel, so its upward normal points south regardless of plot slope.
 const TILT=32*Math.PI/180;
 const panelHeight=z=>-z*Math.tan(TILT);
 const sample=(x,z)=>Math.sin(x*.324+z*.142)*.5+Math.sin(z*.297-x*.149)*.5;
 const farms=[
  {town:'Gratwies',x:572,z:-808,rows:3,columns:5},
  {town:'Tannenried',x:-345,z:396,rows:2,columns:6},
  {town:'Uferweid',x:296,z:732,rows:2,columns:4}
 ];
 function findPlot({x,z},width,depth,{height,clear},radius=34,limit=.29){
  let best=null,score=Infinity;
  for(let ix=-radius;ix<=radius;ix+=3)for(let iz=-radius;iz<=radius;iz+=3){
   const d=Math.hypot(ix,iz);if(d>radius||d*.05>score)continue;
   const a=x+ix,b=z+iz,h=height(a,b),hs=[];
   for(const u of [-.5,0,.5])for(const v of [-.5,0,.5]){
    const xx=a+u*width,zz=b+v*depth;
    if(clear(xx,zz))hs.push(height(xx,zz));
   }
   if(hs.length!==9)continue;
   const relief=Math.max(...hs)-Math.min(...hs);
   if(relief>limit*Math.min(width,depth))continue;
   const cost=relief*.72+d*.05;
   if(cost<score){score=cost;best={x:a,z:b,y:h};}
  }
  return best;
 }
 function create({THREE,scene,height,clear,lineClear,loc,length,stops,chunked,mat,box,snow,mobile}){
  const wood=[],stone=[],large=[],iron=[],boards=[],panel=[],frames=[],shade=[],paths=[];
  const reserve=[];
  const available=(x,z)=>clear(x,z)&&!reserve.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d);
  const local=(out,site,x,z,h,w,y,d,c,rotation=0)=>{
   const a=site.angle??0,xx=site.x+Math.cos(a)*x+Math.sin(a)*z,zz=site.z-Math.sin(a)*x+Math.cos(a)*z;
   out.push([xx,height(xx,zz)+h,zz,w,y,d,a+rotation,c]);
  };
  const boardPalette=[0x93806a,0x9e8d73,0x786952,0x897660,0x9a8a78];
  const farmhousePlots=[],builtLandmarks=[],erraticPlots=[];
  for(const farm of farms){
   const width=farm.columns*1.72+3.4,depth=farm.rows*3.48+3.1;
   const plot=findPlot(farm,width,depth,{height,clear:available},42,.22);
   if(!plot)continue;
   farmhousePlots.push({...plot,town:farm.town});
   reserve.push({...plot,w:width*.62,d:depth*.61});
   for(let j=0;j<farm.rows;j++){
    const z=plot.z+(j-(farm.rows-1)/2)*3.48;
    const points=Array.from({length:farm.columns},(_,i)=>plot.x+(i-(farm.columns-1)/2)*1.72);
    const y=Math.max(...points.flatMap(x=>[-.65,.65].map(d=>height(x,z+d))))+.94;
    const put=(out,x,z,h,w,t,d,c)=>out.push([x,y+h,z,w,t,d,0,c,TILT]);
    for(const [i,x] of points.entries()){
     const ink=[0x294455,0x304c5d,0x2d475b,0x345164][(i+j)%4];
     put(panel,x,z,0,1.58,.073,1.31,ink);
     for(const side of [-1,1]){
      put(frames,x+side*.792,z,.044,.035,.038,1.34,0x979e99);
      const dz=side*.665;
      put(frames,x,z+dz,.044,1.60,.037,.027,0x979e99);
     }
     if(!mobile)for(let k=-2;k<=2;k++)put(shade,x+k*.258,z,.047,.009,.009,1.29,0x587184);
     for(const dz of [-.6,.6]){
      const foot=height(x,z+dz)-.07,top=y+panelHeight(dz)-.02;
      iron.push([x,(foot+top)/2,z+dz,.065,top-foot,.066,0,0x746e61]);
     }
    }
   }
   // Maintenance cabinet and plot fence, with an open gate where the path ends.
   for(const side of [-1,1]){
    for(let i=0;i<=Math.ceil(depth/2.1);i++){
     const z=-depth/2+depth*i/Math.ceil(depth/2.1);
     local(wood,plot,side*width/2,z,.33,.13,.77,.13,0x827056);
     if(i)local(wood,plot,side*width/2,z-depth/(2*Math.ceil(depth/2.1)),.38,.074,.082,depth/Math.ceil(depth/2.1),0x8e7d64);
    }
   }
   for(const edge of [-1,1])for(let i=-Math.floor(width/3.5);i<=Math.floor(width/3.5);i++){
    if(edge===1&&i===0)continue; // maintenance gate
    local(wood,plot,i*1.65,edge*depth/2,.32,.115,.74,.12,0x8c785f);
    if(!(edge===1&&(i===1||i===0)))local(wood,plot,i*1.65-.82,edge*depth/2,.41,1.66,.08,.08,0x8c785f);
   }
   local(iron,plot,-1.34,depth/2-.65,.36,.72,.72,.45,0x6d8272);
   local(iron,plot,-1.34,depth/2-.65,.74,.77,.06,.5,0x9e9c88);
   paths.push({town:farm.town,x:plot.x,z:plot.z+depth/2+.24});
  }
  const landmarks=[
   {x:265,z:728,kind:'mill',angle:.22},{x:525,z:-805,kind:'chapel',angle:-.22},
   {x:425,z:-392,kind:'walls',angle:.65},{x:-43,z:-649,kind:'tower',angle:.24},
   {x:950,z:-112,kind:'walls',angle:-.74},{x:-939,z:124,kind:'tower',angle:-.12},
   {x:107,z:778,kind:'chapel',angle:1.04},{x:752,z:-742,kind:'mill',angle:-.49},
   {x:606,z:164,kind:'walls',angle:1.69},{x:-350,z:457,kind:'mill',angle:1.4}
  ];
  const block=(site,x,z,level,w,d,salt)=>{
   const h=.29+sample(x*7,z*11)*.055;
   local(stone,site,x,z,.13+level*.255,w,h,d,boardPalette[Math.abs(salt)%5],sample(x,z)*.14);
  };
  function wall(site,x,z,len,rows,axis){
   const count=Math.ceil(len/.48);
   for(let level=0;level<rows;level++)for(let i=0;i<count;i++){
    const a=-len/2+(i+.50+((level%2)-.5)*.49)*len/count;
    if(level>1&&((i+level*3)%11===0||Math.abs(a)>len*(.52-level*.022)))continue;
    if(site.kind==='chapel'&&!axis&&z>0&&Math.abs(a)<.46)continue;
    block(site,x+(axis?0:a),z+(axis?a:0),level,axis?.42:.51,axis?.51:.43,i+level);
   }
  }
  for(const mark of landmarks){
   const plot=findPlot(mark,8,7,{height,clear:available},29,.34);
   if(!plot)continue;
   const site={...plot,angle:mark.angle,kind:mark.kind};
   builtLandmarks.push(site);
   reserve.push({...plot,w:5.3,d:4.7});
   if(mark.kind==='tower'){
    for(let k=0;k<11;k++)for(let i=0;i<14;i++){
     if((k>6&&(i+k)%5<2)||(i<2&&k<4))continue;
     const a=(i+(k%2)*.5)*Math.PI*2/14;
     block(site,1.47*Math.cos(a),1.47*Math.sin(a),k,.52,.52,k+i);
    }
   }else if(mark.kind==='chapel'){
    wall(site,-1.59,0,4.35,7,true);wall(site,1.59,0,4.35,4,true);
    wall(site,0,-2.14,3.04,7,false);wall(site,0,2.14,3.15,5,false);
    block(site,0,-1.45,0,.94,.58,2);
    for(let i=0;i<4;i++)block(site,-1.53,-2.16,7+i,.56,.58,6+i);
   }else if(mark.kind==='mill'){
    wall(site,-1.72,0,3.25,4,true);wall(site,0,-1.65,3.50,5,false);wall(site,1.70,0,3.25,2,true);
    for(let i=0;i<5;i++)local(wood,site,1.65-i*.75,.1+i*.24,.15,.13,.21,2.9,0x766048,.45);
    for(let i=0;i<4;i++)block(site,2.15+i*.39,-.95,0,.47,.47,i);
   }else{
    wall(site,-.89,-1.75,4.81,3,false);wall(site,-3.22,.13,3.67,4,true);
    wall(site,.35,1.58,2.28,2,false);
   }
   for(let i=0;i<14;i++){
    const a=i*2.399+mark.angle,r=2.7+i*.105,s=.22+(i%5)*.081;
    local(large,site,Math.cos(a)*r,Math.sin(a)*r,s*.10,s,s*.48,s*.86,boardPalette[i%5],a);
   }
  }
  // Rare, individually placed erratics. Buried feet make them part of the slope.
  for(const [x,z,r] of [[-59,-714,7.8],[874,-487,5.6],[679,-818,8.5],[395,-453,5.8],
   [-271,-499,5.1],[244,743,6.2],[-1079,256,7.1],[1096,856,10.6],[-574,619,6.3],[859,201,4.9],[475,-190,6.7]]){
   const plot=findPlot({x,z},r*1.5,r*1.3,{height,clear:available},20,.52);
   if(!plot)continue;
   const angle=sample(x,z)*2;
   erraticPlots.push({...plot,size:r});
   reserve.push({...plot,w:r*.81,d:r*.74});
   local(large,plot,0,0,r*.17,r,r*.79,r*.78,0x89877e,angle);
   local(large,plot,r*.51,r*.22,r*.07,r*.37,r*.29,r*.40,0x918b77,angle+.932);
   for(let i=0;i<9;i++){
    const a=i*2.399,r0=r*(.68+i*.061);
    if(available(plot.x+Math.cos(a)*r0,plot.z+Math.sin(a)*r0))
     local(large,plot,Math.cos(a)*r0,Math.sin(a)*r0,.08,.28+i*.063,.25,.35,0xa39c89,a);
   }
  }
  // Clusters of hay bales, staked orchard saplings, and rough drainage
  // stones read differently from the train than scattered generic props.
  for(const [x,z,type] of [[315,710,'hay'],[596,-811,'hay'],[417,-388,'orchard'],
   [-336,387,'orchard'],[-484,809,'hay'],[934,-98,'stones'],[490,-208,'stones']]){
   const site=findPlot({x,z},9,7,{height,clear:available},18,.28);
   if(!site)continue;
   for(let j=0;j<(type==='orchard'?5:9);j++){
    const u=(j%3-1)*2.5+sample(site.x,j)*.4,v=(Math.floor(j/3)-1)*2.35;
    if(!available(site.x+u,site.z+v))continue;
    if(type==='hay'){
     local(large,site,u,v,.35,.61,.58,.88,0xb99d60,j*.35);
     local(large,site,u+.20,v-.12,.31,.57,.45,.82,0xc3aa6a,j*.35);
    }else if(type==='orchard'){
     local(wood,site,u,v,.77,.10,1.63,.11,0x715741);
     local(wood,site,u+.21,v,.50,.045,1.1,.04,0xa48664);
     local(large,site,u,v,1.57,.73,.68,.71,j%2?0x6a824d:0x768952,j);
    }else local(large,site,u,v,.10,.39+j*.048,.34,.44,0x978e7a,j);
   }
  }
  // Painted enamel whistle boards and kilometre plates, outside the loading gauge.
  let signs=0;
  for(let at=280,i=0;at<length-220;at+=390,i++){
   if(stops.some(s=>Math.abs(s.at-at)<57))continue;
   const side=i%4===0?-1:1,p=loc(at/length,side*3.34),ahead=loc((at+3)/length,side*3.34);
   const h=height(p.x,p.z);
   if(Math.abs(p.y-h)>.67||!lineClear(p.x,p.z))continue;
   signs++;
   const a=Math.atan2(ahead.x-p.x,ahead.z-p.z),site={...p,angle:a};
   local(wood,site,0,0,.64,.097,1.28,.11,0x79614b);
   local(boards,site,0,0,1.22,.43,.365,.061,i%3===0?0xd4c19b:0x9a4033);
   if(i%3===0){
    for(const x of [-.105,-.035,.035,.105])local(boards,site,x,.035,1.21,.025,.17,.012,0x47483d);
    for(const x of [-.07,.07])local(boards,site,x,.038,1.135,.069,.023,.013,0x47483d);
   }else local(boards,site,0,.039,1.22,.28,.061,.014,0xe6d7b6);
  }
  const boxGeo=new THREE.BoxGeometry(),stoneGeo=new THREE.DodecahedronGeometry(1,0),boulder=new THREE.IcosahedronGeometry(.63,1);
  const frosted=(amount,slope=.35)=>snow.collect(mat(0xffffff),{amount,slope,grain:.57});
  for(const [g,m,items] of [[boxGeo,frosted(.82),wood],[boxGeo,mat(0xffffff),iron],[boxGeo,mat(0xffffff),boards],
   [stoneGeo,frosted(.92),stone],[boulder,frosted(.96),large],[boxGeo,frosted(.87),panel],[boxGeo,mat(0xffffff),frames],[boxGeo,mat(0xffffff),shade]])
   chunked(g,m,items,true,80);
  const wool=mat(0xe4d8bc),face=mat(0x584d43),lambs=[];
  const flocks=[{x:309,z:720,n:6},{x:577,z:-831,n:9},{x:432,z:-390,n:5},{x:-344,z:367,n:7},{x:-472,z:829,n:7},{x:825,z:-369,n:5}];
  for(const flock of flocks)for(let i=0;i<flock.n;i++){
   const a=i*2.3999,r=4+Math.sqrt(i)*1.73,x=flock.x+Math.cos(a)*r,z=flock.z+Math.sin(a)*r;
   const plot=findPlot({x,z},1.7,1.7,{height,clear:available},7,.32);
   if(!plot||lambs.some(s=>Math.hypot(s.x-plot.x,s.z-plot.z)<1.17))continue;
   const g=new THREE.Group(),head=new THREE.Group();
   const fleece=new THREE.Mesh(stoneGeo,wool);fleece.position.y=.53;fleece.scale.set(.32,.33,.52);fleece.castShadow=true;g.add(fleece);
   for(const u of [-1,1])for(const v of [-1,1])box(g,face,.15*u,.20,.27*v,.074,.40,.083);
   head.position.set(0,.52,.41);g.add(head);
   box(head,face,0,.034,.105,.177,.20,.244);
   for(const u of [-1,1])box(head,face,u*.116,.11,.08,.12,.063,.071).rotation.z=u*.27;
   g.scale.setScalar(i%4===0?.73:.91+i%3*.065);g.visible=false;scene.add(g);
   lambs.push({...plot,g,head,phase:a});
  }
  function update(time,focus){
   for(const {g,head,x,z,phase} of lambs){
    g.visible=(x-focus.x)**2+(z-focus.z)**2<135**2;
    if(!g.visible)continue;
    const a=time*.12+phase,xx=x+Math.sin(a)*.49,zz=z+Math.cos(a)*.42;
    g.position.set(xx,height(xx,zz),zz);g.rotation.y=Math.atan2(.49*Math.cos(a),-.42*Math.sin(a));
    head.rotation.x=.30+.47*Math.sin(time*.67+phase);
   }
  }
  return {paths,update,farmhousePlots,lambs:lambs.length,ruins:builtLandmarks,erratics:erraticPlots,signs};
 }
 const api={create,findPlot,panelHeight,TILT,farms};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnHamletDetails=api;
})(globalThis);
