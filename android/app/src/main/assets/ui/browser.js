"use strict";
const $=q=>document.querySelector(q), all=q=>Array.from(document.querySelectorAll(q));
const esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean=(s,n=140)=>String(s||'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n);
const get=(k,f)=>{try{const x=JSON.parse(localStorage.getItem('bb.m1.'+k));return x==null?f:x}catch(e){return f}};
const put=(k,x)=>{try{localStorage.setItem('bb.m1.'+k,JSON.stringify(x));return true}catch(e){toast('Недостаточно места для сохранения');return false}};
const themes=[
 ['ember','Скорпион','#ffbf6a','#ff5a30','#1a101a','#2c1b22',87],
 ['glacier','Саб-Зиро','#a8e9ff','#438bfc','#071428','#142b45',11],
 ['edenia','Китана','#ffb8a2','#f05394','#1c111f','#392036',93],
 ['storm','Рейден','#e4bcff','#a576ef','#15102a','#2b1f47',12],
 ['grove','Рептилия','#c0f984','#41ce8e','#091d1b','#17342b',88],
 ['dunes','Кун Лао','#ffde93','#de8540','#211419','#362521',10],
 ['crimson','Шао Кан','#ffb495','#ff4e47','#200d1a','#411c27',88],
 ['tide','Лю Кан','#ffc390','#7faafe','#101528','#252641',14],
 ['north','Полярное сияние','#a4ffd4','#36c6bf','#081c22','#163136',52],
 ['kyoto','Киото','#ffb5ce','#c08af5','#18112a','#322141',50]
];
const engines={yandex:['Яндекс','https://yandex.ru/search/?text='],google:['Google','https://www.google.com/search?q='],duck:['DuckDuckGo','https://duckduckgo.com/?q='],bing:['Bing','https://www.bing.com/search?q=']};
const names={air:'Воздух',orbit:'Орбита',mono:'Моно',fight:'Mortal Kombat',sword:'Sword Art Online',watch:'Секундомер',focus:'Фокус',day:'День'};
const dates={line:'Штрихи',pill:'Капсула',brace:'Рамка',plain:'Текст',off:'Скрыть'};
const defaultPrefs={theme:0,game:true,shape:'cut',rim:'gradient',width:1.5,clock:'air',date:'line',clockColor:'',motion:'slide',seconds:false,center:false,focus:25,engine:'yandex',welcome:true,restore:true,history:true,eco:false,cap:2,block:true,except:[],bookMode:'list',customWallpaper:false};
const prefs=Object.assign({},defaultPrefs,get('prefs',{}));
const host=url=>{try{return new URL(url).hostname.toLowerCase().replace(/^www\./,'')}catch(e){return ''}};
const valid=s=>{
 if(!s||s.length>16384||/[\\\u0000-\u001f]/.test(s))return '';
 try{const u=new URL(s);return (u.protocol==='https:'||u.protocol==='http:')&&u.hostname&&u.hostname!=='badger.invalid'&&!u.password&&!u.username?u.href:''}catch(e){return ''}
};
function addressFor(value,allowSearch=true){
 const s=value.trim();if(!s)return '';
 if(/^https?:\/\//i.test(s))return valid(s);
 if(!/\s/.test(s)&&/^(([^:/?#]+\.)+[^:/?#.]+|localhost|\[[a-f:\d.]+\])(:\d+)?([/?#]|$)/i.test(s))return valid('https://'+s);
 if(/^[a-z][a-z0-9+.-]*:/i.test(s))return '';
 return allowSearch?engines[prefs.engine][1]+encodeURIComponent(s):'';
}
function iconFor(url,title){
 const tag=({'youtube.com':'youtube','vk.com':'vk','vk.ru':'vk','web.telegram.org':'telegram','t.me':'telegram','music.yandex.ru':'music','github.com':'github','twitch.tv':'twitch','yandex.ru':'yandex','ya.ru':'yandex','google.com':'google','bing.com':'bing','duckduckgo.com':'duck'})[host(url)];
 return tag?brand(tag):`<span class="letter">${esc(Array.from(title||host(url)||'?')[0].toUpperCase())}</span>`;
}
function button(act,icon,title,cl='',attrs=''){
 return `<button type="button" class="${cl}" aria-label="${esc(title)}" data-act="${act}" ${attrs}>${ico(icon,22)}</button>`;
}
let toastId;
function toast(text){
 const note=$('#note');note.textContent=text;note.hidden=false;clearTimeout(toastId);
 toastId=setTimeout(()=>note.hidden=true,2300);
}
let nativePort=null,ready=false,ruleCount=0,firstLaunch=true,splashTimeout;
function send(cmd,extra={}){
 if(nativePort)nativePort.postMessage(JSON.stringify(Object.assign({cmd},extra)));
}
function config(){
 send('config',{limit:prefs.eco?1:prefs.cap,block:prefs.block,except:prefs.except});
}
function storePrefs(){
 put('prefs',prefs);config();
}
function applyStyle(){
 const body=document.body,style=document.documentElement.style,t=themes[prefs.theme]||themes[0];
 for(const [k,v] of Object.entries({a:t[2],b:t[3],deep:prefs.game?t[4]:'#161823',surface:prefs.game?t[4]:'#222433',tile:prefs.game?t[5]:'#313344',anchor:prefs.customWallpaper?'50%':t[6]+'%',border:prefs.rim==='off'?'0px':prefs.width+'px',rim:prefs.rim==='solid'?'var(--a)':prefs.rim==='off'?'none':'var(--accent)'}))style.setProperty('--'+k,v);
 body.classList.toggle('flank',!prefs.customWallpaper&&t[6]<45);body.classList.toggle('game',prefs.game);body.classList.toggle('eco',prefs.eco);body.dataset.shape=prefs.shape;
 $('#game').innerHTML=ico(prefs.game?'pad':'sun',17)+(prefs.game?'GAME':'BASE');
 $('#game').setAttribute('aria-pressed',String(prefs.game));
 $('#shield').innerHTML=ico('shield',22);$('#shield').classList.toggle('enabled',prefs.block);
 $('#clockPod').classList.toggle('center',prefs.center);
 $('#clockPod').style.setProperty('--hue',prefs.clockColor||'var(--a)');
 $('.engine').innerHTML=brand(prefs.engine);
 setArt();
 tick(true);
}
let currentArt='';
function setArt(){
 const t=themes[prefs.theme]||themes[0],name=prefs.customWallpaper?'custom':t[0];
 if(name===currentArt)return;
 currentArt=name;$('#art').style.backgroundImage=`url(${t[0]}.webp)`;
 if(name==='custom')readImage('wall').then(img=>{if(img&&currentArt===name)$('#art').style.backgroundImage=`url("${img}")`}).catch(()=>{});
}
const zero=x=>String(x).padStart(2,'0');
let clockTimer,clockKey='',deadline,chrono={watch:{spent:0,at:0},focus:{spent:0,at:0}};
function watchTime(t){return t.spent+(t.at?Math.max(0,Date.now()-t.at):0)}
function controlTimer(reset){
 const s=chrono[prefs.clock];if(!s)return;
 if(reset){s.spent=0;s.at=0}
 else if(s.at){s.spent=watchTime(s);s.at=0}
 else {if(prefs.clock==='focus'&&s.spent>=prefs.focus*60000)s.spent=0;s.at=Date.now()}
 if(prefs.clock==='focus')armTimer();
 tick(true);
}
function armTimer(){
 clearTimeout(deadline);
 const s=chrono.focus;if(!s.at)return;
 const ms=prefs.focus*60000-watchTime(s);
 if(ms>0)deadline=setTimeout(armTimer,ms+5);
 else{s.spent=prefs.focus*60000;s.at=0;toast('Время отдохнуть');tick(true)}
}
const dayText=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'});
function tick(force=false){
 clearTimeout(clockTimer);
 if(document.hidden||$('#home').hidden)return;
 const now=new Date(),h=now.getHours(),m=now.getMinutes(),clock=$('#clock'),type=prefs.clock,s=chrono[type];
 let digits=zero(h)+'<i>:</i>'+zero(m)+(prefs.seconds?'<em>'+zero(now.getSeconds())+'</em>':''),label='';
 let period=prefs.seconds?1000:60000;
 if(s){
  const sec=type==='focus'?Math.max(0,Math.ceil((prefs.focus*60000-watchTime(s))/1000)):Math.floor(watchTime(s)/1000);
  digits=zero(Math.floor(sec/60))+'<i>:</i>'+zero(sec%60);
  label=type==='focus'&&sec===0?'Готово':names[type];period=s.at?1000:60000;
  if(force||$('#run').dataset.running!==String(!!s.at)){
   $('#run').innerHTML=ico(s.at?'pause':'play');$('#run').dataset.running=String(!!s.at);
   $('#run').setAttribute('aria-label',s.at?'Пауза':'Старт');
  }
 }else if(type==='day'){label='День прошёл на';digits=Math.floor((h*60+m)/14.4)+'%';period=60000}
 $('#timer').hidden=!s;
 const key=digits+type+label;
 if(force||key!==clockKey){
  clock.className=type+' '+(force?'':prefs.motion);
  clock.innerHTML=(label?'<small>'+label+'</small>':'')+'<b>'+digits+'</b>';
  clock.style.setProperty('--charge',(h*60+m)/14.4+'%');
  clockKey=key;
 }
 const date=$('#date'),str=dayText.format(now);
 if(date.textContent!==str)date.textContent=str;
 date.hidden=prefs.date==='off';date.className=prefs.date;
 clockTimer=setTimeout(()=>tick(),period-(s&&s.at?watchTime(s):Date.now())%period+18);
}
document.addEventListener('visibilitychange',()=>tick(true));
let serial=0,visits=get('history',[]),lastClosed=[];
const newTab=(url='',title='',desktop=false)=>({id:++serial,url,title,desktop,live:false,loading:false,back:false,forward:false,blocked:0,progress:0,error:''});
const previous=prefs.restore?get('tabs',{}):{};
let tabs=Array.isArray(previous.list)?previous.list.slice(0,60).map(x=>newTab(valid(x.url),clean(x.title),!!x.desktop)):[];
if(!tabs.length)tabs.push(newTab());
let active=tabs[previous.index]||tabs[0],shownId=0,stack=[],finding=false;
function saveTabs(){
 if(prefs.restore)put('tabs',{index:tabs.indexOf(active),list:tabs.map(t=>({url:t.url,title:t.title,desktop:t.desktop}))});
 else localStorage.removeItem('bb.m1.tabs');
}
function holdSite(){
 if(shownId)send('hide');shownId=0;
}
function showSite(load=false){
 if(!active.url||active.error||stack.length||!ready||!$('#splash').hidden)return;
 if(!load&&shownId===active.id)return;
 shownId=active.id;active.live=true;
 send('show',{id:active.id,url:active.url,desktop:active.desktop,load});
}
function display(load=false){
 const site=!!active.url;
 $('#home').hidden=site;$('#website').hidden=!site;
 $('#address').hidden=!site;
 const problem=$('#problem');problem.hidden=!active.error;
 if(active.error)problem.innerHTML=ico('globe',40)+`<b>${esc(host(active.url))}</b><p>${esc(active.error)}</p><button class="primary" data-act="retry">Повторить</button><button data-act="home">На главную</button>`;
 if(!site||active.error||stack.length)holdSite();else showSite(load);
 dock();tick(true);
}
function choose(t,load=false){
 if(!t)return;
 if(finding)finishFind()
 active=t;closeAll(false);display(load);saveTabs();
}
function browse(url,another=false){
 const safe=valid(url);if(!safe){toast('Введите адрес сайта с HTTP или HTTPS');return}
 if(another){addTab(safe);return}
 Object.assign(active,{url:safe,title:'',loading:true,error:'',progress:2,blocked:0});
 $('#query').value='';document.activeElement.blur();choose(active,true);
}
function addTab(url='',title='',desktop=false){
 if(tabs.length>=60){toast('Открыто 60 вкладок. Закройте одну из них.');return}
 const tab=newTab(url,title,desktop);tabs.push(tab);if(!url)folder='';choose(tab,!!url);
 if(!url){renderDeck();$('#home').scrollTop=0}
}
function removeTab(id){
 const i=tabs.findIndex(t=>t.id===id);if(i<0)return;
 const t=tabs[i];
 if(t.url){lastClosed.unshift(t);lastClosed.length=Math.min(10,lastClosed.length)}
 send('drop',{id});if(shownId===id)shownId=0;
 tabs.splice(i,1);if(!tabs.length)tabs.push(newTab());
 if(active===t)active=tabs[Math.min(i,tabs.length-1)];
 saveTabs();if(stack.length){display();paintSheet()}else choose(active);
}
function goHome(){
 if(!active.url){if(folder)openFolder(parentId('deck',folder));else $('#home').scrollTop=0;return;}
 const existing=tabs.find(t=>!t.url);
 if(existing)choose(existing);else if(tabs.length===60)push('tabs');else addTab();
}
function dock(){
 const t=active,site=!!t.url;
 const tool=(act,icon,name,disabled)=>button(act,icon,name,'',disabled?'disabled':'');
 const left=site?tool('back','left','Назад')+tool('forward','right','Вперёд',!t.forward)+tool('home','home','На главную'):
  tool('bookmarks','bookmark','Закладки')+tool('history','history','История')+button('new','plus','Новая вкладка','create');
 const controls=left+`<button data-act="tabs" aria-label="Вкладки"><span class="count">${tabs.length}</span></button>`+tool('menu','menu','Меню');
 if($('#controls').dataset.mode!==String(site)+tabs.length+String(t.forward)){
  $('#controls').innerHTML=controls;$('#controls').dataset.mode=String(site)+tabs.length+String(t.forward);
 }
 if(!site||finding)return;
 const blocked=isBlocked(t.url),saved=!!markForUrl(t.url),green=t.url.startsWith('https:');
 $('#address').innerHTML=button('shield','shield','Защита',blocked?'hot':'')+
 `<button class="url" data-act="address" aria-label="Адрес сайта">${green?ico('lock',15):ico('info',16)}<span>${green?'':'http://'}${esc(new URL(t.url).host)}</span></button>`+
 button('star','star','В закладки',saved?'hot':'')+
 button(t.loading?'stop':'reload',t.loading?'x':'refresh',t.loading?'Остановить':'Обновить')+'<i id="progress"></i>';
 progress();
}
function progress(){const x=$('#progress');if(x)x.style.width=active.loading?Math.min(99,active.progress)+'%':'0'}
function isBlocked(url){return prefs.block&&(!url||!prefs.except.includes(new URL(url).hostname))}
function logVisit(t){
 if(!prefs.history||!t.url)return;
 if(visits[0]&&visits[0].url===t.url)visits.shift();
 visits.unshift({url:t.url,title:t.title||host(t.url),when:Date.now()});visits.length=Math.min(300,visits.length);put('history',visits);
}
function back(){
 if(!$('#splash').hidden){finishSplash();return}
 if(stack.length){pop();return}
 if(finding){finishFind();return}
 if(active.url){
  if(active.error){goHome();return}
  send('back',{id:active.id});return;
 }
 if(folder){openFolder(parentId('deck',folder));return}
 send('exit');
}
function receive(m){
 const t=tabs.find(t=>t.id===m.id);
 switch(m.type){
  case 'init':
   if(ready)return;
   ready=true;ruleCount=m.count;config();
   if(valid(m.url))addTab(m.url);
   if(!prefs.welcome||!firstLaunch)finishSplash();
   else splashTimeout=setTimeout(finishSplash,610);
   break;
  case 'external':if(valid(m.url))addTab(valid(m.url));break;
  case 'back':back();break;
  case 'home':goHome();break;
  case 'rules':ruleCount=m.count;if(stack.length&&topRoute().key==='shield')paintSheet(true);break;
  case 'state':
   if(!t||!valid(m.url))return;
   const before=t.url+t.title;
   Object.assign(t,{url:valid(m.url),title:clean(m.title,180),loading:m.loading,blocked:m.blocked,back:m.back,forward:m.forward,progress:m.progress,live:true,error:''});
   if(m.visit)logVisit(t);
   if(t===active)dock();
   if(t.url+t.title!==before)saveTabs();
   break;
  case 'progress':if(t){t.progress=m.value;if(t===active)progress()}break;
  case 'released':if(t){t.live=false;t.loading=false;t.forward=t.back=false;if(m.id===shownId)shownId=0}break;
  case 'count':if(t)t.blocked=m.blocked;break;
  case 'fail':if(t){t.error=m.reason;t.loading=false;if(t===active){shownId=0;display()}}break;
  case 'found':if(t===active&&$('#found'))$('#found').textContent=m.index+' / '+m.total;break;
  case 'link':if(valid(m.url))push('link',m.url);break;
 }
}
function finishSplash(){
 if(!ready){firstLaunch=false;return}
 clearTimeout(splashTimeout);$('#splash').hidden=true;display();
}
window.addEventListener('message',e=>{
 if(nativePort||e.data!=='badger-mobile'||!e.ports||!e.ports.length)return;
 nativePort=e.ports[0];nativePort.onmessage=event=>receive(JSON.parse(event.data));
 if(nativePort.start)nativePort.start();send('ready');
});

