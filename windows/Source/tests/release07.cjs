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
 await p.addInitScript(()=>{window.chrome=window.chrome||{};window.posts=[];window.chrome.webview={postMessage:m=>posts.push(m),addEventListener:(_,f)=>window.deliver=data=>f({data})}});
 const loc=q=>p.locator(q).first(),click=q=>loc(q).click(),go=k=>click(`[data-go="${k}"]`),ev=x=>p.evaluate(x),message=m=>p.evaluate(m=>deliver(m),m);
 const shot=async name=>{await p.waitForTimeout(270);await p.screenshot({path:png+'/'+name+'.png'})};
 const done=()=>p.waitForFunction(()=>!document.querySelector('dialog').open);
 p.setDefaultTimeout(6000);
 const section=k=>click(`[data-section="${k}"]`),pick=(k,v)=>click(`[data-pick="${k}"][data-value="${v}"]`),
 set=(k,v)=>loc(`[data-set="${k}"]`).selectOption(String(v)),close=async()=>{await go('closePanel');await p.waitForFunction(()=>$('#panel').hidden)},
 settle=()=>p.waitForFunction(()=>!slides.size&&!rimFrame&&!layoutRaf);
 const commit=async()=>{await click('#form .primary');await done()},right=q=>loc(q).click({button:'right'});
 // Hold the last deferred script. The only pixels that should be visible belong to the poster.
 const url='https://badger-ui.invalid/index.html';
 let resume;const hold=new Promise(ok=>resume=ok);
 await p.route('**/browser.js',async r=>{await hold;await r.fallback()},{times:1});
 await p.addInitScript(()=>{
  if(!localStorage.getItem('bb.prefs'))localStorage.setItem('bb.prefs',JSON.stringify({version:6,welcome:true,welcomeLength:1800,game:true}));
 });
 const navigating=p.goto(url);
 await p.waitForSelector('#welcome img',{state:'visible'});
 assert.equal(await loc('#top').isVisible(),false);
 assert.equal(await loc('#space').isVisible(),false);
 await shot('preload07');resume();await navigating;
 assert.ok(await ev(()=>prefs.welcomeLength===900&&document.body.classList.contains('booting')&&posts.findIndex(m=>m.cmd==='intro')<posts.findIndex(m=>m.cmd==='ready')));
 assert.equal(await loc('#space').isVisible(),false);
 await p.waitForTimeout(1050);assert.ok(await ev(()=>!welcomeTimer&&!$('#welcome').hidden));await message({type:'presented'});
 await shot('launch07');
 await p.waitForFunction(()=>$('#welcome').hidden);
 assert.equal(await loc('#space').isVisible(),true);
 assert.equal(await loc('.logo b').textContent(),'BB');
 assert.equal(await loc('.maskMark').evaluate(e=>e.naturalWidth),176);
 await ev(()=>{prefs.welcome=false;storePrefs()});
 await shot('home07');
 console.log('Slow JS, opaque first frame, startup, brand and one-time reveal OK');
 await click('#customize');await section('rim');await click('[data-edge=flash]');await settle();
 assert.equal(await ev(()=>prefs.rim),'flow');
 assert.equal(await p.locator('.travel').count(),3);
 await message({type:'activity',enabled:false});await settle();assert.equal(await p.locator('.travel').count(),0);
 await message({type:'activity',enabled:true});await settle();assert.equal(await p.locator('.travel').count(),3);
 await pick('rimTime',2);await settle();
 assert.equal(await ev(()=>$('#search .travel').getAnimations()[0].effect.getTiming().duration),2000);
 await ev(()=>{window.beforeOff=all('.travel').flatMap(el=>el.getAnimations())});
 await click('[data-edge=off]');await settle();
 assert.ok(await ev(()=>beforeOff.length>=3&&beforeOff.every(a=>a.playState==='idle')));
 assert.equal(await p.locator('.edgePaint,.travel').count(),0);
 await click('[data-edge=flash]');await section('forms');
 for(const k of ['wing','hex','dart','pass','relay','armor']){
  await pick('tabShape',k);await pick('buttonShape',k);await settle();
  assert.ok(await ev(()=>['#tabs .current','#search'].every(q=>{
   const el=$(q);return getComputedStyle(el.querySelector('.rimLane')).clipPath.startsWith('path(')&&el.querySelector('.edgePaint>path').getTotalLength()>64;
  })));
 }
 await pick('tabShape','hex');await pick('buttonShape','relay');await close();await shot('outline07');
 console.log('Contour preset, zero width, live speed, custom polygon outlines OK');
 await click('#clock');
 await pick('clockTint','ice');await set('clockMotion','flip');
 await shot('ink07');
 assert.ok(await ev(()=>{updateTime(new Date(Date.now()+60000));return $('#time .pair:nth-child(3)').getAnimations().length===1}));
 await set('clockMotion','none');
 assert.ok(await ev(()=>{updateTime(new Date(Date.now()+120000));return $('#time .pair:nth-child(3)').getAnimations().length===0}));
 await set('clockMotion','pulse');await pick('module','focus');await set('focusMinutes',5);
 assert.equal(await loc('#altDigits').textContent(),'05:00');
 await go('timerRun');await p.waitForFunction(()=>$('#altDigits').textContent==='04:59');
 await go('timerRun');await shot('focus07');
 assert.equal(await ev(()=>sessions.focus.since),0);
 await go('timerReset');assert.equal(await loc('#altDigits').textContent(),'05:00');
 await go('timerRun');await ev(()=>{sessions.focus.since-=300001;showTime()});
 assert.equal(await loc('#altName').textContent(),'Готово');
 await pick('module','watch');await close();
 await go('timerRun');await ev(()=>fresh('https://example.org/'));
 assert.ok(await ev(()=>!$('#home').offsetWidth));
 await p.waitForTimeout(1250);await go('new');
 assert.ok(await ev(()=>+$('#altDigits').textContent.split(':').at(-1)>0));
 await go('timerRun');await go('editTime');await pick('module','day');
 assert.equal(await loc('#timerRun').isVisible(),false);
 assert.match(await loc('#altDigits').textContent(),/^\d+ %$/);
 await close();await p.reload();await settle();
 assert.deepEqual(await ev(()=>[prefs.module,prefs.focusMinutes,prefs.clockTint,prefs.clockMotion,prefs.buttonShape,prefs.tabShape]),['day',5,'ice','pulse','relay','hex']);
 console.log('Clock motion and palette, countdown, stopwatch, background tab, progress and persistence OK');
 await go('makeFolder');await loc('#folderName').fill('Студия');
 const chooseArt=async()=>{await loc('#folderFile').setInputFiles(path.join(gui,'mark.png'));await p.waitForSelector('#artBox>img')};
 await chooseArt();await shot('folder07');await commit();
 const first='[data-link="0"] .link',pic='.folderArt.loaded img';
 await loc(pic).waitFor();const id=await ev(()=>links[0].cover);
 await p.reload();await loc(pic).waitFor();await shot('cover07');
 await right(first);await click('#autoFolderArt');await go('cancel');await done();
 assert.equal(await ev(()=>links[0].cover),id);
 await right(first);await chooseArt();await commit();
 await p.waitForFunction(async id=>!await imageRecord(id),id);
 const id2=await ev(()=>links[0].cover);assert.notEqual(id,id2);
 await right(first);await click('#autoFolderArt');await commit();
 assert.equal(await p.locator('.folderArt').count(),0);
 await p.waitForFunction(async id=>!await imageRecord(id),id2);
 await right(first);await chooseArt();await commit();
 const id3=await ev(()=>links[0].cover);
 await right(first);await click('#unpack');await done();
 await p.waitForFunction(async id=>!await imageRecord(id),id3);
 console.log('Folder preview, persistence, cancel, replace, removal and storage cleanup OK');
 await ev(()=>{fresh('https://example.org/path');fresh('https://example.com/')});
 await message({type:'state',url:'https://example.org/path',title:'Пример <b>сайта</b>',busy:false,id:2});
 const tab='[data-tab="2"]',cmd=k=>click(`[data-tabcmd="${k}"]`);
 await loc(tab).hover();await loc('#tabHint').waitFor();await shot('tip07');
 assert.equal(await loc('#tabHint b').textContent(),'Пример <b>сайта</b>');
 assert.equal(await p.locator('#tabHint b b').count(),0);
 await right(tab);await shot('context07');assert.equal(await ev(()=>current.id),3);
 assert.ok(await ev(()=>posts.at(-1).cmd==='tabMenu'&&posts.at(-1).height>100&&$('#tabHint').hidden));
 await cmd('copy');assert.ok(await ev(()=>posts.at(-1).cmd==='copyUrl'&&posts.at(-1).id===2&&posts.at(-1).url==='https://example.org/path'));
 await right(tab);await cmd('bookmark');
 assert.ok(await ev(()=>bookIndex.has(tabs[1].url)&&!bookIndex.has(current.url)));
 await right(tab);await cmd('mute');assert.ok(await ev(()=>posts.at(-1).cmd==='mute'&&posts.at(-1).id===2));
 await right(tab);await cmd('rail');assert.equal(await loc('#railUrl').inputValue(),'https://example.org/path');await go('cancel');await done();
 await right(tab);await cmd('pin');assert.equal(await loc('#linkUrl').inputValue(),'https://example.org/path');await go('cancel');await done();
 await loc(tab).focus();await p.keyboard.press('Shift+F10');await loc('#tabMenu').waitFor();
 await p.keyboard.press('Escape');assert.equal(await loc('#tabMenu').isVisible(),false);
 await right(tab);await message({type:'lostFocus'});assert.equal(await loc('#tabMenu').isVisible(),false);
 await right(tab);await cmd('duplicate');assert.ok(await ev(()=>current.url===tabs[1].url&&tabs.length===4));
 await right(tab);await cmd('close');assert.ok(await ev(()=>current.id===4&&!find(2)));
 await right('[data-tab="1"]');await cmd('undo');assert.ok(await ev(()=>current.url==='https://example.org/path'&&tabs.length===4));
 assert.deepEqual(problems,[]);
 console.log('Hover and contextual actions on background tabs, dismissal, safe labels and keyboard OK');
 // Confirm the restore sequence hides the native page until the greeting ends.
 await ev(()=>{prefs.restore=true;prefs.welcome=true;storePrefs();remember()});
 await p.reload();
 assert.ok(await ev(()=>current?.url&&posts[0]&&posts.findIndex(m=>m.cmd==='intro'&&m.enabled)<posts.findIndex(m=>m.cmd==='navigate')&&$('#space').inert));
 await message({type:'presented'});await p.keyboard.press('Escape');
 assert.ok(await ev(()=>!$('#space').inert&&!posts.filter(m=>m.cmd==='intro').at(-1).enabled));
 await go('new');
 await ev(()=>{prefs.module='watch';prefs.clockSize=120;apply();sessions.watch.elapsed=7204000;showTime()});
 for(const size of [[850,520],[1024,640],[1280,720],[1920,1080]]){
  await p.setViewportSize({width:size[0],height:size[1]});await settle();
  assert.ok(await ev(()=>{const r=$('#altWidget').getBoundingClientRect(),q=$('#search').getBoundingClientRect();return (r.right<=q.left||r.bottom<=q.top)&&$('#altDigits').scrollWidth<=$('#altDigits').clientWidth+1}));
 }
 assert.deepEqual(problems,[]);
 const solo=await browser.newPage({viewport:{width:1100,height:660}});
 solo.on('pageerror',e=>problems.push(String(e)));
 await solo.goto(pathToFileURL(start).href);await solo.keyboard.press('Escape');
 await solo.locator('#clock').click();await solo.locator('[data-pick=module][data-value=focus]').click();
 await solo.locator('[data-go=closePanel]').first().click();await solo.locator('#timerRun').click();
 await solo.waitForFunction(()=>sessions.focus.since>0);
 await solo.locator('[data-go=makeFolder]').first().click();await solo.locator('#folderName').fill('Ссылки');
 await solo.locator('#folderFile').setInputFiles(path.join(gui,'mark.png'));await solo.locator('#artBox>img').waitFor();
 await solo.locator('#form .primary').click();await solo.locator('.folderArt.loaded').waitFor();
 await solo.reload();await solo.keyboard.press('Escape');await solo.locator('.folderArt.loaded img').waitFor();
 assert.equal(await solo.evaluate(()=>prefs.module),'focus');
 assert.deepEqual(problems,[]);
 console.log('Restored native page order, 120% widget width and standalone timer and cover OK');
 

 }finally{await browser.close()}
})();
