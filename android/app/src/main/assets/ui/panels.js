"use strict";
const topRoute=()=>stack[stack.length-1];
function push(key,arg){
 if(finding)finishFind();
 holdSite();stack.push({key,arg});paintSheet();
}
function pop(){
 stack.pop();
 if(stack.length)paintSheet();else closeAll();
}
function closeAll(resume=true){
 stack.length=0;$('#sheet').hidden=true;$('#body').textContent='';$('#bar').textContent='';
 if(resume)display();
}
function confirmAction(title,text,label,fn){
 push('confirm',{title,text,label,fn});
}
const row=(action,icon,label,small='',id='',trailing='')=>`<button class="row" data-act="${action}" data-id="${esc(id)}">${ico(icon,22)}<span>${esc(label)}${small?`<small>${esc(small)}</small>`:''}</span>${trailing||ico('next',16)}</button>`;
const section=t=>`<h3>${esc(t)}</h3>`;
function toggle(key,title,detail='',value=prefs[key]){
 return `<button role="switch" aria-checked="${!!value}" class="row switch" data-act="toggle" data-id="${key}"><span>${esc(title)}${detail?`<small>${esc(detail)}</small>`:''}</span><b></b></button>`;
}
function options(key,values,selected=prefs[key]){
 const items=Array.isArray(values)?values:Object.entries(values);
 return `<div class="pills">${items.map(([id,title])=>`<button data-act="setting" data-pref="${key}" data-id="${esc(id)}" aria-pressed="${String(id)===String(selected)}">${esc(title)}</button>`).join('')}</div>`;
}
function menuHTML(){
 const items=[['new','tabPlus','Вкладка'],['bookmarks','bookmark','Закладки'],['history','history','История'],['downloads','download','Загрузки'],['notes','notes','Заметки'],['shield','shield','Защита']];
 if(active.url)items.push(['star','star',markForUrl(active.url)?'Закладка':'Сохранить'],['pin','pin','На главный'],['find','search','Найти']);
 return `<div class="menuGrid">${items.map(([a,i,l])=>`<button data-act="${a}">${ico(i,24)}${l}</button>`).join('')}</div>`+
 (active.url?`<div class="actions">${row('share','right','Поделиться','','',' ')}${row('copy','restore','Копировать','','',' ')}</div>`+
 toggle('desktop','Версия для ПК','',active.desktop):'')+
 row('look','palette','Оформление',prefs.customWallpaper?'Свои обои':themes[prefs.theme][1])+
 row('settings','gear','Настройки');
}
function tabsHTML(){
 return `<div class="actions"><button class="primary fill" data-act="new">${ico('plus')}Новая вкладка</button>${lastClosed.length?button('undo','restore','Вернуть закрытую вкладку','secondary'):''}</div>`+
 tabs.map(t=>`<div class="entry ${active===t?'chosen':''}"><button data-act="selectTab" data-id="${t.id}"><i class="badge">${t.url?iconFor(t.url,t.title):ico('home')}</i><span>${esc(t.title||host(t.url)||'Главная')}<small>${t.url?esc(host(t.url))+(t.desktop?' · ПК':'')+(t.live?'':' · спит'):'BadgerBrowser'}</small></span></button>`+
 button('closeTab','x','Закрыть вкладку','miniAct',`data-id="${t.id}"`)+`</div>`).join('')+
 (tabs.length>1?row('closeOthers','tabs','Закрыть остальные вкладки'):'');
}
function settingsHTML(){
 return row('engines','search','Поиск',engines[prefs.engine][0])+row('shield','shield','Блокировка рекламы',prefs.block?'Включена':'Отключена')+
 section('Память')+toggle('eco','Экономия ресурсов','Одна активная страница, без эффектов')+
 (prefs.eco?'':section('Держать в памяти')+options('cap',[[1,'1 сайт'],[2,'2 сайта'],[3,'3 сайта']]))+
 `<p>Остальные вкладки перезагрузятся при открытии. Введённый на них текст может пропасть.</p>`+
 section('Запуск')+toggle('welcome','Приветствие')+toggle('restore','Восстанавливать вкладки','Сохранять адреса при выходе')+
 section('Данные на телефоне')+toggle('history','Записывать историю','До 300 последних посещений')+
 row('eraseVisits','history','Очистить историю')+row('clear','trash','Удалить cookie и кэш')+row('about','info','О браузере','BadgerBrowser 1.0');
}
function shieldHTML(){
 const here=active.url&&new URL(active.url).hostname;
 return `<div class="shieldCard">${ico('shield',38)}<div><b>${active.url?active.blocked:ruleCount.toLocaleString('ru-RU')}</b><small>${active.url?'Запросов заблокировано на странице':ruleCount?'Доменов в локальном списке':'Загружаем локальные правила'}</small></div></div>`+
 toggle('block','Блокировать рекламу')+
 (here&&prefs.block?toggle('site','На этом сайте',here,isBlocked(active.url)):'')+
 `<p>Фильтр проверяет адреса ресурсов на телефоне. Реклама с того же домена, что и видео или статья, может остаться. Если сайт работает неверно, отключите фильтр для него.</p>`+
 (prefs.except.length?section('Исключения')+prefs.except.map(h=>row('unexcept','globe',h,'',h,ico('x',19))).join(''):'');
}
function looksHTML(){
 return toggle('game','Режим Game','Тёмная палитра и фигурные края')+
 row('clocks','clock','Часы и дата',names[prefs.clock]+' · '+dates[prefs.date])+
 section('Темы и обои')+`<div class="gallery">${themes.map((t,i)=>`<button class="theme" data-act="theme" data-id="${i}" style="background-image:linear-gradient(0deg,#080611ed,transparent 65%),url(${t[0]}.webp);background-position:${t[6]}% center;--tint:${t[2]}" aria-pressed="${prefs.theme===i}"><strong>${esc(t[1])}</strong>${prefs.theme===i?ico('check',16):''}</button>`).join('')}</div>`+
 row('wall','photo',prefs.customWallpaper?'Заменить обои':'Выбрать свои обои','JPG, PNG или WebP')+(prefs.customWallpaper?row('resetWall','refresh','Вернуть фон темы'):'')+
 (prefs.game?section('Форма элементов')+options('shape',{cut:'Срез',soft:'Мягкая',angle:'Грани',wave:'Ступень',round:'Капсула'}):'')+
 section('Контур поиска')+options('rim',{solid:'Цвет',gradient:'Градиент',off:'Скрыть'})+
 (prefs.rim==='off'?'':section('Толщина')+options('width',[[1,'Тонкая'],[1.5,'Средняя'],[3,'Толстая']]));
}
function clocksHTML(){
 return section('Виджет')+options('clock',names)+
 (prefs.clock==='focus'?section('Минуты фокуса')+options('focus',[[15,'15'],[25,'25'],[45,'45'],[60,'60']]):'')+
 (['watch','focus','day'].includes(prefs.clock)?'':toggle('seconds','Показывать секунды'))+
 toggle('center','Расположить по центру')+
 section('Дата')+options('date',dates)+
 section('Цвет акцента')+options('clockColor',{'':'Из темы','#ffffff':'Белый','#a4efff':'Лёд','#ffd275':'Золото','#fdaaff':'Неон'})+
 section('Смена цифр')+options('motion',{none:'Без эффекта',slide:'Сдвиг',flip:'Поворот',pulse:'Пульс'})+
 (prefs.eco?'<p>Эффекты отключены в режиме экономии.</p>':'')+`<div class="actions"><button data-act="dismiss" class="primary fill">Готово</button></div>`;
}
function entry(action,id,icon,title,sub,extra='',extraTitle=''){
 return `<div class="entry"><button data-act="${action}" data-id="${esc(id)}"><i class="badge">${icon}</i><span>${esc(title)}<small>${esc(sub)}</small></span></button>${extra?button(extra,extra==='editBook'?'pen':'x',extraTitle,'miniAct',`data-id="${esc(id)}"`):''}</div>`;
}
function searchResults(key,parent,q=''){
 const match=v=>!q||`${v.title} ${v.url||''}`.toLowerCase().includes(q.toLowerCase());
 const books=key==='bookmarks',addr=key==='address';
 const data=books?(q?lists.books:children('books',parent)):visits;
 const list=data.filter(match).slice(0,addr?8:data.length);
 return list.map(v=>{
  const id=books?v.id:visits.indexOf(v);
  const icon=v.dir?ico('folder',23):iconFor(v.url,v.title);
  const subtitle=v.dir?`В папке · ${children('books',id).length}`:
   host(v.url)+(books||addr?'':' · '+new Date(v.when).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}));
  return entry(books?'book':'visit',id,icon,v.title||host(v.url),subtitle,books?'editBook':addr?'':'forget',books?'Изменить':'Убрать из истории');
 }).join('')||(addr?'':`<p class="empty">${q?'Ничего не найдено':books?'Пока пусто. Добавьте закладку или папку.':'История пока пуста'}</p>`);
}
function libraryHTML(key,parent){
 const books=key==='bookmarks';
 return `<div class="actions"><input class="field fill" type="search" id="filter" placeholder="${books?'Поиск в закладках':'Поиск в истории'}" autocomplete="off">`+
 (books?button('booksFolder','newFolder','Создать папку','secondary')+button('booksAdd','plus','Добавить закладку','secondary'):button('eraseVisits','trash','Очистить историю','danger'))+'</div>'+
 (books?options('bookMode',{list:'Список',small:'Мелкая плитка',large:'Крупная плитка'}):'')+
 `<div id="results" class="${books?prefs.bookMode:'list'}">${searchResults(key,parent)}</div>`;
}
function paintSheet(keep=false){
 const route=topRoute(),{key,arg}=route;
 const titles={menu:'Меню',settings:'Настройки',tabs:`Вкладки · ${tabs.length}`,look:'Оформление',clocks:'Часы и дата',engines:'Поисковая система',history:'История',address:'Адрес и поиск',notes:'Заметки',bookmarks:'Закладки',link:'Ссылка',shield:'Защита',about:'О браузере'};
 let title=titles[key],html='';
 const box=$('#body'),pos=keep?box.scrollTop:0;
 switch(key){
  case 'menu':html=menuHTML();break;
  case 'settings':html=settingsHTML();break;
  case 'shield':html=shieldHTML();break;
  case 'tabs':html=tabsHTML();break;
  case 'look':html=looksHTML();break;
  case 'clocks':html=clocksHTML();break;
  case 'engines':html=Object.keys(engines).map(k=>`<button class="row" data-act="engine" data-id="${k}">${brand(k)}<span>${engines[k][0]}</span>${prefs.engine===k?ico('check',20):''}</button>`).join('');break;
  case 'bookmarks':
   if(arg&&item('books',arg))title=item('books',arg).title;
   html=libraryHTML(key,arg||'');break;
  case 'history':html=libraryHTML(key,'');break;
  case 'address':
   html=`<form class="actions" id="navigate"><input class="field fill" id="location" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" value="${esc(active.url)}"><button type="submit" class="primary" aria-label="Перейти">${ico('right',22)}</button></form><div id="results">${searchResults(key,'')}</div>`;break;
  case 'link':
   html=`<p class="path">${esc(arg)}</p>`+row('openLink','right','Открыть')+row('other','tabPlus','Открыть в новой вкладке')+row('star','star','В закладки')+row('copy','restore','Скопировать адрес')+row('share','right','Поделиться');break;
  case 'notes':html=`<textarea class="field" placeholder="Напишите что-нибудь…" maxlength="24000" id="notes">${esc(get('notes',''))}</textarea><p>Заметка автоматически сохраняется на телефоне.</p>`;break;
  case 'edit':title=labelForEdit(arg);html=editorHTML(arg);break;
  case 'confirm':title=arg.title;html=`<p>${esc(arg.text)}</p><div class="actions"><button class="secondary fill" data-act="pop">Отмена</button><button class="danger fill" data-act="confirm">${esc(arg.label)}</button></div>`;break;
  case 'about':
   html=`<div class="about"><img src="mark.png" alt="" width="62" height="62"><b>BadgerBrowser</b><small>Android · 1.0</small></div><p>Браузер на системном Android WebView. Вкладки, закладки и оформление хранятся на устройстве.</p>`+
    section('Быстрые действия')+'<p>Зажмите плитку для редактирования. Чтобы создать папку, удерживайте плитку и перетащите её на другую. Перетащите к левому краю плитки, чтобы вставить перед ней.</p><p>Нажмите на часы, чтобы поменять виджет. Удерживайте ссылку на странице для дополнительных действий.</p>'+section('Компоненты')+'<p>Фильтр HaGeZi Light, лицензия GPL-3.0. Шрифты Onest и Orbitron, лицензия SIL OFL 1.1.</p>'+row('filterSource','globe','Источник списка доменов','github.com/hagezi/dns-blocklists');
   break;
 }
 $('#sheet').hidden=false;$('#card').dataset.screen=key;
 $('#bar').innerHTML=(stack.length>1?button('pop','prev','Назад'):'')+`<h2>${esc(title)}</h2>`+button('dismiss','x','Закрыть');
 box.innerHTML=html;box.scrollTop=pos;loadCovers();
 if(key==='address'){
  const loc=$('#location');loc.focus();loc.select();
  loc.oninput=()=>$('#results').innerHTML=searchResults(key,'',loc.value.trim());
  $('#navigate').onsubmit=e=>{e.preventDefault();browse(addressFor(loc.value))};
 }
 if(key==='edit'){
  $('#edit').noValidate=true;$('#edit').onsubmit=e=>{e.preventDefault();saveEdit()};
 }
 if($('#filter'))$('#filter').oninput=e=>$('#results').innerHTML=searchResults(key,arg||'',e.target.value.trim());
 if(key==='notes')$('#notes').oninput=e=>put('notes',e.target.value);
 if(key==='tabs'&&$('.chosen'))$('.chosen').scrollIntoView({block:'nearest'});
}

