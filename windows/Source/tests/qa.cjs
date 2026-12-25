// Automated smoke tests for the shell. These exercise the native message contract via a stub.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('url');
const gui=path.resolve(process.env.GUI||'ui');
const start=path.resolve(process.env.START||'BadgerStart-0.7.html');
const png=process.env.QA_DIR||'qa-output';fs.mkdirSync(png,{recursive:true});
const csp="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
try{
const issues=[];
const p=await browser.newPage({viewport:{width:1366,height:768}});
p.setDefaultTimeout(2800);
const onerr=m=>{if(typeof m.type!=='function'||m.type()==='error'){issues.push(String(m.text?m.text():m));console.log(issues.at(-1))}};
p.on('pageerror',onerr);p.on('console',onerr);
await p.route('**/*',r=>{
 const u=new URL(r.request().url());
 if(u.hostname==='badger-ui.invalid')return r.fulfill({path:path.resolve(gui,u.pathname.slice(1)),headers:{'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff'}});
 return r.abort()
});
await p.addInitScript(()=>{window.chrome=window.chrome||{};window.chrome.webview={addEventListener(_,f){window.deliver=data=>f({data})},postMessage(m){(window.posts??=[]).push(m);if(m.cmd==='ready')queueMicrotask(()=>deliver({type:'presented'}))}}});
await p.goto('https://badger-ui.invalid/index.html');
const $=q=>p.locator(q).first(),click=q=>$(q).click(),go=k=>click('[data-go="'+k+'"]'),msg=m=>p.evaluate(m=>deliver(m),m),key=k=>msg({type:'key',key:k}),last=cmd=>p.evaluate(cmd=>posts.filter(m=>m.cmd===cmd).at(-1),cmd);

await p.waitForTimeout(600);
assert.equal(await p.evaluate(()=>document.body.classList.contains('game')),true);
assert.equal(await $('#wall').getAttribute('data-name'),'Долина Сирай Рю');
await click('#customize');
await p.waitForTimeout(320);
assert.ok(await p.evaluate(()=>getComputedStyle(document.querySelector('.arena .sample')).backgroundImage.includes('gallery.webp')));
await p.screenshot({path:png+'/gameDrawer.png'});
for(let i=0;i<8;i++){
 await click('[data-preset="'+i+'"]');
 await p.waitForFunction(i=>prefs.wall===i+4&&document.querySelector('#wall .art')?.getAttribute('src')===scenes[i+4][1]&&document.querySelector('#wall .art').naturalWidth>1000,i);
 assert.equal(await p.evaluate(i=>prefs.a===gradients[i][1]&&prefs.b===gradients[i][2],i),true);
 assert.equal(await p.locator('#wall .art').count(),1);
}
await click('[data-preset="1"]');await click('[data-mode=soft]');await go('closePanel');
await p.waitForTimeout(400);
await p.screenshot({path:png+'/classic.png'});
assert.equal(await p.evaluate(()=>document.body.classList.contains('game')),false);
await click('#modeQuick');assert.equal(await $('#modeQuick').getAttribute('aria-pressed'),'true');
await go('themes');await click('[data-set=match]');await click('[data-preset="3"]');
assert.equal(await p.evaluate(()=>prefs.wall),5);
await go('saveLook');await $('#lookName').fill('Мороз');await click('#form .primary');
await click('[data-set=match]');await click('[data-preset="4"]');
assert.equal(await p.evaluate(()=>prefs.wall),8);
await click('[data-look="0"]');assert.equal(await p.evaluate(()=>prefs.wall),5);
await click('[data-delstyle="0"]');await click('#form .primary');assert.equal(await p.locator('[data-look]').count(),0);
await click('[data-set=match]');await click('[data-preset="0"]');await go('closePanel');
await p.evaluate(()=>{const t=load('prefs',{});delete t.version;t.a='#65f9bd';t.b='#4acfed';t.wall=0;save('prefs',t);save('memo','Старая заметка')});
await p.reload();await p.waitForFunction(()=>document.getElementById('wall').dataset.name==='Долина Сирай Рю');
assert.equal(await p.evaluate(()=>load('memo','')),'Старая заметка');
await p.evaluate(()=>{for(let i=0;i<400;i++)visits.push({url:'https://x.example/'+i,title:'Item '+i,time:Date.now()});openPanel('history')});
const pageRows=await p.evaluate(()=>listLimit);assert.ok(pageRows>=16&&pageRows<=40);assert.equal(await p.locator('#results .item').count(),pageRows);
await go('moreResults');assert.equal(await p.locator('#results .item').count(),pageRows+40);
await $('#filter').fill('item 399');assert.equal(await p.locator('#results .item').count(),1);
await p.evaluate(()=>{visits=[];openPanel('')});

assert.equal((await last('ready')).id,1);assert.equal(await p.locator('.tab').count(),1);
assert.deepEqual(await p.evaluate(()=>['javascript:alert(1)','file:///tmp/test','data:text/html,test','http://name:secret@domain.test','https://badger-ui.invalid/'].map(x=>urlFor(x))),['','','','','']);
assert.equal(await p.evaluate(()=>urlFor('пример.рф')),'https://xn--e1afmkfd.xn--p1ai/');
assert.equal(await p.evaluate(()=>urlFor('localhost:3000/test')),'http://localhost:3000/test');
await go('engine');await click('[data-engine=google]');await $('#query').fill('дизайн метро');await $('#query').press('Enter');
assert.equal((await last('navigate')).url,'https://www.google.com/search?q='+encodeURIComponent('дизайн метро'));
await msg({type:'state',id:1,title:'<i>Заголовок</i>',url:'https://test.example/path',visited:true,back:true,forward:false,zoom:110});
assert.equal(await $('.tab').getAttribute('aria-label'),'<i>Заголовок</i>');assert.equal(await $('#address').inputValue(),'https://test.example/path');
assert.equal(await $('#back').isEnabled(),true);await go('back');assert.ok(await last('back'));
await go('tablist');
await click('[data-awake="1"]');assert.equal((await last('awake')).enabled,true);
await go('closePanel');
await go('themes');await click('[data-set="strength"]');
await click('[data-section=view]');await click('[data-set="railRight"]');
await p.waitForFunction(()=>posts.filter(m=>m.cmd==='layout').at(-1).x===0);
assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('#top')).backgroundImage!=='none'),true);
await click('[data-set="railRight"]');await go('closePanel');
await key('save');await key('bookmarks');assert.equal(await $('.bookIcon').getAttribute('aria-label'),'<i>Заголовок</i>');assert.equal(await $('#panel').isVisible(),true);await p.waitForFunction(()=>posts.filter(m=>m.cmd==='layout').at(-1).right>300);
await go('closePanel');await key('new');assert.equal(await p.locator('.tab').count(),2);assert.equal(await p.evaluate(()=>document.activeElement.id),'address');
await $('#address').fill('example.org');await $('#address').press('Enter');assert.equal((await last('navigate')).url,'https://example.org/');
await msg({type:'state',id:2,title:'Example',url:'https://example.org/',visited:true,sleep:false,audio:true,zoom:100});
await click('[data-mute="2"]');assert.equal((await last('mute')).id,2);
await key('close');assert.equal((await last('close')).id,2);await key('undo');assert.equal((await last('navigate')).url,'https://example.org/');assert.equal((await last('navigate')).id,3);
await key('history');assert.equal(await p.locator('#results .item').count(),2);
await $('#filter').fill('test.example');assert.equal(await p.locator('#results .item').count(),1);
await go('clearHistory');await click('#form .primary');assert.equal(await p.locator('#results .item').count(),0);
await go('new');await click('#customize');await click('[data-preset="2"]');await click('[data-section=walls]');await click('[data-scene="1"]');
assert.equal(await $('#wall').getAttribute('data-name'),'Вечер в Киото');
await p.waitForTimeout(800);
await p.screenshot({path:png+'/kyoto.png'});
await click('[data-section=clock]');await click('[data-set=clock]');assert.equal(await $('#clock').isVisible(),false);await click('[data-set=clock]');
await click('#rail [data-go="performance"]');await click('[data-set=eco]');assert.equal((await last('options')).minutes,2);

 await go('sleep');assert.ok(await last('sleep'));
 await go('probe');assert.equal(await p.evaluate(()=>document.body.classList.contains('measuring')),true);
 await go('notes');await go('performance');
 await p.waitForFunction(()=>document.querySelector('#probeText')?.textContent.includes('Максимальный интервал'),null,{timeout:15500});
 assert.equal(await p.evaluate(()=>document.body.classList.contains('measuring')),false);
 await go('probe');await go('probe');assert.match(await $('#probeText').textContent(),/остановлена/);
 await click('[data-set=eco]');assert.equal((await last('options')).minutes,5);
 await go('themes');await click('[data-section=view]');
 await click('[data-section=clock]');await $('[data-set=face]').selectOption('mono');await click('[data-set=seconds]');await click('[data-section=view]');await $('[data-set=tileSize]').selectOption('large');
 await $('[data-set=shape]').selectOption('round');await click('[data-set=captions]');
 assert.equal(await p.evaluate(()=>document.body.dataset.face==='mono'&&document.body.dataset.shape==='round'),true);
 assert.equal(await p.locator('#time .dots').count(),2);
 assert.equal(await $('.name').isVisible(),false);
 await click('[data-set=motion]');await $('.logo').hover();assert.equal(await $('.glint').evaluate(e=>getComputedStyle(e).animationName),'none');
 await go('closePanel');
 
