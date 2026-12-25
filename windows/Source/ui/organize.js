'use strict';
// Use the same operations on the two independent trees. IDs stay stable after a move.
function flatten(root,out=[]){
 for(const node of root){out.push(node);if(node.items)flatten(node.items,out)}
 return out;
}
function treePath(root,id,prefix=[]){
 if(!id)return [];
 for(const node of root){
  if(!node.items)continue;
  const route=[...prefix,node];
  if(node.id===id)return route;
  const found=treePath(node.items,id,route);if(found.length)return found;
 }
 return [];
}
function parentOf(root,item){
 if(!item||root.includes(item))return null;
 return flatten(root).find(f=>f.items?.includes(item))||null;
}
const treeFolder=(tree,key)=>key?treePath(tree,key).at(-1):null;
const branch=(tree,key)=>treeFolder(tree,key)?.items||tree;
function targetOptions(root,selected,exclude){
 const opts=[];
 function visit(items,above){
  for(const f of items)if(f.items&&f!==exclude){
   const title=above+f.title;
   opts.push(`<option value="${f.id}"${f.id===selected?' selected':''}>${esc(title)}</option>`);
   visit(f.items,title+' / ');
  }
 }
 visit(root,'');return opts.join('');
}
function moveTo(root,node,destination){
 if(!node||destination===node||!destination?.items&&destination)return false;
 if(destination&&node.items&&flatten(node.items).includes(destination))return false;
 const from=parentOf(root,node)?.items||root,to=destination?.items||root;
 if(!from.includes(node)||from===to)return false;
 from.splice(from.indexOf(node),1);to.push(node);return true;
}
function dropIn(list,src,dest,position){
 if(!src||!dest||src===dest||!list.includes(src)||!list.includes(dest))return;
 list.splice(list.indexOf(src),1);
 const n=list.indexOf(dest);
 if(position==='join'&&dest.items)dest.items.push(src);
 else if(position==='join')list.splice(n,1,{id:uid(),title:'Новая папка',items:[dest,src]});
 else list.splice(n+Number(position==='after'),0,src);
}
function folderDialog(book,f=null){
 const root=book?marks:links,selected=f?parentOf(root,f)?.id:(book?bookId:folderId);
 const name=book?'Все закладки':'Все ссылки',options=targetOptions(root,selected,f);
 const mutate=book?changeMarks:mutateDeck;
 const previous=f?.cover||'';
 let draft=null,reading=false,saving=false,form;
 const art=book?'':`<label for="folderFile">Обложка</label><div class="folderArtEdit">
 <div id="artBox"></div><div><button id="chooseFolderArt" type="button" class="soft">${ico('photo',17)}Выбрать файл</button>
 <button id="autoFolderArt" type="button">Значки сайтов</button></div></div>
 <input id="folderFile" type="file" accept="image/png,image/jpeg,image/webp" hidden>
 <p id="artProblem" role="alert"></p>`;
 modal(`<h2>${ico('folder',21)}${f?'Изменить папку':'Новая папка'}</h2>
 <label for="folderName">Название</label><input id="folderName" class="field" required maxlength="48" placeholder="Например, Игры" autofocus value="${esc(f?.title)}">
 ${options?`<label for="folderParent">Расположение</label><select id="folderParent" class="field"><option value="">${name}</option>${options}</select>`:''}
 ${art}
 ${f?`<p>${f.items.length?'При расформировании содержимое переместится на уровень выше.':'Папка пуста.'}</p>`:''}
 <div class="actions">${f?`<button type="button" class="soft" id="unpack">${f.items.length?'Расформировать':'Удалить'}</button>`:''}<button class="soft" type="button" data-go="cancel">Отмена</button><button class="primary">${f?'Готово':'Создать'}</button></div>`,async()=>{
  if(reading||saving)return false;
  const title=safeText($('#folderName').value,48);if(!title)return false;
  const target=treeFolder(root,$('#folderParent')?.value);
  const id=uid(),cover=draft===null?previous:draft?uid():'';
  const folder=f||{id,title,items:[]};
  saving=true;
  try{
   if(draft)await imageRecord(cover,draft);
   if(!form.isConnected||!$('#dialog').open)throw Error();
   const ok=mutate(()=>{
    if(!book)folder.cover=cover;
    if(f){f.title=title;moveTo(root,f,target)}
    else (target?.items||root).unshift(folder);
   });
   if(!ok)throw Error();
  }catch{
   if(draft)removeImage(cover);
   if(form.isConnected&&!book)$('#artProblem').textContent='Не удалось сохранить папку. Проверьте свободное место.';
   saving=false;return false;
  }
  if(previous&&previous!==cover)removeImage(previous);
  if(!f){
   if(book)showBookFolder(target?.id||'');else goFolder(target?.id||'');
  }
  return true;
 });
 form=$('#form');
 $('#folderName').select();
 if(!book)folderArtEditor(form,previous,f,d=>{draft=d},v=>{reading=v},()=>saving);
 if(f)$('#unpack').onclick=()=>{
  if(saving||reading)return;
  const parent=parentOf(root,f),list=parent?.items||root;
  const here=(book?bookId:folderId)===f.id;
  if(mutate(()=>list.splice(list.indexOf(f),1,...f.items))){
   removeImage(previous);
   if(here){if(book)showBookFolder(parent?.id||'');else goFolder(parent?.id||'')}
   $('#dialog').close();
  }
 };
}

