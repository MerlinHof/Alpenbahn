(function(root){
  'use strict';
  const TOP_KMH=250, KMH_PER_UNIT=9.3;
  const CRUISE=67/KMH_PER_UNIT, BRAKE_SECONDS=8, WAIT_SECONDS=5, DEPART_SECONDS=10;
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
    return {at,lap,offset,length,platforms:ordered};
  }
  function chooseDeparture(stations,previous,random=Math.random){
    const alternatives=stations.filter(station=>station.name!==previous);
    const pool=alternatives.length?alternatives:stations;
    return pool[Math.floor(random()*pool.length)];
  }
  function playback(service,departure){
    const {length,platforms}=service;
    const top=TOP_KMH/KMH_PER_UNIT;
    const wrap=s=>((s%length)+length)%length;
    const initial=service.at(0);
    let distance=initial.distance,speed=initial.speed,phase='cruise';
    let profile=null,bypass=null,wasHeld=false;
    const state=()=>({distance,speed,phase});
    function begin(name,seconds,end){
      phase=name;profile={t:0,seconds,start:speed,end,at:distance};
    }
    function runProfile(dt){
      const p=profile,h=Math.min(dt,p.seconds-p.t);
      p.t+=h;const end=p.t/p.seconds;
      const progress=p.seconds*(p.start*end+(p.end-p.start)*area(end));
      distance=wrap(p.at+progress);
      speed=p.start+(p.end-p.start)*ramp(end);
      if(end>=1-1e-10){
        speed=p.end;profile=null;
        if(phase==='brake'){
          distance=p.station;
          begin('stop',WAIT_SECONDS,0);
        }else if(phase==='stop')begin('depart',DEPART_SECONDS,CRUISE);
        else phase='cruise';
      }
      return Math.max(0,dt-h);
    }
    function nearest(){
      let gap=Infinity,station=null;
      for(const stop of platforms){
        const ahead=wrap(stop-distance);
        // Ignore the station the consist is currently leaving or bypassing.
        if(ahead>1e-7&&ahead<gap){gap=ahead;station=stop;}
      }
      return {gap,station};
    }
    function step(h,held,released){
      // A boost may cancel a running approach but cannot cut short a dwell
      // already begun. Resume smoothly from the actual train speed.
      if(phase==='stop')return runProfile(h);
      if(!held&&profile)return runProfile(h);
      if(held){
        bypass=null;profile=null;phase='cruise';
        const next=Math.min(top,speed+3.4*h);
        distance=wrap(distance+(speed+next)*.5*h);speed=next;
        return 0;
      }
      const {gap,station}=nearest();
      if(bypass!==station)bypass=null;
      // Preserve the usual approach at cruise. If just released from boost,
      // allow a proportionately longer descent to rest. A late release
      // deliberately skips this platform rather than stopping abruptly.
      const duration=BRAKE_SECONDS*Math.max(1,speed/CRUISE);
      const braking=speed*duration/2;
      if(released&&gap+2e-6<braking)bypass=station;
      const next=speed>CRUISE?Math.max(CRUISE,speed-1.6*h):Math.min(CRUISE,speed+1.05*h);
      const movement=(speed+next)*h*.5;
      if(bypass===null&&gap>=braking-2e-6&&gap<=braking+movement){
        const toBrake=Math.max(0,gap-braking);
        const cruiseTime=Math.min(h,toBrake/Math.max(1e-8,speed));
        distance=wrap(distance+toBrake);
        begin('brake',2*wrap(station-distance)/speed,0);
        profile.station=station;
        return h-cruiseTime;
      }
      distance=wrap(distance+movement);speed=next;phase='cruise';
      return 0;
    }
    if(Number.isFinite(departure)){
      distance=wrap(departure);speed=0;
      begin('stop',WAIT_SECONDS,0);
    }
    return {state,seek(at){
      if(!Number.isFinite(at))return state();
      distance=wrap(at);speed=CRUISE;phase='cruise';profile=null;wasHeld=false;bypass=null;
      const {gap,station}=nearest();
      if(gap<CRUISE*BRAKE_SECONDS/2)bypass=station;
      return state();
    },step(dt,held){
      let left=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;
      let released=wasHeld&&!held;wasHeld=held;
      while(left>1e-8){
        const h=Math.min(left,1/120);
        let remain=h;
        while(remain>1e-8){remain=step(remain,held,released);released=false;}
        left-=h;
      }
      return state();
    }};
  }
  const api={service,playback,chooseDeparture,TOP_KMH,KMH_PER_UNIT,CRUISE,BRAKE_SECONDS,WAIT_SECONDS,DEPART_SECONDS};
  if(typeof module==='object')module.exports=api;else root.AlpenbahnMotion=api;
})(globalThis);
