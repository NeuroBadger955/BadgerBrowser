'use strict';
// Local UI integration. The port logs native commands. No site leaves the test process.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const main=path.resolve(__dirname,'../app/src/main');
const assets=path.join(main,'assets/ui');
const policy=fs.readFileSync(path.join(main,'java/ru/badgerbrowser/mobile/MainActivity.java'),'utf8').match(/"Content-Security-Policy","([^"]+)"/)[1];
const dir=process.env.QA_DIR||path.resolve(__dirname,'out');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--disable-dev-shm-usage','--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:375,height:763},hasTouch:true,isMobile:true,deviceScaleFactor:2,locale:'ru-RU',timezoneId:'Europe/Moscow'});
  const errors=[];
  p.setDefaultTimeout(3800);
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
  await p.route('**/*',r=>{
   const u=new URL(r.request().url()),name=u.pathname.slice(1);
   if(u.hostname!=='badger.invalid'||!(/^[a-z0-9_-]+[.][a-z0-9]+$/.test(name))||!fs.existsSync(path.join(assets,name)))return r.abort();
   return r.fulfill({path:path.join(assets,name),headers:{'Content-Security-Policy':policy,'X-Content-Type-Options':'nosniff'}});
  });
  await p.addInitScript(()=>{
   window.sent=[];
   window.addEventListener('DOMContentLoaded',()=>{
    const c=new MessageChannel();
    window.deliver=m=>c.port1.postMessage(JSON.stringify(m));
    c.port1.onmessage=e=>{
      const x=JSON.parse(e.data);window.sent.push(x);
      if(x.cmd==='ready')window.deliver({type:'init',url:'',count:103325});
    };
    window.postMessage('badger-mobile',location.origin,[c.port2]);
   });
  });
  const click=(a,s='')=>p.locator(`${s}[data-act="${a}"]:visible`).first().tap();
  const field=(s,v)=>p.fill(s,v);
  const el=q=>p.locator(q);
  const snap=async name=>{await p.waitForTimeout(300);await p.screenshot({path:path.join(dir,name+'.png')})};
  const go=async()=>{await p.goto('https://badger.invalid/index.html');await p.waitForSelector('#splash',{state:'hidden'});await p.evaluate(()=>document.fonts.ready)};
  const check=async expr=>assert(await p.evaluate(expr),expr);
  const event=async msg=>{await p.evaluate(m=>window.deliver(m),msg);await p.waitForTimeout(55)};
  try{
   await go();
   await snap('main');
   await check('ready&&document.querySelectorAll(".speed").length===8');
   await check(`!addressFor("file:///data/foo")&&!addressFor("javascript:alert(42)")&&!valid('https://user@fake.com')&&!valid('https://badger.invalid/index.html')&&addressFor('пример.рф').startsWith('https://xn--')`);
   await click('menu');await snap('menu');await click('look','#body ');
   await snap('style');
   await el('[data-act=theme][data-id="1"]').tap();
   await el('[data-pref=shape][data-id=angle]').tap();
   await click('clocks','#body ');await el('[data-pref=clock][data-id=sword]').tap();await el('[data-pref=date][data-id=pill]').tap();
   await click('dismiss');await snap('cold');await check(`getComputedStyle($('.go')).backgroundImage.includes('168, 233, 255')`);
   await go();await check('prefs.theme===1&&prefs.shape==="angle"&&prefs.date==="pill"&&prefs.clock==="sword"');
   await click('clocks');await el('[data-pref=clock][data-id=focus]').tap();await click('dismiss');
   await click('run');await check('chrono.focus.at>0');await click('reset');await check('!chrono.focus.at');
   await click('clocks');await el('[data-pref=clock][data-id=air]').tap();await click('dismiss');
   console.log('OK launch, addresses, themes, persisted widgets, timer');
   const a=await el('.speed').nth(0).boundingBox(),b=await el('.speed').nth(1).boundingBox();
   const cdp=await p.context().newCDPSession(p);
   const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:7}]});
   await touch('touchStart',a.x+30,a.y+22);await p.waitForTimeout(450);
   await touch('touchMove',a.x+48,a.y+27);await touch('touchMove',b.x+32,b.y+30);await touch('touchEnd');
   await check("lists.deck.some(v=>v.dir&&children('deck',v.id).length===2)");
   await click('quick');await check('!!folder');
   await click('folder');await field('#label','Новая подпапка');await el('#edit .primary').tap();
   await check(`children('deck',folder).some(v=>v.dir&&v.title==='Новая подпапка')`);
   await click('up');
   await click('linkAdd');await field('#label','Мой сайт');await field('#url','example.org');
   const [fc]=await Promise.all([p.waitForEvent('filechooser'),click('image')]);
   await fc.setFiles(path.join(assets,'mark.png'));await p.waitForSelector('#artPreview img');await el('#edit .primary').tap();
   await p.waitForSelector('.picture img');await go();await p.waitForSelector('.picture img');
   console.log('OK touch drag, nested folder, offline custom cover, IndexedDB restore');
   await click('bookmarks');await click('booksFolder');await field('#label','Книги');await el('#edit .primary').tap();await click('book');
   await click('booksFolder');await field('#label','Романы');await el('#edit .primary').tap();await click('book');
   await click('booksAdd');await field('#label','Тест');await field('#url','https://example.net');await el('#edit .primary').tap();
   await click('editBook');await field('#label','Чтение');await el('#edit .primary').tap();
   await el('[data-pref=bookMode][data-id=large]').tap();
   await check(`$('#results').className==='large'&&lists.books[2].title==='Чтение'&&lists.books[2].parent===lists.books[1].id`);
   await click('dismiss');await click('bookmarks');await field('#filter','чтение');await click('book');
   await p.waitForFunction(()=>sent.some(q=>q.cmd==='show'&&q.url==='https://example.net/'));
   const state={type:'state',url:'https://example.net/',id:1,title:'Новая <img src=test onerror=alert()>',progress:100,loading:false,blocked:3,back:false,forward:false,visit:true};
   await event(state);await check(`visits.length===1&&active.blocked===3&&!!markForUrl(active.url)`);
   await click('shield','#address ');await el('[data-act=toggle][data-id=site]').tap();
   await check(`!isBlocked('https://example.net/')&&isBlocked('https://example.org/')`);
   await click('tabs');await check(`!$('#body img')`);await snap('tabs');await click('new','#body ');
   await click('engines');await el('[data-act=engine][data-id=duck]').tap();
   await field('#query','поиск и тест');await el('#query').press('Enter');
   await p.waitForFunction(()=>sent.some(q=>q.cmd==='show'&&q.url==='https://duckduckgo.com/?q='+encodeURIComponent('поиск и тест')));
   await click('address');await field('#location','https://example.com/a');await el('#location').press('Enter');
   await check(`active.url==='https://example.com/a'`);
   await click('menu');await click('find');await field('#findText','пример');await p.waitForTimeout(200);
   await check(`sent.some(q=>q.cmd==='find'&&q.text==='пример')`);await click('finishFind');
   await click('tabs');await el('[data-act=closeTab][data-id="2"]').tap();await click('undo');await check(`tabs.length===2&&active.url==='https://example.com/a'`);
   await event({type:'fail',id:3,reason:'Сеть недоступна'});await p.waitForSelector('#problem');await click('retry');
   await click('home');await click('history');await click('eraseVisits');await click('confirm');await check('!visits.length');await click('dismiss');
   await click('menu');await click('settings');await el('[data-act=toggle][data-id=eco]').tap();
   await check('prefs.eco');await click('dismiss');await go();await p.waitForFunction(()=>sent.some(q=>q.cmd==='config'&&q.limit===1&&q.except.includes('example.net')));
   console.log('OK bookmarks, links, history, tabs, filter exception, search, restore, errors, memory mode');
   for(const [width,height] of [[320,565],[360,696],[412,820],[744,357],[800,1012]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(70);
    await check(`['#home','#content','#controls','#homeSearch'].every(s=>$(s).scrollWidth<=$(s).clientWidth+1)`);
    await click('menu');await check(`$('#body').scrollWidth<=$('#body').clientWidth+1`);await click('dismiss');
   }
   assert.deepEqual(errors,[]);
   console.log('OK 5 viewport sizes. No JS or CSP errors');
  }catch(e){await snap('failure');console.error(errors);throw e}
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