function folderArtEditor(form,previous,f,choose,pending,saving){
 const pick=$('#chooseFolderArt'),clear=$('#autoFolderArt'),file=$('#folderFile'),box=$('#artBox'),error=$('#artProblem');
 function preview(key,data){
  if(data){const image=new Image();image.alt='Обложка';image.src=data;box.replaceChildren(image)}
  else if(key){box.innerHTML=`<span class="artSlot photo" data-picture="${key}">${ico('folder',28)}</span>`;displayImage(box.firstChild)}
  else if(f?.items.length){
   box.innerHTML=cardView({...f,cover:''});
   for(const el of box.querySelectorAll('[data-picture]'))displayImage(el);
  }else box.innerHTML=ico('folder',28);
  clear.disabled=!key&&!data;
 }
 preview(previous);
 pick.onclick=()=>{if(!saving())file.click()};
 clear.onclick=()=>{if(!saving()){choose('');preview('');error.textContent=''}};
 file.onchange=async()=>{
  const selected=file.files[0];file.value='';if(!selected||saving())return;
  const submit=form.querySelector('.primary');
  pending(true);submit.disabled=pick.disabled=true;const old=clear.disabled;clear.disabled=true;
  try{
   const data=await thumbnail(selected);
   if(!safeImage(data))throw Error();
   if(!form.isConnected)return;
   choose(data);preview('',data);error.textContent='';
  }catch{clear.disabled=old;error.textContent='Нужен JPG, PNG или WebP до 15 МБ.'}
  finally{pending(false);submit.disabled=pick.disabled=false}
 };
}

