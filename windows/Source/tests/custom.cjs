// BadgerBrowser 0.7. Offline shell with a message harness. No site or profile data is used.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const gui=path.resolve(process.env.GUI||'ui');
const start=path.resolve(process.env.START||'BadgerStart-0.7.html');
const png=process.env.QA_DIR||'qa-output';fs.mkdirSync(png,{recursive:true});
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
 try{
 const p=await browser.newPage({viewport:{width:1440,height:900}}),problems=[];
 p.setDefaultTimeout(4000);
 p.on('pageerror',e=>{console.error('JS',e);problems.push(String(e))});
 p.on('console',m=>{if(m.type()==='error'){problems.push(m.text());console.error(m.text())}});
 await p.route('**/*',r=>{
  const url=new URL(r.request().url());
  if(url.origin==='https://badger-ui.invalid')return r.fulfill({path:path.join(gui,url.pathname.slice(1)),headers:{'Content-Security-Policy':csp}});
  problems.push(url.href);return r.abort();
 });
 await p.addInitScript(()=>{window.chrome=window.chrome||{};window.posts=[];window.chrome.webview={postMessage:m=>{posts.push(m);if(m.cmd==='ready')queueMicrotask(()=>deliver({type:'presented'}))},addEventListener:(_,f)=>window.deliver=data=>f({data})}});
 const loc=q=>p.locator(q).first(),click=q=>loc(q).click(),go=k=>click(`[data-go="${k}"]`),ev=x=>p.evaluate(x),message=m=>p.evaluate(m=>deliver(m),m);
 const shot=async name=>{await p.waitForTimeout(270);await p.screenshot({path:png+'/'+name+'.png'})};
 const done=()=>p.waitForFunction(()=>!document.querySelector('dialog').open);
 await p.goto('https://badger-ui.invalid/index.html');
 await p.waitForFunction(()=>document.fonts.status==='loaded'&&document.querySelector('#wall .art')?.complete);
 assert.equal(await p.locator('#scenes').count(),0);
 assert.equal(await p.locator('[data-link]').count(),8);
 const dims=await loc('.tile').boundingBox();
 assert.ok(Math.abs(dims.width/dims.height-1.5)<.01);
 assert.equal(await ev(()=>new Set(all('.short').map(e=>e.offsetTop)).size),1);
 for(const cmd of ['min','max','back','forward','quit']){
  if(['back','forward'].includes(cmd))continue;
  await go(cmd);assert.equal(await ev(()=>posts.at(-1).cmd),cmd);
 }
 await message({type:'resize',max:true});assert.equal(await loc('#max').getAttribute('data-symbol'),'restore');
 await go('rail');await loc('#rail').waitFor({state:'hidden'});assert.ok(await loc('#rail').isHidden());await go('rail');assert.ok(await loc('#rail').isVisible());
 await go('menu');await shot('menu');
 assert.equal(await p.locator('.menuTiles button').count(),3);
 await click('.menuTiles [data-go=history]');
 await ev(()=>{for(let i=0;i<7;i++)visits.push({title:['YouTube','Черновики','ВКонтакте','Twitch','Музыка','Почта','Google'][i],url:starter[i].url,time:Date.now()-Math.floor(i/3)*86400000});fillList()});
 await shot('history');assert.equal(await p.locator('.dateHeader').count(),3);
 await click('[data-scope=day]');assert.equal(await p.locator('#results .item').count(),3);
 await click('[data-scope=week]');assert.equal(await p.locator('#results .item').count(),7);
 await click('.nav [data-go=downloads]');
 await message({type:'download',title:'Иллюстрация.webp',job:1,bytes:540234,total:540234,state:'Completed'});
 await message({type:'download',title:'Саундтрек.flac',job:2,bytes:12300000,total:24000000,state:'Interrupted',resume:true});
 await message({type:'download',title:'Материалы проекта.zip',job:3,bytes:24000,total:50000000,state:'InProgress'});
 await ev(()=>window.keepNode=document.querySelector('[data-file="3"]'));
 await message({type:'download',title:'Материалы проекта.zip',job:3,bytes:35000000,total:50000000,state:'InProgress'});
 assert.ok(await ev(()=>keepNode===document.querySelector('[data-file="3"]')));
 assert.equal(await ev(()=>keepNode.querySelector('progress').value),35000000);
 await shot('downloads');
 for(const key of ['resume','pause','cancel']){await click(`[data-transfer="${key}"]`);assert.equal(await ev(()=>posts.at(-1).text),key)}
 await click('[data-scope=active]');assert.equal(await p.locator('.downloadCard').count(),2);
 await click('[data-scope=done]');assert.equal(await p.locator('.downloadCard').count(),1);
 await go('closePanel');await p.waitForFunction(()=>document.querySelector('#panel').hidden);
 console.log('Window, sidebar, menus, history and download bindings OK');
 const tile=n=>loc(`[data-link="${n}"]`);
 await tile(0).dragTo(tile(1));assert.equal(await ev(()=>links[0].items?.length),2);
 await tile(0).click({button:'right'});
 await loc('#folderName').fill('Вечер');await click('#form .primary');await done();
 await tile(1).dragTo(tile(0));assert.equal(await ev(()=>links[0].items?.length),3);
 await shot('home-folder');await tile(0).click();assert.equal(await p.locator('[data-link]').count(),3);
 await tile(1).hover();await click('[data-lift="1"]');assert.equal(await p.locator('[data-link]').count(),2);
 await go('upFolder');
 await tile(2).dragTo(tile(1),{targetPosition:{x:6,y:32}});
 assert.equal(await ev(()=>links[1].title),'Музыка');
 await tile(1).click({button:'right'});await click('[data-cover=photo]');
 await loc('#coverFile').setInputFiles(path.join(gui,'glacier.webp'));
 await p.waitForSelector('#coverView .loaded img');await shot('edit-link');
 await click('#commitLink');await done();
 await p.waitForSelector('[data-link="1"] img');
 await p.reload();await p.waitForSelector('[data-link="1"] img');
 assert.equal(await ev(()=>links[0].title),'Вечер');
 await tile(0).click();await shot('inside');
 await go('editFolder');await click('#unpack');await done();
 assert.equal(await ev(()=>links.length),8);
 console.log('Pointer drag, folders, names, ordering, offline cover and reload OK');
 await tile(2).click({button:'right'});await click('[data-cover=page]');await click('#commitLink');await done();
 const request=await ev(()=>posts.filter(x=>x.cmd==='navigate').at(-1));
 assert.equal(request.url,'https://music.yandex.ru/');
 await message({type:'state',id:request.id,title:'Музыка',url:request.url,busy:false});
 await go('capture');const capture=await ev(()=>posts.filter(x=>x.cmd==='capture').at(-1));
 assert.equal(capture.url,request.url);assert.equal(capture.id,request.id);
 const data='data:image/webp;base64,'+fs.readFileSync(path.join(gui,'grove.webp')).toString('base64');
 await message({...capture,type:'snapshot',job:-1,image:data});assert.ok(await loc('#dialog').isHidden());
 await message({...capture,type:'snapshot',image:data});
 await p.waitForSelector('#coverView .loaded img');await click('#commitLink');await done();
 await go('new');await p.waitForSelector('[data-link="2"] img');assert.equal(await ev(()=>links[2].kind),'page');
 await p.reload();await p.waitForSelector('[data-link="2"] img');
 await shot('cover');
 await tile(2).click({button:'right'});await click('[data-cover=logo]');const key=await ev(()=>links[2].cover);await click('#commitLink');await done();
 assert.equal(await ev(()=>links[2].kind),'logo');assert.equal(await p.evaluate(key=>imageRecord(key),key),'');
 console.log('Snapshot command, request validation, preview and old cover cleanup OK');
 await loc('#address').fill('example.test');await loc('#address').press('Enter');
 const site=await ev(()=>posts.filter(x=>x.cmd==='navigate').at(-1));
 await message({type:'state',id:site.id,url:site.url,title:'Новый сайт',busy:false,back:true,forward:true});
 await go('back');await go('forward');await go('refresh');
 const commands=await ev(()=>posts.map(x=>x.cmd));
 assert.ok(['back','forward','reload'].every(x=>commands.includes(x)));
 const icon=await ev(()=>{const c=document.createElement('canvas');c.width=c.height=16;c.getContext('2d').fillRect(1,1,14,14);return c.toDataURL('image/png')});
 await message({type:'favicon',id:site.id,icon});
 await go('pin');assert.equal(await loc('#linkTitle').inputValue(),'Новый сайт');await click('#commitLink');await done();
 await p.waitForFunction(()=>links.at(-1).icon);await go('new');
 await p.waitForSelector('[data-link="8"] .artSlot.loaded img');
 await p.reload();await p.waitForSelector('[data-link="8"] .artSlot.loaded img');
 console.log('Pin from a site, custom favicon, forward, back and reload OK');
 
 await ev(()=>{localStorage.removeItem('bb.deck4');localStorage.removeItem('bb.deck');save('links',starter.slice(0,6));save('prefs',{version:2,wall:5,a:'#77e6ff',b:'#428aff'});save('marks',[{title:'Старая закладка',url:'https://example.net/'}]);save('memo','Проверка 0.2')});
 await p.reload();
 assert.equal(await ev(()=>links.length),6);assert.equal(await ev(()=>marks[0].title),'Старая закладка');assert.equal(await ev(()=>load('memo','')),'Проверка 0.2');
 assert.equal(await ev(()=>prefs.a),'#a6deff');
 assert.equal(await ev(()=>prefs.wall),5);
 await ev(()=>mutateDeck(()=>{for(let i=6;i<59;i++)links.push({id:uid(),title:'Сайт '+(1+i),url:'https://example.com/'+i,kind:'logo'})}));
 await go('addLink');await loc('#linkUrl').fill('example.ru');await click('#commitLink');await done();
 assert.equal(await ev(()=>flatLinks().length),60);assert.ok(await loc('[data-go=addLink]').isDisabled());
 await p.reload();assert.equal(await p.locator('[data-link]').count(),60);
 await go('expandDeck');await tile(59).scrollIntoViewIfNeeded();await tile(59).click({button:'right'});await click('#removeLink');await done();assert.equal(await ev(()=>flatLinks().length),59);
 await p.reload();assert.ok(await loc('[data-go=addLink]').isEnabled());
 await shot('many');
 console.log('Migration, maximum of 60 including persisted items, scrolling and removal OK');
 await ev(()=>{localStorage.clear()});await p.reload();
 await go('clock');for(const k of ['score','blade','air','dial']){
  await click(`.clockChoice[data-widget="${k}"]`);
  assert.equal(await ev(()=>document.body.dataset.widget),k);
  await shot(k);
 }
 await click('[data-set=seconds]');await click('[data-section=calendar]');await loc('[data-set=dateStyle]').selectOption('numeric');await click('[data-set=clockGlass]');await go('closePanel');
 await p.waitForFunction(()=>document.querySelector('#panel').hidden);
 await p.reload();assert.ok(await ev(()=>prefs.clockGlass&&prefs.widget==='dial'&&prefs.dateStyle==='numeric'&&prefs.seconds));
 await click('#modeQuick');await shot('classic-dial');
 for(const mode of ['soft','game']){
  await ev(()=>{prefs.motion=false;apply()});
  await p.evaluate(mode=>chooseMode(mode==='game'),mode);
  assert.ok(await ev(()=>getComputedStyle($('.dayLine i')).backgroundImage.includes('gradient')));
  const defects=[];
  for(const [width,height] of [[1920,1080],[1440,900],[1192,681],[1024,640],[860,540],[812,540],[708,513],[560,443]]){
   await p.setViewportSize({width,height});
   const found=await ev(()=>{
    const issues=[];
    for(const drawer of [false,true]){
     openPanel(drawer?'themes':'');
     if(drawer&&innerWidth<=720)continue;
     for(const widget of ['air','dial','score','blade','pulse','led','split','ruler','mk','sao'])for(const face of ['tech','soft'])for(const seconds of [false,true]){
      Object.assign(prefs,{seconds,widget,face,clockSize:120,dateStyle:'full',clockCenter:false});apply();
      $('#date').textContent='Воскресенье, 28 сентября';
      const rect=q=>$(q).getBoundingClientRect();
      const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      const a=rect('#time'),d=rect('.dayLine'),s=rect('#search'),c=rect('#stage');
      if(overlap(a,s)||overlap(d,s)||a.left<c.left-1||a.right>c.right+1||rect('#deckTools').top<s.bottom-1||rect('#deckTools').top<d.bottom-1||rect('#links').height<22||rect('#deckTools').right>c.right||$('#top').scrollWidth>innerWidth+1)
       issues.push({width:innerWidth,drawer,widget,face,seconds,bounds:[a.x,a.right,d.right,s.x,s.bottom,rect('#deckTools').y,rect('#links').height].map(Math.round)});
     }
    }
    return issues;
   });defects.push(...found);
  }
  if(defects.length)console.log('Layout',mode,defects.length,defects.slice(0,5));
  assert.equal(defects.length,0);
 }
 console.log('Clock presets and desktop sizes OK');
 assert.deepEqual(problems,[]);
 const solo=await browser.newPage({viewport:{width:1100,height:700}});
 solo.setDefaultTimeout(3600);
 await solo.goto(pathToFileURL(start).href);
 await solo.locator('[data-link="0"]').click({button:'right'});
 await solo.locator('[data-cover=photo]').click();await solo.locator('#coverFile').setInputFiles(path.join(gui,'north.webp'));
 await solo.waitForSelector('#coverView img');await solo.locator('#commitLink').click();
 await solo.waitForSelector('[data-link="0"] img');await solo.reload();await solo.waitForSelector('[data-link="0"] img');
 console.log('Standalone cover storage OK');
 }finally{await browser.close()}
})();