await go('notes');await $('#notes').fill('Проверка сохранения <b>текст</b>');
await go('settings');await click('[data-set=restore]');await go('closePanel');
await go('addLink');await $('#linkUrl').fill('file:///etc/test');await click('#form .primary');assert.equal(await $('#dialog').isVisible(),true);
await $('#linkUrl').fill('ya.ru');await $('#linkTitle').fill('Яндекс');await click('#form .primary');assert.equal(await p.locator('[data-link]').count(),9);
await p.reload();assert.equal(await p.locator('[data-link]').count(),9);assert.equal(await $('#wall').getAttribute('data-name'),'Вечер в Киото');assert.equal(await p.locator('.tab').count(),3);
assert.equal(await p.evaluate(()=>posts.filter(x=>x.cmd==='navigate').length),0);
await key('prev');assert.equal((await last('navigate')).url,'https://example.org/');await key('next');
await go('notes');assert.equal(await $('#notes').inputValue(),'Проверка сохранения <b>текст</b>');
await go('bookmarks');
await $('#marksFile').setInputFiles({name:'marks.html',mimeType:'text/html',buffer:Buffer.from('<html><script>window.pwned=1</script><img src="https://invalid.example/"><a href="https://example.com/">Пример</a><a href="https://example.com/">Пример</a><a href="javascript:alert(1)">bad</a><a href="file:///C:/test">File</a></html>')});
await click('#form .primary');assert.equal(await p.locator('.bookIcon').count(),2);assert.equal(await p.evaluate(()=>!!window.pwned),false);
await go('export');assert.ok((await last('export')).text.includes('&lt;i&gt;Заголовок&lt;/i&gt;'));
await go('closePanel');await click('#customize');await click('[data-section=walls]');await $('#photoFile').setInputFiles(path.join(gui,'north.webp'));

 await p.waitForFunction(()=>document.querySelector('#wall').dataset.name==='Мой фон');
 await p.waitForFunction(()=>document.querySelector('#wall .own')?.naturalWidth>0);
 assert.ok(await p.evaluate(()=>{const pair=load('photoColors',[]);return pair[0]===prefs.a&&pair[1]===prefs.b&&/^#[0-9a-f]{6}$/.test(pair[0])}));
 await p.evaluate(()=>{action('nextScene');action('nextScene');action('prevScene');action('prevScene')});
 await p.waitForFunction(()=>prefs.wall===3&&document.querySelector('#wall .own')?.naturalWidth>0);
 
await go('noPhoto');await click('#form .primary');
await go('closePanel');await $('[data-link="8"]').hover();await click('[data-edit="8"]');await click('#removeLink');
await go('settings');await click('[data-set="restore"]');await go('closePanel');
await p.evaluate(()=>localStorage.clear());await p.reload();
for(const [width,height] of [[1440,900],[1024,640],[900,560],[810,510],[1200,900],[1920,1080]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(80);
 const inspect=()=>p.evaluate(()=>{
  const rect=q=>document.querySelector(q).getBoundingClientRect();
  return {out:rect('#center').bottom>rect('footer').top,top:rect('#center').top<rect('#stage').top,overflow:document.querySelector('#panel').scrollWidth>document.querySelector('#panel').clientWidth+1,rows:new Set([...document.querySelectorAll('.short')].map(e=>e.offsetTop)).size}
 });
 await p.waitForTimeout(200);if(width===1440){await p.waitForTimeout(680);await p.screenshot({path:png+'/home.png'})}
 const a=await inspect();await click('#customize');await p.waitForTimeout(290);const b=await inspect();
 console.log(width,height,'default',a,'with panel',b);
 assert.equal(a.out||a.top||b.out||b.top||b.overflow,false);
 await go('closePanel');
}
const burst=await p.evaluate(async()=>{
 const first=document.querySelector('[data-tab="1"]');
 const start=performance.now();
 for(let i=0;i<99;i++)deliver({type:'key',key:'new'});
 const made=performance.now();
 for(let id=1;id<=100;id++)deliver({type:'state',id,title:'Page '+id,url:'https://demo.example/'+id,zoom:100});
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
 const changed=performance.now();
 const total=document.querySelectorAll('.tab').length, rect=document.querySelector('.tab.current').getBoundingClientRect();
 const same=first===document.querySelector('[data-tab="1"]');
 for(let i=0;i<99;i++)deliver({type:'key',key:'close'});
 return {total,same,visible:rect.x>=0&&rect.right<=innerWidth,remaining:document.querySelectorAll('.tab').length,msOpen:Math.round(made-start),msUpdate:Math.round(changed-made)}
});
console.log('Synthetic UI tab burst, no website engines',burst);
assert.equal(burst.total,100);assert.equal(burst.remaining,1);assert.equal(burst.same&&burst.visible,true);
console.log('Shell and host events OK');
const solo=await browser.newPage({viewport:{width:1440,height:850}});
solo.on('pageerror',onerr);solo.on('console',onerr);solo.setDefaultTimeout(3000);
await solo.addInitScript(()=>{window.open=(...args)=>{window.opened=args}});
await solo.goto(pathToFileURL(start).href);await solo.waitForTimeout(800);
assert.equal(await solo.locator('#top').isVisible(),false);

await solo.screenshot({path:png+'/start-solo.png'});
await solo.locator('#customize').click();await solo.waitForTimeout(350);
assert.ok(await solo.evaluate(()=>getComputedStyle(document.querySelector('.arena .sample')).backgroundImage.startsWith('url("data:image/webp')));
await solo.locator('[data-preset="6"]').click();
await solo.waitForFunction(()=>document.querySelector('#wall .art')?.naturalWidth>1000&&prefs.wall===10);

 await solo.locator('[data-go=closePanel]').click();
 await solo.locator('#modeQuick').click();
 await solo.locator('#customize').click();await solo.locator('[data-section=walls]').click();
 assert.equal(await solo.locator('.scene').count(),11);
 await solo.locator('[data-scene="6"]').click();
 await solo.waitForFunction(()=>document.querySelector('#wall .art')?.getAttribute('src')===scenes[6][1]&&prefs.a===gradients[2][1]);
 await solo.locator('[data-go=closePanel]').click();
 

await solo.locator('#query').fill('Яндекс метро');await solo.locator('#query').press('Enter');assert.equal(await solo.evaluate(()=>opened[0]),'https://yandex.ru/search/?text='+encodeURIComponent('Яндекс метро'));
await solo.locator('[data-openlink="2"]').click();assert.equal(await solo.evaluate(()=>opened[0]),'https://web.telegram.org/');
await solo.locator('#customize').click();await solo.locator('[data-preset="7"]').click();await solo.locator('[data-section=walls]').click();await solo.locator('[data-scene="2"]').click();
await solo.reload();assert.equal(await solo.locator('#wall').getAttribute('data-name'),'Градиент');assert.equal(await solo.evaluate(()=>document.documentElement.style.getPropertyValue('--a')),'#ffb869');
assert.deepEqual(issues,[]);console.log('Standalone OK, no JS or CSP errors');
}finally{await browser.close()}
})();