let bookId='',bookIndex=new Map(),bookHosts=new Set(),bookModeLimit=72;
function readMarks(){
 const stored=load('library',null),seen=new Set();
 function parse(set){
  const out=[];
  for(const x of set){
   if(!x)continue;
   let id=imageKey(x.id);
   if(!id||seen.has(id))id=uid();
   seen.add(id);
   if(Array.isArray(x.items))out.push({id,title:safeText(x.title,48)||'Папка',items:parse(x.items)});
   else if(http(x.url))out.push({id,title:safeText(x.title)||host(x.url),url:http(x.url)});
  }
  return out;
 }
 return parse(Array.isArray(stored)?stored:getList('marks'));
}
function reindex(){
 bookIndex=new Map(flatten(marks).filter(m=>m.url).map(m=>[m.url,m]));
 bookHosts=new Set(Array.from(bookIndex.keys(),host));
 if(!treeFolder(marks,bookId))bookId='';
}
function changeMarks(mutate){
 const old=structuredClone(marks);
 mutate();
 if(!save('library',marks)){marks=old;reindex();return false}
 reindex();
 if(panel==='bookmarks')drawMarks();
 paintBar();
 return true;
}
function showBookFolder(id){
 bookId=id;bookModeLimit=72;
 if($('#filter'))$('#filter').value='';
 drawMarks();$('#panelBody').scrollTop=0;
}
const bookmarkViews={small:'Мелкая плитка',large:'Крупная плитка',list:'Список'};
function viewIcon(view){
 if(view==='large')return ico('grid',17);
 const draw=view==='small'?Array.from({length:9},(_,i)=>`<rect x="${2+i%3*7}" y="${2+Math.floor(i/3)*7}" width="5" height="5" rx="1"/>`).join(''):
  '<path d="M2 4h3v3H2zM2 11h3v3H2zM2 18h3v3H2zM8 4h14v2.5H8zM8 11h14v2.5H8zM8 18h14v2.5H8z"/>';
 return `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${draw}</svg>`;
}
function bookmarkSearch(value){return value.toLocaleLowerCase('ru').replace(/ё/g,'е').normalize('NFC')}
function renameBookmark(id){
 const item=flatten(marks).find(n=>n.id===id);
 if(!item)return;
 if(item.items){folderDialog(true,item);return}
 modal(`<h2>${ico('pen',20)} Имя закладки</h2><p class="renameDomain">${esc(host(item.url))}</p>
  <label for="linkTitle">Название</label><input id="linkTitle" class="field" maxlength="150" value="${esc(item.title)}" required autofocus>
  <p id="problem" role="alert"></p><div class="actions"><button type="button" class="soft" data-go="cancel">Отмена</button>
  <button class="primary">Сохранить</button></div>`,()=>{
   const title=safeText($('#linkTitle').value);
   if(!title){$('#problem').textContent='Введите название закладки.';return false}
   if(!changeMarks(()=>{item.title=title}))return false;
   if(panel==='bookmarks'&&$('#filter').value&&!$(`[data-book="${id}"]`))showBookFolder(parentOf(marks,item)?.id||'');
   requestAnimationFrame(()=>$(`[data-book="${id}"]`)?.focus({preventScroll:true}));
   return true;
  });
 $('#linkTitle').select();
}
function bookmarksPanel(){
 return `<div class="findRow"><label>${ico('search',17)}<input id="filter" placeholder="Поиск во всех папках" aria-label="Поиск по закладкам"></label>
 <button class="icon" data-go="manualMark" aria-label="Создать закладку" title="Создать закладку">${ico('plus',19)}</button>
 <button class="icon" data-go="bookFolder" title="Создать папку" aria-label="Создать папку">${ico('newFolder',19)}</button></div>
 <div class="bookSwitch" role="group" aria-label="Вид закладок">${Object.entries(bookmarkViews).map(([v,name])=>`<button type="button" data-bookview="${v}" title="${name}" aria-pressed="${v===prefs.bookView}">${viewIcon(v)}<span>${name}</span></button>`).join('')}</div>
 <div id="bookPath"></div><div id="results" class="books"></div>
 <div id="bookInfo"></div><hr><div class="bookIO">${quick('import','Импорт','upload')}${quick('export','Экспорт','download')}</div>
 <p>Карандаш или F2 меняет имя. Правый щелчок открывает все параметры. Чтобы переместить закладку, перетащите её в папку.</p>`;
}
function drawMarks(){
 const dest=$('#results');if(!dest||panel!=='bookmarks')return;
 dest.dataset.view=prefs.bookView;
 const q=bookmarkSearch($('#filter').value.trim());
 const words=q.split(/\s+/);
 const path=treePath(marks,bookId);
 $('#bookPath').innerHTML=`<button data-bpath="" title="Все закладки">${ico('bookmark',15)} Все</button>`+path.map(f=>`<span>${ico('next',12)}</span><button data-bpath="${f.id}" title="${esc(f.title)}">${esc(f.title)}</button>`).join('')+(path.length?`<button data-bookedit="${bookId}" title="Изменить папку">${ico('pen',15)}</button>`:'');
 const items=q?flatten(marks).filter(n=>{
  const text=bookmarkSearch(n.title+' '+(n.url||''));
  return words.every(w=>text.includes(w));
 }):branch(marks,bookId);
 const visible=items.slice(0,bookModeLimit);
 const attrs=n=>`draggable="true" data-book="${n.id}" title="${esc(n.title+(n.url?' · '+host(n.url):''))}" aria-label="${esc(n.title)}"`;
 const folders=visible.filter(n=>n.items).map(f=>`<button class="bookFolder" ${attrs(f)}>${ico('folder',18)}<span>${esc(f.title)}</span><small>${f.items.length}</small></button>`).join('');
 const icons=visible.filter(n=>n.url).map(n=>{
  const text=prefs.bookView==='small'?'':`<span class="bookText"><b>${esc(n.title)}</b>${prefs.bookView==='list'?`<small>${esc(host(n.url))}</small>`:''}</span>`;
  return `<div class="bookEntry"><button class="bookIcon" ${attrs(n)}>${siteIcon(n)}${text}</button>
   <button class="bookRename" data-rename="${n.id}" title="Переименовать (F2)" aria-label="Переименовать «${esc(n.title)}»">${ico('pen',14)}</button></div>`;
 }).join('');
 dest.innerHTML=(folders||icons?`<div class="bookGroups">${folders}</div><div class="bookGrid">${icons}</div>`:`<div class="empty">${ico('bookmark',25)}<b>${q?'Совпадений нет':'Здесь пока пусто'}</b><p>${q?'Попробуйте другой запрос.':'Добавьте закладку или перетащите вкладку в эту папку.'}</p></div>`)+(items.length>visible.length?quick('moreBooks','Ещё · '+(items.length-visible.length),'down'):'');
 $('#bookInfo').textContent=q?'Найдено · '+items.length:'Закладок · '+bookIndex.size;
 hydrateSites(dest);
}
function editBookmark(item=null){
 const parent=item?parentOf(marks,item)?.id:bookId;
 const url=item?.url||current?.url||'',title=item?.title||current?.title||'';
 modal(`<h2>${ico('bookmark',22)}${item?'Изменить закладку':'Новая закладка'}</h2>
 <label for="linkTitle">Название</label><input id="linkTitle" class="field" maxlength="150" autofocus value="${esc(title)}">
 <label for="linkUrl">Адрес сайта</label><input id="linkUrl" class="field" required maxlength="8192" value="${esc(url)}" placeholder="example.com" spellcheck="false">
 <label for="markParent">Расположение</label><select id="markParent" class="field"><option value="">Все закладки</option>${targetOptions(marks,parent)}</select>
 ${item?`<div class="bookIO"><button type="button" id="onHome" class="soft wide">${ico('grid',15)}На главный экран</button><button type="button" class="soft wide" id="onRail">${ico('rail',15)}На панель</button></div>`:''}
 <p id="problem" role="alert"></p><div class="actions">${item?'<button type="button" class="warn" id="removeLink">Удалить</button>':''}<button type="button" class="soft" data-go="cancel">Отмена</button><button class="primary">Сохранить</button></div>`,()=>{
  const input=$('#linkUrl').value.trim(),url=http(input)||urlFor(input,false);
  if(!url||bookIndex.has(url)&&bookIndex.get(url)!==item){$('#problem').textContent=url?'Адрес уже сохранён.':'Проверьте адрес сайта.';return false}
  const title=safeText($('#linkTitle').value)||host(url),target=treeFolder(marks,$('#markParent').value);
  const ok=changeMarks(()=>{
   if(item){moveTo(marks,item,target);Object.assign(item,{url,title})}
   else (target?.items||marks).unshift({id:uid(),title,url});
  });
  if(ok&&panel==='bookmarks')showBookFolder(target?.id||'');
  if(ok)rememberOpenIcon(url);
  return ok;
 });
 if(item){
  $('#removeLink').onclick=()=>{if(removeMark(item))$('#dialog').close()};
  $('#onHome').onclick=()=>{const {title,url}=item;$('#dialog').close();editCard(findLinkByUrl(url),{url,title})};
  $('#onRail').onclick=()=>{if(pinRail(item))$('#dialog').close()};
 }
}
function removeMark(item){
 const list=parentOf(marks,item)?.items||marks;
 return list.includes(item)&&changeMarks(()=>list.splice(list.indexOf(item),1));
}
function addBookmark(item,parent=bookId){
 if(!item?.url||!http(item.url))return;
 const existing=bookIndex.get(item.url);
 if(existing){changeMarks(()=>moveTo(marks,existing,treeFolder(marks,parent)));return}
 if(changeMarks(()=>branch(marks,parent).unshift({id:uid(),url:item.url,title:safeText(item.title)||host(item.url)})))rememberOpenIcon(item.url);
}
function bookmarkHtml(items){
 return items.map(item=>item.items?`<DT><H3>${esc(item.title)}</H3>\n<DL><p>\n${bookmarkHtml(item.items)}\n</DL><p>`:`<DT><A HREF="${esc(item.url)}">${esc(item.title)}</A>`).join('\n');
}
async function importBookmarks(file){
 if(!file)return;
 if(file.size>8*1024*1024){toast('Выберите HTML до 8 МБ');return}
 try{
  // Walk an inert template in document order. DL nesting varies across browsers.
  const tpl=document.createElement('template');tpl.innerHTML=await file.text();
  const seen=new Set(bookIndex.keys()),batch=[],stack=[batch];
  let added=0,skipped=0,dirs=0,pending='';
  function walk(el,depth){
   if(depth>120)throw Error('depth');
   for(const child of el.children){
    const tag=child.tagName;
    if(tag==='H3'){pending=safeText(child.textContent,48)||'Папка';continue}
    if(tag==='A'){
     pending='';const url=http(child.getAttribute('href'));
     if(!url||seen.has(url)||seen.size>=1500||url.length>4096){skipped++;continue}
     seen.add(url);added++;
     stack.at(-1).push({id:uid(),url,title:safeText(child.textContent)||host(url)});
    }else if(tag==='DL'){
     const name=pending;pending='';
     if(name){
      if(++dirs>1500)throw Error('folders');
      const items=[];stack.at(-1).push({id:uid(),title:name,items});stack.push(items);
     }
     walk(child,depth+1);
     if(name)stack.pop();pending='';
    }else if(!['SCRIPT','STYLE','IFRAME','NOSCRIPT','OBJECT','TEMPLATE'].includes(tag))walk(child,depth+1);
   }
  }
  walk(tpl.content,0);
  if(!added&&!dirs){toast('Новых закладок нет');return}
  ask('Импорт закладок',`Новых адресов — ${added}. Папок — ${dirs}. Пропущено адресов — ${skipped}. Сохранится иерархия папок.`,()=>{
   if(changeMarks(()=>marks.push(...batch))){bookId='';openPanel('bookmarks')}
  },'Добавить');
 }catch{toast('Не удалось прочитать дерево закладок. Проверьте HTML-файл.')}
}

