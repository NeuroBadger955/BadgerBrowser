
'use strict';
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const esc=s=>String(s??'').replace(/[<>"'&]/g,k=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[k]));
const safeText=(s,max=150)=>String(s||'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,max);
const bridge=location.hostname==='badger-ui.invalid'&&window.chrome?.webview;
const native=!!bridge;
const engines={
 yandex:['Яндекс','https://yandex.ru/search/?text=','в Яндексе'],
 google:['Google','https://www.google.com/search?q=','в Google'],
 duck:['DuckDuckGo','https://duckduckgo.com/?q=','в DuckDuckGo'],
 bing:['Bing','https://www.bing.com/search?q=','в Bing']
};

const previousPalette=[
 ['Скорпион','#ffb352','#ff4355',4],['Саб-Зиро','#77e6ff','#428aff',5],
 ['Китана','#ff99c9','#b079ff',6],['Рейден','#d8a4ff','#7c67fa',7],
 ['Рептилия','#bdfe66','#17dcb4',8],['Кун Лао','#ffe092','#f48a3c',9],
 ['Шао Кан','#ff6755','#d90b52',10],['Лю Кан','#7ab3ff','#ff9246',11],
 ['Полюс','#65f9bd','#4acfed',0],['Ирис','#b399ff','#5c8fff',7],['Сакура','#ff91be','#ff875b',1],['Лагуна','#59ccff','#2e75ff',5],
 ['Манго','#ffdb71','#ff704a',9],['Неон','#fb74ed','#8c68ff',6],['Лайм','#cbfc75','#4ed89d',8],['Сталь','#d5e0f9','#7e99b2',5]
];
// Accent, second stop and shadow are derived from each scene's highlights and foreground.
const gradients=[
 ['Скорпион','#ffba56','#ef5427',4,'#311625'],['Саб-Зиро','#a6deff','#478dc3',5,'#0d2a4b'],
 ['Китана','#ffb38a','#e35480',6,'#381e45'],['Рейден','#eab5ff','#aa60ce',7,'#301c50'],
 ['Рептилия','#b7ed61','#43ad74',8,'#0b3530'],['Кун Лао','#ffd17a','#df792c',9,'#41261c'],
 ['Шао Кан','#ff9259','#e22d22',10,'#400e17'],['Лю Кан','#ffb869','#638ed2',11,'#192853'],
 ['Полюс','#81efad','#29bcae',0,'#063137'],['Ирис','#d1a2f5','#9451c6',7,'#311b52'],
 ['Сакура','#ff99a0','#ae6998',1,'#331d42'],['Лагуна','#92cbea','#5181b4',5,'#132c49'],
 ['Манго','#ffd78e','#cb6925',9,'#41261c'],['Пион','#ff999c','#c65785',6,'#431f46'],
 ['Лайм','#d5ed87','#63ad6c',8,'#11382e'],['Сталь','#d6e2ee','#7599b9',5,'#172e46']
];
const scenePalette={0:8,1:10,4:0,5:1,6:2,7:3,8:4,9:5,10:6,11:7};
// Keep the original image IDs so saved profiles have the same wallpapers after an upgrade.
const scenes=[
 ['Северное сияние','north.webp',8],['Вечер в Киото','kyoto.webp',9],['Градиент','',-1],['Мой фон','',-1],
 ['Долина Сирай Рю','ember.webp',0,67],['Крепость Лин Куэй','glacier.webp',1,29],
 ['Сады Эдении','edenia.webp',2,68],['Небесный храм','storm.webp',3,27],
 ['Живой лес','grove.webp',4,72],['Остров Шан Цзуна','dunes.webp',5,28],
 ['Внешний мир','crimson.webp',6,70],['Огненный дракон','tide.webp',7,32]
];
const order=[4,5,6,7,8,9,10,11,0,1];
const defaults={version:7,...skinDefaults,bookView:'small',shield:true,cosmetic:true,cap:0,game:true,match:true,shuffle:false,a:gradients[0][1],b:gradients[0][2],angle:112,strength:38,wall:4,dim:12,clock:true,links:true,rail:true,railRight:false,motion:true,blur:false,compact:false,eco:false,minutes:5,engine:'yandex',zoom:100,keep:true,restore:false,seconds:false,clockSize:100,face:'auto',tileSize:'medium',shape:'auto',captions:true,date:true,halos:55,shift:0,widget:"air",dateStyle:"full",clockCenter:false,clockGlass:false,quickMode:true};
const styleKeys=[...skinKeys,'game','match','a','b','angle','strength','wall','dim','clock','links','rail','railRight','compact','seconds','clockSize','face','tileSize','shape','captions','date','halos','shift','widget','dateStyle','clockCenter','clockGlass','quickMode'];
const styleOptions={...skinOptions,bookView:['small','large','list'],dateStyle:['full','short','numeric','year'],face:['auto','tech','soft','mono'],tileSize:['small','medium','large'],shape:['auto','cut','soft','round']};
function normalize(p){
 const v={...defaults};
 if(!p||typeof p!=='object')return v;
 for(const k of Object.keys(defaults)){
  if(typeof p[k]!==typeof defaults[k])continue;
  if(typeof p[k]==='number'&&!Number.isFinite(p[k]))continue;
  if(styleOptions[k]&&!styleOptions[k].includes(p[k]))continue;
  if((k==='a'||k==='b'||k==='rimA'||k==='rimB')&&!/^#[0-9a-f]{6}$/i.test(p[k]))continue;
  v[k]=p[k];
 }
 if(!scenes[v.wall])v.wall=4;
 if(!Object.hasOwn(engines,v.engine))v.engine='yandex';
 for(const [k,min,max] of [['clockSize',65,120],['angle',0,360],['strength',0,100],['halos',0,100],['dim',0,85],['shift',-50,50]])v[k]=Math.min(max,Math.max(min,v[k]));
 if(!p.version&&p.wall===0&&p.a==='#65f9bd'&&p.b==='#4acfed'){
  v.a=defaults.a;v.b=defaults.b;v.wall=4;v.strength=defaults.strength;v.dim=defaults.dim;
 }
 if(!p.version)v.blur=false;
 if((p.version||0)<3){
  const i=previousPalette.findIndex(g=>g[1]===p.a&&g[2]===p.b);
  if(i>=0){const j=v.match&&gradients[i][3]!==v.wall?(scenePalette[v.wall]??i):i;v.a=gradients[j][1];v.b=gradients[j][2]}
 }
 if(![0,4,8,12].includes(v.cap))v.cap=0;
 if((p.version||0)<4&&p.minutes===15)v.minutes=5;
 if((p.version||0)<7&&p.welcomeLength===1800)v.welcomeLength=defaults.welcomeLength;
 checkSkin(v);v.version=7;return v;
}
const starter=[
 ['YouTube','https://www.youtube.com/'],['ВКонтакте','https://vk.com/'],['Telegram','https://web.telegram.org/'],
 ['Музыка','https://music.yandex.ru/'],['GitHub','https://github.com/'],['Twitch','https://www.twitch.tv/'],['Яндекс','https://ya.ru/'],['Google','https://www.google.com/']
].map(([title,url])=>({title,url}));
function load(k,def){try{return JSON.parse(localStorage.getItem('bb.'+k))??def}catch{return def}}
function save(k,value){try{localStorage.setItem('bb.'+k,JSON.stringify(value));return true}catch{toast('Не удалось сохранить данные. Проверьте свободное место.');return false}}
function http(s){
 try{
  if(typeof s!=='string'||s.length>8192||!/^(https?):\/\//i.test(s)||/[\x00-\x1f]/.test(s))return '';
  const u=new URL(s);
  if(u.username||u.password||!u.hostname||u.hostname==='badger-ui.invalid')return '';
  return u.href;
 }catch{return ''}
}
function urlFor(input,search=true){
 const s=input.trim();if(!s||s.length>4096)return '';
 if(/^https?:\/\//i.test(s))return http(s);
 if(!/\s/.test(s)&&/^(?:localhost|(?:[\p{L}\d_-]+\.)+[\p{L}\d_-]+|\[[0-9a-f:]+\])(?::\d+)?(?:[/?#]|$)/iu.test(s)){
  return http((/^(?:localhost|127\.0\.0\.1|\[::1\])(?:[:/?#]|$)/i.test(s)?'http':'https')+'://'+s);
 }
 if(!search||/^(?:javascript|file|data|vbscript|chrome|edge|about|blob|shell):/i.test(s))return '';
 return engines[prefs.engine][1]+encodeURIComponent(s);
}
function host(url){if(!url)return '';try{return new URL(url).hostname.replace(/^www\./,'')}catch{return ''}}
const builtins={'youtube.com':'youtube','vk.com':'vk','vk.ru':'vk','web.telegram.org':'telegram','t.me':'telegram','music.yandex.ru':'music','github.com':'github','twitch.tv':'twitch','yandex.ru':'yandex','ya.ru':'yandex','google.com':'google','bing.com':'bing','duckduckgo.com':'duck'};
function brandFor(url){
 const key=builtins[host(url)];return key?brand(key):'';
}
function markFor(url,title){
 return brandFor(url)||`<b>${esc([...(title||host(url)||'?')][0].toUpperCase())}</b>`;
}
const getList=(name,def=[])=>{const a=load(name,def);return Array.isArray(a)?a.filter(x=>x&&http(x.url)):[]};
let prefs=normalize(load('prefs',{}));
let savedStyles=load('styles',[]);
savedStyles=(Array.isArray(savedStyles)?savedStyles:[]).filter(x=>x&&typeof x.name==='string'&&x.style).map(x=>({name:safeText(x.name,28),style:normalize(x.style)}));
let stylePage='themes';
let links,marks=readMarks(),visits=getList('visits').slice(0,400),photo=load('photo','');
if(!/^data:image\/webp;base64,[a-z0-9+/=]+$/i.test(photo))photo='';
const names={shield:['Блокировщик','shield'],bookmarks:['Закладки','bookmark'],history:['История','history'],notes:['Заметки','notes'],performance:['Производительность','gauge'],themes:['Оформление','palette'],settings:['Настройки','gear'],downloads:['Загрузки','download'],tablist:['Вкладки','tabs'],about:['О BadgerBrowser','info'],menu:['Меню','menu']};
let tabs=[],closed=[],downloads=[],current,serial=0,panel='',toastTimer,clockTimer,wallKey='',maximized=false;
const send=(cmd,args={})=>bridge&&bridge.postMessage({cmd,id:current?.id||0,...args});
function toast(s){
 if(current?.url&&native&&!current.failed){send('notice',{text:s});return}
 const el=$('#toast');el.textContent=s;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2700);
}

const dayFormat=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'});
const historyTime=new Intl.DateTimeFormat('ru-RU',{hour:'2-digit',minute:'2-digit'});
const historyDay=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'});
const changeText=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const setIcon=(node,name,sz=19)=>{
 if(node.dataset.symbol!==name){node.innerHTML=ico(name,sz);node.dataset.symbol=name}
};
const dayStyles={
 full:dayFormat,
 short:new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short'}),
 numeric:new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}),
 year:new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'})
};
let clockKey='',dayKey='';
// There is one live widget. When the home page is covered, show the same DOM
// in the appearance drawer. A change always paints before the next timer tick.
function placeWidgets(){
 const preview=$('#widgetPreview');
 const show=panel==='themes'&&(stylePage==='clock'||stylePage==='calendar')&&
  (prefs.clock||prefs.date)&&(!!current?.url||innerWidth<=720);
 if(preview.hidden===!show)return;
 const pod=$('#clockPod');
 preview.hidden=!show;
 if(show)preview.append(pod);else $('#center').prepend(pod);
 showTime();
}
// Timers use elapsed wall time. There is no polling loop for hidden widgets.
const sessions={watch:{elapsed:0,since:0},focus:{elapsed:0,since:0,limit:0}};
const elapsedMs=(s,now)=>s.elapsed+(s.since?Math.max(0,now-s.since):0);
// A focus session needs only one deadline, even when another tab is open.
let focusDeadline=0;
function finishFocus(s){
 if(s.since)toast('Фокус завершён. Время отдохнуть!');
 s.since=0;s.elapsed=s.limit;
 clearTimeout(focusDeadline);focusDeadline=0;
}
function armFocus(){
 clearTimeout(focusDeadline);focusDeadline=0;
 const s=sessions.focus;
 if(!s.since)return;
 const delay=s.limit-elapsedMs(s,Date.now());
 if(delay<=0){finishFocus(s);showTime();return}
 focusDeadline=setTimeout(armFocus,delay+5);
}
function configureWidget(){
 const pod=$('#clockPod'),clock=prefs.module==='time',day=prefs.module==='day';
 pod.dataset.module=prefs.module;pod.dataset.tint=prefs.clockTint;
 $('#clock').hidden=!prefs.clock||!clock;$('#altWidget').hidden=!prefs.clock||clock;
 $('#timerRun').hidden=$('#timerReset').hidden=day;
 if(prefs.clockMotion==='none'||!motionAllowed())for(const part of pod.querySelectorAll('.pair,#altDigits'))for(const a of part.getAnimations())a.cancel();
 const [,a,b]=clockInks[prefs.clockTint];
 for(const [k,val] of Object.entries({a,b,strong:a,key:a,'action-bg':`linear-gradient(135deg,${a},${b})`,'action-ink':'#0c101b'})){
  if(prefs.clockTint==='theme')pod.style.removeProperty('--'+k);
  else pod.style.setProperty('--'+k,val);
 }
 if(sessions.focus.limit!==prefs.focusMinutes*60000){
  sessions.focus={elapsed:0,since:0,limit:prefs.focusMinutes*60000};armFocus();
 }
}
function animateDigits(part){
 if(!part||prefs.clockMotion==='none'||!motionAllowed()||document.hidden||!$('#welcome').hidden)return;
 const incoming={slide:'translateY(.16em)',flip:'perspective(240px) rotateX(-62deg)',pulse:'scale(.88)'};
 for(const a of part.getAnimations())a.cancel();
 part.animate([{opacity:.42,transform:incoming[prefs.clockMotion]},{opacity:1,transform:'none'}],{duration:230,easing:'cubic-bezier(.23,.71,.25,1)'});
}
function controlTimer(reset){
 const state=sessions[prefs.module];if(!state)return;
 const now=Date.now();
 if(reset){state.elapsed=0;state.since=0}
 else if(state.since){state.elapsed=elapsedMs(state,now);state.since=0}
 else{if(state.limit&&state.elapsed>=state.limit)state.elapsed=0;state.since=now}
 if(state===sessions.focus)armFocus();
 showTime();
}
function displayTimer(now){
 const kind=prefs.module,s=sessions[kind],run=$('#timerRun'),digit=$('#altDigits');
 let label=modules[kind],value,progress;
 if(kind==='day'){
  progress=(now.getHours()*60+now.getMinutes())/1440;
  label='День прошёл на';value=Math.floor(progress*100)+' %';
 }else{
  const total=elapsedMs(s,+now),focus=kind==='focus',pad=n=>String(n).padStart(2,'0');
  if(focus&&total>=s.limit){
   finishFocus(s);label='Готово';
  }else if(!s.since&&s.elapsed>0)label='Пауза';
  const sec=focus?Math.max(0,Math.ceil((s.limit-total)/1000)):Math.floor(total/1000);
  value=(sec>=3600?pad(Math.floor(sec/3600))+':':'')+pad(Math.floor(sec/60)%60)+':'+pad(sec%60);
  progress=focus?Math.min(1,total/s.limit):sec%60/60;
  setIcon(run,s.since?'pause':'play',16);
  const title=s.since?'Пауза':s.elapsed&&s.elapsed!==s.limit?'Продолжить':'Старт';
  if(run.title!==title||!run.hasAttribute('aria-label')){run.title=title;run.setAttribute('aria-label',title)}
 }
 changeText($('#altName'),label);
 if(value!==digit.textContent){
  const changing=digit.textContent&&digit.dataset.module===kind;
  digit.dataset.module=kind;digit.textContent=value;digit.classList.toggle('long',value.length>6);
  if(changing)animateDigits(digit);
 }
 $('#altBar i').style.transform='scaleX('+progress.toFixed(4)+')';
}
function applyWidgets(){
 const body=document.body,pod=$('#clockPod');
 body.classList.toggle('seconds',prefs.seconds);
 body.dataset.face=prefs.face==='auto'?(['blade','mk','sao'].includes(prefs.widget)?'tech':'soft'):prefs.face;
 body.classList.toggle('centerTime',prefs.clockCenter);
 body.classList.toggle('glassTime',prefs.clockGlass);
 pod.hidden=!prefs.clock&&!prefs.date;
 configureWidget();$('#calendar').hidden=!prefs.date;
 body.dataset.widget=pod.dataset.widget=prefs.widget;
 body.dataset.calendar=pod.dataset.calendar=prefs.calendar;
 if($('#timeEmblem').dataset.style!==prefs.widget){
  $('#timeEmblem').dataset.style=prefs.widget;$('#timeEmblem').innerHTML=emblem(prefs.widget);
 }
 if($('#dayEmblem').dataset.style!==prefs.calendar){
  $('#dayEmblem').dataset.style=prefs.calendar;$('#dayEmblem').innerHTML=emblem(prefs.calendar);
 }
 placeWidgets();clockKey=dayKey='';showTime();
}
function showTime(){
 clearTimeout(clockTimer);
 if((!prefs.clock&&!prefs.date)||document.hidden||(current?.url&&$('#widgetPreview').hidden)||!$('#welcome').hidden)return;
 const now=new Date();
 updateTime(now);
 const timer=prefs.clock?sessions[prefs.module]:null;
 if(timer?.since){
  const partial=elapsedMs(timer,+now)%1000;
  clockTimer=setTimeout(showTime,1000-partial+8);
 }else if(prefs.date||(prefs.clock&&!timer)){
  const ms=prefs.clock&&prefs.module==='time'&&prefs.seconds?1000:60000;
  clockTimer=setTimeout(showTime,ms-Date.now()%ms+10);
 }
}
function updateTime(now){
 const two=x=>String(x).padStart(2,'0'),arr=[two(now.getHours()),two(now.getMinutes())];
 if(prefs.seconds)arr.push(two(now.getSeconds()));
 const str=arr.join(':')+prefs.widget;
 if(prefs.clock&&prefs.module!=='time')displayTimer(now);
 else if(prefs.clock&&str!==clockKey){
  const el=$('#time');
  if(el.dataset.kind!==prefs.widget||el.childElementCount!==arr.length*2-1){
   el.dataset.kind=prefs.widget;
   el.innerHTML=arr.map(()=>'<span class="pair"></span>').join('<span class="dots">:</span>');
  }
  arr.forEach((part,i)=>{
   const pair=el.children[i*2];
   const changed=clockKey&&(prefs.widget==='led'?pair.dataset.num:pair.textContent)!==part;
   if(prefs.widget==='led')writeLED(pair,part);else changeText(pair,part);
   if(changed)animateDigits(pair);
  });
  el.dateTime=arr.join(':');el.setAttribute('aria-label',el.dateTime);
  if(prefs.widget==='sao'||prefs.widget==='mk'){
   $('#digits').style.setProperty('--charge',((now.getHours()*60+now.getMinutes())/1440*100).toFixed(2)+'%');
  }
  if(prefs.widget==='dial'){
   $('#hourHand').setAttribute('transform',`rotate(${now.getHours()*30+now.getMinutes()/2} 50 50)`);
   $('#minHand').setAttribute('transform',`rotate(${now.getMinutes()*6} 50 50)`);
   $('#secHand').setAttribute('transform',`rotate(${now.getSeconds()*6} 50 50)`);
  }else if(prefs.widget==='pulse'){
   $('#ringH').setAttribute('stroke-dasharray',`${now.getHours()%12*60+now.getMinutes()} 720`);
   $('#ringM').setAttribute('stroke-dasharray',`${now.getMinutes()} 60`);
  }else if(prefs.widget==='ruler'){
   $('#digits').style.setProperty('--minute',now.getMinutes()/59*100+'%');
  }
  clockKey=str;
 }
 const d=now.toDateString()+prefs.dateStyle+prefs.calendar;
 if(prefs.date&&d!==dayKey){
  const date=dayStyles[prefs.dateStyle].format(now);
  $('#date').textContent=date[0].toUpperCase()+date.slice(1);
  $('#calendar .weekTrack').innerHTML=prefs.calendar==='week'?weekMarkup(now):'';
  dayKey=d;
 }
}
 document.addEventListener('visibilitychange',showTime);

const thumbPos=id=>{
 const idx=scenes[id]?.[2]??-1;
 return idx<0?'none':`var(--gallery) ${idx%2*100}% ${Math.floor(idx/2)*25}% / 200% 500% no-repeat`;
};
let wallTicket=0;
function setWallpaper(){
 if(cold&&!homeVisible)return;
 if(!scenes[prefs.wall]||(prefs.wall===3&&!photo))prefs.wall=4;
 const [label,file,n,anchor]=scenes[prefs.wall],id=prefs.wall;
 const url=id===3?photo:file,key=url||'gradient';
 if(key===wallKey)return;
 wallKey=key;
 const ticket=++wallTicket,target=$('#wall');
 $('#wall').dataset.name=label;
 function commit(node){
  if(ticket!==wallTicket)return;
  target.replaceChildren(...(node?[node]:[]));
  target.classList.toggle('plain',!node);
 }
 if(!url){commit(null);return}
 const img=new Image();img.className='art'+(id===3?' own':'');img.alt='';img.draggable=false;
 img.decoding='async';img.style.setProperty('--anchor',(anchor||50)+'%');
 img.src=url;
 img.decode().then(()=>commit(img)).catch(()=>{
  if(ticket===wallTicket){commit(null);wallKey='';toast('Не удалось открыть обои. Выберите другой фон.')}
 });
}
// Sample only a 40 × 24 copy, once on import. Favour chromatic pixels over sky glare or deep shadows.
function photoPalette(image){
 const c=document.createElement('canvas');c.width=40;c.height=24;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,40,24);
 const pixels=ctx.getImageData(0,0,40,24).data,bins=new Map();
 for(let i=0;i<pixels.length;i+=4){
  const rgb=[...pixels.slice(i,i+3)],mx=Math.max(...rgb),mn=Math.min(...rgb);
  if(pixels[i+3]<128||mx<23||mn>243)continue;
  const key=rgb.map(x=>x>>5).join(''),point=bins.get(key)||{rgb:[0,0,0],n:0,value:0};
  rgb.forEach((x,j)=>point.rgb[j]+=x);point.n++;
  point.value+=(mx-mn+16)*(mx+64);
  bins.set(key,point);
 }
 const choices=[...bins.values()].sort((u,v)=>v.value-u.value).map(o=>o.rgb.map(x=>x/o.n));
 const first=choices[0]||[156,162,176];
 const second=choices.find(c=>Math.hypot(...c.map((n,i)=>n-first[i]))>105)||first;
 const hex=(c,light)=>'#'+c.map(v=>Math.round(v+(255-v)*light).toString(16).padStart(2,'0')).join('');
 return [hex(first,.48),hex(second,.2)];
}
function syncSceneColors(id){
 const saved=id===3?load('photoColors',[]):null;
 let pair;
 if(Array.isArray(saved)&&saved.length===2&&saved.every(c=>/^#[a-f0-9]{6}$/i.test(c)))pair=saved;
 else if(scenePalette[id]!==undefined)pair=gradients[scenePalette[id]].slice(1,3);
 if(pair)[prefs.a,prefs.b]=pair;
}
 
function setScene(id,match=true){
 if(!scenes[id]||(id===3&&!photo))return;
 prefs.wall=id;prefs.shift=0;
 if(match&&prefs.match)syncSceneColors(id);
}
function setPreset(i){
 const [,a,b,id]=gradients[i];prefs.a=a;prefs.b=b;
 if(prefs.match)setScene(id,false);
}
function randomScene(){
 const pool=order.filter(id=>id>=4&&id!==prefs.wall);
 setScene(pool[Math.floor(Math.random()*pool.length)]);
}
let engineKey;
function selectEngine(k){
 $('#engines').hidden=true;
 if(engineKey===k)return;
 prefs.engine=engineKey=k;
 $('#engine').innerHTML=brand(k)+ico('down',14);
 fitPrompt();
 $('#engines').innerHTML=Object.entries(engines).map(([v,name])=>`<button type="button" data-engine="${v}">${brand(v)}<span>${name[0]}</span>${v===k?ico('check',16):''}</button>`).join('');
 $('#engines').hidden=true;
}
function fitPrompt(){
 const box=$('#query');
 const length=box.clientWidth;
 const text=length<230?'Поиск или адрес':length<267?'Найти '+engines[prefs.engine][2]:'Найти '+engines[prefs.engine][2]+' или ввести адрес';
 if(box.placeholder!==text)box.placeholder=text;
}
new ResizeObserver(fitPrompt).observe($('#query'));
function colors(){
 const root=document.documentElement.style;
 const matched=gradients.find(g=>g[1]===prefs.a&&g[2]===prefs.b);
 root.setProperty('--shadowInk',matched?.[4]||'color-mix(in srgb,var(--b) 22%,#101018)');
 for(const x of ['a','b'])root.setProperty('--'+x,prefs[x]);
 root.setProperty('--angle',prefs.angle+'deg');
 root.setProperty('--glow',prefs.halos/100);
 root.setProperty('--clock-scale',prefs.clockSize/100);
 root.setProperty('--shift',prefs.shift+'%');root.setProperty('--dim',prefs.dim/100);
 root.setProperty('--mix',Math.min(28,Math.max(0,prefs.strength*.28))+'%');
 skinColors(root);
 const luminance=c=>[.299,.587,.114].reduce((n,k,i)=>n+k*parseInt(c.slice(2*i+1,2*i+3),16),0);
 root.setProperty('--on',(luminance(prefs.a)+luminance(prefs.b))/2>136?'#08131c':'#ffffff');
 root.setProperty('--strong',luminance(prefs.a)<120?'color-mix(in srgb,var(--a),white 60%)':'color-mix(in srgb,var(--a),white 12%)');
}

let optionKey='';
function toggleRailVisibility(){
 const node=$('#rail');
 if(node.inert===prefs.rail||node.hidden===prefs.rail&&!slides.has(node))slideNode(node,prefs.rail);
}
function apply(){
 const body=document.body;
 for(const [key,v] of Object.entries({game:prefs.game,noRail:!prefs.rail,railRight:prefs.railRight,compact:prefs.compact,lite:prefs.eco||!prefs.blur,still:prefs.eco||!prefs.motion,solo:!native,seconds:prefs.seconds,noNames:!prefs.captions})){
  body.classList.toggle(key,v);
 }
 body.dataset.tabShape=prefs.tabShape;
 body.dataset.buttonShape=prefs.buttonShape;
 body.dataset.rim=prefs.rim;
 $('#railSwitch').setAttribute('aria-pressed',String(prefs.rail));
 $('#railSwitch').title=prefs.rail?'Скрыть боковую панель':'Показать боковую панель';
 body.dataset.shape=prefs.shape==='auto'?(prefs.game?'cut':'soft'):prefs.shape;
 body.dataset.tile=prefs.tileSize;
 colors();setWallpaper();selectEngine(prefs.engine);
 toggleRailVisibility();$('#deck').hidden=!prefs.links;
 const game=$('#modeQuick');
 game.hidden=!prefs.quickMode;game.setAttribute('aria-pressed',String(prefs.game));
 game.title=prefs.game?'Включить обычный режим':'Включить режим Game';
 changeText(game.querySelector('b'),prefs.game?'GAME':'Обычный');
 setIcon(game.querySelector('span'),prefs.game?'pad':'sun',17);
 setIcon($('.go'),prefs.game?'slashes':'right',22);
 applyWidgets();storePrefs();
 const minutes=prefs.eco?2:prefs.minutes;
 const signature=[minutes,prefs.zoom,prefs.cap].join('/');
 if(optionKey!==signature){send('options',{minutes,zoom:prefs.zoom,cap:prefs.cap});optionKey=signature}
 syncShield();
 if(current)homeMemory(!current.url);
 requestRims();
 layout();
}
let lastGeometry='',layoutRaf=0;
function layout(){
 if(!native||layoutRaf)return;
 layoutRaf=requestAnimationFrame(measureStage);
}
function measureStage(){
 layoutRaf=0;
 const b=$('#stage').getBoundingClientRect(), scale=window.devicePixelRatio||1;
 // Move the clipping window with the panel. Resize the real site only at endpoints.
 const drawer=$('#panel');
 const end=!drawer.hidden?Math.min(b.right,drawer.getBoundingClientRect().left):b.right;
 const x=Math.round(b.left*scale),y=Math.round(b.top*scale),right=Math.round((innerWidth-end)*scale);
 const enabled=slides.size>0,job=enabled?Math.round(slideTarget()*scale):0;
 const key=`${x}/${y}/${right}/${enabled}/${job}`;
 if(lastGeometry===key)return;
 lastGeometry=key;send('layout',{x,y,right,bottom:0,enabled,job});
}
let sessionTimer=0,prefsTimer=0;
function storeSession(){
 clearTimeout(sessionTimer);sessionTimer=0;
 if(!prefs.restore)return;
 save('session',{active:Math.min(tabs.indexOf(current),79),list:tabs.slice(0,80).map(t=>({url:t.url,title:t.title}))});
}
function remember(defer=false){
 if(!prefs.restore)return;
 if(defer){if(!sessionTimer)sessionTimer=setTimeout(storeSession,220);return}
 storeSession();
}
function storePrefs(){clearTimeout(prefsTimer);prefsTimer=0;save('prefs',prefs)}
function flushChanges(){if(sessionTimer)storeSession();if(prefsTimer)storePrefs()}
window.addEventListener('pagehide',flushChanges);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushChanges()});
const byId=new Map();
function makeTab(url='',title=''){
 const t={id:++serial,url,title,live:false,loading:false,muted:false,sleep:false,audio:false,back:false,forward:false,zoom:prefs.zoom};
 tabs.push(t);byId.set(t.id,t);return t;
}
function fresh(url='',focus=false){
 if(!url&&prefs.shuffle){randomScene();colors();setWallpaper();storePrefs()}
 if(!native&&url){navigate(url);return}
 activate(makeTab(url),focus);
}
function activate(t,focus=false){
 if(!t)return;
 hideTabHint();hideTabMenu();
 current=t;
 if(panel==='shield')refreshPanel();
 $('#engines').hidden=true;$('#toast').hidden=true;$('#address').blur();$('#query').value='';
 if(t.url&&!t.live&&!t.failed){
  t.live=true;t.loading=true;t.released=false;t.blocks=0;send('navigate',{url:t.url,zoom:t.zoom});
 }
 send('show',{id:t.url&&!t.failed?t.id:0});
 paintBar(true);showTime();remember();
 if(focus)focusBar();
}
function navigate(url,another=false){
 const u=http(url);if(!u){toast('Укажите адрес сайта с http:// или https:// либо введите запрос');return}
 if(!native){
  window.open(u,'_blank','noopener,noreferrer');
  if(prefs.keep)addHistory(u,host(u));
  $('#query').value='';return;
 }
 if(another){fresh(u);return}
 $('#address').blur();$('#query').blur();$('#engines').hidden=true;
 const t=current;
 t.title='';t.fav='';t.url=u;t.live=true;t.failed=false;t.loading=true;
 send('navigate',{url:u,zoom:t.zoom});send('show');paintBar(true);remember();showTime();
}
function closeTab(t){
 if(!t)return;
 if(t===tabTarget)hideTabMenu();
 if(t===hoveredTab)hideTabHint();
 if(shot?.tab===t.id){shot=null;showShotBar()}
 if(t.url)closed.push({url:t.url,title:t.title});
 if(closed.length>20)closed.shift();
 const i=tabs.indexOf(t);tabs.splice(i,1);byId.delete(t.id);dirty.delete(t);t.node?.remove();send('close',{id:t.id});
 if(current===t)activate(tabs[Math.min(i,tabs.length-1)]||makeTab(),false);
 else{paintBar();remember()}
}
function saveMark(){
 if(!current.url){togglePanel('bookmarks');return}
 const item=bookIndex.get(current.url);
 if(item)removeMark(item);else addBookmark(current,panel==='bookmarks'?bookId:'');
}
function addHistory(url,title){
 if(!prefs.keep||!http(url))return;
 visits=[{url,title:title||host(url),time:Date.now()},...visits.filter(x=>x.url!==url)].slice(0,400);save('visits',visits);
 if(panel==='history')fillList();
}

// Only dirty tab nodes get updated. The active address is committed synchronously.
const dirty=new Set();
let changesFrame=0,scrollFrame=0,activeNode=null;
function renderTab(t){
 const holder=$('#tabs');
  if(t.displayURL!==t.url){t.displayURL=t.url;t.domain=host(t.url)}
  const label=t.title||t.domain||'Новая вкладка';
  if(!t.node){
   const el=t.node=document.createElement('div');
   el.draggable=true;el.tabIndex=0;el.setAttribute('role','tab');el.dataset.tab=t.id;
   el.innerHTML=`<span class="fav"></span><span class="tabName"></span><button class="icon" data-mute="${t.id}" hidden></button>`;
   }
  const el=t.node;
  if(el.parentElement!==holder)holder.appendChild(el);
  const css='tab'+(t===current?' current':'')+(t.sleep||(!t.live&&t.url)?' asleep':'');
  if(el.className!==css){el.className=css;el.setAttribute('aria-selected',t===current)}
  if(el.getAttribute('aria-label')!==label){
   el.setAttribute('aria-label',label);el.setAttribute('aria-haspopup','menu');
   if(!holder.classList.contains('folded'))el.children[1].textContent=label;
  }
  const pic=t.loading?'busy':t.fav||(t.url?t.domain:'grid');
  if(t.lastPic!==pic){
   el.firstElementChild.innerHTML=pic==='busy'?'<span class="busy"></span>':pic.startsWith('data:image/png;')?`<img draggable="false" class="fav" src="${pic}" alt="">`:!t.url?ico('grid',17):markFor(t.url,t.domain);
   t.lastPic=pic;
  }
  const sound=el.children[2];if(sound.hidden===(t.audio||t.muted))sound.hidden=!(t.audio||t.muted);
   if(!sound.hidden&&t.lastMute!==t.muted){
   sound.title=t.muted?'Включить звук':'Выключить звук';sound.innerHTML=ico(t.muted?'mute':'speaker',15);t.lastMute=t.muted;
  }
}

function scrollToActive(){
 scrollFrame=0;
 const n=current?.node;if(!n)return;
 const holder=$('#tabs');
 if(holder.scrollWidth<=holder.clientWidth)return;
 const a=n.getBoundingClientRect(),b=holder.getBoundingClientRect();
 if(a.left<b.left)holder.scrollLeft-=Math.ceil(b.left-a.left);
 else if(a.right>b.right)holder.scrollLeft+=Math.ceil(a.right-b.right);
}
function paintBar(scroll=false){
 const t=current;if(!t)return;
 const holder=$('#tabs');
 if(holder.childElementCount!==tabs.length){for(const x of tabs)if(!x.node)renderTab(x)}
 updateDensity();
 if(activeNode!==t)requestRims();
 if(activeNode&&activeNode!==t&&byId.has(activeNode.id))renderTab(activeNode);
 renderTab(t);activeNode=t;
 if(scroll&&!scrollFrame)scrollFrame=requestAnimationFrame(scrollToActive);
 const home=!t.url;
 if($('#pin').hidden!==home)$('#pin').hidden=home;
 if(shot||!$('#shotBar').hidden)showShotBar();
 if($('#home').hidden===home){requestRims();$('#home').hidden=!home;if(home)requestAnimationFrame(updateDeck)}
 if($('#wait').hidden!==home)$('#wait').hidden=home;
 changeText($('#waitingText'),t.failed?'Не удалось открыть вкладку. Нажмите F5, чтобы повторить.':'Открываем страницу…');
 const address=$('#address');
 if(document.activeElement!==address&&address.value!==t.url)address.value=t.url;
 const back=$('#back'),forward=$('#forward');
 if(back.disabled===t.back)back.disabled=!t.back;
 if(forward.disabled===t.forward)forward.disabled=!t.forward;
 setIcon($('#refresh'),t.loading?'x':'refresh');
 const reloadTitle=t.loading?'Остановить':'Обновить (F5)';
 if($('#refresh').title!==reloadTitle)$('#refresh').title=reloadTitle;
 const has=t.url&&bookIndex.has(t.url);
 $('#save').classList.toggle('on',!!has);
 const starTitle=t.url?(has?'Убрать из закладок (Ctrl+D)':'Добавить в закладки (Ctrl+D)'):'Открыть закладки';
 if($('#save').title!==starTitle)$('#save').title=starTitle;
 const plain=t.url.startsWith('http:'),protocol=$('#protocol');
 setIcon(protocol,home?'search':plain?'info':'globe',17);
 protocol.classList.toggle('unsafe',plain);
 if(plain!==!!protocol.title)protocol.title=plain?'Незашифрованное соединение':'';
 const selection=panel||(home?'home':'');
 if(selection!==selectedTool){
  selectedTool=selection;
  for(const b of $('#rail').querySelectorAll('.tool'))b.classList.toggle('active',b.dataset.go===selection);
 }

 if($('#zoomText'))changeText($('#zoomText'),t.zoom+'%');
 updateShelf();paintShield();homeMemory(home);updateListStatus();placeWidgets();
}
let selectedTool;
function updateListStatus(){
 if(panel==='tablist')fillList();
 if($('#sleepCount'))changeText($('#sleepCount'),tabs.filter(x=>x.sleep||(x.url&&!x.live)).length+' из '+tabs.length);
}
function scheduleTab(t){
 dirty.add(t);
 if(!changesFrame)changesFrame=requestAnimationFrame(()=>{
  changesFrame=0;
  for(const x of dirty)if(byId.has(x.id))renderTab(x);
  dirty.clear();updateListStatus();
 });
}
function focusBar(){send('focus');$('#address').focus();$('#address').select()}


function step(k,label,value,options){
 return `<label class="row"><span>${label}</span><select data-set="${k}">${options.map(([a,b])=>`<option value="${a}"${value===a?' selected':''}>${b}</option>`).join('')}</select></label>`;
}
const check=(k,label)=>`<label class="row"><span>${label}</span><input type="checkbox" data-set="${k}" ${prefs[k]?'checked':''}></label>`;

const range=(k,label,max,suffix='%',min=0)=>`<label class="row" for="v-${k}"><span>${label}</span><output id="${k}Val">${prefs[k]}${suffix}</output></label><input type="range" min="${min}" max="${max}" data-set="${k}" value="${prefs[k]}" id="v-${k}" data-unit="${suffix}" aria-label="${label}">`;
const row=(go,label,icon,keys='')=>`<button class="rowBtn" data-go="${go}">${ico(icon,18)}<span>${label}</span>${keys?`<small>${keys}</small>`:ico('next',16)}</button>`;
const quick=(go,txt,icon,cls='soft')=>`<button class="wide ${cls}" data-go="${go}">${ico(icon,17)}${txt}</button>`;

function paletteCard(i,large=true){
 const [name,a,b,id]=gradients[i],on=prefs.a===a&&prefs.b===b;
 return `<button class="preset ${large?'arena':'classic'} ${on?'sel':''}" data-preset="${i}" aria-pressed="${on}" title="${name}"><span class="sample" style="--stripe:linear-gradient(100deg,${a},${b});background:${large?thumbPos(id):'var(--stripe)'}"><i>${ico('check',15)}</i></span><span>${name}</span></button>`;
}
function wallpaperCard(id){
 const [name]=scenes[id],on=prefs.wall===id;
 return `<button class="scene ${on?'sel':''}" data-scene="${id}" aria-pressed="${on}" title="${name}"><span class="sample" style="background:${id===2?'var(--accent)':id===3?'var(--base2)':thumbPos(id)}"><i>${ico('check',15)}</i>${id===3?ico('photo',22):''}</span><span>${name}</span></button>`;
}
function themePanel(){
 const modes=`<div class="modes"><button data-mode="soft" aria-pressed="${!prefs.game}">${ico('sun',17)}Обычный</button><button data-mode="game" aria-pressed="${prefs.game}">${ico('pad',18)}Game</button></div>`;
 const nav=`<div class="styleNav">${[['themes','Темы'],['walls','Обои'],['clock','Часы'],['calendar','Дата'],['forms','Формы'],['rim','Обводка'],['launch','Запуск'],['view','Панели']].map(([k,name])=>`<button data-section="${k}" aria-pressed="${stylePage===k}">${name}</button>`).join('')}</div>`;
 let content='';
 if(stylePage==='themes'){
  content=`<div class="collectionName"><b>MORTAL KOMBAT</b><em>08</em></div>
  <div class="arenaGrid">${gradients.slice(0,8).map((_,i)=>paletteCard(i)).join('')}</div>
  ${check('match','Связать тему и обои')}
  <details class="extraColors"><summary>Ещё 8 градиентов</summary><div class="presets">${gradients.slice(8).map((_,i)=>paletteCard(i+8,false)).join('')}</div></details>
  <h3>Своя палитра</h3>
  <div class="paints"><input type="color" data-set="a" aria-label="Начало градиента" value="${prefs.a}"><div class="ink"></div><input type="color" data-set="b" aria-label="Конец градиента" value="${prefs.b}"></div>
  ${range('angle','Угол градиента',360,'°')}${range('strength','Насыщенность панелей',100)}
  ${prefs.game?range('halos','Подсветка контура',100):''}
  <hr>${quick('saveLook','Сохранить свою тему','plus','primary')}
  ${savedStyles.length?`<h3>Мои темы</h3>${savedStyles.map(({name,style},i)=>`<div class="look"><button data-look="${i}"><i style="background:linear-gradient(${style.angle}deg,${style.a},${style.b})"></i><span>${esc(name)}</span></button><button class="icon" data-delstyle="${i}" title="Удалить тему">${ico('trash',16)}</button></div>`).join('')}`:''}`;
 }else if(stylePage==='walls'){
  content=`<div class="collectionName"><b>КАТАЛОГ</b><em>${photo?'12':'11'}</em></div><div class="arenaGrid">${[...order,2,...(photo?[3]:[])].map(wallpaperCard).join('')}</div>
  <div class="photoRow">${quick('photo','Выбрать своё фото','upload')}${photo?'<button class="icon" data-go="noPhoto" title="Удалить своё фото">'+ico('trash',17)+'</button>':''}</div>
  ${range('dim','Затемнение фона',85)}${prefs.wall!==2?range('shift','Смещение при обрезке',50,'%',-50):''}
  <hr>${check('match','Связать тему и обои')}
  ${check('shuffle',native?'Случайная арена в новой вкладке':'Случайная арена при открытии')}
  `;
 }else if(stylePage!=='view'){
  content=skinPage(stylePage);
 }else{
  content=`${row('clock','Часы','clock')+row('calendar','Дата','calendar')}<h3>Быстрый доступ</h3>${check('links','Показывать ссылки')}${prefs.links?step('shape','Форма плиток',prefs.shape,[['auto','По режиму'],['cut','Срезанные углы'],['soft','Скруглённые'],['round','Овальные']])+step('tileSize','Размер логотипов',prefs.tileSize,[['small','Маленький'],['medium','Средний'],['large','Большой']])+check('captions','Названия сайтов')+`<p>До 60 ссылок. Для создания папки перетащите плитку на центр другой. Для перестановки отпустите её у края.</p>`:''}
  <hr><h3>Панели и эффекты</h3>${check('rail','Боковая панель')}${prefs.rail?check('railRight','Расположить справа'):''}${native?check('compact','Компактный интерфейс'):''}
  ${check('quickMode','Быстрая смена режима')}${!prefs.eco?check('motion','Анимации')+check('blur','Размытие за поиском'):'<p>Экономный режим отключил анимации и размытие.</p>'}
  ${row('performance','Производительность','gauge')}${row('settings','Все настройки','gear')}<hr>${quick('resetTheme','Сбросить оформление','refresh')}`;
 }
 return modes+nav+`<div class="styleContent">${content}</div>`;
}
function syncStyle(){
 if(panel!=='themes')return;
 for(const b of all('[data-preset],[data-scene]')){
  const g=gradients[b.dataset.preset];
  const on=g?g[1]===prefs.a&&g[2]===prefs.b:Number(b.dataset.scene)===prefs.wall;
  b.classList.toggle('sel',on);b.setAttribute('aria-pressed',String(on));
 }
 for(const k of ['a','b','shift']){const el=$(`[data-set="${k}"]`);if(el)el.value=prefs[k]}
 if($('#shiftVal'))changeText($('#shiftVal'),prefs.shift+'%');
}
function chooseMode(value){
 if(prefs.game===value)return;
 prefs.game=value;apply();
 if(!prefs.eco&&prefs.motion&&!reducedMotion.matches){
  const quick=$('#modeQuick span');
  quick.animate([{transform:'scale(.74)',opacity:.35},{transform:'scale(1.15)',opacity:1,offset:.55},{transform:'scale(1)'}],{duration:220,easing:'ease-out'});
 }
 if(panel==='themes'||panel==='menu')refreshPanel();
}
function saveLook(){
 if(prefs.wall===3){toast('Личное фото хранится отдельно. Сохранятся настройки и ссылка на текущее фото.')}
 modal(`<h2>Сохранить тему</h2><p>Сохранятся палитра, фон, режим, формы, обводка, виджеты и вид панелей.${prefs.wall===3?' При замене личного фото тема будет использовать новое.':''}</p><label for="lookName">Название</label><input class="field" id="lookName" maxlength="28" required autofocus value="Моя тема ${savedStyles.length+1}"><div class="actions"><button class="soft" type="button" data-go="cancel">Отмена</button><button class="primary">Сохранить</button></div>`,()=>{
  const name=safeText($('#lookName').value,28);
  if(!name)return false;
  const style={version:7,...Object.fromEntries(styleKeys.map(k=>[k,prefs[k]]))};
  const list=[{name,style},...savedStyles];
  if(!save('styles',list))return false;
  savedStyles=list;refreshPanel();
 });
}

// One local, user-initiated measurement. No polling or monitoring when idle.
let probe=null,probeResult='';
function readout(){
 const node=$('#probeText');
 if(node)node.textContent=probe?`Идёт проверка. Осталось ${probe.remaining} с. Можно переключать вкладки и открывать панели.`:(probeResult||'Во время проверки переключайте вкладки и открывайте панели.');
 const btn=$('[data-go=probe]');
 if(btn)btn.lastChild.textContent=probe?'Остановить':'Проверить плавность · 10 с';
 document.body.classList.toggle('measuring',!!probe);
}
function stopProbe(reason=''){
 if(!probe)return;
 cancelAnimationFrame(probe.token);
 const times=probe.frames.sort((a,b)=>a-b),total=probe.prev-probe.start;
 const hz=total>0?Math.round(times.length*10000/total)/10:0;
 const p95=times[Math.floor((times.length-1)*.95)]||0;
 probeResult=reason||`Вызовов отрисовки в секунду — ${hz.toLocaleString('ru')}. 95% интервалов до ${p95.toFixed(1).replace('.',',')} мс. Максимальный интервал между кадрами — ${Math.round(probe.longest)} мс. Интервалов дольше 50 мс — ${probe.pauses}.`;
 probe=null;readout();
 if(!reason&&panel!=='performance')toast('Результат проверки доступен в разделе «Производительность»');
}
function toggleProbe(){
 if(probe){stopProbe('Проверка остановлена.');return}
 probe={start:null,prev:null,remaining:10,frames:[],pauses:0,longest:0,token:0};
 readout();
 function sample(ts){
  if(!probe)return;
  if(probe.start===null)probe.start=probe.prev=ts;
  const elapsed=ts-probe.start,gap=ts-probe.prev;probe.prev=ts;
  if(gap>0)probe.frames.push(gap);
  if(gap>50)probe.pauses++;
  probe.longest=Math.max(gap,probe.longest);
  if(elapsed>=10000){stopProbe();return}
  const s=Math.ceil((10000-elapsed)/1000);
  if(s!==probe.remaining){probe.remaining=s;readout()}
  probe.token=requestAnimationFrame(sample);
 }
 probe.token=requestAnimationFrame(sample);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopProbe('Проверка прервана, поскольку окно было скрыто.')});
function menuContent(){
 const tile=(key,shortcut='')=>`<button data-go="${key}" title="${shortcut||names[key][0]}">${ico(names[key][1],22)}<span>${names[key][0]}</span></button>`;
 const scene=scenes[prefs.wall];
 return `<button class="menuTheme" data-go="themes"><span style="background:${scene[2]>=0?thumbPos(prefs.wall):'var(--accent)'}"></span><span><small>Оформление</small><b>${esc(scene[0])}</b></span>${ico('next',18)}</button>
 <div class="menuTiles">${tile('bookmarks','Ctrl+Shift+B')}${tile('history','Ctrl+H')}${native?tile('downloads','Ctrl+J'):tile('notes')}</div>
 ${native?`<div class="zoomLine"><button class="icon" data-go="out" title="Уменьшить">${ico('minus')}</button><button data-go="zoomReset" id="zoomText" title="Стандартный масштаб"></button><button class="icon" data-go="in" title="Увеличить">${ico('plus')}</button><i></i><button class="icon" data-go="full" title="Во весь экран (F11)">${ico('expand')}</button></div>
 ${row('new','Новая вкладка','tabPlus','Ctrl+T')}${row('undo','Вернуть вкладку','refresh','Ctrl+Shift+T')}
 ${current?.url?row('pin','На главный экран','pin'):''}${row('tablist','Все вкладки','tabs',String(tabs.length))}${row('notes','Заметки','notes')}`:''}
 <hr>${row('toggleGame',prefs.game?'Перейти в обычный режим':'Включить Game',prefs.game?'sun':'pad')}
 ${native?row('shield','Блокировщик рекламы','shield'):''}${row('performance','Производительность','gauge')}${row('settings','Настройки','gear')}${row('about','О BadgerBrowser','info','0.4')}`;
}
let listMode='all';
function listContent(){
 const dl=panel==='downloads',ht=panel==='history';
 const filters=ht?[['all','Всё'],['day','Сегодня'],['week','7 дней']]:dl?[['all','Все'],['active','Активные'],['done','Готовые']]:[];
 const actionBar=ht?`<button class="icon" data-go="clearHistory" title="Очистить список">${ico('trash',18)}</button>`:dl?`<button class="icon" data-go="folder" title="Папка загрузок">${ico('folder',20)}</button>`:`<button class="icon" data-go="new" title="Новая вкладка">${ico('tabPlus',20)}</button>`;
 return `<div class="findRow"><label>${ico('search',17)}<input placeholder="${dl?'Найти файл':panel==='tablist'?'Найти вкладку':'Название или адрес'}" aria-label="Фильтр" id="filter" autocomplete="off"></label>${actionBar}</div>
 ${filters.length?`<div class="filters">${filters.map(([id,name])=>`<button data-scope="${id}" aria-pressed="${listMode===id}">${name}</button>`).join('')}</div>`:''}
 ${dl?`<small class="sessionText">Загрузки текущего сеанса</small>`:''}
 <div id="results"></div>
 ${panel==='tablist'?`<hr>${quick('undo','Вернуть закрытую вкладку','refresh')}`:''}`;
}
const bytesLabel=n=>{
 if(!Number.isFinite(n)||n<=0)return '0 Б';
 const i=Math.min(4,Math.floor(Math.log(n)/Math.log(1024)));
 return (n/1024**i).toFixed(i>0&&n/1024**i<100?1:0).replace('.',',')+' '+['Б','КБ','МБ','ГБ','ТБ'][i];
};
function transferText(item){
 const progress=item.total>0?Math.min(100,Math.round(100*(item.bytes||0)/item.total)):null;
 const size=bytesLabel(item.bytes)+(item.total>0?' из '+bytesLabel(item.total):'');
 if(item.state==='InProgress')return (progress===null?'Загрузка':progress+'%')+' · '+size;
 if(item.state==='Completed')return 'Готово · '+bytesLabel(item.bytes||item.total);
 if(item.resume)return 'Пауза · '+size;
 return item.reason==='UserCanceled'?'Отменено':'Прервано';
}
function transferCard(item){
 const done=item.state==='Completed',running=item.state==='InProgress';
 const button=(cmd,icon,title)=>`<button class="icon" data-transfer="${cmd}" data-job="${Number(item.job)}" title="${title}">${ico(icon,17)}</button>`;
 return `<div class="downloadCard ${done?'done':''}" data-file="${Number(item.job)}">
 <div class="item"><div class="detail"><span class="mini">${ico(done?'check':'file',20)}</span>
 <span class="label"><b title="${esc(item.title)}">${esc(item.title||'Файл')}</b><small>${transferText(item)}</small></span></div>
 ${running?button('pause','pause','Пауза')+button('cancel','x','Отменить загрузку'):item.resume?button('resume','play','Продолжить') :done?`<button class="icon" data-go="folder" title="Папка загрузок">${ico('folder',17)}</button>`:''}</div>
 ${running||item.resume?`<progress aria-label="Загружено" ${item.total>0?`max="${Number(item.total)}" value="${Number(item.bytes)||0}"`:''}></progress>`:''}</div>`;
}
function transferChanged(item){
 const i=downloads.findIndex(d=>d.job===item.job),old=downloads[i];
 if(i>=0)downloads[i]=item;else downloads.unshift(item);
 if(downloads.length>100){const j=downloads.findLastIndex(d=>d.state!=='InProgress'&&!d.resume);if(j>=0)downloads.splice(j,1)}
 $('.nav [data-go=downloads]').classList.toggle('working',downloads.some(d=>d.state==='InProgress'));
 if(panel!=='downloads')return;
 if(old&&old.title===item.title&&old.state===item.state&&old.resume===item.resume&&old.total===item.total){
  const node=document.querySelector(`[data-file="${Number(item.job)}"]`);
  if(node){
   changeText(node.querySelector('small'),transferText(item));
   if(item.total>0&&node.querySelector('progress'))node.querySelector('progress').value=item.bytes;
  }
 }else fillList();
}
 
function panelMarkup(){
 switch(panel){
  case 'themes':return themePanel();
  case 'shield':return shieldPanel();
  case 'bookmarks':return bookmarksPanel();
  case 'performance':return `${native?memoryPanel():''}<div class="box">${check('eco','Экономный режим')}<p>Отключает анимации и размытие${native?', усыпляет фоновые вкладки через 2 минуты':''}.</p></div>
  ${!prefs.eco?check('motion','Плавные анимации')+check('blur','Размытие за поиском'):''}
  <div class="box probeBox">${quick('probe','Проверить плавность · 10 с','gauge','primary')}<p id="probeText" role="status"></p><p>Проверяются интервалы отрисовки интерфейса. Тест не измеряет FPS игры или сайта.</p></div>
  ${native?`<hr><h3>Фоновые вкладки</h3>${!prefs.eco?step('minutes','Усыплять через',prefs.minutes,[[2,'2 минуты'],[5,'5 минут'],[15,'15 минут'],[30,'30 минут'],[60,'1 час'],[0,'Никогда']]):''}
  <p>Усыпление пропускает вкладки со звуком, загрузками или запросом камеры и микрофона. Для онлайн-редактора можно запретить сон отдельно в списке вкладок.</p>
  <div class="row"><span>В спящем режиме</span><output id="sleepCount"></output></div>${quick('sleep','Усыпить фоновые вкладки','sleep')}${row('tablist','Все вкладки','tabs')}`:''}
  ${row('themes','Оформление','palette')}`;
  case 'settings':return `<h3>Основные</h3>${step('engine','Поиск',prefs.engine,Object.entries(engines).map(([k,v])=>[k,v[0]]))}
  ${native?step('zoom','Масштаб страниц',prefs.zoom,[75,80,90,100,110,125,150,175,200].map(n=>[n,n+'%']))+check('restore','Открывать вкладки прошлого сеанса'):''}
  ${row('themes','Оформление','palette')}${row('performance','Производительность','gauge')}
  <hr><h3>Данные</h3>${check('keep',native?'Вести историю BadgerBrowser':'Запоминать переходы со старта')}
  <p>${native?'В списке остаются 400 последних адресов. Отключение списка не включает приватный режим и не удаляет файлы сайтов.':'Настройки и переходы этой страницы хранятся локально. История основного браузера ведётся отдельно.'}</p>
  ${quick('import','Импорт закладок из HTML','upload')}${quick('export','Экспорт закладок','download')}${quick('clearHistory','Очистить список переходов','history')}
  ${native?quick('clearData','Удалить данные сайтов','trash','warn'):''}<hr>${row('about','О BadgerBrowser','info')}`;
  case 'menu':return menuContent();
  case 'history':case 'tablist':case 'downloads':return listContent();
  case 'notes':return `<textarea rows="15" id="notes" placeholder="Напишите что-нибудь…" aria-label="Заметка" maxlength="40000">${esc(load('memo',''))}</textarea><p id="count"></p><p>Заметка сохраняется на этом компьютере автоматически.</p>`;
  case 'about':return `<div class="box"><div class="row"><img alt="" src="mark.png" width="46"><h2>BadgerBrowser</h2></div><p>${native?'Версия 0.7 · Windows x64 · Microsoft WebView2':'Стартовая страница · Версия 0.7'}</p></div>
  <p>${native?'Сайты открываются в отдельных вкладках. Настройки, заметки и закладки хранятся в профиле BadgerBrowser на компьютере.':'Ссылки и поиск откроются в новых вкладках вашего браузера. Интерфейс и настройки приложения для Windows доступны в отдельной сборке.'}</p>
  <h3>Быстрые ссылки</h3><p>Перетащите плитку в центр другой для создания папки или к краю для перестановки. Правая кнопка мыши открывает редактор обложки. Нажмите часы, чтобы выбрать их стиль.</p>
  ${native?`<h3>Вкладки и панель</h3><p>Дважды нажмите на вкладку, чтобы закрыть её. Перетащите вкладку или ссылку на боковую панель, чтобы закрепить сайт. Для изменения адреса нажмите на значок правой кнопкой.</p><h3>Клавиши</h3>${[['Адресная строка','Ctrl+L'],['Новая вкладка','Ctrl+T'],['Закрыть вкладку','Ctrl+W'],['Вернуть вкладку','Ctrl+Shift+T'],['Следующая вкладка','Ctrl+Tab'],['В закладки','Ctrl+D'],['Поиск по странице','Ctrl+F'],['На весь экран','F11']].map(([a,b])=>`<div class="row"><span>${a}</span><kbd>${b}</kbd></div>`).join('')}`:''}
  ${row('settings','Настройки','gear')}`;
 }
}
function togglePanel(k){openPanel(panel===k?'':k)}
// One viewport plus a small scroll buffer. Filtering still walks all matching records.
const pageRows=()=>Math.max(16,Math.min(64,Math.ceil((innerHeight-160)/54)+6));
let listLimit=pageRows();
const motionAllowed=()=>prefs.motion&&!prefs.eco&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function openPanel(k,refresh=false){
 if(k===panel&&!k)return;
 const last=panel,drawer=$('#panel'),starting=drawer.hidden;
 if(panel!==k){listLimit=pageRows();bookModeLimit=72;listMode='all'}
 const el=$('#panelBody'),top=refresh?el.scrollTop:0;
 panel=k;$('#engines').hidden=true;
 for(const b of all('.nav>[data-go]'))b.classList.toggle('chosen',!!panel&&b.dataset.go===panel);
 if(k){
  drawer.dataset.page=k;
  if(starting||drawer.inert)slideNode(drawer,true);
  $('#heading').textContent=names[k][0];$('#panelIcon').innerHTML=ico(names[k][1],22);
  el.innerHTML=panelMarkup();el.scrollTop=0;
  if(!starting&&!refresh&&motionAllowed())el.animate([{opacity:.35,transform:'translateX(10px)'},{opacity:1,transform:'none'}],{duration:150,easing:'ease-out'});
  if(k==='performance'){readout();if(!refresh)send('memory');paintMemory()}
  if($('#notes'))$('#count').textContent='Символов — '+$('#notes').value.length;
  if(panel!=='tablist')fillList();if(top)el.scrollTop=top;
 }else{
  slideNode(drawer,false,()=>{if(!panel)el.replaceChildren()});
 }
 paintBar();layout();requestRims();
}
function refreshPanel(){openPanel(panel,true)}
function fillList(append=false){
 if(panel==='bookmarks'){drawMarks();return}
 const dest=$('#results');if(!dest)return;
 const q=($('#filter')?.value||'').trim().toLowerCase();
 const set=panel==='tablist'?tabs:panel==='history'?visits:downloads;
 let matches=0,group='';
 const today=new Date();today.setHours(0,0,0,0);
 const yesterday=new Date(today),week=new Date(today);
 yesterday.setDate(today.getDate()-1);week.setDate(today.getDate()-6);
 const unfiltered=!q&&listMode==='all';
 const offset=append?listLimit:0;
 if(append){listLimit+=40;dest.querySelector('[data-go=moreResults]')?.remove()}
 const batch=unfiltered?set.slice(0,listLimit):set;
 const html=batch.map((item,i)=>{
  const {title,url}=item,label=title||host(url)||'Новая вкладка';
  if(q&&!`${label} ${url}`.toLowerCase().includes(q))return '';
  if(panel==='history'&&((listMode==='day'&&item.time<today)||(listMode==='week'&&item.time<week)))return '';
  if(panel==='downloads'&&((listMode==='done'&&item.state!=='Completed')||(listMode==='active'&&item.state!=='InProgress'&&!item.resume)))return '';
  if(++matches>listLimit||matches<=offset)return '';
  if(panel==='downloads')return transferCard(item);
  let time='',header='';
  if(panel==='history'&&Number.isFinite(item.time)){
   const date=new Date(item.time),day=item.time>=today?'Сегодня':item.time>=yesterday?'Вчера':historyDay.format(date);
   if(!group&&append)group=dest.dataset.lastGroup||'';
   if(day!==group){group=day;header=`<div class="dateHeader">${esc(day)}</div>`}
   time=historyTime.format(date)+'  ·  ';
  }
   const sub=panel==='tablist'&&item.url&&(item.sleep||!item.live)?(item.released?'Выгружена · ':'Спит · '):'';
  return `${header}<div class="item ${item===current?'selected':''}"><button data-item="${i}" title="${esc(url||label)}"><span class="mini">${url?markFor(url,label):ico('grid',17)}</span><span class="label"><b>${esc(label)}</b><small>${esc(time+sub+(host(url)||'BadgerBrowser'))}</small></span></button>
  ${panel==='history'?`<button class="icon" data-todeck="${i}" title="На главный экран">${ico('pin',15)}</button>`:''}
  ${panel==='tablist'&&item.live?`<button class="icon ${item.awake?'awake':''}" data-awake="${item.id}" title="${item.awake?'Разрешить усыпление':'Не усыплять вкладку'}" aria-pressed="${!!item.awake}">${ico(item.awake?'gauge':'sleep',15)}</button><button class="icon" data-mute="${item.id}" title="${item.muted?'Включить звук':'Выключить звук'}">${ico(item.muted?'mute':'speaker',15)}</button>`:''}
  ${panel==='history'?`<button class="icon" data-remove="${i}" title="Удалить">${ico('trash',16)}</button>`:''}</div>`;
 }).join('')||`<div class="empty">${ico(names[panel][1],30)}<b>${q?'Ничего не найдено':'Здесь пока пусто'}</b><p>${q?'Попробуйте другой запрос.':({history:'Здесь появятся посещённые адреса.',bookmarks:native?'Нажмите звезду рядом с адресом сайта.':'Добавьте адрес или импортируйте закладки.',downloads:'Скачанные файлы появятся здесь.'})[panel]||''}</p></div>`;
 if(append)dest.insertAdjacentHTML('beforeend',html);
 else dest.innerHTML=html;
 dest.dataset.lastGroup=group;
 if(unfiltered)matches=set.length;
 if(matches>listLimit)dest.insertAdjacentHTML('beforeend',quick('moreResults','Показать ещё · '+(matches-listLimit),'down'));
}


function modal(content,onSubmit){
 const d=$('#dialog');if(d.open)d.close();
 send('modal',{enabled:true});
 d.innerHTML=`<form id="form">${content}</form>`;
 d.onclose=()=>{if(d.open)return;send('modal',{enabled:false});d.replaceChildren();requestRims()};
 $('#form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;if(await onSubmit()!==false&&form.isConnected&&d.open)d.close()};
 d.showModal();requestRims();
}
function ask(title,info,action,ok='Удалить'){
 modal(`<h2>${esc(title)}</h2><p>${esc(info)}</p><div class="actions"><button type="button" class="soft" data-go="cancel">Отмена</button><button class="primary">${esc(ok)}</button></div>`,action);
}
$('#photoFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 if(file.size>15*1024*1024||!/^image\/(jpeg|png|webp)$/.test(file.type)){toast('Нужен PNG, JPG или WebP до 15 МБ');return}
 try{
  const bitmap=await createImageBitmap(file),c=document.createElement('canvas'),s=Math.min(1,2200/bitmap.width,1500/bitmap.height);
  c.width=bitmap.width*s;c.height=bitmap.height*s;c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
  const data=c.toDataURL('image/webp',.84);
  if(data.length>2400000||!data.startsWith('data:image/webp;'))throw Error();
  if(!save('photo',data))return;
  save('photoColors',photoPalette(c));photo=data;setScene(3);apply();refreshPanel();
 }catch{toast('Не удалось прочитать фото. Попробуйте изображение поменьше.')}
};
$('#marksFile').onchange=e=>{const f=e.target.files[0];e.target.value='';importBookmarks(f)};
function exportMarks(){
 if(!marks.length){toast('Список закладок пуст');return}
 const html='<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>BadgerBrowser</TITLE>\n<H1>BadgerBrowser</H1>\n<DL><p>\n'+bookmarkHtml(marks)+'\n</DL><p>\n';
 if(native)send('export',{text:html});
 else{
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download='BadgerBookmarks.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }
}
function zoom(delta){
 if(!current.url){toast('Масштаб можно изменить на открытом сайте');return}
 current.zoom=delta?Math.max(30,Math.min(300,current.zoom+delta)):prefs.zoom;
 send('zoom',{zoom:current.zoom});paintBar();
}
function action(k){
 if(Object.hasOwn(names,k)){if(k==='themes'&&panel!==k)stylePage='themes';togglePanel(k);return}
 const t=current;
 switch(k){
  case 'new':openPanel('');if(folderId)goFolder('');fresh('',true);break;
  case 'pin':pinPage();break;
  case 'rail':prefs.rail=!prefs.rail;apply();if(panel==='themes')refreshPanel();break;
  case 'upFolder':goFolder(upId());break;
  case 'makeFolder':folderDialog(false);break;
  case 'bookFolder':folderDialog(true);break;
  case 'moreBooks':bookModeLimit+=72;drawMarks();break;
  case 'railAdd':editRail();break;
  case 'memory':send('memory');break;
  case 'baseline':baseSample=lastSample;paintMemory();break;
  case 'trim':confirmTrim();break;
  case 'except':toggleException();break;
  case 'rules':editRules();break;
  case 'editFolder':if(folderNow())renameFolder(folderNow());break;
  case 'expandDeck':deckExpanded=!deckExpanded;updateDeck();break;
  case 'timerRun':case 'timerReset':controlTimer(k==='timerReset');break;
  case 'editTime':stylePage='clock';openPanel('themes');break;
  case 'calendar':case 'clock':stylePage=k;openPanel('themes');break;
  case 'replay':startWelcome(true);break;
  case 'resetRim':for(const k of Object.keys(skinDefaults))if(k.startsWith('rim'))prefs[k]=skinDefaults[k];apply();refreshPanel();break;
  case 'capture':takeShot();break;
  case 'endShot':shot=null;showShotBar();break;
  case 'toggleGame':chooseMode(!prefs.game);break;
  case 'probe':toggleProbe();break;
  case 'saveLook':saveLook();break;
  case 'catalog':stylePage='walls';openPanel('themes');break;
  case 'home':openPanel('');if(t.url)fresh();else $('#query').focus();break;
  case 'closePanel':openPanel('');break;
  case 'undo':{
   const last=closed.pop();if(!last){toast('Нет закрытых вкладок');break}
   openPanel('');activate(makeTab(last.url,last.title));break;
  }
  case 'save':saveMark();break;
  case 'refresh':if(!t.url){$('#query').value='';showTime()}else if(t.failed)navigate(t.url);else send(t.loading?'stop':'reload');break;
  case 'quit':flushChanges();send(k);break;
  case 'back':case 'forward':case 'min':case 'max':case 'full':case 'sleep':case 'folder':send(k);break;
  case 'out':zoom(-10);break; case 'in':zoom(10);break; case 'zoomReset':zoom(0);break;
  case 'engine':$('#engines').hidden=!$('#engines').hidden;break;
  case 'photo':$('#photoFile').click();break;
  case 'noPhoto':ask('Удалить фото?','Будет удалена только копия из настроек BadgerBrowser.',()=>{photo='';save('photo','');save('photoColors',[]);if(prefs.wall===3)setScene(0);apply();refreshPanel()});break;
  case 'addLink':editLink();break;case 'manualMark':editBookmark();break;
  case 'nextScene':case 'prevScene':{
   const prev=prefs.wall,list=[...order,...(photo?[3]:[]),2],idx=list.indexOf(prefs.wall);
   setScene(list[(idx+list.length+(k==='nextScene'?1:-1))%list.length]);
   apply();if(panel==='themes'&&stylePage==='walls'&&(prev===2||prefs.wall===2))refreshPanel();else syncStyle();break;
  }
  case 'moreResults':fillList(true);break;
  case 'cancel':$('#dialog').close();break;
  case 'import':$('#marksFile').click();break;
  case 'export':exportMarks();break;
  case 'resetTheme':for(const v of [...styleKeys,'shuffle','motion','blur'])prefs[v]=defaults[v];stylePage='themes';apply();openPanel('themes');break;
  case 'clearHistory':ask('Очистить список переходов?','Записи и список недавно закрытых вкладок будут удалены. Открытые страницы и файлы сайтов сохранятся.',()=>{visits=[];closed=[];save('visits',visits);fillList();toast('Список очищен')},'Очистить');break;
  case 'clearData':ask('Удалить данные сайтов?','Закроются все вкладки BadgerBrowser. Несохранённые изменения могут пропасть. Будут удалены cookies, кэш, разрешения, история и другие данные сайтов. Потребуется повторный вход. Закладки, заметки и оформление сохранятся.',()=>{
   shot=null;tabs=[];closed=[];dirty.clear();byId.clear();$('#tabs').replaceChildren();visits=[];downloads=[];save('visits',[]);activate(makeTab());send('clear');openPanel('');
  });break;
 }
}
const find=id=>byId.get(Number(id));
document.addEventListener('click',e=>{
 const b=e.target.closest('button'),tab=e.target.closest('[data-tab]');
 if(!e.target.closest('#engine,#engines'))$('#engines').hidden=true;
 if(b){
  const d=b.dataset;
  if(d.go){action(d.go);return}
  if(organizeClick(b,e))return;
  if(d.restoreSite){updateExceptions(d.restoreSite);return}
  if(d.engine){selectEngine(d.engine);save('prefs',prefs);if(panel==='settings')refreshPanel();$('#query').focus();return}

  if(d.mode){chooseMode(d.mode==='game');return}
  if(d.section){stylePage=d.section;openPanel('themes');return}
  if(d.preset!==undefined){setPreset(+d.preset);apply();syncStyle();return}
  if(d.scene!==undefined){
   const was=prefs.wall;
   setScene(+d.scene);apply();
   if((was===2)!==(prefs.wall===2))refreshPanel();else syncStyle();
   return;
  }
  if(d.look!==undefined){
   const look=savedStyles[+d.look];
   if(look){
    const style=normalize(look.style);
    for(const k of styleKeys)prefs[k]=style[k];
    if(prefs.wall===3&&!photo)prefs.wall=4;
    apply();refreshPanel();toast('Выбрана тема «'+look.name+'»');
   }
   return;
  }
  if(d.delstyle!==undefined){
   const i=+d.delstyle;
   ask('Удалить тему?',`Будет удалена сохранённая тема «${savedStyles[i].name}».`,()=>{
    savedStyles.splice(i,1);save('styles',savedStyles);refreshPanel();
   });return;
  }
  if(d.mute){send('mute',{id:+d.mute});return}
  if(d.awake){const t=find(d.awake);if(t){t.awake=!t.awake;send('awake',{id:t.id,enabled:t.awake});fillList()}return}
  if(d.openlink){openTile(+d.openlink,e.ctrlKey);return}
  if(d.lift){moveOut(+d.lift);return}
  if(d.widget||d.pick==='calendar'){
   const k=d.widget?'widget':'calendar',value=d.widget||d.value;
   if(!skinOptions[k].includes(value))return;
   const refresh=k==='widget'&&(prefs.widget==='led'||value==='led');
   prefs[k]=value;prefs[k==='widget'?'clock':'date']=true;
   applyWidgets();storePrefs();
   if(refresh)refreshPanel();
   else for(const opt of all(k==='widget'?'.clockChoice':'[data-pick=calendar]')){
    opt.setAttribute('aria-pressed',String((opt.dataset.widget||opt.dataset.value)===value));
   }
   return;
  }
  if(d.edge){applyEdgeLook(d.edge);return}
  if(d.pick){
   const key=d.pick,value=typeof defaults[key]==='number'?+d.value:d.value;
   if(key==='rimTime'){
    const field=$('[data-set=rimTime]');field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));return;
   }
   if(!skinOptions[key]?.includes(value))return;
   prefs[key]=value;apply();
   for(const opt of all(`[data-pick="${key}"]`))opt.setAttribute('aria-pressed',String(opt.dataset.value===d.value));
   if(['rim','module'].includes(key))refreshPanel();
   return;
  }
 
  if(d.scope){listMode=d.scope;listLimit=pageRows();for(const btn of all('[data-scope]'))btn.setAttribute('aria-pressed',String(btn.dataset.scope===d.scope));fillList();return}
  if(d.transfer){send('transfer',{job:+d.job,text:d.transfer});return}
  if(d.edit){editLink(+d.edit);return}
  if(d.todeck){const item=visits[+d.todeck];editCard(findLinkByUrl(item.url),{url:item.url,title:item.title});return}
  if(d.item){
   const n=+d.item;
   if(panel==='tablist'){openPanel('');activate(tabs[n]);return}
   const item=visits[n];
   if(!e.ctrlKey)openPanel('');navigate(item.url,e.ctrlKey);return;
  }
  if(d.remove&&panel==='history'){
   visits.splice(+d.remove,1);save('visits',visits);fillList();paintBar();return;
  }
 }
 if(tab&&find(tab.dataset.tab)!==current)activate(find(tab.dataset.tab));
});
for(const [form,input] of [['#omni','#address'],['#search','#query']]){
 $(form).onsubmit=e=>{e.preventDefault();if($(input).value.trim())navigate(urlFor($(input).value))};
}
$('#address').onfocus=e=>e.target.select();
$('#address').onblur=e=>e.target.value=current.url;
$('#panelBody').addEventListener('input',e=>{
 const t=e.target,k=t.dataset.set;
 if(t.id==='filter'){listLimit=pageRows();bookModeLimit=72;fillList();return}
 if(t.id==='notes'){$('#count').textContent=save('memo',t.value)?'Символов — '+t.value.length:'Не удалось сохранить заметку';return}
 if(!k)return;
 if(k==='welcomeName'){prefs[k]=safeText(t.value,32);storePrefs();return}
 if(k==='cap'&&+t.value&&!prefs.cap){confirmCap(+t.value);t.value=String(prefs.cap);return}
 prefs[k]=t.type==='checkbox'?t.checked:typeof defaults[k]==='number'?Number(t.value):t.value;
 if(t.type==='range'||t.type==='color'){
  if(t.type==='range')changeText($('#'+k+'Val'),t.value+t.dataset.unit);
  else syncStyle();
  if(k==='rimWidth')$('#widthHint').hidden=!!prefs.rimWidth;
  if(k==='rimTime')for(const opt of all('[data-pick=rimTime]'))opt.setAttribute('aria-pressed',String(opt.dataset.value===t.value));
  if(k.startsWith('rim')){skinColors(document.documentElement.style);requestRims()}else colors();
  clearTimeout(prefsTimer);prefsTimer=setTimeout(storePrefs,150);return;
 }
 apply();
 if(k==='clockMotion'&&prefs.clock)animateDigits(prefs.module==='time'?$('#time .pair:last-child'):$('#altDigits'));
 if(k==='match'&&prefs.match){syncSceneColors(prefs.wall);colors();storePrefs();syncStyle()}
 if(k==='shield'||k==='cosmetic'||k==='cap')refreshPanel();
 if(k==='zoom')for(const tab of tabs)tab.zoom=prefs.zoom;
 if(k==='railRight')layout();
 if(k==='restore'){if(prefs.restore)remember();else{clearTimeout(sessionTimer);sessionTimer=0;save('session',null)}}
 if(['clock','date','links','eco','rail','rimFollow','rim','welcome','rimExtra','dateStyle'].includes(k))refreshPanel();
});
$('#panelBody').addEventListener('change',e=>{
 const k=e.target.dataset.set;
 if((k==='dateStyle'||k==='face')&&styleOptions[k].includes(e.target.value)&&prefs[k]!==e.target.value){
  prefs[k]=e.target.value;applyWidgets();storePrefs();refreshPanel();
 }
 if(prefsTimer)storePrefs();
});
let moving;
document.addEventListener('dragstart',e=>{
 const b=e.target.closest('[draggable=true]');if(!b){e.preventDefault();return}
 if(b.dataset.tab===undefined)return;
 moving=['tab',+b.dataset.tab];
 e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','BadgerBrowser');
});
document.addEventListener('dragend',()=>moving=null);
document.addEventListener('dragover',e=>{if(moving)e.preventDefault()});
document.addEventListener('drop',e=>{
 e.preventDefault();if(!moving)return;
 const [key,from]=moving,target=e.target.closest(`[data-${key}]`);moving=null;if(!target)return;
 const to=+target.dataset[key];
 const i=tabs.indexOf(find(to)),j=tabs.indexOf(find(from));if(i<0||j<0||i===j)return;
 tabs.splice(i,0,tabs.splice(j,1)[0]);$('#tabs').replaceChildren(...tabs.map(t=>t.node));paintBar(true);remember();
});
$('#tabs').addEventListener('dblclick',e=>{
 const tab=e.target.closest('[data-tab]');
 if(tab&&e.button===0&&!e.target.closest('button')){e.preventDefault();closeTab(find(tab.dataset.tab))}
});
$('#tabs').onwheel=e=>{if(e.deltaY){e.preventDefault();$('#tabs').scrollLeft+=e.deltaY}};
document.addEventListener('auxclick',e=>{
 if(e.button!==1)return;
 const tab=e.target.closest('[data-tab]'),link=e.target.closest('[data-link]');
 if(tab)closeTab(find(tab.dataset.tab));else if(link)openTile(+link.dataset.link,true);
});


function hotkey(key){
 if(tabTarget){hideTabMenu(true);if(key==='esc')return}
 if(!$('#welcome').hidden){endWelcome();if(key==='esc')return}
 if($('#dialog').open){if(key==='esc')$('#dialog').close();return}
 switch(key){
  case 'address':focusBar();break;
  case 'close':closeTab(current);break;
  case 'prev':case 'next':activate(tabs[(tabs.indexOf(current)+(key==='next'?1:-1)+tabs.length)%tabs.length]);break;
  case 'esc':if(!$('#engines').hidden)$('#engines').hidden=true;else if(panel)openPanel('');else if(!current.url&&folderNow())goFolder(upId());else if(shot?.tab===current.id)action('endShot');else if(document.activeElement===$('#address'))$('#address').blur();else if(current.loading)send('stop');break;
  default:if(/^[1-9]$/.test(key))activate(tabs[key==='9'?tabs.length-1:+key-1]);else action(key);
 }
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();hotkey('esc')}
 if(e.key==='Enter'&&e.target.matches('[data-tab]'))activate(find(e.target.dataset.tab));
 if(e.altKey&&e.key==='Enter'&&['address','query'].includes(e.target.id)){
  e.preventDefault();navigate(urlFor(e.target.value),true);
 }
});
function receive({data:m}){
 if(!m||typeof m!=='object')return;
 const t=find(m.id);
 switch(m.type){
  case 'activity':{
   const background=!m.enabled;document.body.classList.toggle('windowInactive',background);
   if(background){hideTabMenu();hideTabHint()}
   requestRims();return;
  }
  case 'lostFocus':hideTabMenu();hideTabHint();return;
  case 'presented':introPresented=true;presentWelcome();showTime();return;
  case 'shield':receiveShield(m,t);return;
  case 'memory':lastSample=m;paintMemory();return;
  case 'trimmed':trimCount=m.count;paintMemory();return;
  case 'released':
   if(t&&t.url===m.url){
    Object.assign(t,{live:false,sleep:false,loading:false,back:false,forward:false,muted:false,audio:false,released:true});
    if(t===current)activate(t);else scheduleTab(t);
   }return;
  case 'snapshot':gotShot(m);return;
  case 'key':hotkey(m.key);return;
  case 'popup':if(http(m.url))fresh(m.url);return;
  case 'close':if(t)closeTab(t);return;
  case 'resize':maximized=m.max;setIcon($('#max'),m.max?'restore':'square',16);$('#max').title=m.max?'Восстановить':'Развернуть';layout();return;
  case 'info':toast(m.text);return;
  case 'download':transferChanged(m);return;
 }
 if(!t)return;
 switch(m.type){
  case 'state':{
   const prior=t.url, priorTitle=t.title;
   if(prior!==m.url&&http(m.url))t.url=m.url;
   if(prior!==t.url){t.fav='';if(t===current&&panel==='shield')refreshPanel()}
   t.title=safeText(m.title);t.back=!!m.back;t.forward=!!m.forward;t.loading=!!m.busy;
   t.sleep=!!m.sleep;t.audio=!!m.audio;t.muted=!!m.mute;t.zoom=m.zoom||t.zoom;
   if(m.visited)addHistory(t.url,t.title);
   if(prefs.restore&&(prior!==t.url||priorTitle!==t.title))remember(true);
   break;
  }
  case 'favicon':t.fav=/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(m.icon)?m.icon:'';if(t.fav){retainIcon(t);rememberSite(t)}break;
  case 'fail':t.failed=true;t.loading=false;t.live=false;break;
  default:return;
 }
 if(t===current)paintBar();else scheduleTab(t);
}
if(native){
 bridge.addEventListener('message',receive);
 $('#dragbar').onmousedown=e=>{if(e.button===0)send('drag')};
 
}
all('[data-i]').forEach(x=>{x.innerHTML=ico(x.dataset.i);if(x.title)x.setAttribute('aria-label',x.title)});
window.addEventListener('resize',()=>{layout();placeWidgets()});
new ResizeObserver(layout).observe($('#stage'));
if(!native){$('#home').append($('#modeQuick'));$('#rail').prepend($('.logo'))}
if(prefs.shuffle)randomScene();
links=readDeck(starter);installDeck();installOrganizers();initTools();
const session=native&&prefs.restore?load('session',null):null;
if(Array.isArray(session?.list)){
 for(const item of session.list.slice(0,80))makeTab(http(item.url),safeText(item.title));
}
const initial=tabs[session?.active]||tabs[0];
if(initial?.url){cold=true;homeVisible=false}
installSkin();startWelcome(false);
apply();renderLinks();activate(initial||makeTab());
// The native UI starts hidden. Send the first bounds without waiting for a paint.
if(native){cancelAnimationFrame(layoutRaf);measureStage()}
send('ready');

