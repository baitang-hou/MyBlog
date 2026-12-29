(()=>{
 const root=document.querySelector('.course-library');
 const cards=[...root.querySelectorAll('.lib-card')];
 const tabs=root.querySelectorAll('[data-filter]');
 const input=root.querySelector('input');
 const empty=document.getElementById('libEmpty');
 const normalize=s=>s.toLowerCase().replace(/\s+/g,'');
 let filter='all';
 function update(){
  const query=normalize(input.value);
  for(const tab of tabs)tab.setAttribute('aria-pressed',tab.dataset.filter===filter);
  for(const card of cards){
   const title=card.querySelector('.lib-title');
   const terms=[title.querySelector('small').textContent,title.querySelector('h2').firstChild.textContent];
   if(card.dataset.state==='open')terms.push(title.querySelector('p').textContent);
   const whole=terms.some(text=>normalize(text).includes(query));
   const details=card.querySelector('details');
   let matched=whole;
   for(const row of card.querySelectorAll('.lib-row')){
    const group=row.closest('section')?.querySelector('h3')?.textContent||'';
    row.hidden=!whole&&!normalize(group+row.textContent+(row.dataset.topic||'')).includes(query);
    if(!row.hidden)matched=true;
   }
   for(const group of card.querySelectorAll('.lib-index section'))group.hidden=!group.querySelector('.lib-row:not([hidden])');
   card.hidden=!matched||(filter!=='all'&&card.dataset.state!==filter);
   details.open=!card.hidden&&!whole;
  }
  empty.hidden=cards.some(card=>!card.hidden);
 }
 function browse(){
  if(/^#c(?:[1-9]|1\d|2[0-4])$/.test(location.hash)){
   location.replace('/buck/basics/power/'+location.search+location.hash);return;
  }
  const card=cards.find(c=>'#'+c.id===location.hash);
  if(!card)return;
  filter='all';input.value='';update();
  card.querySelector('details').open=true;
  card.scrollIntoView({block:'start'});
 }
 for(const tab of tabs)tab.onclick=()=>{filter=tab.dataset.filter;update()};
 input.oninput=update;
 empty.querySelector('button').onclick=()=>{input.value='';filter='all';update();input.focus()};
 window.addEventListener('hashchange',browse);
 browse();
})();
