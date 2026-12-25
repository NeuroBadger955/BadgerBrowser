'use strict';

// Cards and folders keep stable IDs when moved. Read previous profiles in place.
const deckLimit=60;
const uid=()=>crypto.randomUUID();
const imageKey=s=>typeof s==='string'&&/^[\da-f-]{36}$/i.test(s)?s:'';
function readDeck(starter){
 const current=load('deck4',null);
 const raw=Array.isArray(current)?current:load('deck',null);
 const input=Array.isArray(raw)?raw:getList('links',starter);
 let count=0;
 const ids=new Set();
 function idOf(x){const key=imageKey(x.id);const id=key&&!ids.has(key)?key:uid();ids.add(id);return id}
 function entry(x){
  if(!x||!http(x.url)||count>=deckLimit)return null;
  count++;
  return {id:idOf(x),title:safeText(x.title,60)||host(x.url),url:http(x.url),kind:['page','photo'].includes(x.kind)?x.kind:'logo',cover:imageKey(x.cover),icon:imageKey(x.icon)};
 }
 function readLevel(list){
  const out=[];
  for(const x of list){
   if(Array.isArray(x?.items))out.push({id:idOf(x),title:safeText(x.title,48)||'Папка',cover:imageKey(x.cover),items:readLevel(x.items)});
   else{const item=entry(x);if(item)out.push(item)}
  }
  return out;
 }
 const out=readLevel(input);
 if(!Array.isArray(current))save('deck4',out);
 return out;
}
let folderId='',deckExpanded=false;
const flatLinks=()=>flatten(links).filter(x=>x.url);
const folderNow=()=>treeFolder(links,folderId);
const onDeck=()=>folderNow()?.items||links;
const findLink=id=>flatLinks().find(x=>x.id===id);
let deckDb;
function imageDb(){
 return deckDb??=new Promise((resolve,reject)=>{
  const request=indexedDB.open('BadgerCovers',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('images');
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>resolve(request.result);
 });
}
async function imageRecord(key,data){
 if(!imageKey(key))return '';
 const db=await imageDb();
 return new Promise((resolve,reject)=>{
  const read=data===undefined,tx=db.transaction('images',read?'readonly':'readwrite'),store=tx.objectStore('images');
  const req=read?store.get(key):data===null?store.delete(key):store.put(data,key);
  tx.oncomplete=()=>resolve(req.result||'');
  tx.onabort=tx.onerror=()=>reject(tx.error);
 });
}
const safeImage=s=>typeof s==='string'&&s.length<1200000&&/^data:image\/(webp|jpeg|png);base64,[a-z\d+/=]+$/i.test(s);
async function displayImage(el){
 imageWatch.unobserve(el);
 const key=el.dataset.picture;
 try{
  const data=await imageRecord(key);
  if(!el.isConnected||!safeImage(data)||el.dataset.picture!==key)return;
  const image=new Image();image.alt='';image.draggable=false;image.decoding='async';
  image.src=data;await image.decode();
  if(el.isConnected&&el.dataset.picture===key){el.replaceChildren(image);el.classList.add('loaded')}
 }catch{} // A missing cover keeps its local logo or initials.
}
const imageWatch=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries)if(isIntersecting)displayImage(target);
},{rootMargin:'120px'});
function removeImage(id){if(id)imageRecord(id,null).catch(()=>{})}
function mutateDeck(change,paint=true){
 const old=structuredClone(links);
 change();
 if(flatLinks().length>deckLimit||!save('deck4',links)){
  links=old;return false;
 }
 if(!folderNow())folderId='';
 if(paint)renderLinks();
 return true;
}
const pendingIcons=new Set();
async function retainIcon(t){
 if(!t?.fav||!safeImage(t.fav))return;
 const url=t.url,image=t.fav;
 const missing=flatLinks().filter(x=>!x.icon&&x.kind==='logo'&&host(x.url)===host(url)&&!brandFor(x.url));
 for(const x of missing){
  if(pendingIcons.has(x.id))continue;
  pendingIcons.add(x.id);
  const key=uid();
  try{
   await imageRecord(key,image);
   const item=findLink(x.id);
   if(!item||item.icon||host(item.url)!==host(url)||!mutateDeck(()=>item.icon=key,false)){removeImage(key);continue}
   for(const elem of all(`[data-card="${x.id}"] .artSlot:not(.photo)`)){
    elem.dataset.picture=key;imageWatch.observe(elem);
   }
  }catch{}finally{pendingIcons.delete(x.id)}
 }
}
function cardArt(x){
 const photo=x.kind!=='logo'&&x.cover;
 const img=photo||(!brandFor(x.url)&&x.icon);
 return `<span class="artSlot ${photo?'photo':''}" ${img?`data-picture="${img}"`:''}>${markFor(x.url,x.title)}</span>`;
}
function cardView(x){
 if(!x.items)return cardArt(x);
 const count=`<span class="folderCount">${ico('folder',14)}${x.items.length}</span>`;
 if(x.cover)return `<span class="artSlot photo folderArt" data-picture="${x.cover}">${ico('folder',26)}</span>${count}`;
 return `<span class="folderGrid">${x.items.slice(0,4).map(item=>`<span data-card="${item.id}">${item.items?ico('folder',17):cardArt(item)}</span>`).join('')}</span>${count}`;
}
function renderLinks(){
 if(cardMove)dragDone();
 if(cold&&!homeVisible)return;
 const folder=folderNow(),list=onDeck(),count=flatLinks().length;
 const tools=$('#deckTools'),grid=$('#links');
const route=treePath(links,folderId);
 const steps=route.slice(-3,-1).map(x=>`<button class="crumb" data-up="${x.id}" title="${esc(x.title)}">${esc(x.title)}</button>${ico('next',13)}`).join('');
 const title=folder?`<button class="deckBtn" data-up="" aria-label="Все ссылки" title="Все ссылки">${ico('grid',16)}</button><button class="deckBtn" data-go="upFolder" title="На уровень выше">${ico('left',17)}</button>${steps}<button class="deckTitle" data-go="editFolder" title="Изменить папку"><b>${esc(folder.title)}</b>${ico('pen',14)}</button>`:`<span class="deckTitle"><i></i>Быстрый доступ</span>`;
 tools.innerHTML=`${title}<span class="rule"></span><span class="deckCount" title="Всего ссылок">${count} / ${deckLimit}</span>
 <button class="deckBtn" data-go="makeFolder" title="Создать папку" aria-label="Создать папку">${ico('newFolder',17)}<span>Папка</span></button>
 <button class="deckBtn" data-go="addLink" ${count>=deckLimit?'disabled':''} title="${count>=deckLimit?'Достигнут лимит в 60 ссылок':'Новая ссылка'}">${ico('plus',18)}<span>Добавить</span></button>
 <button class="deckBtn" id="expandDeck" data-go="expandDeck" hidden></button>`;
 imageWatch.disconnect();
 grid.innerHTML=list.map((x,i)=>`<div class="short${x.items?' folder':''}" draggable="false" data-link="${i}" data-card="${x.id}">
  <button class="link" data-openlink="${i}" title="${esc(x.title+(x.items?' · Папка':' · '+host(x.url)))}" aria-label="${esc(x.title)}">
    <span class="tile">${cardView(x)}<span class="name">${esc(x.title)}</span></span>
  </button>
  <button class="edit" data-edit="${i}" title="${x.items?'Изменить папку':'Изменить ссылку'}">${ico('pen',14)}</button>
  ${folder?`<button class="edit out" data-lift="${i}" title="Вынести на уровень выше">${ico('exitFolder',15)}</button>`:''}
 </div>`).join('')||`<button class="emptyDeck" data-go="makeFolder">${ico('newFolder')}Создать папку</button>`;
 for(const el of grid.querySelectorAll('[data-picture]'))imageWatch.observe(el);
 if(prefs.rim==='flow'&&prefs.rimExtra)requestRims();
 updateDeck();
}
function updateDeck(){
 const deck=$('#deck'),btn=$('#expandDeck');
 if(!btn||deck.hidden||$('#home').hidden)return;
 const columns=parseInt(getComputedStyle(deck).getPropertyValue('--columns'))||8;
 const hide=onDeck().length<=columns;
 if(btn.hidden===hide&&btn.getAttribute('aria-expanded')===String(deckExpanded))return;
 btn.hidden=hide;
 if(btn.hidden)deckExpanded=false;
 deck.classList.toggle('expanded',deckExpanded);
 btn.title=deckExpanded?'Свернуть ссылки':'Развернуть ссылки';
 btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-expanded',String(deckExpanded));
 setIcon(btn,deckExpanded?'down':'up',17);
}
function goFolder(id){
 folderId=id||'';deckExpanded=false;renderLinks();$('#links').scrollTop=0;
}
function openTile(i,newTab){
 const item=onDeck()[i];if(!item)return;
 if(item.items)goFolder(item.id);else navigate(item.url,newTab);
}
function upId(){return treePath(links,folderId).at(-2)?.id||''}
function moveOut(i,to=upId()){
 const f=folderNow();if(!f?.items[i])return;
 mutateDeck(()=>{
  if(to===upId()){
   const list=branch(links,to);list.splice(list.indexOf(f)+1,0,...f.items.splice(i,1));
  }else moveTo(links,f.items[i],treeFolder(links,to));
 });
}
function renameFolder(f){folderDialog(false,f)}
// Do not depend on WebView2 delivering a native drag/drop for nested buttons.
// Capture the pointer but hit-test the element actually under the pointer.
let cardMove=null,dropTarget=null,deckFrame=0,skipTileClick=false;
function clearDrop(){
 dropTarget?.classList.remove('join','before','after','bookDrop','receiving');dropTarget=null;
}
function dragDone(){
 const move=cardMove;cardMove=null;
 cancelAnimationFrame(deckFrame);deckFrame=0;clearDrop();
 if(!move)return;
 if(move.active){
  move.node.classList.remove('carried');move.ghost.remove();
  document.body.classList.remove('draggingTile');
  skipTileClick=true;setTimeout(()=>{skipTileClick=false},220);
 }
 if(move.link.hasPointerCapture(move.pointer))move.link.releasePointerCapture(move.pointer);
}
function tileTarget(move){
 const hit=document.elementFromPoint(move.x,move.y);if(!hit)return;
 const node=hit.closest('[data-link]');
 if(node){
  if(node===move.node)return;
  const to=Number(node.dataset.link),dest=move.list[to];if(!dest)return;
  const r=node.getBoundingClientRect(),pos=(move.x-r.left)/r.width;
  const group=(dest.items||!move.item.items)&&pos>.14&&pos<.86;
  return {node,dest,op:group?'join':pos<.5?'before':'after'};
 }
 const crumb=hit.closest('[data-up],[data-go=upFolder]');
 if(crumb&&folderNow())return {node:crumb,op:'bookDrop',up:crumb.dataset.up??upId()};
 if(!move.item.url)return;
 const rail=hit.closest('#rail');
 if(rail)return {node:rail,op:'receiving',rail:true};
 if(panel==='bookmarks'&&hit.closest('#panelBody')){
  const mark=hit.closest('[data-bpath],[data-book]');
  const id=mark?.dataset.bpath??mark?.dataset.book??bookId;
  return {node:mark||$('#bookPath'),op:'bookDrop',book:treeFolder(marks,id)?.id??(id?bookId:'')};
 }
}
function drawTileMove(){
 deckFrame=0;
 const move=cardMove;if(!move?.active)return;
 const grid=$('#links'),r=grid.getBoundingClientRect();
 let more=false;
 if(move.x>=r.left&&move.x<=r.right&&move.y>=r.top&&move.y<=r.bottom){
  const step=move.y<r.top+22?-9:move.y>r.bottom-22?9:0;
  if(step&&grid.scrollHeight>grid.clientHeight){
   const old=grid.scrollTop;grid.scrollTop+=step;more=old!==grid.scrollTop;
  }
 }
 const target=tileTarget(move);
 if(target?.node!==dropTarget||(target&&!target.node.classList.contains(target.op))){
  clearDrop();
  if(target){dropTarget=target.node;dropTarget.classList.add(target.op)}
 }
 move.ghost.style.transform=`translate3d(${Math.min(innerWidth-168,move.x+15)}px,${Math.min(innerHeight-48,move.y+14)}px,0)`;
 if(more)deckFrame=requestAnimationFrame(drawTileMove);
}
function beginTileMove(m){
 m.active=true;
 try{m.link.setPointerCapture(m.pointer)}catch{} // Window listeners also handle release.
 m.node.classList.add('carried');document.body.classList.add('draggingTile');
 m.ghost=document.createElement('div');m.ghost.className='dragCard';m.ghost.setAttribute('aria-hidden','true');
 m.ghost.innerHTML=(m.item.items?ico('folder',20):siteIcon(m.item))+`<b>${esc(m.item.title)}</b>`;
 document.body.append(m.ghost);
}
function finishTileMove(e){
 const move=cardMove;if(!move||move.pointer!==e.pointerId)return;
 if(!move.active)return dragDone();
 e.preventDefault();move.x=e.clientX;move.y=e.clientY;
 const target=tileTarget(move);dragDone();
 if(!target||move.list!==onDeck()||move.list[move.i]!==move.item)return;
 if(target.rail){pinRail(move.item);return}
 if(target.book!==undefined){addBookmark(move.item,target.book);return}
 if(target.up!==undefined){moveOut(move.i,target.up);return}
 const {dest,op}=target;
 if(!move.list.includes(dest)||dest===move.item)return;
 const ok=mutateDeck(()=>dropIn(move.list,move.item,dest,op));
 if(ok&&op==='join')toast(dest.items?'Добавлено в папку «'+dest.title+'»':'Папка создана. Щёлкните правой кнопкой, чтобы изменить название и обложку.');
}
function installDeck(){
 const grid=$('#links');
 grid.addEventListener('scroll',()=>{if(!cold&&homeVisible)lastScroll=grid.scrollTop},{passive:true});
 grid.oncontextmenu=e=>{
  const node=e.target.closest('[data-link]');if(!node)return;
  e.preventDefault();if(!cardMove?.active)editLink(+node.dataset.link);
 };
 grid.ondragstart=e=>e.preventDefault();
 document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  dragDone();skipTileClick=false;
  const link=e.target.closest('#links .link');if(!link)return;
  const node=link.closest('[data-link]'),i=Number(node.dataset.link),list=onDeck();
  if(!list[i])return;
  cardMove={node,i,item:list[i],list,link,pointer:e.pointerId,x:e.clientX,y:e.clientY,active:false};
 },true);
 window.addEventListener('pointermove',e=>{
  const m=cardMove;if(!m||m.pointer!==e.pointerId)return;
  if(!(e.buttons&1)||!m.node.isConnected){dragDone();return}
  if(!m.active){
   if(Math.hypot(m.x-e.clientX,m.y-e.clientY)<6)return;
   beginTileMove(m);
  }
  e.preventDefault();m.x=e.clientX;m.y=e.clientY;
  if(!deckFrame)deckFrame=requestAnimationFrame(drawTileMove);
 },{capture:true,passive:false});
 window.addEventListener('pointerup',finishTileMove,true);
 for(const name of ['pointercancel','lostpointercapture'])window.addEventListener(name,e=>{
  if(e.pointerId===cardMove?.pointer)dragDone();
 },true);
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&cardMove?.active){e.preventDefault();e.stopImmediatePropagation();dragDone()}
 },true);
 window.addEventListener('blur',dragDone);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)dragDone()});
 document.addEventListener('click',e=>{
  if(skipTileClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();skipTileClick=false}
 },true);
 new ResizeObserver(updateDeck).observe($('#deck'));
}

