'use strict';

// Appearance state is shared by the native shell and the offline start page.
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const shapeNames={cut:'Срез',soft:'Мягкая',round:'Капсула',bevel:'Грани',slant:'Наклон',square:'Прямая',hex:'Призма',wing:'Крыло',dart:'Стрела',relay:'Импульс',armor:'Броня',pass:'Билет'};
const clockNames={air:'Воздух',score:'Табло',dial:'Орбита',blade:'Клинок',pulse:'Пульс',led:'Сегменты',split:'Дуэт',ruler:'Шкала',mk:'Mortal Kombat',sao:'Sword Art Online'};
const calendarNames={line:'Алмаз',pill:'Капсула',tag:'Билет',week:'Неделя',brackets:'Прицел',mk:'Mortal Kombat',sao:'Sword Art Online'};
const modules={time:'Часы',focus:'Фокус',watch:'Секундомер',day:'День'};
const motionNames={none:'Без анимации',slide:'Сдвиг',flip:'Поворот',pulse:'Пульс'};
const clockInks={theme:['Из темы','var(--a)','var(--b)'],honey:['Мёд','#ffd476','#ff7835'],ice:['Лёд','#8ef2ff','#7293ff'],laser:['Лазер','#f1acff','#a177ff'],mint:['Мята','#baf877','#39e7aa'],rose:['Роза','#ffb9d8','#ff5868']};
const minutesList=[5,10,15,25,45,60,90];
const skinDefaults={
 module:'time',clockTint:'theme',clockMotion:'slide',focusMinutes:25,
 tabShape:'cut',buttonShape:'cut',calendar:'line',
 rim:'gradient',rimWidth:1.5,rimFollow:true,rimA:'#ffbf65',rimB:'#ff5636',rimAngle:118,
 rimTime:5,rimDirection:'normal',rimExtent:40,rimPower:90,rimBeams:1,rimEase:'linear',rimExtra:true,
 welcome:true,welcomeName:'',welcomeLength:900
};
const skinKeys=Object.keys(skinDefaults).filter(k=>!k.startsWith('welcome'));
const skinOptions={
 module:Object.keys(modules),clockTint:Object.keys(clockInks),clockMotion:Object.keys(motionNames),focusMinutes:minutesList,
 widget:Object.keys(clockNames),tabShape:Object.keys(shapeNames),buttonShape:Object.keys(shapeNames),
 calendar:Object.keys(calendarNames),rim:['solid','gradient','flow'],rimDirection:['normal','reverse','alternate'],
 rimEase:['linear','ease-in-out'],rimBeams:[1,2,3],welcomeLength:[900,1100,1800,3000]
};
function checkSkin(v){
 for(const [k,lo,hi] of [['rimWidth',0,4],['rimTime',1,16],['rimAngle',0,360],['rimExtent',10,90],['rimPower',10,100]])v[k]=Math.min(hi,Math.max(lo,v[k]));
 v.welcomeName=safeText(v.welcomeName,32);
}
const contour={
 cut:'polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px)',
 bevel:'polygon(6px 0,calc(100% - 6px) 0,100% 6px,100% calc(100% - 6px),calc(100% - 6px) 100%,6px 100%,0 calc(100% - 6px),0 6px)',
 slant:'polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)'
};
// The same polygon supplies CSS and stroke geometry at any button width.
const angular={
 hex:(x,y,m)=>[[7,0],[x(7),0],[x(),m()],[x(7),y()],[7,y()],[0,m()]],
 wing:(x,y,m)=>[[0,0],[x(9),0],[x(),9],[x(5),y()],[0,y()],[4,m(3)]],
 dart:(x,y,m)=>[[0,0],[x(6),0],[x(),m()],[x(6),y()],[0,y()],[5,m()]],
 relay:(x,y,m)=>[[0,5],[5,0],[x(),0],[x(),m(-1)],[x(4),m(3)],[x(4),y()],[9,y()],[6,y(3)],[0,y(3)]],
 armor:(x,y,m)=>[[0,8],[4,8],[4,4],[8,4],[8,0],[x(),0],[x(),y(8)],[x(4),y(8)],[x(4),y(4)],[x(8),y(4)],[x(8),y()],[0,y()]],
 pass:(x,y,m)=>[[0,0],[x(),0],[x(),m(-5)],[x(4),m(-2)],[x(4),m(2)],[x(),m(5)],[x(),y()],[0,y()],[0,m(5)],[4,m(2)],[4,m(-2)],[0,m(-5)]]
};
for(const [k,build] of Object.entries(angular)){
 const end=(n=0)=>`calc(100% - ${n}px)`,mid=(n=0)=>`calc(50% + ${n}px)`;
 const css=v=>typeof v==='number'?v+'px':v;
 contour[k]='polygon('+build(end,end,mid).map(pt=>pt.map(css).join(' ')).join(',')+')';
}
const rounding={soft:'10px',round:'60px',square:'2px'};
// Pick one readable foreground for both ends of a user-defined gradient.
function actionContrast(root){
 const lum=hex=>[.2126,.7152,.0722].reduce((sum,k,i)=>{
  const x=parseInt(hex.slice(1+i*2,3+i*2),16)/255;
  return sum+k*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 },0);
 const light=lum(prefs.a)+lum(prefs.b)>.32;
 const stop=c=>light&&lum(c)<.21?`color-mix(in srgb,${c} 47%,white)`:!light&&lum(c)>.15?`color-mix(in srgb,${c} 55%,black)`:c;
 root.setProperty('--action-bg',`linear-gradient(var(--angle),${stop(prefs.a)},${stop(prefs.b)})`);
 root.setProperty('--action-ink',light?'#060812':'#fff');
}
function skinColors(root){
 actionContrast(root);
 for(const [key,shape] of [['tab',prefs.tabShape],['btn',prefs.buttonShape]]){
  root.setProperty('--'+key+'-clip',contour[shape]||'none');
  root.setProperty('--'+key+'-round',rounding[shape]||'0px');
 }
 for(const [key,value] of Object.entries({
  ra:prefs.rimFollow?'var(--a)':prefs.rimA,rb:prefs.rimFollow?'var(--b)':prefs.rimB,
  'rim-angle':prefs.rimAngle+'deg',rw:prefs.rimWidth+'px','rim-time':prefs.rimTime+'s',
  'rim-ease':prefs.rimEase,'rim-dir':prefs.rimDirection,'rim-power':prefs.rimPower/100
 }))root.setProperty('--'+key,value);
}
let usableBar=0,lastCount=-1,barGap=6;
function updateDensity(force=false){
 if(!native||(!force&&lastCount===tabs.length))return;
 lastCount=tabs.length;
 const crowded=lastCount>1&&usableBar>0&&(usableBar+barGap)/lastCount-barGap<98;
 const strip=$('#tabs');
 if(crowded!==strip.classList.contains('folded')){
  strip.classList.toggle('folded',crowded);
  // In compact mode only the tooltip and accessibility label need updates.
  if(!crowded)for(const tab of strip.children)changeText(tab.children[1],tab.getAttribute('aria-label'));
 }
 if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollToActive);
}
function installSkin(){
 if(native){
  const watch=new ResizeObserver(()=>{
   const area=$('#tabZone'),plus=$('#tabZone>[data-go=new]'),space=$('#dragbar');
   barGap=parseFloat(getComputedStyle(area).columnGap)||6;
   usableBar=area.clientWidth-plus.offsetWidth-2*barGap-(parseFloat(getComputedStyle(space).minWidth)||0);
   updateDensity(true);
  });
  watch.observe($('#tabZone'));watch.observe($('#tabZone>[data-go=new]'));
 }
 document.addEventListener('visibilitychange',()=>{
  document.body.classList.toggle('backgrounded',document.hidden);
  if(document.hidden)pauseWelcome();else{presentWelcome();requestRims()}
 });
 // Only a tile the user is interacting with needs a moving outline.
 const trackTile=e=>{
  if(prefs.rim!=='flow'||!prefs.rimExtra||!motionAllowed())return;
  const tile=e.target.closest('.link');
  if(tile&&!tile.contains(e.relatedTarget))requestRims();
 };
 for(const event of ['pointerover','pointerout','focusin','focusout'])$('#links').addEventListener(event,trackTile);
 reducedMotion.addEventListener('change',()=>{
  if(!motionAllowed()){for(const s of slides.values())s.anim.finish();$('#welcome').classList.add('staticGreeting')}
  requestRims();
 });
 $('#welcome').addEventListener('click',endWelcome);
 window.addEventListener('keydown',e=>{
  if($('#welcome').hidden||e.repeat||['Shift','Control','Alt','Meta'].includes(e.key))return;
  if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.stopImmediatePropagation();e.preventDefault()}
  endWelcome();
 },true);
}
// Negative outer margins keep the full-width contents stationary inside each drawer.
// A reversal starts from the computed position, including a partially opened panel.
const slides=new Map();
function slideTarget(){
 const rail=$('#rail'),drawer=$('#panel');
 return Math.max(1,$('#space').clientWidth-(rail.inert||rail.hidden?0:rail.offsetWidth)-(drawer.inert||drawer.hidden?0:drawer.offsetWidth));
}
function slideNode(node,show,done){
 const old=slides.get(node),rail=node.id==='rail',overlay=!rail&&innerWidth<=720;
 const prop=overlay?'transform':rail&&!prefs.railRight?'marginLeft':'marginRight';
 const currentStyle=old&&getComputedStyle(node);
 const partial=old?Number(currentStyle.opacity):show?0:1;
 const beginning=old&&old.prop===prop?currentStyle[prop]:null;
 if(old){old.anim.cancel();slides.delete(node)}
 const hidden=node.hidden;
 node.inert=!show;
 const finish=()=>{
  node.hidden=!show;node.classList.remove('sliding');done?.();layout();requestRims();
 };
 if(!current||!motionAllowed()||(!old&&hidden===!show)){finish();return}
 node.hidden=false;
 const width=node.offsetWidth;
 const at=f=>overlay?`translateX(${100*(1-f)}%)`:`${-width*(1-f)}px`;
 const from=beginning||at(partial);
 const to=at(show?1:0);
 node.classList.add('sliding');
 const duration=Math.max(92,(show?275:210)*Math.abs((show?1:0)-partial));
 const anim=node.animate([{[prop]:from,opacity:partial},{[prop]:to,opacity:show?1:0}],
  {duration,easing:show?'cubic-bezier(.28,.05,.19,1)':'cubic-bezier(.4,0,.35,1)',fill:'both'});
 slides.set(node,{anim,prop});
 anim.onfinish=()=>{
  if(slides.get(node)?.anim!==anim)return;
  slides.delete(node);anim.cancel();finish();
 };
 if(overlay){
  const tick=()=>{if(slides.get(node)?.anim===anim){layout();requestAnimationFrame(tick)}};
  tick();
 }
 layout();
}

