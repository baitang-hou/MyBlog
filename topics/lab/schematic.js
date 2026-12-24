'use strict';
window.drawCircuit=function(host,kind){
 const sc=kind==='sc',buck=kind==='buck',inv=kind==='inv';
 const path=d=>`<path d="${d}"/>`, text=(x,y,s)=>`<text x="${x}" y="${y}" text-anchor="middle">${s}</text>`;
 const branch=(mode,body)=>`<g data-phase="${mode}">${body}</g>`;
 const dot=(x,y)=>`<circle class="node" cx="${x}" cy="${y}" r="3.2"/>`;
 function sw(x,y,phase,n){
  return branch(phase,`<g transform="translate(${x} ${y})"><path class="open" d="M0 0l30 -14"/><path class="closed" d="M0 0h34"/><circle class="terminal" r="3"/><circle class="terminal" cx="34" r="3"/>${text(17,-19,'S'+n)}</g>`);
 }
 const coil=`M0 0h10${'a7 7 0 0 1 14 0'.repeat(4)}h10`;
 const induct=(x,y,vertical=false)=>`<g data-phase="both"><g transform="translate(${x} ${y}) rotate(${vertical?90:0})">${path(coil)}</g>${text(x+(vertical?25:38),y+(vertical?40:-16),'L')}</g>`;
 const cap=(x,top,end,label)=>path(`M${x} ${top}V${(top+end)/2-4}m-12 0h24m-24 8h24m-12 0V${end}`)+text(x+24,(top+end)/2+5,label);
 const source=path('M30 43V77M30 113V144M24 89h12M30 83v12M24 103h12')+'<circle cx="30" cy="95" r="18"/>'+text(66,100,'Vin');
 const load=path('M400 43V69h-6v43h12V69h-6M400 112V144M318 43H400M318 144H400')+text(422,95,'R')+text(398,29,'Vo')+cap(326,43,144,'C')+dot(326,43)+dot(326,144);
 let core='';
 if(sc){
  // Series charge: S1 + S3. Parallel discharge: S2 + S4.
  core=branch(1,path('M30 43H103M137 43H189M189 111H236M270 111H298V43H318'))+
   sw(103,43,1,1)+sw(236,111,1,3)+
   branch(0,path('M189 43H236M270 43H318M189 111H137M103 111H88V144H318'))+
   sw(236,43,0,2)+sw(103,111,0,4)+
   branch('both',cap(189,43,111,'Cf'))+dot(189,43)+dot(189,111)+dot(298,43)+path('M30 144H318');
 }else if(buck){
  core=branch(1,path('M30 43H91M125 43H170'))+sw(91,43,1,1)+
   branch(0,path('M170 43V108H137M103 108H88V144H318'))+sw(103,108,0,2)+
   branch('both',path('M170 43H205M281 43H318M30 144H318')+induct(205,43))+dot(170,43)+dot(88,144);
 }else if(inv){
  core=branch(1,path('M30 43H94M128 43H180'))+sw(94,43,1,1)+
   branch(0,path('M180 43H234M268 43H318'))+sw(234,43,0,2)+
   branch('both',path('M180 43V55M180 131V144M30 144H318')+induct(180,55,true))+dot(180,43)+dot(180,144);
 }else{
  core=branch('both',path('M30 43H65M141 43H179M30 144H318')+induct(65,43))+
   branch(1,path('M179 43V108H137M103 108H88V144'))+sw(103,108,1,1)+
   branch(0,path('M179 43H234M268 43H318'))+sw(234,43,0,2)+dot(179,43)+dot(88,144);
 }
 host.innerHTML=`<svg viewBox="0 0 450 162" role="img" aria-label="${PowerModel.plans[kind].name}主电路"><g class="wire">${source}${core}${load}</g></svg>`;
 const parts=Array.from(host.querySelectorAll('[data-phase]'));
 let previous;
 return on=>{
  if(previous===on)return;previous=on;
  parts.forEach(el=>el.classList.toggle('live',el.dataset.phase==='both'||Number(el.dataset.phase)===+on));
  document.getElementById('stage').textContent=sc?(on?'φ1 · 串联充电':'φ2 · 并联放电'):(on?'S1 导通':'S2 导通');
 };
};

