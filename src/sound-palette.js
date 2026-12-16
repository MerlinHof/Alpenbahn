(function(root){
 'use strict';
 const SR=24000,PI2=2*Math.PI;
 const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
 function random(seed){
  return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 }
 // Original Foley synthesized into short PCM buffers. Rendering once keeps
 // the frame loop and audio thread free of per-sample synthesis.
 const specs={
  wind:[11.3,.16,145,780], trees:[8.9,.26,430,2500],
  river:[9.7,.34,520,3200], lake:[12.7,.26,260,1340],
  rain:[10.7,.31,920,6500], drops:[8.6,.38,420,4600],
  hearth:[7.4,.42,210,2100], insects:[9.1,.19,2300,4900],
  machinery:[6.5,.46,116,1170], rolling:[8.7,.39,210,1650],
  draft:[6.3,.30,330,2250], brake:[4.6,.39,390,3600],
  whistle:[1.62,.58,380,3600,3],
  exhaust:[.38,.67,405,3320,5], hiss:[.82,.47,1100,6400,3],
  rail:[.21,.56,280,1850,5], creak:[.56,.39,266,2050,4],
  bird:[1.55,.65,0,0,7], owl:[1.85,.56,0,0,3],
  duck:[.90,.57,0,0,4], cow:[1.62,.50,0,0,4], bell:[1.76,.49,0,0,4]
 };
 function sample(name,variant=0){
  const [seconds,level,bodyHz,edgeHz,variants]=specs[name],n=Math.round(seconds*SR);
  const rng=random([...name].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),48271)+variant*92173);
  const f=rng(),k=rng(),data=new Float32Array(n);
  let body=0,edge=0,slow=0,phase=0,drop=0,drop2=0,v1=0,v2=0,p1=0,p2=0,peak=0;
  const coef=hz=>1-Math.exp(-PI2*hz/SR),a=coef(bodyHz),b=coef(edgeHz),c=coef(23);
  const osc=f=>Math.sin(PI2*f);
  const env=(t,attack,decay)=>t<=0?0:Math.min(1,t/attack)*Math.exp(-t/decay);
  const variation=(t,rate)=>.5+.32*osc(t*rate+f)+.18*osc(t*rate*1.73+k);
  for(let i=0;i<n;i++){
   const t=i/SR,u=i/n,r=rng()*2-1;
   body+=a*(r-body);edge+=b*(r-edge);slow+=c*(r-slow);
   const grit=edge-body,grain=.72+.28*osc(t*(7.3+f)+k);
   let v=0;
   switch(name){
    case 'wind':v=body*(.23+1.9*variation(t,.23))+.10*grit*(.3+variation(t,.37));break;
    case 'trees':v=(grit*.58+body*.28)*(.19+1.58*variation(t,.67)*variation(t,2.38));break;
    case 'river':v=(.61*grit+.78*body+.11*(r-edge))*(.76+.60*variation(t,1.53))+.11*grit*osc(t*9.7+.75*osc(t*.94));break;
    case 'lake':v=(body*.90+grit*.43)*(.26+1.22*variation(t,.65))+grit*.14*osc(t*2.7+.3*osc(t*.55));break;
    case 'rain':v=(grit*.62+body*.29+(r-edge)*.12)*(.86+.21*variation(t,.91));break;
    case 'draft':v=(body*.67+grit*.42)*(.55+.84*variation(t,1.08));break;
    case 'machinery':
     v=body*.81+grit*.34+.15*osc(t*49.2+.22*osc(t*1.7))+.075*osc(t*74.1)*( .7+.3*osc(t*1.8))+.035*osc(t*164.7);break;
    case 'rolling':
     v=(body*.91+grit*.54)*(.75+.42*variation(t,4.36))+.09*osc(t*52.8+.18*osc(t*1.42))+.06*osc(t*125.1+.4*osc(t*5.2));break;
    case 'brake':v=body*.53+grit*.32+(.13*osc(t*672+.65*osc(t*3.1))+.07*osc(t*1118+.48*osc(t*5.8)))*variation(t,1.17);break;
    case 'drops':
    case 'hearth':{
     if(rng()< (name==='drops'?.005:.00185)){drop=.3+rng()*.7;v1=(name==='drops'?440:180)+rng()*(name==='drops'?2440:1100);p1=0;}
     if(rng()<.0021){drop2=.2+rng()*.6;v2=670+rng()*2800;p2=0;}
     p1+=v1/SR;p2+=v2/SR;drop*=name==='drops'?.992:.995;drop2*=.984;
     v=.13*body+.12*grit+(drop*(r*.54+osc(p1)*.25)+drop2*(r*.46+osc(p2)*.24));
     break;
    }
    case 'insects':v=(grit*.16+osc(t*(3241+13*f)+.4*osc(t*2.7))*.16+osc(t*4279+.15*osc(t*4.9))*.05)*(.19+.81*Math.pow(variation(t,3.8),3));break;
    case 'exhaust':{
     const th=env(t,.014,.078+.040*f),tail=env(t-.011,.031,.127),metal=env(t,.003,.021);
     phase+=(54+38*Math.exp(-t*18)+9*k)/SR;
     v=th*(body*1.16+.24*osc(phase)+.095*osc(phase*2.1))+tail*(grit*.74+(r-edge)*.072)*grain+metal*(.11*osc(t*(832+270*k))+.043*osc(t*1481));break;
    }
    case 'whistle':{
     // Two slightly beating pipes. The air arrives before the note, and
     // the pitch droops when the driver lets go of the valve.
     const hold=.79+variant*.09;
     const valve=(1-Math.exp(-t*24))*Math.exp(-Math.max(0,t-hold)*10);
     const pressure=.948+.052*valve+.0023*osc(t*5.4)+.003*slow;
     phase+=(391+3*f)*pressure/SR;
     const lower=osc(phase)+.24*osc(2*phase)+.09*osc(3*phase);
     const upper=osc(phase*1.253)+.16*osc(phase*2.506);
     v=valve*(.56*lower+.35*upper+.09*osc(phase*1.006))+
      grit*(.18*valve+.66*env(t,.025,.095)+.24*env(t-hold,.025,.13));
     break;
    }
    case 'hiss':v=(grit*.75+(r-edge)*.25+body*.19)*env(t,.039,.18+.18*f)*(.81+.22*osc(t*13.4));break;
    case 'rail':{
     const th=env(t,.002,.036),second=env(t-.054-f*.033,.003,.042);
     v=th*(body*.83+grit*.41+.30*osc(t*(146+36*f))+.13*osc(t*(942+327*k)))+
      second*(.87*body+.17*osc(t*124)+.10*osc(t*718));break;
    }
    case 'creak':{
     phase+=(172+81*osc(u*.74)+35*osc(t*13.1)+f*74)/SR;
     v=env(t,.037,.19)*(body*.52+(.34*osc(phase)+.23*osc(phase*2.06)+.12*osc(phase*3.19))*grain);break;
    }
    case 'bell':v=env(t,.002,.48)*(.64*osc(t*(449+f*145))+.28*osc(t*(799+f*220))+.21*osc(t*(1191+f*305))*Math.exp(-t*2.8)+.12*osc(t*1977)*Math.exp(-t*6.2));break;
    default:{
     let base,gest,air,harm;
     if(name==='bird'){
      const gap=.116+f*.08,total=3+variant%4,j=Math.floor(t/gap),s=(t%gap)/gap;
      const lead=.66+.24*osc(j*.36+k);
      base=(1650+variant*310)*lead*(.74+.39*Math.sin(Math.PI*s)-.12*s)+150*osc(s*1.6);
      gest=j<total?env(s,.12,.43)*clamp((.81-s)*8):variant%2&&u>.65?env(u-.65,.04,.12)*.38:0;
      air=.044;harm=.15;
     }else if(name==='owl'){
      const t0=t<.71?t:t-.71;
      base=393+variant*49+26*osc(t0*2.1)-38*t0;
      gest=env(t0,.031,.18)*(t<.71?.63:1);air=.026;harm=.31;
     }else if(name==='duck'){
      const t0=t<.31?t:t-.31;
      base=282+variant*34+155*Math.exp(-t0*12)+33*osc(t0*25);
      gest=env(t0,.014,.103)*(t<.31?1:.64);air=.14;harm=.63;
     }else{
      base=111+variant*15+37*osc(u*.64)+6*osc(t*4.8);
      gest=env(t,.19,.56)*clamp((.98-u)*7);air=.066;harm=.55;
     }
     phase+=base/SR;
     v=gest*(osc(phase)+harm*(.56*osc(phase*2)+.32*osc(phase*3)+.19*osc(phase*5))+
      air*r)*(.80+.2*osc(t*6.2+k));break;
    }
   }
   const edgeFade=variants?clamp(Math.min(t/.0018,(seconds-t)/.045)):1;
   data[i]=v*edgeFade;peak=Math.max(peak,Math.abs(data[i]));
  }
  if(!variants){
   // Fold a short identical crossfade into each long texture's seam;
   // loops are decorrelated with different lengths and offsets per emitter.
   const cross=Math.floor(SR*.060);
   for(let i=0;i<cross;i++){
    const t=i/cross,tail=n-cross+i;
    data[tail]=data[tail]*(1-t)+data[i]*t;
   }
  }
  if(peak)for(let i=0;i<n;i++)data[i]*=level/peak;
  return {data,rate:SR};
 }
 function impulse(seed,seconds,decay,rate=SR){
  const rng=random(seed),data=new Float32Array(Math.round(seconds*rate));
  let lp=0; for(let i=Math.floor(.014*rate);i<data.length;i++){
   const t=i/rate,r=rng()*2-1;lp+=.21*(r-lp);
   data[i]=lp*Math.exp(-t*decay)*(.14+.1*Math.sin(t*37)**2);
  }
  for(const [t,g] of [[.023,.37],[.038,.29],[.061,.22],[.091,.15],[.133,.11]])if(t<seconds)data[Math.floor(t*rate)]+=g;
  return {data,rate};
 }
 const api={specs,sample,random,impulse};
 if(typeof module==='object')module.exports=api;else root.AlpenbahnSoundPalette=api;
})(globalThis);
