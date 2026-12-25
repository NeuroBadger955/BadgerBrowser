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
 const settle=()=>p.waitForFunction(()=>slides.size===0&&!rimFrame&&!layoutRaf);
 const section=name=>click(`[data-section=${name}]`),pick=(k,v)=>click(`[data-pick=${k}][data-value=${v}]`);
 const set=(k,v)=>loc(`[data-set=${k}]`).selectOption(String(v)),toggle=k=>click(`[data-set=${k}]`);
 const input=(k,v)=>loc(`[data-set=${k}]`).evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))},String(v));
 const close=async()=>{await go('closePanel');await settle()};
 const titleCount=()=>p.locator('#tabs .tabName:visible').count();
 assert.ok(await loc('#welcome').isVisible());
 assert.ok(await ev(()=>posts.find(m=>m.cmd==='intro')?.enabled&&posts.some(m=>m.cmd==='ready')));
 await p.keyboard.press('Escape');
 assert.ok(await ev(()=>$('#welcome').hidden&&!$('#space').inert&&posts.filter(m=>m.cmd==='intro').at(-1).enabled===false));
 await click('#customize');await section('launch');
 await loc('#greetingName').fill('Тест <em>!</em>');await set('welcomeLength',3000);await go('replay');
 assert.match(await loc('#salute').textContent(),/Тест <em>!<\/em>/);
 assert.equal(await p.locator('#salute em').count(),0);
 await click('.skip');await loc('#greetingName').fill('Тест');await go('replay');
 await p.waitForTimeout(820);await shot('welcome05');await click('#welcome');
 await toggle('welcome');await p.reload();await settle();
 assert.ok(await ev(()=>$('#welcome').hidden&&!prefs.welcome&&prefs.welcomeName==='Тест'&&prefs.welcomeLength===3000));
 console.log('Intro, dismissal, name, persistence OK');
 await ev(()=>{fresh('https://alpha.example/');fresh('https://beta.example/');fresh()});
 await message({type:'state',id:2,url:'https://alpha.example/',title:'Фильмы и сериалы',audio:true});
 await message({type:'state',id:3,url:'https://beta.example/',title:'ВКонтакте'});
 await p.waitForFunction(()=>$('#tabs [data-tab="2"] .tabName').textContent==='Фильмы и сериалы');
 assert.equal(await titleCount(),4);
 assert.equal(await p.locator('#tabs button:not([data-mute])').count(),0);
 const wide=await ev(()=>$('#tabs .tab').offsetWidth);
 await ev(()=>{for(let i=4;i<8;i++)fresh()});await settle();
 assert.equal(await titleCount(),8);
 assert.ok(await ev(()=>$('#tabs .tab').offsetWidth)<wide);
 assert.ok(await ev(()=>$('#tabs').scrollWidth<=$('#tabs').clientWidth+1));
 await p.setViewportSize({width:930,height:660});
 await p.waitForFunction(()=>$('#tabs').classList.contains('folded'));
 assert.equal(await titleCount(),0);
 assert.equal(await loc('[data-tab="3"]').getAttribute('aria-label'),'ВКонтакте');await shot('folded05');
 await message({type:'state',id:3,url:'https://beta.example/',title:'Новые сообщения'});
 await p.waitForFunction(()=>$('#tabs [data-tab="3"]').getAttribute('aria-label')==='Новые сообщения');
 await p.setViewportSize({width:1440,height:900});await p.waitForFunction(()=>!$('#tabs').classList.contains('folded'));
 assert.equal(await titleCount(),8);
 assert.equal(await loc('#tabs [data-tab="3"] .tabName').textContent(),'Новые сообщения');
 await ev(()=>{for(let i=8;i<24;i++)fresh()});await settle();
 assert.equal(await titleCount(),0);
 await loc('#tabs .current').dblclick();assert.equal(await ev(()=>tabs.length),23);
 await ev(()=>{while(tabs.length>4)closeTab(tabs.at(-1))});await settle();
 assert.equal(await titleCount(),4);await shot('tabs05');
 console.log('Adaptive titles, sound, resizing, overflow, double click OK');
 // Pause real animations to check for an initial jump before the first frame.
 const trace=async(rail,show)=>p.evaluate(([rail,show])=>{
   const stage=$('#stage'),node=rail?$('#rail'):$('#panel'),measure=()=>stage.getBoundingClientRect().width;
   const start=measure();if(rail)action('rail');else openPanel(show?'themes':'');
   const a=slides.get(node).anim;
   a.pause();
   const widths=[0,.12,.5,1].map(t=>{a.currentTime=a.effect.getTiming().duration*t;return measure()});
   a.finish();return [start,...widths];
 },[rail,show]);
 const between=(x,a,b)=>x>Math.min(a,b)&&x<Math.max(a,b);
 for(const right of [false,true]){
  await p.evaluate(v=>{prefs.railRight=v;apply()},right);
  for(const [rail,show] of [[true,false],[true,true],[false,true],[false,false]]){
   const frames=await trace(rail,show);await settle();
   const [start,first,early,middle,end]=frames;
   assert.ok(Math.abs(start-first)<.6&&between(early,start,middle)&&between(middle,early,end),JSON.stringify({frames,rail,show,right}));
   assert.equal(await ev(()=>$('#stage').getBoundingClientRect().width),end);
  }
 }
 await ev(()=>{prefs.railRight=false;apply();openPanel('history');openPanel('');openPanel('themes');action('rail');action('rail')});
 await settle();
 assert.ok(await ev(()=>panel==='themes'&&!$('#panel').hidden&&!$('#rail').hidden&&!$('#rail').inert&&!posts.filter(m=>m.cmd==='layout').at(-1).enabled));
 console.log('Both edges, opening and closing frames, reversal OK');

 await section('forms');
 const actual=()=>ev(()=>['#tabs .current','#tabZone>[data-go=new]'].map(q=>{const s=getComputedStyle($(q));return [s.clipPath,s.borderTopLeftRadius].join(':')}));
 const shapes=new Set(),buttons=new Set();
 for(const s of ['soft','round','cut','slant','square','bevel']){
  const original=(await actual())[1];await pick('tabShape',s);
  let [a,b]=await actual();assert.equal(b,original);shapes.add(a);
  await pick('buttonShape',s);buttons.add((await actual())[1]);
 }
 assert.equal(shapes.size,6);assert.equal(buttons.size,6);
 await pick('tabShape','round');await shot('forms05');
 for(const mode of ['soft','game']){
  await click(`[data-mode=${mode}]`);
  if(mode==='soft')assert.ok((await actual()).every(s=>s.startsWith('none')));
  await loc('.nav>[data-go=menu]').hover();await p.waitForTimeout(330);
  assert.equal(await ev(()=>getComputedStyle($('.nav>[data-go=menu]')).color),'rgb(255, 255, 255)');
 }
 await section('rim');await pick('rim','solid');await toggle('rimFollow');
 await input('rimA','#74a3ff');await input('rimWidth',3.5);await settle();
 assert.equal(await ev(()=>getComputedStyle($('#search .edgePaint>path')).strokeWidth),'3.5px');
 assert.equal(await ev(()=>getComputedStyle($('#search .edgePaint>path')).stroke),'rgb(116, 163, 255)');
 await pick('rim','gradient');await input('rimB','#ff2245');await input('rimAngle',48);
 assert.equal(await p.locator('.travel').count(),0);
 await pick('rim','flow');await click('.fineTune summary');await input('rimTime',3);await set('rimDirection','reverse');await set('rimBeams',2);await set('rimEase','ease-in-out');
 await input('rimPower',85);await input('rimExtent',68);await settle();
 const offset=()=>ev(()=>getComputedStyle($('#tabs .current .travel')).transform);
 const at=await offset();await shot('rim05');assert.notEqual(at,await offset());
 assert.deepEqual(await ev(()=>{const e=$('#search .travel'),a=e.getAnimations()[0].effect.getTiming();return [a.duration,a.direction,a.easing,getComputedStyle(e).opacity]}),[3000,'reverse','ease-in-out','0.85']);
 assert.equal(await p.locator('#search .travel').count(),2);
 assert.ok(await ev(()=>getComputedStyle($('#search .rimLane')).clipPath.startsWith('path(')));
  await input('rimWidth',0);await settle();assert.equal(await p.locator('.edgePaint').count(),0);
 await input('rimWidth',2);await settle();
 await ev(()=>{prefs.eco=true;apply()});await settle();assert.equal(await p.locator('.travel').count(),0);
 await ev(()=>{prefs.eco=false;apply()});await settle();assert.ok(await p.locator('.travel').count()>0);
 await p.emulateMedia({reducedMotion:'reduce'});await p.waitForFunction(()=>!$('.travel'));
 await ev(()=>{action('rail');action('rail')});assert.equal(await ev(()=>slides.size),0);
 await p.emulateMedia({reducedMotion:'no-preference'});await p.waitForFunction(()=>$('.travel'));
 await loc('[data-openlink="0"]').hover();await settle();
 assert.equal(await p.locator('#links .travel').count(),1);
 await loc('#query').hover();await settle();assert.equal(await p.locator('#links .travel').count(),0);
 console.log('Shapes, menu, gradient position, wave motion, zero width and reduced motion OK');
 await section('clock');assert.equal(await p.locator('.clockChoice').count(),10);
 await click('.clockChoice[data-widget=led]');await shot('clock05');await close();
 await click('#calendar');assert.equal(await p.locator('[data-pick=calendar]').count(),7);
 await pick('calendar','week');await set('dateStyle','year');await shot('date05');
 assert.equal(await p.locator('#calendar .today').count(),1);
 await toggle('date');assert.ok(await loc('#clock').isVisible());assert.equal(await loc('#calendar').isVisible(),false);
 await toggle('date');await section('clock');await toggle('clock');
 assert.ok(await loc('#calendar').isVisible());assert.equal(await loc('#clock').isVisible(),false);
 await toggle('clock');await section('forms');await go('saveLook');await loc('#lookName').fill('Тест');await click('#form .primary');await done();
 await section('view');await go('resetTheme');await click('[data-look="0"]');await close();
 await p.reload();await settle();
 assert.deepEqual(await ev(()=>[prefs.widget,prefs.calendar,prefs.dateStyle,prefs.tabShape,prefs.buttonShape,prefs.rim,prefs.rimWidth,prefs.rimA,prefs.rimBeams,prefs.welcomeName,prefs.welcome]),['led','week','year','round','bevel','flow',2,'#74a3ff',2,'Тест',false]);
 console.log('Clock, calendar and personal theme round trip OK');
 await ev(()=>save('prefs',{version:4,motion:true,widget:'dial',game:false,minutes:15,welcomeLength:1100}));
 await p.reload();await p.waitForFunction(()=>$('#welcome').hidden);
 assert.ok(await ev(()=>prefs.minutes===15&&prefs.widget==='dial'&&!prefs.game&&prefs.version===7&&prefs.calendar==='line'));
 assert.deepEqual(problems,[]);
 console.log('0.4 profile and automatic dismissal OK');
 await p.setViewportSize({width:680,height:532});
 const overlay=await ev(()=>{
  openPanel('themes');
  const a=slides.get($('#panel')).anim;
  a.pause();
  const edges=[0,.35,1].map(t=>{
   a.currentTime=a.effect.getTiming().duration*t;
   measureStage();
   return [$('#panel').getBoundingClientRect().left,posts.filter(m=>m.cmd==='layout').at(-1).right];
  });
  a.finish();return edges;
 });
 assert.ok(overlay[0][0]===680&&between(overlay[1][0],overlay[0][0],overlay[2][0]));
 for(const [left,right] of overlay)assert.ok(Math.abs(680-left-right)<1);
 await settle();await close();assert.deepEqual(problems,[]);
 const solo=await browser.newPage({viewport:{width:1200,height:800}});
 solo.setDefaultTimeout(3500);
 solo.on('pageerror',e=>problems.push(e.message));solo.on('request',r=>{if(/^https?:/.test(r.url()))problems.push(r.url())});
 await solo.goto(pathToFileURL(start).href);await solo.keyboard.press('Escape');
 await solo.locator('#customize').click();await solo.locator('[data-section=forms]').click();
 await solo.locator('[data-pick=tabShape][data-value=round]').click();
 await solo.locator('[data-section=rim]').click();await solo.locator('[data-pick=rim][data-value=flow]').click();
 await solo.waitForFunction(()=>document.querySelector('.tryTab .travel'));
 await solo.locator('[data-section=calendar]').click();await solo.locator('[data-pick=calendar][data-value=week]').click();
 await solo.locator('[data-section=clock]').click();await solo.locator('.clockChoice[data-widget=pulse]').click();
 await solo.locator('[data-go=closePanel]').click();await solo.waitForFunction(()=>document.querySelector('#panel').hidden);
 assert.deepEqual(await solo.evaluate(()=>[prefs.tabShape,prefs.rim,prefs.widget,prefs.calendar]),['round','flow','pulse','week']);
 assert.deepEqual(problems,[]);
 console.log('Overlay bounds and offline page OK');

 }finally{await browser.close()}
})();
