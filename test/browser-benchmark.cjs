// Run from the checkout containing this script, with Playwright installed.
// Keep node --test independent of optional browser tooling.
if(!process.env.NODE_TEST_CONTEXT){
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const baseURL=process.env.ALPEN_BENCH_URL??'http://127.0.0.1:8765';
const qualities=(process.env.ALPEN_BENCH_PRESETS??'low,medium,high,ultra').split(',');
const windowMs=Number(process.env.ALPEN_BENCH_WINDOW_MS??12000);
const clockSkips=Number(process.env.ALPEN_BENCH_CLOCK_SKIPS??0);
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];

async function measure(browser,version,quality){
 const context=await browser.newContext({
  viewport:{width:874,height:402},deviceScaleFactor:3,isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
 });
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 try{
  await page.addInitScript(preset=>localStorage.setItem('alpenbahn.graphics',preset),quality);
  // Seed the same PRNG stream in each fresh context. Pin only UTC weather,
  // leaving performance.now() and the animation clock untouched.
  await page.addInitScript(()=>{
   let state=348122;
   Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
   Date.now=()=>100000;
  });
  await page.route('**/src/main.js*',async route=>{
   const response=await route.fetch();
   const body=await response.text();
   const choice='AlpenbahnMotion.chooseDeparture(stops,previousDeparture)';
   assert.ok(body.includes(choice));
   await route.fulfill({response,body:body.replace(choice,'stops[6]')});
  });
  const started=Date.now();
  await page.goto(baseURL+'/'+version+'/index.html',{timeout:120000});
  await page.waitForFunction(()=>!document.body.classList.contains('loading'),{},{timeout:240000});
  const loadMs=Date.now()-started;
  assert.ok(await page.locator('#world canvas').count(),'WebGL canvas unavailable');
  assert.ok(await page.locator('#world').isVisible(),'world hidden');
  assert.ok(await page.locator('#assist').isHidden(),'WebGL fallback shown');
  if(clockSkips)await page.locator('#clock-button').evaluate((button,n)=>{for(let i=0;i<n;i++)button.click();},clockSkips);
  await page.waitForTimeout(5000);
  const result=await page.evaluate(duration=>new Promise(resolve=>{
   let start,prev,frames=0;
   const intervals=[];
   function tick(t){
    if(start===undefined){start=prev=t;requestAnimationFrame(tick);return;}
    intervals.push(t-prev);prev=t;frames++;
    if(t-start<duration){requestAnimationFrame(tick);return;}
    intervals.sort((a,b)=>a-b);
    resolve({fps:frames*1000/(t-start),p95Ms:intervals[Math.floor((intervals.length-1)*.95)],frames});
   }
   requestAnimationFrame(tick);
  }),windowMs);
  assert.equal(errors.length,0,errors.join('\n'));
  const station=await page.evaluate(()=>localStorage.getItem('alpenbahn.departureStation'));
  assert.ok(station);
  return {...result,loadMs,station};
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,args,executablePath:process.env.ALPEN_BENCH_CHROMIUM});
 try{
  const result={renderer:'Chromium software WebGL (SwiftShader); not an iPhone measurement',windowMs,clockSkips,presets:{}};
  for(const quality of qualities){
   const before=await measure(browser,'before',quality);
   const after=await measure(browser,'after',quality);
   assert.equal(before.station,after.station,'mismatched starting stations');
   result.presets[quality]={before,after,fpsChangePercent:(after.fps/before.fps-1)*100};
   console.log(quality,JSON.stringify(result.presets[quality]));
   fs.writeFileSync('benchmark-results.json',JSON.stringify(result,null,2));
  }
  console.log(JSON.stringify(result,null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
}