window.drawStages=function(host,plan){
 const icons={
  source:'M-15 0H-9M9 0H15M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0M-4-3h8m-4-3v6m-4 4h8',
  load:'M-17 0h6v-6h22V6h-22V0m22 0h6',
  pwm:'M-16 8h5V-8H0V8h9V-8h7',
  coil:'M-16 0h4a4 4 0 0 1 8 0a4 4 0 0 1 8 0a4 4 0 0 1 8 0h4',
  cap:'M-15 0h12m0-10v20m6-20v20m0-10h12',
  xfmr:'M-11-12a4 4 0 0 1 0 8a4 4 0 0 1 0 8a4 4 0 0 1 0 8M11-12a4 4 0 0 0 0 8a4 4 0 0 0 0 8a4 4 0 0 0 0 8M-2-12v24m4-24v24',
  sw:'M-16 4h6l17-10M8 4h8',
  diode:'M-15 0h8m0-9v18l14-9zM7-9v18m0-9h8'
 };
 const n=plan.blocks.length,step=468/n;
 const nodes=plan.blocks.map((label,k)=>{
  let name=/变压器/.test(label)?'xfmr':/桥|PWM/.test(label)?'pwm':/整流|二极管/.test(label)?'diode':/R|负载|Vo/.test(label)?'load':/L|电感/.test(label)?'coil':/电容|Cx/.test(label)?'cap':/SSPC|FET|斜坡/.test(label)?'sw':'source';
  return '<g data-block="'+k+'" transform="translate('+step*(k+.5)+' 43)"><rect class="flow-node" x="'+(9-step/2)+'" y="-35" width="'+(step-18)+'" height="70" rx="10"/><path class="flow-icons" transform="translate(0 -10)" d="'+icons[name]+'"/><text y="21" text-anchor="middle" class="flow-label">'+label+'</text>'+(k===n-1?'':'<path class="flow-icons" transform="translate('+step/2+' 0)" d="M-8 0H7M2-4l5 4-5 4"/>')+'</g>';
 }).join('');
 host.innerHTML=`<svg viewBox="0 0 468 129" role="img" aria-label="${plan.name}功能框图">${nodes}<path class="gate"/><path class="pointer" stroke="#42e2d0" stroke-dasharray="3 2"/><circle r="3" fill="#42e2d0"/></svg>`;
 const line=host.querySelector('.gate'),dot=host.querySelector('circle'),marker=host.querySelector('.pointer'),blocks=host.querySelectorAll('[data-block]');
 let old=null,lo,hi;
 return (on,o,k)=>{
  const a=o.aux;
  const sx=j=>10+448*o.time[j]/o.t,sy=j=>hi-lo<1e-7?104:119-28*(a[j]-lo)/(hi-lo);
  if(old!==o){
   old=o;lo=Math.min(...a);hi=Math.max(...a);
   const points=[],jump=Math.max(1,Math.floor(a.length/650));
   for(let j=0;j<a.length;j+=jump)points.push((j?'L':'M')+sx(j).toFixed(1)+' '+sy(j).toFixed(1));
   line.setAttribute('d',points.join(''));
  }
  const x=sx(k);
  marker.setAttribute('d','M'+x+' 86V127');dot.setAttribute('cx',x);dot.setAttribute('cy',sy(k));
  blocks.forEach((el,j)=>el.classList.toggle('lit',j===plan.blocks.findIndex(v=>/PWM|桥|SSPC|FET|二极管/.test(v))&&!!on));
  document.getElementById('stage').textContent=o.stage[k];
 };
};