// No external icon lookup. Reuse favicons already emitted by WebView2, with bounded storage.
let shelf=[],railDrag=null,bookDrag=null;
let sites=[];
function rememberOpenIcon(url){
 const t=tabs.find(t=>t.fav&&host(t.url)===host(url));if(t)rememberSite(t);
}
const sitePending=new Set();
async function rememberSite(t){
 const name=host(t.url),icon=t.fav;
 if(!name||!safeImage(icon)||brandFor(t.url)||sitePending.has(name)||sites.some(x=>x.host===name))return;
 if(!shelf.some(x=>host(x.url)===name)&&!bookHosts.has(name))return;
 const key=uid();sitePending.add(name);
 try{
  await imageRecord(key,icon);
  const next=[{host:name,key},...sites].slice(0,96);
  if(!save('icons',next)){removeImage(key);return}
  if(sites.length===96)removeImage(sites.at(-1).key);
  sites=next;renderShelf();
  if(panel==='bookmarks')drawMarks();
 }catch{}finally{sitePending.delete(name)}
}
function siteIcon(item){
 const key=sites.find(x=>x.host===host(item.url))?.key;
 return `<span class="siteIcon" ${key?`data-picture="${key}"`:''}>${markFor(item.url,item.title)}</span>`;
}
function hydrateSites(where){
 for(const el of where.querySelectorAll('.siteIcon[data-picture]'))displayImage(el);
}
function renderShelf(){
 const container=$('#shelf');
 container.innerHTML=shelf.map((item,i)=>`<button class="railLink" data-railsite="${i}" draggable="true" aria-label="${esc(item.title)}" title="${esc(item.title)} · ${esc(host(item.url))}&#10;Правый щелчок — изменить">${siteIcon(item)}</button>`).join('');
 hydrateSites(container);railSelected='';
 updateShelf();
}
let railSelected='';
function updateShelf(){
 const url=current?.url||'';
 if(url===railSelected)return;
 railSelected=url;
 if(shelf.length)for(const b of $('#shelf').querySelectorAll('.railLink'))b.classList.toggle('here',!!url&&shelf[+b.dataset.railsite]?.url===url);
}
function storeShelf(next){
 if(!save('shelf',next))return false;
 shelf=next;renderShelf();return true;
}
function pinRail(x,old=-1){
 if(!x||!http(x.url))return false;
 const item={url:http(x.url),title:safeText(x.title,64)||host(x.url)};
 if(shelf.some((s,i)=>i!==old&&s.url===item.url)){
  if($('#railProblem'))$('#railProblem').textContent='Этот сайт уже есть на панели.';
  else toast('Этот сайт уже есть на панели');
  return false;
 }
 const next=shelf.slice();if(old<0)next.push(item);else next[old]=item;
 if(!storeShelf(next))return false;
 if(!prefs.rail){prefs.rail=true;apply()}
 rememberOpenIcon(item.url);
 if(old<0)$('#shelf').lastElementChild?.scrollIntoView({block:'nearest'});
 return true;
}
function editRail(i=-1,tab=current){
 const original=shelf[i],item=original||(tab?.url?tab:null);
 modal(`<h2>${ico('rail',22)}${original?'Изменить сайт':'На боковую панель'}</h2>
 <label for="railUrl">Адрес сайта</label><input class="field" type="text" id="railUrl" value="${esc(item?.url)}" required maxlength="8192" spellcheck="false" autofocus placeholder="example.com">
 <label for="railTitle">Название для подсказки</label><input id="railTitle" class="field" maxlength="64" value="${esc(item?.title)}" placeholder="Например, Моя почта">
 <p>Нажатие открывает сайт в отдельной вкладке или возвращает к уже открытой. Порядок можно менять перетаскиванием.</p>
 <p id="railProblem" role="alert"></p>
 <div class="actions">${original?'<button type="button" class="warn" id="unpinRail">Открепить</button>':''}<button type="button" class="soft" data-go="cancel">Отмена</button><button class="primary">${original?'Сохранить':'Закрепить'}</button></div>`,()=>{
  const input=$('#railUrl').value.trim(),url=http(input)||urlFor(input,false);
  if(!url){$('#railProblem').textContent='Проверьте адрес сайта.';return false}
  return pinRail({url,title:$('#railTitle').value},i);
 });
 $('#railUrl').select();
 if(original)$('#unpinRail').onclick=()=>{if(storeShelf(shelf.filter((_,n)=>n!==i)))$('#dialog').close()};
}
function organizeClick(b,e){
 const d=b.dataset;
 if(d.railsite!==undefined){
  const item=shelf[+d.railsite];if(!item)return true;
  const open=tabs.find(t=>t.url===item.url);
  openPanel('');
  if(open&&!e.ctrlKey)activate(open);else fresh(item.url);
  return true;
 }
 if(d.bookview&&Object.hasOwn(bookmarkViews,d.bookview)){
  prefs.bookView=d.bookview;storePrefs();
  for(const opt of all('[data-bookview]'))opt.setAttribute('aria-pressed',String(opt===b));
  drawMarks();return true;
 }
 if(d.rename){renameBookmark(d.rename);return true}
 if(d.bookedit){folderDialog(true,treeFolder(marks,d.bookedit));return true}
 if(d.bpath!==undefined){showBookFolder(d.bpath);return true}
 if(d.book){
  const node=flatten(marks).find(x=>x.id===d.book);
  if(node?.items)showBookFolder(node.id);
  else if(node){if(!e.ctrlKey)openPanel('');navigate(node.url,e.ctrlKey)}
  return true;
 }
 if(d.up!==undefined){goFolder(d.up);return true}
 return false;
}
function installOrganizers(){
 if(native)installTabActions();
 const stored=load('icons',[]);
 sites=Array.isArray(stored)?stored.filter(x=>x?.host&&imageKey(x.key)).slice(0,96):[];
 $('#panelBody').addEventListener('keydown',e=>{
  if(e.key!=='F2'||panel!=='bookmarks')return;
  const item=e.target.closest('[data-book],[data-rename]');
  if(item){e.preventDefault();renameBookmark(item.dataset.book||item.dataset.rename)}
 });
 reindex();shelf=getList('shelf').map(x=>({title:safeText(x.title,64)||host(x.url),url:http(x.url)}));
 renderShelf();
 document.addEventListener('contextmenu',e=>{
  const b=e.target.closest('[data-railsite],[data-book],[data-tab]');
  if(!b)return;e.preventDefault();
  if(b.dataset.tab){showTabMenu(find(b.dataset.tab),e.clientX);return}
  if(b.dataset.railsite!==undefined){editRail(+b.dataset.railsite);return}
  const node=flatten(marks).find(x=>x.id===b.dataset.book);
  if(node?.items)folderDialog(true,node);else if(node)editBookmark(node);
 });
 const info=e=>{
  const tile=e.target.closest('[data-book]');
  if(!tile||!$('#bookInfo'))return;
  const node=flatten(marks).find(n=>n.id===tile.dataset.book);
  if(node)$('#bookInfo').textContent=node.title+(node.url?' · '+host(node.url):'');
 };
 $('#panelBody').addEventListener('mouseover',info);$('#panelBody').addEventListener('focusin',info);
 document.addEventListener('dragstart',e=>{
  const b=e.target.closest('[data-railsite],[data-book]');if(!b)return;
  if(b.dataset.railsite!==undefined)railDrag=+b.dataset.railsite;
  if(b.dataset.book)bookDrag=flatten(marks).find(n=>n.id===b.dataset.book);
  e.dataTransfer.effectAllowed='copyMove';e.dataTransfer.setData('text/plain','BadgerBrowser');
 });
 const rail=$('#rail'),bookPanel=$('#panelBody');
 function dragNode(){
  if(bookDrag)return bookDrag;
  if(railDrag!==null)return shelf[railDrag];
  if(moving)return find(moving[1]);
 }
 function clear(){
  railDrag=bookDrag=null;
  rail.classList.remove('receiving');
  for(const el of all('.bookDrop'))el.classList.remove('bookDrop');
 }
 document.addEventListener('dragend',clear);
 document.addEventListener('dragover',e=>{
  const node=dragNode();if(!node)return;
  const side=e.target.closest('#rail'),dest=panel==='bookmarks'&&e.target.closest('#panelBody');
  rail.classList.toggle('receiving',!!side&&!!node.url);
  const hit=dest?e.target.closest('[data-book],[data-bpath]'):null;
  for(const el of all('.bookDrop'))if(el!==hit)el.classList.remove('bookDrop');
  if(hit)hit.classList.add('bookDrop');
  if((side&&node.url)||dest)e.preventDefault();
 });
 document.addEventListener('drop',e=>{
  const source=dragNode();
  if(!source)return;
  const side=rail.contains(e.target),dest=panel==='bookmarks'&&bookPanel.contains(e.target);
  if(!side&&!dest){clear();return}
  e.preventDefault();e.stopImmediatePropagation();
  if(side&&source.url){
   if(railDrag!==null){
    const next=shelf.slice(),hit=e.target.closest('[data-railsite]'),to=hit?+hit.dataset.railsite:next.length;
    next.splice(to,0,...next.splice(railDrag,1));storeShelf(next);
   }else pinRail(source);
  }else if(dest){
   const hit=e.target.closest('[data-book],[data-bpath]'),key=hit?.dataset.book;
   const target=key?flatten(marks).find(x=>x.id===key):null;
   const parent=target?.items?target:treeFolder(marks,hit?.dataset.bpath??bookId);
   if(bookDrag){
    if(target!==bookDrag)changeMarks(()=>{
     if(target?.url&&parentOf(marks,bookDrag)===parentOf(marks,target)&&!bookDrag.items){
      const list=parentOf(marks,target)?.items||marks;
      dropIn(list,bookDrag,target,'join');
     }else moveTo(marks,bookDrag,parent);
    });
   }else if(source.url)addBookmark(source,parent?.id||'');
  }
  dragDone();moving=null;clear();
 },true);
}

