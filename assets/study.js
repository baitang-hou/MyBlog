(()=>{
'use strict';
const $=id=>document.getElementById(id),api=window.Studies;
const id=$('main').dataset.study,isBuck=id==='buck',opto=id==='opto',pulse=id==='pulse';
const params=api.defaults(id),presets=api.presets[id],colors=['#155fae','#008376','#aa5417'];
const q=Number(new URLSearchParams(location.search).get('q'));
if(Number.isInteger(q)&&q>=1&&q<=48){$('csBack').href='/buck/interview/#q'+q;$('csBack').textContent='←　返回第 '+q+' 题'}
let view=0,pos=null,plot,raf;
const fixed=(v,n=1)=>(Math.abs(v)<.5*10**(-n)?0:v).toFixed(n).replace(/\.0+$/,'');
const hz=f=>f>=1000?fixed(f/1000,2)+' kHz':fixed(f,0)+' Hz';

$('sliders').innerHTML=presets.map(([k,label,u,min,max,step,v])=>`<label><span>${label}<output id="value-${k}"></output></span><input aria-label="${label}" data-key="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"><small>${min} ${u}<i>${max} ${u}</i></small></label>`).join('');
function stats(data){$('readings').innerHTML=data.map(([name,value])=>`<div><small>${name}</small><b>${value}</b></div>`).join('')}
function tip(title,desc){$('judgement').textContent=title;$('advice').textContent=desc}
function calculate(){
 const v=params;
 if(!pulse){
  const r=isBuck?api.buck(v,window.Buck):api.opto(v);
  if(isBuck){
   $('frequencies').textContent='补偿双零点 '+hz(r.marks[0][0])+'，补偿双极点 '+hz(r.marks[2][0])+'，LC 固有频率 '+hz(r.marks[4][0])+'，ESR 零点 '+hz(r.marks[5][0])+'。';
   stats([['穿越频率',hz(r.fc)],['相位裕度',fixed(r.pm)+'°'],['最大跌落',fixed(r.drop)+' mV']]);
   tip('恢复至 ±25 mV　'+(r.recovery===null?'超出窗口':r.recovery===0?'始终在带内':fixed(r.recovery*1000,0)+' µs'),view===0?'补偿元件固定。改变 ESR 会移动输出电容零点。只改变负载增量或上升时间，环路增益保持不变。':'负载电流在 '+v.rise+' µs 内增加 '+v.di+' A。调整上升时间，对比跌落幅度与恢复时间。');
   if(view)return {data:r.step,tracks:[['输出偏差','mV',Math.min(-50,Math.floor(-r.drop/25)*25),50],['负载增量','A',0,1.6]],ticks:[0,100,200,300,400,500,600],unit:'µs',at:r.step.reduce((a,b)=>a[1]<b[1]?a:b)[0],band:25};
  }else{
   stats([['所需 LED 电流',fixed(r.led,2)+' mA'],['所需阴极电压',fixed(r.ka,2)+' V'],['相位裕度',r.ok?fixed(r.pm)+'°':'不适用']]);
   const min=200/r.max;
   tip(!r.ok?(r.led<1?'阴极电流不足':'阴极电压余量不足'):'偏置满足假设　·　'+hz(r.fc),`当前电阻下，CTR 的可用范围约为 ${fixed(min)}% 至 200%。`+(r.ok?'切换到环路增益，改变光耦极点观察相位滞后。':'请在范围内选取 CTR，再分析小信号环路。'));
   if(!r.ok)view=0;
   document.querySelector('[data-view="1"]').disabled=!r.ok;
   if(!view)return {data:r.bias,tracks:[['所需 LED 电流','mA',0,8],['所需阴极电压','V',Math.min(0,Math.floor((10.8-200*v.rl/30)/2)*2),12]],ticks:[30,75,125,175,225,250],unit:'%',at:v.ctr,window:[min,200],limits:[1,2.5],axis:'CTR'};
  }
  return {data:r.bode,log:true,asymK:r.asymK,marks:r.marks,tracks:[['环路增益','dB',opto?-80:-40,opto?80:40],['相位','°',opto?-270:-240,0]],ticks:[100,300,1000,3000,10000,40000],at:r.fc,limits:[0,-180]};
 }
 const r=api.pulse(v,view===0);
 stats([[view?'关断能量':'开通能量',fixed(r.energy)+' µJ'],['同步基准',fixed(r.reference)+' µJ'],['相对偏差',(r.bias>0?'+':'')+fixed(r.bias)+'%']]);
 tip('积分宽度　'+(v.stop-v.start)+' ns','阴影内的功率面积对应开关能量。'+(v.skew?'电流波形已向'+(v.skew>0?'右':'左')+'移 '+Math.abs(v.skew)+' ns。切换开通和关断，对比偏差方向。':'两通道同步。选择「延迟 10 ns」观察功率重叠区的变化。'));
 return {data:r.wave,tracks:[['漏源电压','V',0,400],['漏极电流','A',0,40],['瞬时功率','kW',0,16]],unit:'ns',ticks:[-40,-10,20,50,80,110],at:r.wave.reduce((a,b)=>a[3]>b[3]?a:b)[0],window:[v.start,v.stop]};
}
function chart(){
 const {data,tracks,ticks,log,limits,at}=plot,W=Math.max(255,Math.round($('trace').getBoundingClientRect().width)),small=W<490;
 const left=small?40:54,right=W-(small?15:27),pw=right-left,h=tracks.length===3?(small?80:90):(small?102:128),dy=h+44,H=dy*tracks.length+56,base=log?Math.log10:t=>t;
 const start=base(ticks[0]),span=base(ticks.at(-1))-start,X=t=>left+pw*(base(t)-start)/span;
 const y0=i=>32+i*dy,Y=(i,v)=>y0(i)+h*(tracks[i][3]-v)/(tracks[i][3]-tracks[i][2]);
 const t=(x,y,s,a='middle',c='#526d85')=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${c}">${s}</text>`;
 const line=(x,y,u,v,c='#dce7ee',d='')=>`<path stroke="${c}" d="M${x} ${y}L${u} ${v}" ${d}/>`;
 let s='';
 tracks.forEach(([name,unit,lo,hi],i)=>{
  const top=y0(i),bot=top+h,c=colors[i];
  s+=t(left,top-12,name+' / '+unit,'start',c);
  if(plot.window){
   const [a,b]=plot.window.map(X);
   s+=`<rect x="${a}" y="${top}" width="${b-a}" height="${h}" fill="${opto?'#def4ed':'#fff0d9'}"/>`;
  }
  if(i===0&&plot.band)s+=`<rect x="${left}" width="${pw}" y="${Y(i,25)}" height="${Y(i,-25)-Y(i,25)}" fill="#e2f5ef"/>`;
  for(const n of ticks)s+=line(X(n),top,X(n),bot);
  for(let k=0;k<=2;k++){
   const v=lo+(hi-lo)*k/2,y=Y(i,v);
   s+=line(left,y,right,y)+t(left-8,y+4,fixed(v),'end');
  }
  if(limits){
   const y=Y(i,limits[i]);
   s+=line(left,y,right,y,'#b87139','stroke-dasharray="5 4"')+t(right,top-12,(opto&&!log?'下限 ':'参考 ')+limits[i]+' '+unit,'end','#97501c');
  }
  if(i===0&&plot.band)s+=line(left,Y(i,0),right,Y(i,0),'#6b8a9a','stroke-dasharray="5 4"');
  let red='';
  if(log){
   const corners=plot.marks.flatMap(([f])=>i?[f/10,f*10]:[f]).filter(f=>f>ticks[0]&&f<ticks.at(-1));
   const asym=[...new Set([ticks[0],...corners,ticks.at(-1)])].sort((a,b)=>a-b).map(f=>{
    let v=i?-90:20*Math.log10(plot.asymK/f);
    for(const [corner,symbol] of plot.marks){
     const n=symbol==='○'?1:symbol==='×²'?-2:-1,dec=Math.log10(f/corner);
     v+=n*(i?Math.min(90,Math.max(0,45*(dec+1))):20*Math.max(0,dec))
    }
    return [X(f),Y(i,v)]
   });
   const d=asym.map(([x,y],k)=>(k?'L':'M')+x+' '+y).join('');
   red='<path d="'+d+'" fill="none" stroke="#d71932" stroke-width="1.8" class="hand-line"/>'+asym.slice(1,-1).map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.6" fill="#d71932"/>').join('')
  }
  const path=data.map((r,j)=>(j?'L':'M')+X(r[0]).toFixed(2)+' '+Y(i,r[i+1]).toFixed(2)).join('');
  s+=`<path d="${path}" stroke="${c}" stroke-width="2.6" fill="none" stroke-linejoin="round"/>`+red;
 });
 if(log){
  const marks=[];
  for(const [f,symbol] of plot.marks){
   if(f<ticks[0]||f>ticks.at(-1))continue;
   const row=data.reduce((a,b)=>Math.abs(a[0]-f)<Math.abs(b[0]-f)?a:b);
   const x=X(f),y=Y(0,row[1]);
   if(marks.some(m=>Math.abs(m-x)<1))continue;
   marks.push(x);
   s+=symbol==='○'?'<circle cx="'+x+'" cy="'+y+'" r="4.5" stroke="#af531f" stroke-width="2" fill="white"/>':'<path d="M'+(x-4)+' '+(y-4)+'l8 8m-8 0l8 -8" stroke="#af531f" stroke-width="2.5"/>';
  }
 }
 s+=t((left+right)/2,H-9,log?(opto?'频率 / Hz　× 极点　红线为渐近线':'频率 / Hz　○ 零点　× 极点　红线为渐近线'):plot.axis?'CTR / %　　绿色为可用区间':pulse?'时间 / ns　　橙色为积分区间':'时间 / µs　　绿色为 ±25 mV');
 ticks.forEach((v,i)=>s+=t(X(v),H-37,log?(v>=1000?v/1000+'k':v):v,i===ticks.length-1?'end':i?'middle':'start'));
 s+=`<g id="probe"></g>`;
 const svg=$('trace');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=s;
 Object.assign(plot,{X,Y,left,right,W,y0,h,base,start,span,t});
 $('pointer').max=10000;
 cursor(pos===null?at:pos);
}
function cursor(v){
 const {data,tracks,X,Y,h,y0,t,unit,log,axis}=plot;
 let lo=0,hi=data.length-1;
 while(lo<hi){const m=(lo+hi)>>1;if(data[m][0]<v)lo=m+1;else hi=m}
 if(lo>0&&Math.abs(data[lo-1][0]-v)<Math.abs(data[lo][0]-v))lo--;
 const row=data[lo],x=X(row[0]);
 plot.index=lo;$('pointer').value=10000*(x-plot.left)/(plot.right-plot.left);
 $('probe').innerHTML=tracks.map((a,i)=>`<path d="M${x} ${y0(i)}v${h}" stroke="#50677e" stroke-dasharray="3 3"/><circle cx="${x}" cy="${Y(i,row[i+1])}" r="4.6" fill="${colors[i]}" stroke="white" stroke-width="1.6"/>`).join('');
 const key=log?hz(row[0]):(axis?axis+' ':'')+fixed(row[0],2)+' '+unit;
 $('sample').innerHTML=`<b>${key}</b>`+tracks.map(([name,u],i)=>`<span style="color:${colors[i]}" title="${name}">● ${fixed(row[i+1],2)} ${u}</span>`).join('');
 $('pointer').setAttribute('aria-valuetext',key+' '+tracks.map(([name,u],i)=>name+' '+fixed(row[i+1],2)+u).join(' '));
}
function draw(){
 for(const [k,label,u] of presets){$('value-'+k).textContent=params[k]+' '+u;document.querySelector('[data-key="'+k+'"]').value=params[k]}
 const old=view;
 plot=calculate();if(view!==old)pos=null;
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===view));
 chart();
}
function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)}
$('pointer').oninput=e=>{const n=plot.start+plot.span*(+e.target.value/10000);pos=plot.log?10**n:n;cursor(pos)};
$('pointer').onkeydown=e=>{
 const dir={ArrowLeft:-1,ArrowDown:-1,ArrowUp:1,ArrowRight:1}[e.key];if(!dir)return;
 e.preventDefault();pos=plot.data[Math.min(plot.data.length-1,Math.max(0,plot.index+dir))][0];cursor(pos)
};
function trace(e){
 const {W,left,right,start,span,log} =plot,rect=$('trace').getBoundingClientRect();
 const n=start+span*Math.max(0,Math.min(1,((e.clientX-rect.left)*W/rect.width-left)/(right-left)));
 pos=log?10**n:n;cursor(pos)
}
$('trace').onpointermove=trace;$('trace').onpointerdown=trace;
$('sliders').oninput=e=>{params[e.target.dataset.key]=+e.target.value;pos=null;schedule()};
$('reset').onclick=()=>{Object.assign(params,api.defaults(id));view=0;pos=null;draw()};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=+b.dataset.view;pos=null;draw()});
const options=isBuck?[[{esr:2},0],[{rise:100},1]]:opto?[[{ctr:30},0],[{ctr:220},0],[{pole:2},1]]:[[{skew:10},null],[{stop:25},null]];
document.querySelectorAll('[data-option]').forEach(b=>b.onclick=()=>{const [values,n]=options[+b.dataset.option];Object.assign(params,api.defaults(id),values);view=n??view;pos=null;draw()});
const qdata=isBuck?[1,'同一目标可以对应不同的增益与相位输入。先核对最终阻容和工况，再验证负载动态。']:opto?[2,'所需 LED 电流约为 6.67 mA，1.8 kΩ 下最多约 4.61 mA。先解决电流余量，再讨论补偿。']:[0,'本例电流通道右移，开通时电流上升与高压区重叠减少，关断时电流下降与高压区重叠增加。'];
document.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('[data-answer]').forEach(t=>t.removeAttribute('data-correct'));
 const ok=+b.dataset.answer===qdata[0];b.dataset.correct=ok;
 $('verdict').textContent=(ok?'正确。':'再核对分析条件。')+qdata[1]
});
$('expand').onclick=()=>{
 const dialog=$('diagramView'),svg=$('expand').querySelector('svg').cloneNode(true);
 svg.querySelector('#ar').id='zoomArrow';svg.querySelectorAll('[marker-end]').forEach(n=>n.setAttribute('marker-end','url(#zoomArrow)'));
 dialog.querySelector('div').replaceChildren(svg);dialog.showModal()
};
$('diagramView').onclick=e=>{if(e.target===$('diagramView'))$('diagramView').close()};
draw();new ResizeObserver(()=>{if(plot)chart()}).observe($('trace').parentElement);
})();
