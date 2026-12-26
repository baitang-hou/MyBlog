(()=>{
'use strict';

const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll('.iv '+s)),show=(id,x)=>$(id).hidden=!x,txt=(id,v)=>$(id).textContent=v,number=i=>('0'+i).slice(-2);
const chapters=all('#pick option').slice(1).map(o=>o.textContent),normalize=v=>v.toLowerCase().replace(/[\s\-·]/g,'');
const qs=all('#corpus article').map(n=>({id:+n.dataset.id,section:+n.dataset.sec,fig:n.dataset.fig,lab:+n.dataset.lesson,q:n.children[0].textContent,short:n.children[1].textContent,body:n.children[2],ask:n.children[3].textContent,answer:n.children[4].textContent,search:normalize(n.textContent+chapters[n.dataset.sec]+n.dataset.fig+$('pic-'+n.dataset.fig).dataset.title)}));
const k='deane-iv-v1',get=()=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const state=get(),done=new Set(state.done||[]),stars=new Set(state.star||[]),checks=new Set(state.check||[]);
let mode=0,current=6,section=-1,pool=[],timer=null,elapsed=0,start=0;
function save(){try{localStorage.setItem(k,JSON.stringify({done:[...done],star:[...stars],check:[...checks],last:current}))}catch{txt('saving','当前浏览器无法保存，记录仅本次有效')}}
const toggle=(s,v)=>s.has(v)?s.delete(v):s.add(v);
function stop(){if(timer){elapsed+=Date.now()-start;clearInterval(timer);timer=null}txt('timer',elapsed?'继续计时':'开始计时')}
function clock(){const seconds=Math.floor((elapsed+(timer?Date.now()-start:0))/1000);txt('clock',Math.floor(seconds/60).toString().padStart(2,'0')+':'+number(seconds%60))}
$('timer').onclick=()=>{if(timer)return stop();start=Date.now();timer=setInterval(clock,250);txt('timer','暂停计时')};
$('reveal').onclick=()=>{stop();show('reading',true);show('oral',false);$('summary').scrollIntoView({block:'nearest'})};
const changeStage=n=>{ $('drawing').dataset.stage=n;all('#stages button').forEach((b,i)=>b.setAttribute('aria-pressed',n===i)) };
function draw(q){
 const t=$('pic-'+q.fig),d=t.dataset;
 txt('caption',d.title);txt('desc',d.desc);$('drawing').replaceChildren(t.content.cloneNode(true));
 $('stages').replaceChildren();
 if(d.steps)d.steps.split('|').forEach((name,i)=>{const b=document.createElement('button');b.textContent=name;b.onclick=()=>changeStage(i);$('stages').append(b)});
 changeStage(0)
}
$('zoom').onclick=()=>{txt('bigTitle',$('caption').textContent);txt('bigDesc',$('desc').textContent);$('magnify').replaceChildren($('drawing').cloneNode(true));$('magnify').firstChild.removeAttribute('id');$('big').showModal()};
$('close').onclick=()=>$('big').close();
$('big').onclick=e=>{if(e.target===$('big'))$('big').close()};
const match=q=>{const f=$('filter').value;return (f==='all'||f==='star'&&stars.has(q.id)||f==='done'&&done.has(q.id)||f==='todo'&&!done.has(q.id))&&q.search.includes(normalize($('query').value))};
function update(scroll=false,keep=false){
 const filtered=qs.filter(match);
 pool=filtered.filter(q=>section===-1||q.section===section);
 if(pool.length&&!pool.some(q=>q.id===current))current=pool[0].id;
 all('[data-mode]').forEach((b,i)=>b.setAttribute('aria-pressed',i===mode));
 $('pick').value=section;
 all('#topics button').forEach((b,i)=>{b.setAttribute('aria-pressed',section===i||section===-1&&mode!==1&&pool.length>0&&qs[current-1].section===i);b.querySelector('em').textContent=filtered.filter(q=>q.section===i).length});
 txt('count',done.size+' / '+qs.length);$('main').querySelector('progress').value=done.size;
 show('card',pool.length&&mode!==1);show('brief',pool.length&&mode===1);show('empty',!pool.length);
 txt('scope',(section<0?'所有主题':chapters[section])+' · '+pool.length+' 题');
 const q=qs[current-1];const menu=section===-1&&!$('query').value&&$('filter').value==='all'&&mode!==1?pool.filter(p=>p.section===q.section):pool;
 $('qmenu').innerHTML=mode===1?'':menu.map(p=>`<button data-id="${p.id}" aria-current="${p.id===current}">${done.has(p.id)?'✓ ':''}${stars.has(p.id)?'★ ':''}${number(p.id)}　${p.q}</button>`).join('');
 if(!keep){stop();elapsed=0;clock();txt('timer','开始计时')}
 $('jump').replaceChildren(...pool.map(p=>new Option(number(p.id)+'　'+p.q,p.id,false,current===p.id)));
 $('jump').hidden=mode===1||!pool.length;
 if(mode===1){
  history.replaceState(null,'','#quick');let group=-1;$('digest').innerHTML=pool.map(p=>{
   const title=p.section===group?'':`<h3>${chapters[p.section]}</h3>`;group=p.section;
   return `${title}<div class="iv-row"><button data-id="${p.id}">${done.has(p.id)?'✓ ':''}${number(p.id)}　${p.q}</button><p>${p.short}</p></div>`
  }).join('')
 }else if(pool.length){
  txt('where',`第 ${number(q.id)} 题　/　${chapters[q.section]}`);txt('title',q.q);
  txt('star',stars.has(q.id)?'★ 已收藏':'☆ 收藏');$('star').setAttribute('aria-pressed',stars.has(q.id));txt('done',done.has(q.id)?'✓ 已掌握':'标为掌握');$('done').setAttribute('aria-pressed',done.has(q.id));
  if(!keep){txt('summary',q.short);draw(q);$('bodycopy').replaceChildren(...Array.from(q.body.children,c=>c.cloneNode(true)));txt('ask',q.ask);txt('answer',q.answer);$('explain').open=false;
  show('related',q.lab);$('related').href='/buck/#'+q.lab;txt('related','实战课堂 · Buck 实验 0'+q.lab+' ↗');show('oral',mode===2);show('reading',mode===0)}
  for(const id of ['next','prev','shuffle'])$(id).disabled=pool.length<2;
  history.replaceState(null,'','#'+(mode===2?'oral':'q')+q.id);
 }
 if(scroll)$('board').scrollIntoView({block:'start'});
 save()
}
function choose(id){current=id;if(mode===1)mode=0;update(true)}
function step(d){choose(pool[(pool.findIndex(q=>q.id===current)+d+pool.length)%pool.length].id)}
$('jump').onchange=e=>choose(+e.target.value);
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);$('shuffle').onclick=()=>step(1+Math.floor(Math.random()*(pool.length-1)));
$('done').onclick=()=>{toggle(done,current);const changed=!match(qs[current-1]);update(changed,!changed)};
$('star').onclick=()=>{toggle(stars,current);const changed=!match(qs[current-1]);update(changed,!changed)};
function setSection(i){section=i;current=qs.find(q=>match(q)&&(section<0||q.section===section))?.id||current;update()}
$('pick').onchange=e=>setSection(+e.target.value);
$('query').oninput=()=>{section=-1;update()};
$('filter').onchange=()=>{section=-1;update()};
for(const id of ['clear','all'])$(id).onclick=()=>{section=-1;$('query').value='';$('filter').value='all';update()};
$('print').onclick=()=>{document.querySelector('#brief details').open=true;window.print()};
all('[data-check]').forEach(b=>{b.checked=checks.has(b.dataset.check);b.onchange=()=>{toggle(checks,b.dataset.check);save()}});
all('#topics button').forEach((b,i)=>b.onclick=()=>setSection(i));
all('[data-mode]').forEach((b,i)=>b.onclick=()=>{mode=i;update()});
for(const id of ['qmenu','digest'])$(id).onclick=e=>{const b=e.target.closest('button[data-id]');if(b)choose(+b.dataset.id)};
const fromHash=()=>Number(location.hash.match(/^#(?:q|oral)(\d+)$/)?.[1]);
window.addEventListener('hashchange',()=>{
 if(location.hash!=='#quick'&&!qs[fromHash()-1])return;
 section=-1;$('query').value='';$('filter').value='all';
 mode=location.hash==='#quick'?1:location.hash.startsWith('#oral')?2:0;
 current=fromHash()||current;update(true)
});
if(location.hash==='#quick')mode=1;else if(location.hash.startsWith('#oral'))mode=2;
current=qs[fromHash()-1]?fromHash():qs[state.last-1]?state.last:6;
update();

})();