let findDelay;
function startFind(){
 if(active.error){toast('Страница не загружена');return}
 closeAll();finding=true;
 $('#address').innerHTML=`<input placeholder="Найти на странице" id="findText" autocomplete="off" maxlength="512" enterkeyhint="next"><small id="found">0 / 0</small>`+button('matchBack','up','Назад')+button('matchNext','down','Вперёд')+button('finishFind','x','Закрыть');
 const field=$('#findText');field.focus();
 field.oninput=()=>{
  clearTimeout(findDelay);
  findDelay=setTimeout(()=>{
   if(!field.value)$('#found').textContent='0 / 0';
   send('find',{id:active.id,text:field.value});
  },130);
 };
 field.onkeydown=e=>{if(e.key==='Enter')send('next',{id:active.id,forward:true})};
}
function finishFind(){
 clearTimeout(findDelay);finding=false;send('find',{id:active.id,text:''});dock();
}
function update(pref,val){
 prefs[pref]=val;
 if(pref==='restore')saveTabs();
 if(pref==='focus')controlTimer(true);
 storePrefs();applyStyle();dock();
 if(stack.length)paintSheet(true);
}
function refreshFilter(){
 storePrefs();applyStyle();
 if(active.url){closeAll();send('reload',{id:active.id})}
 else paintSheet(true);
}
function toggleSetting(k){
 if(k==='desktop'){active.desktop=!active.desktop;saveTabs();choose(active,true);return}
 if(k==='block'){prefs.block=!prefs.block;refreshFilter();return}
 if(k==='site'){
   const h=new URL(active.url).hostname;
   if(prefs.except.includes(h))prefs.except=prefs.except.filter(v=>v!==h);
   else if(prefs.except.length<300)prefs.except.push(h);
   else {toast('Список исключений заполнен');return}
   refreshFilter();return
 }
 update(k,!prefs[k]);
}
function act(b){
 const {act:a,id,pref}=b.dataset,route=topRoute(),arg=route&&route.arg;
 const link=route&&route.key==='link'?arg:active.url;
 switch(a){
  case 'about':case 'shield':case 'look':case 'clocks':case 'engines':case 'menu':case 'settings':case 'notes':case 'history':case 'tabs':case 'address':case 'bookmarks':
   push(a,'');break;
  case 'game':toggleSetting('game');break;
  case 'run':case 'reset':controlTimer(a==='reset');break;
  case 'dismiss':closeAll();break;
  case 'pop':pop();break;
  case 'confirm':pop();arg.fn();break;
  case 'home':goHome();break;
  case 'new':addTab();break;
  case 'selectTab':choose(tabs.find(v=>v.id===+id));break;
  case 'closeTab':removeTab(+id);break;
  case 'undo':{
   if(tabs.length===60){toast('Сначала закройте вкладку');break}
   const old=lastClosed.shift();if(old)addTab(old.url,old.title,old.desktop);break
  }
  case 'closeOthers':confirmAction('Закрыть остальные?','Останется только текущая вкладка.','Закрыть',()=>{
   for(const t of tabs)if(t!==active)send('drop',{id:t.id});
   tabs=[active];saveTabs();closeAll();
  });break;
  case 'back':back();break;
  case 'forward':case 'stop':case 'reload':
   if(active.error)browse(active.url);else send(a,{id:active.id});break;
  case 'retry':browse(active.url);break;
  case 'downloads':closeAll();send('downloads');break;
  case 'star':{
   const mark=markForUrl(link);
   editor('books',mark&&mark.id||'',false,link,link===active.url?active.title||host(link):host(link));break;
  }
  case 'pin':editor('deck','',false,active.url,active.title||host(active.url),'');break;
  case 'copy':case 'share':send(a,{url:link});closeAll();break;
  case 'openLink':case 'other':browse(link,a==='other');break;
  case 'find':startFind();break;
  case 'matchBack':case 'matchNext':send('next',{id:active.id,forward:a==='matchNext'});break;
  case 'finishFind':finishFind();break;
  case 'up':openFolder(parentId('deck',folder));break;
  case 'folder':editor('deck','',true);break;
  case 'linkAdd':editor('deck');break;
  case 'editFolder':editor('deck',folder);break;
  case 'quick':if(!suppress)openQuick(id);suppress=false;break;
  case 'booksFolder':case 'booksAdd':editor('books','',a==='booksFolder','','',arg);break;
  case 'book':{
   const v=item('books',id);if(!v)return;
   if(v.dir)push('bookmarks',id);else browse(v.url);
   break;
  }
  case 'editBook':editor('books',id);break;
  case 'removeItem':
   arg.title=$('#label').value;if($('#url'))arg.url=$('#url').value;
   if($('#parent'))arg.parent=$('#parent').value;
   confirmAction(arg.dir?'Расформировать папку?':'Удалить запись?',arg.dir?'Содержимое переместится на уровень выше.':arg.title||arg.url,'Удалить',()=>deleteItem(arg));break;
  case 'image':choosePhoto(false);break;
  case 'removeImage':
   arg.photo=null;$('#artPreview').innerHTML=ico(arg.dir?'folder':'photo',28);b.hidden=true;break;
  case 'visit':if(visits[+id])browse(visits[+id].url);break;
  case 'forget':visits.splice(+id,1);put('history',visits);$('#results').innerHTML=searchResults('history','',$('#filter').value);break;
  case 'eraseVisits':
   if(!visits.length){toast('История уже пуста');return}
   confirmAction('Очистить историю?','Список посещённых страниц будет удалён с телефона.','Очистить',()=>{visits=[];put('history',visits);paintSheet();toast('История очищена')});break;
  case 'clear':
   confirmAction('Очистить cookie и кэш?','Все вкладки закроются. На сайтах может понадобиться повторный вход. Закладки, история и локальные хранилища сайтов останутся.','Очистить',()=>{
    send('clear');shownId=0;lastClosed=[];tabs=[newTab()];choose(tabs[0]);
   });break;
  case 'engine':prefs.engine=id;storePrefs();applyStyle();pop();break;
  case 'setting':update(pref,typeof prefs[pref]==='number'?Number(id):id);break;
  case 'toggle':toggleSetting(id);break;
  case 'unexcept':prefs.except=prefs.except.filter(v=>v!==id);refreshFilter();break;
  case 'theme':prefs.customWallpaper=false;update('theme',Number(id));break;
  case 'wall':choosePhoto(true);break;
  case 'resetWall':eraseImage('wall');update('customWallpaper',false);break;
  case 'filterSource':browse('https://github.com/hagezi/dns-blocklists',true);break;
 }
}
document.addEventListener('click',e=>{
 if(e.target===$('#sheet')){closeAll();return}
 const b=e.target.closest('button[data-act]');
 if(b&&!b.disabled)act(b);
});
$('#homeSearch').onsubmit=e=>{
 e.preventDefault();
 if(!$('#query').value.trim()){$('#query').focus();return}
 browse(addressFor($('#query').value));
};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();back()}});
all('[data-icon]').forEach(n=>n.innerHTML=ico(n.dataset.icon,22));
// Swiping over the title drops just the current sheet, without intercepting list scrolls.
let swipe;
$('#card').addEventListener('pointerdown',e=>{
 if(!e.target.closest('#bar,.grab')||e.target.closest('button'))return;
 swipe={id:e.pointerId,y:e.clientY,dy:0};
 $('#card').setPointerCapture(e.pointerId);
});
$('#card').addEventListener('pointermove',e=>{
 if(!swipe||e.pointerId!==swipe.id)return;
 swipe.dy=Math.max(0,e.clientY-swipe.y);
 if(!prefs.eco)$('#card').style.transform=`translateY(${swipe.dy}px)`;
});
function releaseSheet(e){
 if(!swipe||e.pointerId!==swipe.id)return;
 $('#card').style.transform='';
 if(swipe.dy>62&&e.type==='pointerup'&&stack.length)pop();
 swipe=null;
}
$('#card').addEventListener('pointerup',releaseSheet);
$('#card').addEventListener('pointercancel',releaseSheet);
const hour=new Date().getHours();
 
$('#hello').textContent=hour<5?'Доброй ночи':hour<12?'Доброе утро':hour<18?'Добрый день':'Добрый вечер';
applyStyle();renderDeck();dock();

