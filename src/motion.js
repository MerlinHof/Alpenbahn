(function(root){
  'use strict';
  const TOP_KMH=250;
  const CRUISE=60/9.3, BRAKE_SECONDS=8, WAIT_SECONDS=5, DEPART_SECONDS=10;
  const ramp=t=>t*t*(3-2*t);
  const area=t=>t*t*t*(1-t/2);
  function service(length,stops,initial){
    const braking=CRUISE*BRAKE_SECONDS/2, departure=CRUISE*DEPART_SECONDS/2;
    const wrap=s=>((s%length)+length)%length;
    const ordered=(Array.isArray(stops)?stops:[stops]).map(wrap).sort((a,b)=>a-b);
    const phases=[];
    let lap=0;
    function phase(duration,start,speed,distance,name){
      phases.push({from:lap,end:lap+=duration,start,speed,distance,name});
    }
    for(const [i,stop] of ordered.entries()){
      const gap=(ordered[i+1]??ordered[0]+length)-stop;
      if(gap+1e-8<braking+departure)throw new RangeError('Platforms are too close for the speed profile.');
      phase(BRAKE_SECONDS,stop-braking,f=>CRUISE*(1-ramp(f)),f=>2*braking*(f-area(f)),'brake');
      phase(WAIT_SECONDS,stop,()=>0,()=>0,'stop');
      phase(DEPART_SECONDS,stop,f=>CRUISE*ramp(f),f=>2*departure*area(f),'depart');
      const cruise=gap-braking-departure;
      phase(cruise/CRUISE,stop+departure,()=>CRUISE,f=>cruise*f,'cruise');
    }
    const offset=-wrap(ordered[0]-braking-initial)/CRUISE;
    function current(elapsed){
      const t=((elapsed+offset)%lap+lap)%lap;
      const p=phases.find(p=>t<p.end)??phases[0], f=(t-p.from)/(p.end-p.from);
      return {t,p,f};
    }
    function at(elapsed){
      const {p,f}=current(elapsed);
      return {distance:wrap(p.start+p.distance(f)),speed:p.speed(f),phase:p.name};
    }
    function boostEnvelope(elapsed){
      const {t,p}=current(elapsed);
      if(p.name!=='cruise')return 0;
      // Leave room to ease back to cruise before normal station braking.
      return ramp(Math.min(1,(p.end-t)/13));
    }
    return {at,lap,offset,boostEnvelope};
  }
  function playback(service){
    let elapsed=0, extra=0;
    const gain=TOP_KMH/60-1;
    const rate=()=>1+extra*gain*service.boostEnvelope(elapsed);
    const state=()=>{
      const plan=service.at(elapsed);
      return {...plan,speed:plan.speed*rate()};
    };
    return {state,step(dt,held){
      // Small substeps prevent a dropped frame from stepping over a stop.
      let left=Math.max(0,Math.min(.25,dt));
      while(left>1e-8){
        const h=Math.min(left,1/120), target=held?1:0;
        extra+=Math.max(-h/1.6,Math.min(h/3.2,target-extra));
        elapsed+=h*rate();left-=h;
      }
      return state();
    }};

  }
  const api={service,playback,TOP_KMH,CRUISE,BRAKE_SECONDS,WAIT_SECONDS,DEPART_SECONDS};
  if(typeof module==='object')module.exports=api;else root.AlpenbahnMotion=api;
})(globalThis);
