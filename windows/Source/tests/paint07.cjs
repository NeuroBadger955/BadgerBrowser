// Run from Source: node tests/paint07.cjs /path/to/0.6/Source/ui ui
// No sites, no user data. CDP metrics are renderer main thread work, not process CPU.
const {chromium}=require('playwright'),path=require('path');
const prefs={version:6,welcome:false,motion:true,eco:false,game:true,rim:'flow',rimExtra:true,halos:100};
const inputs=process.argv.slice(2);if(!inputs.length)inputs.push('ui');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
 const test=async gui=>{
  const page=await b.newPage({viewport:{width:1366,height:768}});
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   return u.origin==='https://badger-ui.invalid'?r.fulfill({path:path.resolve(gui,u.pathname.slice(1))}):r.abort();
  });
  await page.addInitScript(x=>{
   window.chrome=window.chrome||{};window.chrome.webview={postMessage(m){if(m.cmd==='ready')queueMicrotask(()=>deliver({type:'presented'}))},addEventListener(_,f){window.deliver=data=>f({data})}};
   localStorage.setItem('bb.prefs',JSON.stringify(x));
  },prefs);
  await page.goto("https://badger-ui.invalid/index.html");
  await page.waitForSelector('#search .travel',{state:'attached'});
  const c=await page.context().newCDPSession(page);
  await c.send('Performance.enable');
  const stats=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  const trace=async ms=>{
   await c.send('Tracing.start',{categories:'devtools.timeline',transferMode:'ReportEvents'});
   const events=[];const log=e=>events.push(...e.value);c.on('Tracing.dataCollected',log);
   const before=await stats();
   await page.waitForTimeout(ms);
   const after=await stats(),diff=k=>after[k]-before[k];
   const end=new Promise(ok=>c.once('Tracing.tracingComplete',ok));
   await c.send('Tracing.end');await end;c.off('Tracing.dataCollected',log);
   return {elapsedMs:Math.round(diff('Timestamp')*1000),taskMs:+(diff('TaskDuration')*1000).toFixed(2),recalc:diff('RecalcStyleCount'),layout:diff('LayoutCount'),paint:events.filter(e=>e.name==='Paint'&&e.ph==='X').length};
  };
  await page.waitForTimeout(700);
  const flow=await trace(2000);
  // Separate stress sample with no tracing. These are rAF callbacks, never display FPS.
  await c.send('Emulation.setCPUThrottlingRate',{rate:4});
  const slow=await page.evaluate(()=>new Promise(resolve=>{
   const frames=[];let start,last;
   const step=t=>{
    if(last!==undefined)frames.push(t-last);else start=t;
    last=t;
    if(t-start>=2000){
     frames.sort((x,y)=>x-y);
     resolve({throttle:4,hz:+(1000*frames.length/(t-start)).toFixed(1),p95ms:+frames[Math.floor((frames.length-1)*.95)].toFixed(1),maxMs:+frames.at(-1).toFixed(1),over50:frames.filter(v=>v>50).length});
    }else requestAnimationFrame(step);
   };
   requestAnimationFrame(step);
  }));
  await c.send('Emulation.setCPUThrottlingRate',{rate:1});
  const paths=await page.locator('.edgePaint path').count();
  await page.evaluate(()=>{prefs.rim='gradient';prefs.welcomeLength=1800;apply()});
  await page.waitForTimeout(400);
  await page.evaluate(()=>startWelcome(true));
  const greeting=await trace(1600);
  await page.context().close();
  return {paths,flow,slow,greeting};
 };
 const runs=inputs.map(()=>[]);
 for(let i=0;i<3;i++){
  for(let j=0;j<inputs.length;j++){
   const k=(i+j)%inputs.length;
   runs[k].push(await test(inputs[k]));
  }
 }
 console.log(JSON.stringify({chromium:b.version(),viewport:'1366x768',prefs,inputs,runs},null,2));
 }finally{await b.close()}
})();

