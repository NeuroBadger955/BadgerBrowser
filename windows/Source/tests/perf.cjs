// Run the same synthetic messages in isolated Chromium pages. No live sites or native networking.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const dirs=process.argv.slice(2);if(!dirs.length)dirs.push("ui");
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('pkg/chromium')?path.resolve('pkg/chromium'):undefined)});
try{
 const reps=7;
 const data={};for(const dir of dirs)data[dir]=[];
 for(let pass=0;pass<=reps;pass++){
  for(const dir of (pass%2?[...dirs].reverse():dirs)){
   const gui=path.resolve(dir);
   const p=await browser.newPage({viewport:{width:1440,height:900}});
   p.on('pageerror',console.log);
   await p.route('https://badger-ui.invalid/**',r=>r.fulfill({path:path.resolve(gui,new URL(r.request().url()).pathname.slice(1))}));
   await p.addInitScript(()=>{window.chrome=window.chrome||{};window.chrome.webview={addEventListener(_,f){window.deliver=data=>f({data})},postMessage(m){if(m.cmd==='ready')queueMicrotask(()=>deliver({type:'presented'}));window.bridgeCount=(window.bridgeCount||0)+1}}});
   await p.goto('https://badger-ui.invalid/index.html');
   await p.waitForFunction(()=>window.deliver&&document.querySelector('.tab'));
   const result=await p.evaluate(async()=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const key=k=>deliver({type:'key',key:k});
    const state=(id,n=0)=>deliver({type:'state',id,title:'Sample '+id+' – '+n,url:'https://example.org/'+id,zoom:100,back:true});
    for(let i=0;i<39;i++)key('new');
    for(let id=1;id<=40;id++)state(id);
    await wait(480);await frame();
    let mutations=0;
    const obs=new MutationObserver(l=>mutations+=l.length);
    obs.observe(document.querySelector('#top'),{childList:true,attributes:true,subtree:true,characterData:true});
    let start=performance.now();
    const force=()=>document.querySelector('#tabs').getBoundingClientRect().width;
    for(let j=1;j<=160;j++)state((j%39)+1,j);
    // Include deferred painting work, the wait for one animation frame and a layout read.
    await frame();force();const burst=performance.now()-start;
    await frame();
    if(document.querySelector('[data-tab="5"]').getAttribute('aria-label')!=='Sample 5 – 160')throw Error('Stale title');
    let changes=mutations;obs.disconnect();window.bridgeCount=0;start=performance.now();
    for(let i=0;i<40;i++){key('prev');force()}
    await frame();force();const switches=performance.now()-start;
    await frame();
    const ipc=window.bridgeCount;
    document.querySelector('[data-go=history]').click();
    for(let i=0;i<400;i++)visits.push({url:'https://example.org/long/'+i,time:Date.now(),title:'Тест '+i});
    // Isolate list construction from the drawer transition and deferred font jobs.
    await wait(360);await document.fonts.ready;await frame();start=performance.now();
    fillList();document.querySelector('#results').getBoundingClientRect();const history=performance.now()-start;
    const rows=document.querySelectorAll('#results .item').length;
    return {burst,changes,switches,ipc,history,rows};
   });
   await p.close();
   if(pass>0)data[dir].push(result);
  }
 }
 for(const dir of dirs){const a=data[dir];const med=Object.fromEntries(Object.keys(a[0]).map(k=>[k,Number(a.map(d=>d[k]).sort((x,y)=>x-y)[Math.floor(reps/2)].toFixed(2))]));console.log(JSON.stringify({dir,engine:browser.version(),med,samples:a}))}
}finally{await browser.close()}
})();
