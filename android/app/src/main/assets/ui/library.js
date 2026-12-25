"use strict";
function uid(){return Array.from(crypto.getRandomValues(new Uint32Array(3))).map(n=>n.toString(36)).join('-')}
const starters=[['YouTube','youtube.com'],['ВКонтакте','vk.com'],['Telegram','web.telegram.org'],['Музыка','music.yandex.ru'],['Twitch','twitch.tv'],['GitHub','github.com'],['Яндекс','ya.ru'],['Google','google.com']];
const lists={deck:get('deck',starters.map(([title,url])=>({id:uid(),title,url:'https://'+url+'/',parent:''}))),books:get('books',[])};
const item=(k,id)=>lists[k].find(v=>v.id===id);
const parentId=(k,id)=>(item(k,id)||{}).parent||'';
const children=(k,id)=>lists[k].filter(v=>v.parent===id);
const markForUrl=url=>lists.books.find(v=>v.url===url);
let folder='',imageDb,move=null,suppress=false;
function db(){
 if(!imageDb)imageDb=new Promise((ok,fail)=>{
  const req=indexedDB.open('badger.mobile.art',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('pictures');
  req.onsuccess=()=>ok(req.result);req.onerror=fail;
 });
 return imageDb;
}
async function picture(key,data){
 const storage=await db();
 return new Promise((ok,fail)=>{
  const read=data===undefined,tx=storage.transaction('pictures',read?'readonly':'readwrite'),os=tx.objectStore('pictures');
  const req=read?os.get(key):data===null?os.delete(key):os.put(data,key);
  tx.oncomplete=()=>ok(req.result);tx.onabort=tx.onerror=fail;
 });
}
function readImage(key){return picture(key).then(d=>/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(d)?d:'')}
function eraseImage(key){if(key)picture(key,null).catch(()=>{})}
function loadCovers(){
 for(const el of all('[data-picture]')){
  const key=el.dataset.picture;el.removeAttribute('data-picture');
  readImage(key).then(src=>{
   if(src&&el.isConnected){const img=new Image();img.src=src;img.alt='';el.textContent='';el.appendChild(img)}
  }).catch(()=>{});
 }
}
async function convertPhoto(file,wall){
 if(file.size>15*1024*1024||!/^image\/(webp|png|jpeg)$/i.test(file.type))throw Error();
 const img=await createImageBitmap(file);
 try{
  const c=document.createElement('canvas'),s=wall?Math.min(1,1800/Math.max(img.height,img.width)):Math.max(480/img.width,320/img.height);
  c.width=wall?Math.round(img.width*s):480;c.height=wall?Math.round(img.height*s):320;
  if(!c.width||!c.height)throw Error();
  c.getContext('2d').drawImage(img,(c.width-img.width*s)/2,(c.height-img.height*s)/2,img.width*s,img.height*s);
  const out=c.toDataURL('image/webp',.86);
  if(!out.startsWith('data:image/'))throw Error();
  return out;
 }finally{img.close()}
}
let photoRequest;
function choosePhoto(wall){
 photoRequest={wall,owner:topRoute()};$('#photo').value='';$('#photo').click();
}
$('#photo').onchange=async e=>{
 const file=e.target.files[0],ticket=photoRequest;if(!file||!ticket)return;
 const owner=ticket.owner;
 owner.saving=true;
 try{
  const data=await convertPhoto(file,ticket.wall);
  if(owner!==topRoute())return;
  if(ticket.wall){
   await picture('wall',data);currentArt='';prefs.customWallpaper=true;storePrefs();applyStyle();paintSheet();
  }else{
   owner.arg.photo=data;
   $('#artPreview').innerHTML=`<img alt="" src="${data}">`;$('#removeImage').hidden=false;
  }
 }catch(e){toast('Выберите JPG, PNG или WebP до 15 МБ')}
 finally{owner.saving=false}
};
function commitList(k,next){
 if(!put(k,next))return false;
 lists[k]=next;
 if(k==='deck'){if(folder&&!item(k,folder))folder='';renderDeck()}
 else dock();
 return true;
}
function renderDeck(){
 const f=item('deck',folder),list=children('deck',folder);
 const head=f?`<button class="up" data-act="up">${ico('prev',16)}${esc(f.title)}</button>`:'<strong>Быстрый доступ</strong>';
 $('#deck').innerHTML=`<div id="deckHead">${head}${f?button('editFolder','pen','Изменить папку'):''}${button('folder','newFolder','Создать папку')}${button('linkAdd','plus','Добавить ссылку')}</div><div id="tiles">${list.map(v=>{
  const inside=v.dir?children('deck',v.id).slice(0,4):[];
  const art=v.dir?(inside.length?`<span class="mini">${inside.map(c=>c.dir?ico('folder',16):iconFor(c.url,c.title)).join('')}</span>`:ico('folder',27)):iconFor(v.url,v.title);
  return `<button class="speed" data-act="quick" data-id="${v.id}" aria-label="${esc(v.title)}"><span class="face"><span class="picture" ${v.cover?`data-picture="${v.cover}"`:''}>${art}</span>${v.dir?`<small>${ico('folder',13)}</small>`:''}</span><span>${esc(v.title)}</span></button>`;
 }).join('')}</div>${list.length?'':'<button class="empty" data-act="linkAdd">Добавить первую ссылку</button>'}`;
 loadCovers();
}
function openFolder(id){folder=id||'';renderDeck()}
function openQuick(id){
 const x=item('deck',id);if(!x)return;
 if(x.dir)openFolder(id);else browse(x.url);
}
function branches(k,exclude,root='',indent=''){
 const values=[];
 for(const v of children(k,root)){
  if(v.id===exclude||!v.dir)continue;
  values.push([v.id,indent+v.title]);values.push(...branches(k,exclude,v.id,indent+'· '));
 }
 return values;
}
function editor(k,id='',dir=false,url='',title='',parent=null){
 const old=id?item(k,id):null;
 if(!old&&k==='deck'&&!dir&&lists.deck.filter(x=>!x.dir).length>=60){toast('Достигнут лимит в 60 ссылок');return}
 if(!old&&lists[k].length>=500){toast('Список заполнен');return}
 const at=parent!=null?parent:k==='deck'?folder:'';
 push('edit',{k,id,dir:old?!!old.dir:dir,url:old?old.url:url,title:old?old.title:title,parent:old?old.parent:at});
}
function labelForEdit(x){return (x.id?'Изменить ':'Добавить ')+(x.dir?'папку':x.k==='books'?'закладку':'ссылку')}
function editorHTML(x){
 const old=item(x.k,x.id)||{},folders=[['',x.k==='books'?'Все закладки':'Главный экран'],...branches(x.k,x.id)];
 if(x.dir&&folders.length===1)x.parent='';
 const art=x.photo?`<img alt="" src="${x.photo}">`:ico(x.dir?'folder':'photo',28);
 return `<form id="edit" autocomplete="off">
 <label>Название<input id="label" maxlength="64" placeholder="${x.dir?'Название папки':'Например, Работа'}" value="${esc(x.title)}"></label>
 ${x.dir?'':`<label>Ссылка<input aria-label="Адрес" id="url" type="url" inputmode="url" autocomplete="off" placeholder="example.com" autocapitalize="off" spellcheck="false" value="${esc(x.url)}"></label>`}
 ${folders.length>1?`<label>Расположение<select id="parent">${folders.map(([id,n])=>`<option value="${id}" ${id===x.parent?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`:''}
 ${x.k==='deck'?`<div class="artSelect"><span id="artPreview" ${old.cover&&x.photo===undefined?`data-picture="${old.cover}"`:''}>${art}</span><div><button type="button" class="secondary" data-act="image">Выбрать обложку</button><button type="button" id="removeImage" data-act="removeImage" ${x.photo||(old.cover&&x.photo===undefined)?'':'hidden'}>Без обложки</button></div></div>`:''}
 <div class="actions">${x.id?button('removeItem','trash','Удалить','danger'):''}<button class="primary fill" type="submit">Сохранить</button></div></form>`;
}
async function saveEdit(){
 const route=topRoute();if(route.saving){toast('Дождитесь загрузки обложки');return}
 const x=route.arg,k=x.k,url=x.dir?'':addressFor($('#url').value,false);
 if(!x.dir&&!url){toast('Проверьте адрес сайта');return}
 if(k==='books'&&url&&lists.books.some(v=>v.id!==x.id&&v.url===url)){toast('Эта закладка уже есть');return}
 const title=clean($('#label').value,64)||host(url);
 if(!title){toast('Введите название');return}
 const old=item(k,x.id),parent=$('#parent')?$('#parent').value:'';
 const card={id:x.id||uid(),dir:x.dir,url,title,parent,cover:x.photo?uid():x.photo===null?'':old&&old.cover||''};
 route.saving=true;
 try{
  if(x.photo)await picture(card.cover,x.photo);
  if(route!==topRoute())throw Error();
  const next=old?lists[k].map(v=>v.id===x.id?card:v):lists[k].concat(card);
  if(!commitList(k,next))throw Error();
  if(old&&old.cover!==card.cover)eraseImage(old.cover);
  if(k==='deck'&&!old)openFolder(parent);
  pop();toast('Сохранено');
 }catch(e){if(x.photo)eraseImage(card.cover);toast('Изменения не сохранены')}
 finally{route.saving=false}
}
function deleteItem(x){
 const orig=item(x.k,x.id);if(!orig)return;
 const set=lists[x.k].filter(v=>v.id!==x.id).map(v=>v.parent===x.id?Object.assign({},v,{parent:orig.parent}):v);
 if(commitList(x.k,set)){eraseImage(orig.cover);pop();toast(orig.dir?'Папка расформирована':'Удалено')}
}
function placeQuick(from,to,before=false){
 const a=item('deck',from),b=item('deck',to);
 if(!a||!b||a===b||a.parent!==b.parent)return;
 let list=lists.deck.filter(v=>v.id!==a.id);
 const j=list.indexOf(b);
 if(before||a.dir&&!b.dir)list.splice(j,0,a);
 else if(b.dir)list.push(Object.assign({},a,{parent:b.id}));
 else{
  const d={id:uid(),title:'Новая папка',dir:true,parent:a.parent};
  list.splice(j,1,d,Object.assign({},b,{parent:d.id}),Object.assign({},a,{parent:d.id}));
  toast('Папка создана');
 }
 commitList('deck',list);
}
function stopMove(){
 if(!move)return;
 clearTimeout(move.timeout);move.source.classList.remove('dragging');
 if(move.target)move.target.classList.remove('target','insert');
 if(move.ghost)move.ghost.remove();move=null;
}
$('#deck').addEventListener('pointerdown',e=>{
 const b=e.target.closest('.speed');stopMove();suppress=false;
 if(!e.isPrimary||!b||e.button!==0)return;
 const obj=move={source:b,x:e.clientX,y:e.clientY,id:e.pointerId};
 obj.timeout=setTimeout(()=>{
  if(move!==obj)return;
  obj.armed=true;suppress=true;b.classList.add('dragging');
  b.setPointerCapture(e.pointerId);
 },390);
});
document.addEventListener('pointermove',e=>{
 if(!move||move.id!==e.pointerId)return;
 const dist=Math.hypot(e.clientX-move.x,e.clientY-move.y);
 if(!move.armed){if(dist>10)stopMove();return}
 if(dist<8&&!move.ghost)return;
 if(!move.ghost){
  const copy=move.ghost=move.source.cloneNode(true);copy.className='speed ghost';copy.removeAttribute('data-act');document.body.appendChild(copy);
 }
 move.ghost.style.transform=`translate3d(${e.clientX-40}px,${e.clientY-45}px,0)`;
 if(move.target)move.target.classList.remove('target','insert');
 const target=document.elementFromPoint(e.clientX,e.clientY);
 move.target=target&&target.closest('#tiles .speed');
 if(move.target&&move.target!==move.source){
  const rect=move.target.getBoundingClientRect();
  move.before=e.clientX<rect.left+rect.width*.23;
  move.target.classList.add(move.before?'insert':'target');
 }
});
document.addEventListener('touchmove',e=>{if(move&&move.armed&&e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('pointerup',e=>{
 if(!move||move.id!==e.pointerId)return;
 const obj=move;stopMove();
 if(!obj.armed)return;
 if(!obj.ghost)editor('deck',obj.source.dataset.id);
 else if(obj.target)placeQuick(obj.source.dataset.id,obj.target.dataset.id,obj.before);
});
document.addEventListener('pointercancel',stopMove);
window.addEventListener('blur',stopMove);
$('#deck').addEventListener('contextmenu',e=>{e.preventDefault();if(!move&&e.target.closest('.speed'))editor('deck',e.target.closest('.speed').dataset.id)});