// Seven-segment numerals have a fixed advance and need no extra font.
const ledParts=['M4 2H16','M18 4V16','M18 20V32','M16 34H4','M2 32V20','M2 16V4','M4 18H16'];
const ledNumbers=['012345','12','01643','01623','5612','05623','056234','012','0123456','012356'];
function ledText(part){
 return [...part].map(n=>`<svg viewBox="0 0 20 36" aria-hidden="true"><path d="${ledParts.join('')}" opacity=".13"/><path d="${[...ledNumbers[n]].map(i=>ledParts[i]).join('')}"/></svg>`).join('');
}
function writeLED(pair,part){
 if(pair.dataset.num===part)return;
 pair.dataset.num=part;pair.innerHTML=ledText(part);
}
function weekMarkup(now){
 const index=(now.getDay()+6)%7;
 return ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((d,i)=>`<b class="${i===index?'today':''}">${d}</b>`).join('');
}
// Locally drawn emblems. All colors and shapes are fixed here, never from site data.
function emblem(style){
 if(style==='mk')return `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none">
 <path fill="#240e0b" stroke="#fdad42" stroke-width="2.4" d="M32 2A30 30 0 1 1 2 32 30 30 0 0 1 32 2Z"/>
 <path fill="#d8441a" d="M13 44 6 33l6 3-4-10 5 4c2-9 12-16 20-16l-1 6c-13 3-19 17-11 27l-5-2 2 6Z"/>
 <path fill="#ffcd69" d="m52 13-7 9 2 2 8 3-6 7-6-4-8 1 8 3 6 3-11 1c9 3 11 8 9 12-4 5-13 7-21 4 14-4 12-8 6-10C15 38 17 26 31 19l-9-2 12-2-4-6 10 7 11-7-8 11Z"/>
 <path fill="#45160e" d="m36 24 9 1-3 3Zm-12 6 6 6-2-5 5-6Z"/>
 <path fill="#fff3b1" d="m39 25 4 .4-1.6 1.4Z"/>
 </svg>`;
 if(style==='sao')return `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none">
 <path fill="#092638" stroke="#82e8ff" stroke-width="2" d="m17 6 30 0 15 26-15 26H17L2 32Z"/>
 <path d="M19 11 8 31m37 22 11-20" stroke="#53c2ef" stroke-width="3"/>
 <path fill="#e1fbff" d="M32 7 37 19l-2 18 10-4-3 6-8 2v10h2l-4 6-4-6h2V41l-8-2-3-6 10 4-2-18Z"/>
 <path fill="#36bdef" d="M32 13v23l3-16Z"/><path fill="#29d1ff" d="m32 36 3 3-3 3-3-3Z"/>
 </svg>`;
 return '';
}
function clockOption([k,title]){
 const preview=k==='dial'?ico('clock',28):k==='pulse'?'<span class="ringPreview"></span>':emblem(k);
 const pair=x=>k==='led'?ledText(x):x;
 return `<button type="button" class="clockChoice" aria-label="${title}" data-widget="${k}" aria-pressed="${prefs.widget===k}"><span class="clockExample">${preview}<b>${pair('18')}</b><i>:</i><b>${pair('42')}</b></span>${title}</button>`;
}
function choice(key,value,inner,cl=''){
 return `<button type="button" class="pick ${cl}" data-pick="${key}" data-value="${value}" aria-pressed="${prefs[key]===value}">${inner}</button>`;
}
function shapes(key){
 return `<div class="shapes">${Object.entries(shapeNames).map(([k,label])=>choice(key,k,`<span style="clip-path:${contour[k]||'none'};border-radius:${rounding[k]||0}">${key==='tabShape'?ico('globe',13)+'<em></em>':ico('plus',14)}</span>${label}`)).join('')}</div>`;
}
function edgePreview(){
 return `<div class="trySurface"><span class="tryTab">${ico('grid',15)}Новая вкладка</span><span class="tryPlus">${ico('plus',17)}</span></div>`;
}
const edgeLooks={
 quiet:{label:'Тонкая',rim:'solid',rimWidth:1,rimExtra:false},
 prism:{label:'Призма',rim:'gradient',rimWidth:2,rimExtra:true},
 flash:{label:'Искра',rim:'flow',rimWidth:2,rimExtra:true},
 off:{label:'Без контура',rim:'solid',rimWidth:0,rimExtra:false}
};
function applyEdgeLook(key){
 const look=edgeLooks[key];if(!look)return;
 for(const k of Object.keys(skinDefaults))if(k.startsWith('rim'))prefs[k]=look[k]??skinDefaults[k];
 apply();refreshPanel();
}
function edgeStudio(){
 const flow=prefs.rim==='flow',solid=prefs.rim==='solid';
 return `${edgePreview()}
 <div class="lookRail">${Object.entries(edgeLooks).map(([k,x])=>`<button class="pick" data-edge="${k}"><i></i>${x.label}</button>`).join('')}</div>
 <h3>Тип линии</h3><div class="rimModes">${[['solid','Цвет'],['gradient','Градиент'],['flow','Движение']].map(([k,t])=>choice('rim',k,`<i></i>${t}`)).join('')}</div>
 ${range('rimWidth','Толщина',4,' px').replace('type="range"','type="range" step="0.5"')}
 <p class="stillNote" id="widthHint" ${prefs.rimWidth?'hidden':''}>Контур выключен. Увеличьте толщину или выберите готовый вариант.</p>
 ${check('rimFollow','Цвета из темы')}
 ${prefs.rimFollow?'':`<div class="paints"><input type="color" aria-label="Первый цвет обводки" data-set="rimA" value="${prefs.rimA}"><div class="ink" style="background:var(--rim-fill)"></div>${solid?'':`<input type="color" aria-label="Второй цвет обводки" data-set="rimB" value="${prefs.rimB}">`}</div>`}
 ${flow?`${motionAllowed()?'':'<p class="stillNote">Движение приостановлено. Проверьте экономный режим, анимации и настройки Windows.</p>'}
 <h3>Скорость</h3><div class="quickSet">${[[9,'Медленно'],[5,'Средне'],[2,'Быстро']].map(([s,l])=>choice('rimTime',s,l)).join('')}</div>`:''}
 ${check('rimExtra','Также на кнопках и плитках')}
 ${solid?'':`<details class="fineTune"><summary>Тонкая настройка</summary>
 ${range('rimAngle','Угол градиента',360,'°')}
 ${flow?`${range('rimTime','Время круга',16,' с',1)}
 ${step('rimDirection','Направление',prefs.rimDirection,[['normal','По часовой'],['reverse','Против часовой'],['alternate','Туда и обратно']])}
 ${step('rimEase','Скорость',prefs.rimEase,[['linear','Равномерная'],['ease-in-out','С разгоном']])}
 ${step('rimBeams','Число бликов',prefs.rimBeams,[[1,'Один'],[2,'Два'],[3,'Три']])}
 ${range('rimExtent','Длина блика',90,'%',10)}${range('rimPower','Яркость',100,'%',10)}
 <p>Блик движется по активной вкладке и строке поиска или адреса. На плитках он появляется при наведении.</p>`:''}
 </details>`}
 ${quick('saveLook','Сохранить свою тему','plus','primary')}${quick('resetRim','Вернуть исходную обводку','refresh')}`;
}
function skinPage(page){
 if(page==='clock'){
  const time=prefs.module==='time',focus=prefs.module==='focus';
  return `${check('clock','Показывать виджет')}${prefs.clock?`
   <div class="modGrid">${Object.entries(modules).map(([k,v],i)=>choice('module',k,ico(['clock','orbit','play','sun'][i],16)+v)).join('')}</div>
   ${focus?step('focusMinutes','Длительность',prefs.focusMinutes,minutesList.map(n=>[n,n+' мин']))+'<p>Изменение длительности сбросит отсчёт.</p>':''}
   ${time?'':prefs.module==='day'?'<p>Доля прошедшего дня по местному времени.</p>':'<p>Старт и пауза на самом виджете. Отсчёт сохраняется при смене вкладок до закрытия браузера.</p>'}
   <h3>Палитра виджета</h3><div class="inkGrid">${Object.entries(clockInks).map(([k,[name,a,b]])=>choice('clockTint',k,`<i style="background:linear-gradient(130deg,${a},${b})"></i>${name}`)).join('')}</div>
   ${step('clockMotion','Смена цифр',prefs.clockMotion,Object.entries(motionNames))}
   ${!motionAllowed()?'<p class="stillNote">Анимации отключены в браузере или в системе.</p>':''}
   ${time?`<div class="clockGrid">${Object.entries(clockNames).map(clockOption).join('')}</div>
   ${prefs.widget!=='led'?step('face','Шрифт',prefs.face,[['auto','По стилю часов'],['tech','Игровой'],['soft','Onest'],['mono','Моноширинный']]):''}
   ${check('seconds','Секунды')}`:''}
   ${range('clockSize','Размер цифр',120,'%',65)}`:''}
   ${check('clockGlass','Подложка виджета и даты')}${check('clockCenter','По центру сверху')}${row('calendar','Настроить дату','calendar')}`;
 }
  if(page==='calendar'){
  const formatted=dayStyles[prefs.dateStyle].format(new Date());
  return `${check('date','Показывать дату')}${prefs.date?`${step('dateStyle','Формат',prefs.dateStyle,[['full','День и месяц'],['short','Короткая'],['numeric','Цифры'],['year','С годом']])}
   <div class="datePicker">${Object.entries(calendarNames).map(([k,title])=>choice('calendar',k,`<span class="exDate"><i></i>${k==='pill'?ico('calendar',13):emblem(k)}<span>${formatted}</span><i></i>${k==='week'?`<span>${weekMarkup(new Date())}</span>`:''}</span><span>${title}</span>`)).join('')}</div>
   ${check('clockGlass','Подложка часов и даты')}${check('clockCenter','По центру сверху')}`:''}
   <p>Дату и часы можно использовать вместе или по отдельности.</p>${row('clock','Настроить часы','clock')}`;
 }
 if(page==='forms')return `${edgePreview()}${prefs.game?'':`<p>Форма вкладок и кнопок применяется в режиме Game. Его можно включить вверху.</p>`}
   <h3>Вкладки</h3>${shapes('tabShape')}<h3>Кнопки</h3>${shapes('buttonShape')}
   <p>Форму плиток быстрого доступа можно менять отдельно в разделе «Панели».</p>
   ${quick('saveLook','Сохранить свою тему','plus','primary')}`;
 if(page==='rim')return edgeStudio();
 if(page==='launch')return `<div class="startCard"><div><img src="mark.png" width="46" alt=""><b>Badger<span>Browser</span></b></div></div>
  ${check('welcome','Приветствие при запуске')}
  <label class="nameLabel" for="greetingName">Как к вам обращаться</label>
  <input class="field" id="greetingName" data-set="welcomeName" value="${esc(prefs.welcomeName)}" maxlength="32" autocomplete="off" placeholder="Можно оставить пустым">
  ${step('welcomeLength','Длительность',prefs.welcomeLength,[[900,'0,9 с'],[1100,'1,1 с'],[1800,'1,8 с'],[3000,'3 с']])}
  ${quick('replay','Посмотреть заставку','play','primary')}
  <p>Приветствие зависит от времени на компьютере. Нажмите Esc или щёлкните по заставке, чтобы пропустить. В экономном режиме и при отключённых анимациях заставка останется статичной.</p>`;
 return '';
}

