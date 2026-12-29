(()=>{
'use strict';
const el=id=>document.getElementById(id);
const reader=el('reader'),sheet=reader.querySelector('.sheet'),stack=el('bookStack');
const books=JSON.parse(el('bookSizes').textContent),pageInput=el('bookPage');
const chapters=JSON.parse(el('chapterIndex').textContent),chapter=el('bookChapter');
const bookNames={...JSON.parse(el('courseBookTitles')?.textContent||'{}'),analog:'《实例解读模拟电子技术完全学习与应用》',cn:'阮新波《电力电子技术》',en:'Fundamentals of Power Electronics · 3rd ed.'};
const pageCache=new Map();
let book='',page=1,focusRef=null,refs=[],frame=0,oldWidth=0,fraction=0;
function reserveLastPage(){
 // Let the last sheet reach the reading line even on a tall screen.
 const last=stack.lastElementChild;
 if(last)stack.style.paddingBottom=Math.max(0,sheet.clientHeight-last.offsetHeight+1)+'px';
}
function fitReader(){
 if(reader.hidden)return;
 const top=innerWidth<1200?66:16;
 reader.style.maxHeight=innerWidth<960?'':Math.max(220,reader.parentNode.getBoundingClientRect().bottom-top-1)+'px';
}
window.addEventListener('scroll',fitReader,{passive:true});
window.addEventListener('resize',fitReader);
function markPage(){
 const section=chapters[book].findLast(([n])=>n<=page);
 chapter.value='';
 chapter.title=section[1];
 if(document.activeElement!==pageInput)pageInput.value=page;
 el('prevBook').disabled=page===1;
 el('nextBook').disabled=page===books[book].length;
 refs.forEach((ref,i)=>{
  const active=ref.dataset.book===book&&+ref.dataset.page===page;
  ref.setAttribute('aria-expanded',String(active));
  const link=el('bookLinks').children[i];
  if(active&&link.getAttribute('aria-pressed')!=='true')link.parentElement.scrollLeft=link.offsetLeft-link.parentElement.offsetLeft-10;
  link.setAttribute('aria-pressed',String(active));
 });
}
let markConfig;
function getWatermark(){
 if(!markConfig)markConfig=fetch('/assets/reading-watermark.json',{cache:'no-store'})
  .then(r=>{if(!r.ok)throw Error('watermark');return r.json()})
  .then(({lines})=>{
   if(!Array.isArray(lines)||!lines.length||!lines.every(t=>typeof t==='string'&&t.trim()))throw Error('watermark');
   return lines;
  }).catch(e=>{markConfig=null;throw e});
 return markConfig;
}
function composite(img,w,h,lines){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h+64;
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',img.alt);
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,canvas.height);
 const count=Math.ceil(h/32);
 if(img.naturalWidth!==w||img.naturalHeight!==count*32)throw Error('page size');
 let y=0;
 for(let group=0;group<5;group++)for(let i=group;i<count;i+=5){
  ctx.drawImage(img,0,y,w,32,0,32*i,w,32);
  y+=32;
 }
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#173d60';
 ctx.globalAlpha=.125;
 const spacing=Math.min(38,240/lines.length);
 ctx.font='600 '+Math.floor(spacing*.85)+'px "Microsoft YaHei","PingFang SC",sans-serif';
 for(let row=0;row<5;row++)for(let col=0;col<3;col++){
  ctx.save();ctx.translate(w*(col+.5)/3+(row%2?30:-30),h*(row+.5)/5);ctx.rotate(-Math.PI/7);
  lines.forEach((t,i)=>ctx.fillText(t,0,(i-(lines.length-1)/2)*spacing,w*.29));
  ctx.restore();
 }
 ctx.globalAlpha=.84;ctx.font='26px "Microsoft YaHei","PingFang SC",sans-serif';
 ctx.fillText(lines.join('　·　'),w/2,h+32,w-64);
 return canvas;
}
function mount(n){
 if(pageCache.has(n))return;
 const box=stack.children[n-1],img=new Image();
 const record={box,img},[w,h]=books[book][n-1];
 pageCache.set(n,record);
 img.alt=bookNames[book]+' · PDF 第 '+n+' 页';
 img.decoding='async';
 img.fetchPriority=n===page?'high':'low';
 img.src='/assets/reading/'+book+'-'+n+'.jpg?v=strips1';
 Promise.all([img.decode(),getWatermark()]).then(([,lines])=>{
  if(pageCache.get(n)!==record)return;
  box.replaceChildren(composite(img,w,h,lines));
  record.img=null;
 }).catch(()=>{
  if(pageCache.get(n)!==record)return;
  const retry=document.createElement('button');
  retry.textContent='第 '+n+' 页加载失败，点击重试';
  retry.onclick=()=>{pageCache.delete(n);mount(n)};
  box.replaceChildren(retry);
 });
}
function updatePages(){
 if(reader.hidden||!sheet.clientWidth)return;
 // Arithmetic on the reserved page boxes works before images finish decoding.
 const y=sheet.scrollTop+Math.min(80,sheet.clientHeight*.22);
 let lo=0,hi=stack.childElementCount;
 while(lo+1<hi){
  const mid=(lo+hi)>>1;
  if(stack.children[mid].offsetTop<=y)lo=mid;else hi=mid;
 }
 page=lo+1;
 const target=stack.children[lo];
 fraction=(sheet.scrollTop-target.offsetTop)/target.offsetHeight;
 let last=page;
 while(last<stack.childElementCount&&stack.children[last].offsetTop<sheet.scrollTop+sheet.clientHeight)last++;
 const first=Math.max(1,page-2),end=Math.min(stack.childElementCount,last+2);
 for(const [num,{box,img}] of pageCache){
  if(num<first||num>end){box.replaceChildren();pageCache.delete(num);if(img)img.removeAttribute('src')}
 }
 mount(page);
 for(let n=first;n<=end;n++)mount(n);
 markPage();
}
function jump(n,part=0){
 const count=books[book].length;
 page=Math.max(1,Math.min(count,Math.round(n)||1));
 const row=stack.children[page-1];
 oldWidth=stack.clientWidth;
 reserveLastPage();
 sheet.scrollTo({left:0,top:row.offsetTop+part*row.offsetHeight,behavior:'instant'});
 pageInput.value=page;
 updatePages();
}
sheet.addEventListener('scroll',()=>{
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;updatePages()});
},{passive:true});
new ResizeObserver(()=>{
 if(reader.hidden||!stack.clientWidth)return;
 if(oldWidth!==stack.clientWidth)jump(page,fraction);
 else {reserveLastPage();updatePages()}
}).observe(sheet);
function loadBook(lang){
 if(book===lang)return;
 book=lang;
 const prompt=new Option('选择章节','');prompt.disabled=true;
 chapter.replaceChildren(prompt,...chapters[book].map(([n,title])=>new Option(title+' · '+n,n)));
 el('bookTitle').textContent=bookNames[book];
 el('pageCount').textContent='共 '+books[book].length+' 页';
 pageInput.max=books[book].length;
 pageInput.title='输入页码并回车，共 '+books[book].length+' 页';
 pageCache.clear();
 const pages=document.createDocumentFragment();
 books[book].forEach(([w,h],i)=>{
  const box=document.createElement('div');
  box.className='bookLeaf';box.dataset.page=i+1;
  box.style.aspectRatio=w+' / '+(h+64);
  pages.append(box);
 });
 stack.replaceChildren(pages);
}
function attachReader(row){
 if(reader.parentNode!==row){
  reader.parentNode.classList.remove('hasBook');
  refs.forEach(r=>r.setAttribute('aria-expanded','false'));
  row.append(reader);
  refs=[...row.querySelectorAll('.pageRef')];
  el('bookLinks').replaceChildren(...refs.map(ref=>{
   const b=document.createElement('button');
   b.textContent=ref.dataset.book==='analog'?ref.dataset.page+' '+ref.dataset.short:({cn:'中',en:'英',loops:'环路',spice:'SPICE',fast:'快析'}[ref.dataset.book])+' '+ref.dataset.page;
   b.title=ref.textContent;
   b.onclick=()=>openPage(ref);
   return b;
  }));
 }
 row.classList.add('hasBook');
 reader.hidden=false;
 fitReader();
}
function openPage(ref){
 focusRef=ref;
 attachReader(ref.closest('.demo'));
 loadBook(ref.dataset.book);
 jump(+ref.dataset.page);
 if(innerWidth<960&&!reader.contains(document.activeElement))el('closeBook').focus({preventScroll:true});
}
function closePage(){
 reader.hidden=true;
 reader.parentNode.classList.remove('hasBook');
 refs.forEach(r=>r.setAttribute('aria-expanded','false'));
 focusRef?.focus({preventScroll:true});
}
document.querySelectorAll('.pageRef').forEach(b=>b.onclick=()=>openPage(b));
el('closeBook').onclick=closePage;
el('prevBook').onclick=()=>jump(page-1);
el('nextBook').onclick=()=>jump(page+1);
chapter.onchange=()=>jump(+chapter.value);
el('pageJump').onsubmit=e=>{e.preventDefault();jump(+pageInput.value);sheet.focus({preventScroll:true})};
pageInput.onfocus=()=>pageInput.select();
pageInput.onblur=()=>{if(!pageInput.validity.valid)pageInput.value=page};
el('zoomBook').onclick=()=>{
 const zoomed=sheet.classList.toggle('zoomed');
 el('zoomBook').textContent=zoomed?'适宽':'放大';
 el('zoomBook').setAttribute('aria-pressed',String(zoomed));
 jump(page,fraction);
};
document.addEventListener('keydown',e=>{
 if(reader.hidden)return;
 if(e.key==='Escape')closePage();
 if(e.target===sheet&&!sheet.classList.contains('zoomed')&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();jump(page+(e.key==='ArrowRight'?1:-1));
 }
});

window.CourseReader={
 follow(row,goToReference=false){
  if(reader.hidden)return;
  if(goToReference){openPage(row.querySelector('.pageRef[data-book="'+book+'"]')||row.querySelector('.pageRef'));return}
  attachReader(row);
  focusRef=refs[0];
  jump(page,fraction);
 }
};
})();