// The hover card stays inside the chrome. A site never supplies markup.
let tabTarget=null,hoveredTab=null,tipDelay=0;
function hideTabHint(){
 if(!hoveredTab)return;
 clearTimeout(tipDelay);hoveredTab=null;$('#tabHint').hidden=true;
}
function tabCaption(t){
 const title=t.title||host(t.url)||'Новая вкладка';
 const state=t.failed?'Ошибка':t.loading?'Загрузка':t.muted?'Звук выключен':t.audio?'Есть звук':t.url&&(t.sleep||!t.live)?'Спит':t===current?'Открыта':'';
 return `<div class="tabCaption"><b>${esc(title)}</b><small>${esc(host(t.url)||'BadgerBrowser')}</small></div>${state?`<span class="tabStatus">${state}</span>`:''}`;
}
function hideTabMenu(restore=false){
 if(!tabTarget)return;
 const t=tabTarget;tabTarget=null;
 const menu=$('#tabMenu');menu.hidden=true;menu.replaceChildren();
 t.node?.removeAttribute('aria-expanded');send('tabMenu',{enabled:false});
 if(restore)t.node?.focus({preventScroll:true});
}
function showTabMenu(t,x){
 hideTabHint();hideTabMenu();
 if(!t?.node||!$('#welcome').hidden||$('#dialog').open)return;
 tabTarget=t;t.node.setAttribute('aria-expanded','true');
 const menu=$('#tabMenu'),box=t.node.getBoundingClientRect();
 const item=(cmd,icon,label)=>`<button type="button" role="menuitem" data-tabcmd="${cmd}">${ico(icon,17)}${label}</button>`;
 const pinned=shelf.some(s=>s.url===t.url);
 menu.innerHTML=`<div class="tabSummary">${tabCaption(t)}</div>`+
  item('duplicate','tabs','Дублировать вкладку')+
  (t.url?item('copy','globe','Копировать адрес')+
   item('bookmark','star',bookIndex.has(t.url)?'Изменить закладку':'Добавить в закладки')+
   item('pin','pin',findLinkByUrl(t.url)?'Изменить на главной':'На главный экран')+
   item('rail','rail',pinned?'Изменить на боковой панели':'На боковую панель')+
   (t.live&&!t.failed?item('mute',t.muted?'speaker':'mute',t.muted?'Включить звук':'Выключить звук'):'')+
   (t.live&&!t.failed?item('awake','sleep',t.awake?'Разрешить усыпление':'Не усыплять вкладку'):''):'')+
  (closed.length?item('undo','history','Вернуть закрытую вкладку'):'')+
  item('close','x','Закрыть вкладку');
 menu.hidden=false;
 menu.style.left=Math.max(6,Math.min((x||box.left)-8,innerWidth-menu.offsetWidth-6))+'px';
 menu.style.top=Math.max(4,Math.min(box.bottom+3,innerHeight-menu.offsetHeight-6))+'px';
 const b=menu.getBoundingClientRect(),d=devicePixelRatio;
 // Native content is a separate HWND. Clip exactly this rectangle until dismissal.
 send('tabMenu',{enabled:true,x:Math.floor(b.left*d),y:Math.floor(b.top*d),width:Math.ceil(b.right*d)-Math.floor(b.left*d),height:Math.ceil(b.bottom*d)-Math.floor(b.top*d)});
 menu.querySelector('button').focus({preventScroll:true});
}
function runTabAction(cmd){
 const t=tabTarget;
 hideTabMenu();
 if(!t||find(t.id)!==t)return;
 switch(cmd){
  case 'duplicate':activate(makeTab(t.url,t.title));break;
  case 'copy':if(t.url)send('copyUrl',{id:t.id,url:t.url});break;
  case 'bookmark':{
   const existing=bookIndex.get(t.url);
   if(existing)editBookmark(existing);else{addBookmark(t,'');if(bookIndex.has(t.url))toast('Закладка добавлена')}
   break;
  }
  case 'rail':editRail(shelf.findIndex(x=>x.url===t.url),t);break;
  case 'pin':editCard(findLinkByUrl(t.url),{url:t.url,title:t.title||host(t.url)});break;
  case 'mute':send('mute',{id:t.id});break;
  case 'awake':t.awake=!t.awake;send('awake',{id:t.id,enabled:t.awake});updateListStatus();break;
  case 'close':closeTab(t);break;
  case 'undo':action('undo');break;
 }
}
function installTabActions(){
 const strip=$('#tabs'),menu=$('#tabMenu'),hint=$('#tabHint');
 strip.addEventListener('pointerover',e=>{
  const node=e.target.closest('[data-tab]');
  if(!node||e.buttons||e.pointerType==='touch'||tabTarget||e.target.closest('button')){hideTabHint();return}
  if(node===hoveredTab?.node)return;
  hideTabHint();const t=hoveredTab=find(node.dataset.tab);
  tipDelay=setTimeout(()=>{
   if(!t||t!==hoveredTab||!node.isConnected||!node.matches(':hover')||!$('#welcome').hidden)return;
   const box=node.getBoundingClientRect();
   hint.innerHTML=tabCaption(t);hint.hidden=false;
   hint.style.left=Math.max(6,Math.min(box.left,innerWidth-hint.offsetWidth-6))+'px';
  },370);
 });
 strip.addEventListener('pointerout',e=>{if(!hoveredTab?.node.contains(e.relatedTarget))hideTabHint()});
 strip.addEventListener('scroll',hideTabHint,{passive:true});
 document.addEventListener('pointerdown',e=>{
  hideTabHint();if(!menu.contains(e.target))hideTabMenu();
 },true);
 strip.addEventListener('dragstart',hideTabHint);
 for(const ev of ['blur','resize'])window.addEventListener(ev,()=>{hideTabMenu();hideTabHint()});
 menu.addEventListener('click',e=>{
  const b=e.target.closest('[data-tabcmd]');if(b)runTabAction(b.dataset.tabcmd);
 });
 document.addEventListener('keydown',e=>{
  const node=e.target.closest('[data-tab]');
  if(node&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){
   e.preventDefault();showTabMenu(find(node.dataset.tab));return;
  }
  if(!tabTarget)return;
  if(e.key==='Tab'){hideTabMenu(true);return}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  e.preventDefault();
  const btns=[...menu.querySelectorAll('button')],i=btns.indexOf(document.activeElement);
  btns[e.key==='Home'?0:e.key==='End'?btns.length-1:(i+btns.length+(e.key==='ArrowUp'?-1:1))%btns.length].focus();
 });
}

