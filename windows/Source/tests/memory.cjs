// Linux, Playwright. Run from a directory that contains v03/ui and v04/ui.
// node v04/tests/memory.cjs v03/ui v04/ui 5
// This is a controlled model of releasing controllers, not a Windows/WinForms benchmark.
'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [oldUI,newUI,reps='5']=process.argv.slice(2);
if(!oldUI||!newUI)throw new Error('Specify 0.3/ui and 0.4/ui');
const plan=JSON.parse(fs.readFileSync(path.resolve(__dirname,'release-plan.json'),'utf8'));
assert.deepEqual(plan.map(x=>x.id),[1,2,3,4,5,6,7,8]);
const guard=fs.readFileSync(path.resolve(newUI,'../Resources.cs'),'utf8').match(/string MayRelease=@"([\s\S]+?)";/)[1].replaceAll('""','"');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function snapshot(pid){
 const ids=new Set([pid]),pairs=[];
 for(const file of fs.readdirSync('/proc').filter(x=>/^\d+$/.test(x))){
  try{pairs.push([Number(file),Number(fs.readFileSync(`/proc/${file}/status`,'utf8').match(/^PPid:\s+(\d+)/m)[1])])}catch{}
 }
 let n;do{n=ids.size;for(const [id,parent] of pairs)if(ids.has(parent))ids.add(id)}while(ids.size>n);
 let kib=0;
 for(const id of ids){
  const data=fs.readFileSync(`/proc/${id}/smaps_rollup`,'utf8');
  kib+=Number(data.match(/^Pss:\s+(\d+)/m)[1]);
 }
  assert.ok(ids.size>=4);return {pssMiB:+(kib/1024).toFixed(2),processes:ids.size};
}
const median=arr=>[...arr].sort((a,b)=>a-b)[Math.floor(arr.length/2)];
async function sample(pid){
 await wait(1500);
 const set=[];
 for(let i=0;i<3;i++){set.push(snapshot(pid));await wait(200)}
 return [median(set.map(x=>x.pssMiB)),median(set.map(x=>x.processes))];
}
function news(i){
 return `<!doctype html><meta charset=utf-8><title>Лента ${i}</title>
 <style>body{font:16px sans-serif;max-width:980px;margin:auto}main{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}article{border:1px solid #bac7cd;padding:16px;border-radius:9px}figure{height:104px;margin:0;background:linear-gradient(115deg,#397874,#d8b982)}h2{font-size:20px}</style>
 <h1>Региональные новости • ${i}</h1><main>${Array.from({length:400},(_,n)=>`<article><figure></figure><h2>Статья ${n+1} • Новости города ${i}</h2>
 <time>14:00</time><p>Обзор событий района, план выставок и изменения в расписании транспорта на выходных.</p><a href="/article/${n}">Подробнее</a></article>`).join('')}</main>`;
}
async function run(dir,discard,trial){
 const server=await chromium.launchServer({executablePath:process.env.CHROMIUM||undefined});
 try{
  const browser=await chromium.connect(server.wsEndpoint()),pid=server.process().pid;
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  await context.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.hostname==='badger-ui.invalid')return r.fulfill({path:path.resolve(dir,u.pathname.slice(1))});
   if(/^news\d+\.test$/.test(u.hostname))return r.fulfill({contentType:'text/html; charset=utf-8',body:news(u.hostname.match(/\d+/)[0])});
   return r.abort();
  });
  const ui=await context.newPage(),errors=[];ui.on('pageerror',e=>errors.push(String(e)));
  await ui.addInitScript(()=>{window.chrome=window.chrome||{};window.posts=[];window.chrome.webview={postMessage:m=>{posts.push(m);if(m.cmd==='ready')queueMicrotask(()=>deliver({type:'presented'}))},addEventListener:(_,f)=>window.deliver=data=>f({data})}});
  await ui.goto('https://badger-ui.invalid/index.html');
  await ui.waitForFunction(()=>document.fonts.status==='loaded'&&document.querySelector('#wall .art')?.naturalWidth>0);
  const home=await sample(pid),pages=[];
  for(let i=1;i<=12;i++){
   const url=`https://news${i}.test/`,p=await context.newPage();pages.push(p);
   await ui.evaluate(({i,url})=>i===1?navigate(url):fresh(url),{i,url});
   await p.goto(url);await p.evaluate(()=>document.body.offsetHeight);
   assert.ok(await p.evaluate(guard));
   if(i<12){
    const session=await context.newCDPSession(p);
    await session.send('Page.setWebLifecycleState',{state:'frozen'});
   }
   await ui.evaluate(({i,url})=>deliver({type:'state',id:i,title:'Лента '+i,url,sleep:i<12,busy:false}),{i,url});
  }
  const loaded=await sample(pid);
  if(discard)for(const m of plan){
   const target=pages[m.id-1];assert.equal(target.url(),m.url);
   await target.close();await ui.evaluate(m=>deliver(m),m);
  }
  const final=await sample(pid);
  const status=await ui.evaluate(()=>[document.querySelectorAll('.tab').length,tabs.filter(t=>t.live).length]);
  assert.deepEqual(status,[12,discard?4:12]);assert.equal(context.pages().length,discard?5:13);
  if(discard){
   await ui.locator('[data-tab="1"]').click();
   assert.equal(await ui.evaluate(()=>posts.filter(m=>m.cmd==='navigate').at(-1).url),'https://news1.test/');
  }
  assert.deepEqual(errors,[]);
  const row={trial,v:discard?'0.4':'0.3',chromium:browser.version(),home,loaded,final,status};
  console.log(JSON.stringify(row));return row;
 }finally{await server.close()}
}
(async()=>{
 const rows=[];
 for(let trial=1;trial<=Number(reps);trial++){
  for(const discard of trial%2?[false,true]:[true,false])rows.push(await run(discard?newUI:oldUI,discard,trial));
 }
 for(const v of ['0.3','0.4']){
  const group=rows.filter(r=>r.v===v);
  console.log('Median',v,...['home','loaded','final'].map(k=>median(group.map(r=>r[k][0]))));
 }
})().catch(e=>{console.error(e);process.exitCode=1});