// The Windows host captures the visible page only on an explicit click.
// The global draft keeps no bitmap until the host returns the requested frame.
let shot=null,shotSequence=0;
function showShotBar(){
 const el=$('#shotBar'),visible=!!shot&&current?.id===shot.tab;
 if(el.hidden===visible){el.hidden=!visible;layout()}
 if(!visible)return;
 const same=host(current.url)===host(shot.url);
 const message=shot.busy?'Сохраняем кадр…':current.failed?'Не удалось открыть страницу':current.loading?'Дождитесь загрузки страницы':!same?'Вернитесь на '+host(shot.url):'Выберите область прокруткой. Снимок будет виден на главном экране.';
 changeText($('#shotHint'),message);
 $('[data-go=capture]').disabled=!!(shot.busy||current.loading||!same||!current.url||current.failed);
}
function beginShot(draft){
 $('#dialog').close();openPanel('');
 const existing=tabs.find(x=>x.url===draft.url);
 if(existing)activate(existing);else fresh(draft.url);
 shot={...draft,tab:current.id,job:++shotSequence};showShotBar();
}
function takeShot(){
 if(!shot||shot.busy||current.id!==shot.tab||current.loading||host(shot.url)!==host(current.url))return;
 shot.busy=true;shot.actual=current.url;showShotBar();
 send('capture',{job:shot.job,url:current.url});
 const ticket=shot.job;
 setTimeout(()=>{
  if(shot?.job===ticket&&shot.busy){shot.busy=false;shot.job=++shotSequence;showShotBar();toast('Снимок не получен. Повторите попытку.')}
 },12000);
}
function gotShot(m){
 if(!shot||!shot.busy||m.job!==shot.job||m.id!==shot.tab||m.url!==shot.actual)return;
 if(current.id!==shot.tab||current.url!==m.url||$('#dialog').open||!safeImage(m.image)){
  shot.busy=false;showShotBar();toast('Снимок не сохранён. Вернитесь на нужную страницу и повторите.');return;
 }
 const draft=shot;shot=null;showShotBar();
 editCard(draft.id?findLink(draft.id):null,{...draft,kind:'page',image:m.image});
}
async function thumbnail(file){
 if(file.size>15*1024*1024||!/^image\/(png|jpeg|webp)$/.test(file.type))throw Error();
 const img=await createImageBitmap(file);
 try{
  const c=document.createElement('canvas');c.width=540;c.height=360;
  const ctx=c.getContext('2d'),s=Math.max(540/img.width,360/img.height);
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,(540-img.width*s)/2,(360-img.height*s)/2,img.width*s,img.height*s);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/webp',.88));
  return await new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;
   reader.readAsDataURL(blob);
  });
 }finally{img.close()}
}
function pinPage(){
 if(!current.url){editLink();return}
 const old=findLinkByUrl(current.url);
 editCard(old,{url:current.url,title:old?.title||current.title||host(current.url),folder:old?undefined:''});
}
const findLinkByUrl=url=>flatLinks().find(x=>x.url===url);
function editLink(idx=-1){
 const old=onDeck()[idx];
 if(old?.items)renameFolder(old);else editCard(old);
}
function editCard(old,draft={}){
 if(!old&&flatLinks().length>=deckLimit){toast('На главном экране уже 60 ссылок');return}
 let kind=draft.kind||old?.kind||'logo',data=draft.image||'',imageTicket=0,working=false;
 const folders=flatten(links).filter(x=>x.items),parent=old?parentOf(links,old)?.id||'':folderId;
 const target=draft.folder??parent,initialUrl=draft.url||old?.url||'',initialTitle=draft.title||old?.title||'';
 const modes=[['logo','Логотип','globe'],['page','Снимок','camera'],['photo','Картинка','photo']];
 modal(`<h2>${ico('pin',22)}${old?'Изменить ссылку':'На главный экран'}</h2>
 <label for="linkTitle">Название</label><input id="linkTitle" class="field" placeholder="Название сайта" maxlength="60" value="${esc(initialTitle)}" autofocus>
 <label for="linkUrl">Адрес сайта</label><input class="field" id="linkUrl" placeholder="example.com" maxlength="4096" required value="${esc(initialUrl)}" spellcheck="false">
 ${folders.length?`<label for="inFolder">Расположение</label><select id="inFolder" class="field"><option value="">Главный экран</option>${targetOptions(links,target)}</select>`:''}
 <label>Обложка</label>
 <div class="coverModes">${modes.map(([k,label,icon])=>`<button type="button" data-cover="${k}">${ico(icon,15)}${label}</button>`).join('')}</div>
 <div class="coverEditor">
  <div id="coverView"></div>
  <div><p id="coverNote"></p>
  <input hidden id="coverFile" type="file" accept="image/jpeg,image/png,image/webp">
  <button type="button" class="soft" id="pickArt">${ico('upload',16)}Выбрать файл</button>
  <button type="button" class="soft" id="retake">${ico('camera',16)}Снять заново</button></div>
 </div><p id="problem" role="alert"></p>
 <div class="actions">${old?'<button type="button" class="warn" id="removeLink">Удалить</button>':''}<button type="button" data-go="cancel" class="soft">Отмена</button><button id="commitLink" class="primary">Сохранить</button></div>`,submit);
 const form=$('#form'),preview=$('#coverView'),problem=$('#problem'),button=$('#commitLink');
 const urlField=$('#linkUrl'),titleField=$('#linkTitle'),where=$('#inFolder');
 const values=()=>{
  const url=urlFor(urlField.value,false);
  return {id:old?.id||'',url,title:safeText(titleField.value,60)||host(url),folder:where?.value||''};
 };
 function existing(){
  return old?.kind===kind&&(kind!=='page'||old.url===values().url)?old.cover:'';
 }
 function image(){
  return data&&kind===(draft.kind||'')&&(kind!=='page'||draft.url===values().url)?data:'';
 }
 function draw(){
  const {url,title}=values(),img=image(),saved=existing(),page=kind==='page',logo=kind==='logo';
  const liveIcon=!brandFor(url)&&tabs.find(t=>t.fav&&host(t.url)===host(url))?.fav;
  for(const b of form.querySelectorAll('[data-cover]'))b.setAttribute('aria-pressed',String(b.dataset.cover===kind));
  $('#pickArt').hidden=logo||(native&&page);
  $('#retake').hidden=!native||!page||(!img&&!saved);
  const capture=page&&native&&!img&&!saved;
  button.textContent=capture?'Перейти к снимку':'Сохранить';
  $('#coverNote').textContent=logo?(brandFor(url)||liveIcon||old?.icon?'Значок сайта на фоне текущей темы.':native?'Если значка нет, появится первая буква. Значок обновится при посещении сайта.':'Если значка нет, появится первая буква сайта.'):page?(native?(capture?'Откройте страницу и нажмите «Сделать снимок».':'Этот кадр будет виден на главном экране.'):'Выберите сохранённый снимок страницы. Автосъёмка доступна в Windows.'): 'JPG, PNG или WebP до 15 МБ. Обрезка по центру.';
  preview.innerHTML='';
  const el=document.createElement('span');el.className='artSlot'+(logo?'':' photo');preview.append(el);
  const key=logo?(old&&host(old.url)===host(url)?old.icon:''):saved;
  if((!logo&&img)||(logo&&liveIcon)){
   const pic=new Image();pic.src=logo?liveIcon:img;pic.alt='';el.append(pic);el.classList.add('loaded');
  }else if(key){el.dataset.picture=key;displayImage(el)}
  else el.innerHTML=logo?(url||title?markFor(url,title):ico('globe',32)):ico(page?'camera':'photo',32);
 }
 for(const b of form.querySelectorAll('[data-cover]'))b.onclick=()=>{
  if(working)return;
  kind=b.dataset.cover;problem.textContent='';draw();
 };
 urlField.oninput=titleField.oninput=()=>{problem.textContent='';draw()};
 $('#pickArt').onclick=()=>$('#coverFile').click();
 $('#retake').onclick=()=>{if(values().url)beginShot(values());else problem.textContent='Проверьте адрес сайта.'};
 $('#coverFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  const ticket=++imageTicket,selected=kind;
  button.disabled=true;
  try{
   const res=await thumbnail(file);
   if(!safeImage(res))throw Error();
   if(ticket!==imageTicket||!form.isConnected)return;
   draft.kind=selected;data=res;draft.url=values().url;problem.textContent='';draw();
  }catch{problem.textContent='Выберите JPG, PNG или WebP размером до 15 МБ.'}
  finally{if(ticket===imageTicket)button.disabled=false}
 };
 async function submit(){
  if(working||button.disabled)return false;
  const entry=values();
  if(!entry.url){problem.textContent='Нужен адрес сайта, например example.com';return false}
  const logo=kind==='logo',img=image(),key=existing();
  if(!logo&&!img&&!key){
   if(native&&kind==='page')beginShot(entry);
   else problem.textContent='Сначала выберите файл обложки.';
   return false;
  }
  const dest=branch(links,entry.folder);
  const source=parentOf(links,old)?.items||links;
  const card={id:old?.id||uid(),url:entry.url,title:entry.title,kind,cover:logo?'':img?uid():key,icon:old&&host(old.url)===host(entry.url)?old.icon:''};
  working=true;button.disabled=true;
  try{
   if(img&&!logo)await imageRecord(card.cover,img);
   if(!form.isConnected||!$('#dialog').open)throw Error();
   if(!mutateDeck(()=>{
    if(old&&source===dest)source.splice(source.indexOf(old),1,card);
    else{if(old)source.splice(source.indexOf(old),1);dest.push(card)}
   }))throw Error();
  }catch{
   if(img&&!logo)removeImage(card.cover);
   working=false;button.disabled=false;
   problem.textContent='Не удалось сохранить. Проверьте доступность локального хранилища.';return false;
  }
  if(old?.cover&&old.cover!==card.cover)removeImage(old.cover);
  if(old?.icon&&old.icon!==card.icon)removeImage(old.icon);
  const open=tabs.find(x=>x.fav&&host(x.url)===host(card.url));if(open)retainIcon(open);
  if(!prefs.links){prefs.links=true;apply()}
  if(current.url)toast('Ссылка сохранена на главном экране');
  else if(dest===onDeck())requestAnimationFrame(()=>document.querySelector(`[data-card="${card.id}"]`)?.scrollIntoView({block:'nearest'}));
  return true;
 }
 if(old)$('#removeLink').onclick=()=>{
  if(working)return;
  const list=folders.find(f=>f.items.includes(old))?.items||links;
  if(mutateDeck(()=>list.splice(list.indexOf(old),1))){
   removeImage(old.cover);removeImage(old.icon);$('#dialog').close();
  }
 };
 draw();
}

