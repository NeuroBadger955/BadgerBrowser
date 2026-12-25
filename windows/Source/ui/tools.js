'use strict';
let exceptions=[],personalRules='',lastOptions='',shieldData={},lastSample,baseSample,trimCount=null;
function initTools(){
 const allow=load('except',[]),rules=load('rules','');
 if(Array.isArray(allow))exceptions=allow.filter(s=>typeof s==='string'&&s.length<256).slice(0,500);
 if(typeof rules==='string')personalRules=rules.slice(0,65536);
}
function siteOf(url){if(!url)return '';try{return new URL(url).hostname.toLowerCase().replace(/\.$/,'')}catch{return ''}}
function syncShield(){
 if(!native)return;
 const options={enabled:prefs.shield,cosmetic:prefs.cosmetic,text:exceptions.join('\n'),rules:personalRules};
 const signature=JSON.stringify(options);
 if(signature!==lastOptions){lastOptions=signature;send('shield',options)}
 paintShield();
}
function receiveShield(m,t){
 const rebuild=t&&t===current&&panel==='shield'&&t.filtered!==m.available;
 shieldData=m;
 if(t){t.blocks=m.count;t.filtered=m.available}
 if(rebuild)refreshPanel();
 paintShield();
}
let shieldKey='';
function paintShield(){
 if(!native)return;
 const blocks=current?.blocks||0,site=siteOf(current?.url);
 const active=prefs.shield&&!exceptions.includes(site)&&current?.filtered!==false;
 const key=active+'/'+blocks;
 if(key!==shieldKey){
  const button=$('#shield'),badge=button.querySelector('small');
  shieldKey=key;button.classList.toggle('enabled',active);
  changeText(badge,blocks>99?'99+':String(blocks));badge.hidden=!active||!blocks;
  button.title=active?'Блокировщик · Запросов заблокировано — '+blocks:'Блокировка выключена';
 }
 if(panel==='shield'&&$('#blockCount')){
  changeText($('#blockCount'),blocks.toLocaleString('ru-RU'));
  changeText($('#totalCount'),Number(shieldData.total||0).toLocaleString('ru-RU'));
  changeText($('#domainCount'),shieldData.entries?Number(shieldData.entries).toLocaleString('ru-RU'):'файл не загружен');
 }
}
function shieldPanel(){
 const site=siteOf(current?.url),skip=exceptions.includes(site);
 return `<div class="shieldHero"><div>${ico('shield',29)}<span>${!prefs.shield?'Выключен':skip?'Исключение':current?.filtered===false?'Фильтр недоступен':'Защита включена'}</span></div>
 <div class="stats"><div><b id="blockCount">0</b><small>На странице</small></div><div><b id="totalCount">0</b><small>За сеанс</small></div></div></div>
 <p>Счётчики показывают заблокированные сетевые запросы. Скрытые элементы не учитываются.</p>
 ${check('shield','Блокировать рекламные запросы')}
 ${prefs.shield?check('cosmetic','Скрывать рекламные блоки'):''}
 ${site&&prefs.shield?`<div class="box exception"><b>${esc(site)}</b>${quick('except',skip?'Включить на сайте':'Отключить на сайте','shield')}
 <p>Для полного применения обновите страницу после сохранения работы.</p></div>`:''}
 <h3>Правила</h3><div class="row"><span>HaGeZi Light</span><output id="domainCount"></output></div>
 <p>Локальный список адресов рекламы и трекеров. Содержит также домены статистики. Реклама внутри общего видеопотока может оставаться.</p>
 ${quick('rules','Мои домены','pen')}
 ${exceptions.length?`<h3>Исключения</h3>${exceptions.map(s=>`<div class="exceptRow"><span>${esc(s)}</span><button class="icon" data-restore-site="${esc(s)}" title="Удалить исключение">${ico('x',16)}</button></div>`).join('')}`:''}`;
}
function toggleException(){const site=siteOf(current?.url);if(site)updateExceptions(site)}
function updateExceptions(site){
 const next=exceptions.includes(site)?exceptions.filter(s=>s!==site):exceptions.concat(site);
 if(next.length>500){toast('Слишком много исключений');return}
 if(save('except',next)){exceptions=next;syncShield();refreshPanel()}
}
function editRules(){
 modal(`<h2>${ico('shield',21)}Мои домены</h2>
 <p>Введите по одному домену в строке, без путей и звёздочек. Запросы к нему и поддоменам будут блокироваться на других сайтах.</p>
 <textarea id="rulesText" rows="8" placeholder="ads.example.org" maxlength="65536" spellcheck="false">${esc(personalRules)}</textarea><p id="problem" role="alert"></p>
 <div class="actions"><button class="soft" type="button" data-go="cancel">Отмена</button><button class="primary">Сохранить</button></div>`,()=>{
  const out=new Set();
  for(const raw of $('#rulesText').value.split(/\n/)){
   const line=raw.trim();if(!line)continue;
   const host=siteOf(http('https://'+line));
   if(!host||host.length>253||!host.includes('.')||!/^[-.\p{L}\d]+$/u.test(line)||host.split('.').some(s=>!s.length||s.length>63||s.startsWith('-')||s.endsWith('-'))){
    $('#problem').textContent='Проверьте домен «'+safeText(raw,50)+'»';return false;
   }
   out.add(host);
  }
  const value=[...out].join('\n');
  if(value.length>65536){$('#problem').textContent='Список слишком большой';return false}
  if(!save('rules',value))return false;
  personalRules=value;syncShield();refreshPanel();
 });
}
const mb=n=>(n/1048576).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МиБ';
function memoryPanel(){
 return `<div class="memHero"><div>${ico('memory',21)}<b>Память браузера</b><button class="icon" data-go="memory" title="Обновить замер">${ico('refresh',18)}</button></div>
 <div id="memText" role="status"></div><button class="soft wide" data-go="baseline">Запомнить замер</button></div>
 ${step('cap','Держать в памяти',prefs.cap,[[0,'Без лимита'],[4,'4 страницы'],[8,'8 страниц'],[12,'12 страниц']])}
 <p>Сверх выбранного числа выгружаются подходящие страницы после минуты в фоне. Они загрузятся заново при открытии. Лимит мягкий.</p>
 ${quick('trim','Выгрузить фоновые страницы','sleep')}
 <p id="trimResult"></p>`;
}
function paintMemory(){
 const el=$('#memText');if(!el)return;
 const m=lastSample;
 $('[data-go=baseline]').disabled=!m||m.error||m.read!==m.all;
 if(!m||m.error||!m.read){el.textContent=m?'Замер недоступен.':'Идёт замер…';return}
 const exact=m.resident>0,key=exact?'resident':'commit';
 const diff=baseSample&&m.read===m.all&&baseSample[key]>0?m[key]-baseSample[key]:null;
 el.innerHTML=`<strong>${mb(m[key])}</strong>
 <small>${exact?'Частная память в ОЗУ':'Частная выделенная память, включая выгруженную на диск'}</small>
 <p>Процессов измерено — ${m.read} из ${m.all}. Открытых движком страниц — ${m.views}. Выгружено за сеанс — ${m.evicted}.</p>
 ${diff!==null?`<span>От замера ${mb(baseSample[key])} · ${diff>0?'+':''}${mb(diff)}</span>`:''}`;
 if(trimCount!==null)$('#trimResult').textContent=trimCount===-2?'Предыдущая проверка ещё идёт. Повторите немного позже.':trimCount<0?'Проверяем фоновые страницы…':`Выгружено страниц — ${trimCount}.`;
}
const caution='Выгруженные вкладки останутся в списке. При возврате страница загрузится заново. Положение прокрутки и несохранённые данные могут потеряться. Сохраните важную работу. Исключить вкладку можно через «Все вкладки».';
function confirmCap(cap){
 ask('Включить выгрузку?',caution,()=>{prefs.cap=cap;apply();refreshPanel()},'Включить');
}
function confirmTrim(){
 ask('Выгрузить фоновые страницы?',caution,()=>{
  if(!baseSample&&lastSample?.read&&lastSample.read===lastSample.all)baseSample=lastSample;
  trimCount=-1;paintMemory();send('trim');
 },'Выгрузить');
}
// A navigation away from Home need not retain a decoded wallpaper or dozens of previews.
let homeTimer=0,cold=false,homeVisible=true,lastScroll=0,homeDelay=0;
function homeMemory(home){
 const delay=prefs.eco?4000:30000;
 if(!native||home===homeVisible&&(home||cold||homeDelay===delay))return;
 homeDelay=delay;homeVisible=home;clearTimeout(homeTimer);
 if(home){
  if(cold){cold=false;setWallpaper();renderLinks();$('#links').scrollTop=lastScroll}
  return;
 }
 homeTimer=setTimeout(()=>{
  if(!current?.url||homeVisible)return;
  cold=true;wallTicket++;wallKey='';imageWatch.disconnect();
  $('#wall').replaceChildren();$('#links').replaceChildren();
 },delay);
}