// The outline and moving highlight share this geometry, including inset corners.
function rimPath(shape,w,h,inset,round,corner=7){
 const a=inset,x=w-a,y=h-a,c=Math.min(corner+a*.42,w*.4,h*.4);
 if(angular[shape]){
  const points=angular[shape]((n=0)=>w-2*a-n,(n=0)=>h-2*a-n,(n=0)=>h/2-a+n);
  return 'M'+points.map(([u,v])=>[u+a,v+a].join(' ')).join('L')+'Z';
 }
 if(shape==='cut')return `M${c} ${a}H${x}V${h-c}L${w-c} ${y}H${a}V${c}Z`;
 if(shape==='bevel')return `M${c} ${a}H${w-c}L${x} ${c}V${h-c}L${w-c} ${y}H${c}L${a} ${h-c}V${c}Z`;
 if(shape==='slant')return `M${a+6} ${a}H${x}L${x-6} ${y}H${a}Z`;
 const r=Math.max(0,Math.min(round,w/2,h/2)-a);
 return `M${a+r} ${a}H${x-r}a${r} ${r} 0 0 1 ${r} ${r}V${y-r}a${r} ${r} 0 0 1 ${-r} ${r}H${a+r}a${r} ${r} 0 0 1 ${-r} ${-r}V${a+r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}
const rims=new Map();
let rimFrame=0,rimId=0;
function requestRims(){
 if(!rimFrame)rimFrame=requestAnimationFrame(syncRims);
}
let resizingRim=0;
const rimWatch=new ResizeObserver(entries=>{
 // The viewBox scales automatically while a drawer is moving.
 if(slides.size)return;
 if(entries.every(({target})=>{
  const s=rims.get(target);return !s||s.size===target.offsetWidth+'/'+target.offsetHeight;
 }))return;
 clearTimeout(resizingRim);
 resizingRim=setTimeout(requestRims,70);
});
// Removing a DOM node does not cancel its infinite Web Animation. Keep handles
// even when the preview has been detached by a panel refresh.
function clearHighlights(svg){
 if(!svg.lane)return;
 for(const anim of svg.lane.effects)anim.cancel();
 svg.lane.remove();svg.lane=null;
}
function syncRims(){
 rimFrame=0;
 const extras=prefs.rimExtra;
 const animate=prefs.rim==='flow'&&motionAllowed()&&!document.hidden&&!document.body.classList.contains('windowInactive')&&$('#welcome').hidden&&!$('#dialog').open;
 document.body.classList.toggle('rimWide',extras);
 const targets=new Set(prefs.rimWidth?all([
  '.tryTab','.tryPlus',...(native?['#tabs .current','#omni']:[]),
  ...(!current?.url?['#search']:[]),
  ...(extras&&!current?.url&&animate?['#links .link:is(:hover,:focus-visible)>.tile']:[]),
  ...(extras?['#modeQuick','#customize',...(native?['#tabZone>[data-go=new]','.nav>[data-go=menu]']:[])]:[])
 ].join(',')):[]);
 let tabOutline=null;
 for(const [host,svg] of rims)if(!targets.has(host)){
  if(host.classList.contains('tab')&&targets.has(current?.node)){
   tabOutline=svg;svg.lane?.remove();
  }else clearHighlights(svg);
  svg.remove();rimWatch.unobserve(host);rims.delete(host);
 }
 for(const host of targets){
  if(!rims.has(host)){
   let svg=host.classList.contains('tab')?tabOutline:null;
   if(!svg){
    svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','edgePaint');svg.setAttribute('aria-hidden','true');
    svg.dataset.grad='edge'+(++rimId);svg.setAttribute('preserveAspectRatio','none');
   }
   host.append(svg);if(svg.lane)host.append(svg.lane);
   rims.set(host,svg);rimWatch.observe(host);
  }
 }
 // Measure before writing any geometry. A tab change reuses the previous
 // outline and its keyframes if the new active tab is the same size.
 const metrics=[];
 for(const host of targets){
  const w=host.offsetWidth,h=host.offsetHeight;
  if(w<5||h<5)continue;
  const tab=host.matches('.tryTab,.tab'),tile=host.matches('.tile');
  const shape=tile?document.body.dataset.shape:prefs.game?(tab?prefs.tabShape:prefs.buttonShape):'soft';
  const radius=tile||!prefs.game?parseFloat(getComputedStyle(host).borderTopLeftRadius)||0:parseFloat(rounding[shape]||0);
  const corner=tile?Math.max(8,Math.min(17,$('#stage').clientWidth*.01)):shape==='bevel'?6:7;
  const flow=animate&&(tab||tile||host.id==='search'||(host.id==='omni'&&!!current?.url));
  metrics.push({host,w,h,shape,radius,corner,flow,tile});
 }
 for(const values of metrics)drawRim(values);
}
function drawRim({host,w,h,shape,radius,corner,flow,tile}){
 const svg=rims.get(host);
 const key=[shape,w,h,radius,corner,prefs.rim,prefs.rimAngle,prefs.rimWidth,flow,
   ...(flow?[prefs.rimBeams,prefs.rimExtent,prefs.rimTime,prefs.rimDirection,prefs.rimEase]:[])].join('/');
 svg.size=w+'/'+h;
 if(svg.dataset.key===key)return;
 svg.dataset.key=key;
 const id=svg.dataset.grad,angle=prefs.rimAngle*Math.PI/180;
 const dx=Math.sin(angle),dy=-Math.cos(angle),length=Math.abs(w*dx)+Math.abs(h*dy);
 const ex=dx*length/2,ey=dy*length/2;
 const d=rimPath(shape,w,h,prefs.rimWidth/2,radius,corner);
 svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
 const grad=`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${w/2-ex}" y1="${h/2-ey}" x2="${w/2+ex}" y2="${h/2+ey}"><stop stop-color="var(--ra)"/><stop offset="1" stop-color="var(--rb)"/></linearGradient>`;
 svg.innerHTML=`<defs>${grad}</defs><path d="${d}" stroke="${prefs.rim==='solid'?'var(--ra)':`url(#${id})`}"/>`;
 clearHighlights(svg);
 if(!flow)return;
 // Cut a fixed ring out of the control. Only the small highlight inside moves.
 const outer=rimPath(shape,w,h,0,radius,corner);
 const inner=rimPath(shape,w,h,prefs.rimWidth,radius,corner);
 const lane=document.createElement('span');
 lane.className='rimLane';lane.effects=[];lane.setAttribute('aria-hidden','true');
 lane.style.clipPath=`path(evenodd, "${outer} ${inner}")`;
 const outline=svg.lastElementChild.cloneNode(false);
 const perimeter=outline.getTotalLength();
 if(!perimeter||!CSS.supports("clip-path",lane.style.clipPath))return;
 const beams=tile?1:prefs.rimBeams;
 const size=Math.max(14,Math.min(212,Math.sqrt(perimeter*12)*prefs.rimExtent/65/Math.sqrt(beams)));
 const points=[];
 // Split at bends only. Straight runs require just two transform keyframes.
 function at(t){return outline.getPointAtLength(perimeter*t)}
 function walk(t0,t1,p,q,depth){
  const mid=(t0+t1)/2,v=at(mid);
  if(depth<11&&(depth<2||Math.hypot(v.x-(p.x+q.x)/2,v.y-(p.y+q.y)/2)>.38)){
   walk(t0,mid,p,v,depth+1);walk(mid,t1,v,q,depth+1);
  }else points.push({offset:t0,transform:`translate3d(${p.x-size/2}px,${p.y-size/2}px,0)`});
 }
 walk(0,1,at(0),at(1),0);
 points.push({...points[0],offset:1});
 const duration=prefs.rimTime*1000;
 for(let i=0;i<beams;i++){
  const light=document.createElement('i');
  light.className='travel';light.style.width=light.style.height=size+'px';
  lane.append(light);
  lane.effects.push(light.animate(points,{duration,iterations:Infinity,direction:prefs.rimDirection,easing:prefs.rimEase,delay:-duration*i/beams}));
 }
 host.append(lane);svg.lane=lane;
}

// One local title sequence. The page and session start loading underneath it.
let welcomeTimer=0,welcomeFrame=0,welcomeFocus=null,introPresented=false;
// Count only time the user can see. WebView2 can load the entire document
// before its controller is visible. The first frame must not consume the intro.
function pauseWelcome(){
 cancelAnimationFrame(welcomeFrame);clearTimeout(welcomeTimer);
 welcomeFrame=welcomeTimer=0;
 const layer=$('#welcome');
 if(!layer.hidden)layer.classList.add('preparing');
}
function presentWelcome(){
 const layer=$('#welcome');
 if((native&&!introPresented)||layer.hidden||document.hidden||welcomeFrame||welcomeTimer)return;
 welcomeFrame=requestAnimationFrame(()=>{
  welcomeFrame=requestAnimationFrame(()=>{
   welcomeFrame=0;
   if(layer.hidden||document.hidden)return;
   layer.classList.remove('preparing');
   layer.classList.toggle('staticGreeting',!motionAllowed());
   welcomeTimer=setTimeout(endWelcome,prefs.welcomeLength);
  });
 });
}

function startWelcome(replay){
 const layer=$('#welcome');
 if(!replay&&!prefs.welcome){layer.hidden=true;document.body.classList.remove('booting');return}
 const now=new Date(),hour=now.getHours(),name=prefs.welcomeName.trim();
 const greeting=hour<5?'Доброй ночи':hour<12?'Доброе утро':hour<18?'Добрый день':'Добрый вечер';
 welcomeFocus=document.activeElement;
 $('#salute').textContent=greeting+(name?', '+name:'');
 $('#entryDay').textContent=initial?.url&&!replay?'Возвращаемся к открытым вкладкам':dayFormat.format(now);
 layer.style.setProperty('--intro-length',prefs.welcomeLength+'ms');
 layer.classList.add('preparing');layer.classList.toggle('staticGreeting',!motionAllowed());
 layer.hidden=false;document.body.classList.add('booting');
 $('#top').inert=true;$('#space').inert=true;
 send('intro',{enabled:true});
 presentWelcome();
 layer.querySelector('.skip').focus({preventScroll:true});
 if(replay)requestRims();
}
function endWelcome(){
 const layer=$('#welcome');if(!layer||layer.hidden)return;
 layer.hidden=true;pauseWelcome();layer.classList.remove('preparing','staticGreeting');
 document.body.classList.remove('booting');
 $('#top').inert=false;$('#space').inert=false;
 send('intro',{enabled:false});requestRims();showTime();
 if(welcomeFocus?.isConnected&&welcomeFocus!==document.body)welcomeFocus.focus({preventScroll:true});
 welcomeFocus=null;
}
 