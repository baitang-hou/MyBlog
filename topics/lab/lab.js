(()=>{

'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const symbols=window.labSymbols, math=symbols.html;
const solve=PowerModel.solveAll(),plans=PowerModel.plans;
const cfg=[
 ['输入电压','Vin','V',3,48,0.1],
 ['开关频率','fs','kHz',50,500,1],
 ['占空比','D','%',10,80,0.1],
 ['电感','L','µH',10,220,0.1],
 ['输出电容','C','µF',22,470,1],
 ['负载电阻','R','Ω',2,60,0.1],
 ['串联电阻','r','mΩ',5,300,1]
];
const scCfg=cfg.slice();
scCfg[2]=['φ1 占比','D','%',15,85,0.1];
scCfg[3]=['飞跨电容','Cf','µF',1,100,0.1];
scCfg[6]=['通路电阻','r','mΩ',20,500,1];
let kind='buck',params=[],data,highlight,changed=false,frame=0,recompute=true;
let cursorMoved=false,pos=136,fpos=330,cycles=3,dirtyTime=true,dirtyBode=true;
const tf=$('#response'),preset=$('#preset');
const fmt=(v,n=3)=>Number(v).toFixed(n);
const compact=(v,n=4)=>Number(v.toPrecision(n)).toString();
const qty=(v,unit)=>`${compact(v,5)}<small>${unit}</small>`;
function schedule(calc=false,which='both'){
 recompute ||= calc;dirtyTime ||= which!=='freq';dirtyBode ||= which!=='time';
 if(!frame)frame=requestAnimationFrame(render);
}
function render(){
 frame=0;
 if(recompute){
  try{data=order?loopSolve(kind,params,order,parts,loopView.value,+spanSelect.value):solve(kind,params,tf.value==='duty');$('#export').disabled=false;$('#analysis').hidden=false}
  catch(e){data=null;$('#export').disabled=true;$('#analysis').hidden=true;$('#loopNote').textContent='参数超出求解范围，请重置';$('#state').textContent='请重置参数';$('.results').style.visibility='hidden';return}
  $('.results').style.visibility='';

  pos=Math.min(pos,data.time.length*cycles-1);
  updateAdvanced();
  if(order)feedbackMetrics(data);else{
  $('#ripI').style.color='';
  const ac=data.model==='ac',tank=data.model==='tank',event=data.model==='event';
  const ripple=data.vmax-data.vmin;
  const labels=event?['末态电压','峰值电流','电压变化范围','电流变化范围']:ac?['输出有效值','负载电流 RMS','电压峰峰值','电感电流 RMS']:tank?['直流输出估算','负载电流估算','副边交流峰峰值','谐振电流峰峰值']:['平均输出电压','平均负载电流','输出纹波 · 峰峰值',data.sc?'飞跨电流峰峰值':'电流峰峰值'];
  all('.metrics span').forEach((s,i)=>s.textContent=labels[i]);
  $('#meanV').innerHTML=qty(data.out,'V');
  $('#meanI').innerHTML=qty(data.io,'A');
  $('#ripV').innerHTML=ripple<1&&ripple>0?qty(1000*ripple,'mV'):qty(ripple,'V');
  $('#ripI').innerHTML=qty(ac?data.irms:data.imax-data.imin,'A');
  $('#mode').textContent=data.note||(data.sc?'两相串并联 · 有限通路电阻':data.extra?'分段开关模型 · 输入至输出':data.imin<0?'同步整流 · 存在反向电流':'同步整流 · 正向连续电流');

  }
  $('#state').textContent=changed?'自定义参数':'预设已载入';
  recompute=false;dirtyTime=dirtyBode=true;
 }
 if(dirtyTime)paint(true);
 if(dirtyBode)paint(false);
 dirtyTime=dirtyBode=false;
}
function tune(keep){
 params=Array.isArray(keep)?keep:plans[kind].sets[+preset.value].slice(1);
 changed=false;cursorMoved=false;pos=136;fpos=330;
 $('#fields').replaceChildren();
 (plans[kind].fields||(kind==='sc'?scCfg:cfg)).forEach(([name,sym,unit,min,max,step],i)=>{
  const el=document.createElement('div');el.className='field';
  if(sym==='C')sym='Co';if(kind==='fly'&&i===3){sym='Lm';name='励磁电感'}
  el.innerHTML=`<div><label for="val${i}">${math(name)}<i>${math(sym)}</i></label><div class="entry"><input type="number" inputmode="decimal" id="val${i}" aria-label="${name} ${unit}"><span>${unit}</span></div></div><input type="range" aria-label="${name}滑块 ${unit}">`;
  const [box,slider]=el.querySelectorAll('input');
  for(const input of [box,slider]){input.min=min;input.max=max;input.step=step;input.title=`${min} – ${max} ${unit}`}
  function apply(value){
   slider.value=value;
   params[i]=slider.valueAsNumber;
   if(box.valueAsNumber!==params[i])box.value=params[i];
   slider.setAttribute('aria-valuetext',`${params[i]} ${unit}`);
   slider.style.setProperty('--pct',100*(params[i]-min)/(max-min)+'%');
  }
  apply(params[i]);
  function update(value){
   apply(value);
   changed=!!order||params.some((p,j)=>p!==plans[kind].sets[+preset.value][j+1]);schedule(true);
  }
  slider.oninput=()=>update(slider.valueAsNumber);
  box.onchange=()=>update(Number.isFinite(box.valueAsNumber)?box.valueAsNumber:params[i]);
  box.onkeydown=e=>{if(e.key==='Enter')box.blur();if(e.key==='Escape'){box.value=params[i];box.blur()}};
  box.onblur=()=>{box.value=params[i]};
  $('#fields').append(el);
 });
 initLoop();schedule(true);
}

const groups=PowerModel.groups,keys=Object.keys(plans);
const lastSelected=groups.map((_,j)=>keys.find(id=>plans[id].group===j));
$('.categories').innerHTML=groups.map((name,j)=>`<button data-group="${j}">${name}</button>`).join('');
$('.categories').onclick=e=>{const b=e.target.closest('button');if(b)select(lastSelected[b.dataset.group])};
$('nav').onclick=e=>{const b=e.target.closest('[data-type]');if(b)select(b.dataset.type)};
function select(id){
 if(!keys.includes(id))return;
 topology(id);updateHash();
}
function topology(id,keep){
 if(!loopIds.includes(id)){order=0;advanced=false}
 if(id!==kind){spanSelect.value='0';loopView.value='loop'}
 const plan=plans[id],group=plan.group;
 kind=id;lastSelected[group]=id;
 all('[data-group]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.group===group)));
 $('nav').innerHTML=keys.filter(k=>plans[k].group===group).map(k=>`<button data-type="${k}" aria-pressed="${k===id}">${plans[k].name}</button>`).join('');
 $('#title').textContent=plan.name;
 $('#modelName').textContent=plan.name;
 $('#description').textContent=plan.desc||(id==='sc'?'两相串并联模型。φ1 飞跨电容接于输入与输出之间，φ2 与输出并联。飞跨电流流入上极板为正。':'互补同步整流，允许反向电流。串联电阻为通路总电阻，反相输出按对地电压显示。');
 $('#explain').textContent=plan.bode?'这里显示'+plan.bode+'，横轴为扫频频率。它不是占空比到直流输出的传递函数。':id==='diode'?'CCM 采用 LC 平均模型，DCM 采用平均充放电电流对输入和输出电压的线性化。':'在同一周期稳态点线性化，扰动在一个周期内保持不变，输出取周期平均电压。频率范围为 10 Hz 到开关频率的 1/4。';
 const mode=plan.model;
 $('#basis').textContent=mode==='event'?'保护事件':mode==='ac'?'逆变稳态':mode==='tank'?'基波近似':'周期稳态';

 preset.innerHTML=plan.sets.map(([label],n)=>`<option value="${n}">${label}</option>`).join('');
 tf.options[0].textContent=plan.bode||'输入 → 输出';
 tf.options[1].disabled=!!mode||id==='sc';
 if(tf.options[1].disabled)tf.value='line';
 const single=mode==='event'||mode==='ac';
 $('#periods').value=single?'1':'3';$('#periods').hidden=mode==='event';cycles=single?1:3;
 highlight=drawCircuit($('#circuitView'),id);
 tune(keep);
}

preset.onchange=$('#resetBtn').onclick=()=>{spanSelect.value='0';tune()};
tf.onchange=()=>schedule(true);
$('#periods').onchange=e=>{
 cycles=Number(e.target.value);
 pos=Math.min(pos,cycles*data.time.length-1);
 schedule(false,'time');
};
const blue='#75baff',cyan='#44e1d3',gold='#ffbf6a',purple='#bba1ff';
const axis='#92a9c5',grid='#233a53';
const ticks=(v,precision=3)=>Math.abs(v)<1e-9?'0':Math.abs(v)>=1000?compact(v/1000,precision)+'k':compact(v,precision);
const labelV=v=>Math.abs(v)>=100?fmt(v,2):fmt(v,4);
const labelF=f=>f>=1000?fmt(f/1000,3)+' kHz':fmt(f,2)+' Hz';
const leftPad=w=>w<390?71:80;
function readPoint(index){
 const n=data.time.length,k=index%n;
 return {k,on:data.closed?false:data.extra?!!data.gate[k]:k<=data.N,us:data.t*Math.floor(index/n)+data.time[k]};
}

function paint(time){
 const cv=$(time?'#time':'#freq'),ctx=cv.getContext('2d');
 const w=cv.clientWidth,h=cv.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(2100000/(w*h)));
 const W=Math.round(w*scale),H=Math.round(h*scale);
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 ctx.setTransform(W/w,0,0,H/h,0,0);ctx.clearRect(0,0,w,h);
 const l=leftPad(w),right=w-17,width=right-l,font=w<390?13:14;
 const rows=time?3:2,bh=(h-25)/rows,counts=data.time.length;
 const pt=readPoint(pos);
 const cx=l+width*(time?pt.us/(data.t*cycles):fpos/data.B);
 function line(x,y,x1,y1,stroke,weight=1){
  ctx.strokeStyle=stroke;ctx.lineWidth=weight;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke();
 }
 function text(str,x,y,color,align='left',size=font,heavy=false){
  ctx.fillStyle=color;ctx.font=(heavy?'600 ':'')+size+'px Consolas,"Microsoft YaHei",monospace';
  ctx.textAlign=align;ctx.textBaseline='middle';
  if(align==='right'&&x<l)ctx.fillText(str,x,y,x-3);
  else ctx.fillText(str,x,y);
 }
 const freqX=f=>l+width*Math.log(f/data.fmin)/Math.log(data.fmax/data.fmin);
 function track(j,title,unit,color,arr,lo,hi,shown,formatAxis){
  const top=bh*j+33,bottom=bh*(j+1)-8;
  if(time&&hi-lo<1e-10){
   const pad=Math.max(Math.abs(lo)*.1,.1);lo-=pad;hi+=pad;
  }
  const extra=(hi-lo)*.105||.001;
  let min=lo-extra,max=hi+extra;
  if(!time){
   const inc=unit==='°'?30:(hi-lo>40?10:hi-lo>8?5:1);
   min=Math.floor((lo-.001)/inc)*inc;max=Math.ceil((hi+.001)/inc)*inc;
  }
  const py=y=>bottom-(bottom-top)*(y-min)/(max-min);
  const ty=j*bh+15;
  symbols.canvas(ctx,title,11,ty,font+1,color);
  text(shown,right+4,ty,color,'right',font+1.5,true);
  if(time){
   if(!data.extra)for(let k=0;k<cycles;k++){
    const start=l+width*k/cycles;
    ctx.fillStyle='#67a9ff0c';ctx.fillRect(start,top,width*data.d/cycles,bottom-top);
   }
   const divisions=cycles===1?4:cycles===3?6:5;
   for(let k=0;k<=divisions;k++){
    const x=l+width*k/divisions;
    line(x,top,x,bottom,grid);
    if(j===2 && (k===0||k===divisions||(right-x>83&&(w>=510||k%2===0)))){
     const ms=data.t*cycles>=1000,t=data.t*cycles*k/divisions/(ms?1000:1);
     text(k===divisions?compact(t,3)+(ms?' ms':' µs'):compact(t,3),x,h-13,axis,k===divisions?'right':'center');
    }
   }
  }else{
   if(data.closed){const start=freqX(data.g.fs/10);ctx.fillStyle='#b4c5ff10';ctx.fillRect(start,top,right-start,bottom-top)}
   for(let decade=data.fmin;decade<=data.fmax;decade*=10){
    for(let m=1;m<10;m++){
     const f=decade*m;
     if(f>data.fmax)break;
     const x=freqX(f);
     line(x,top,x,bottom,m===1?'#354d69':'#1a3049');
     if(j===1&&m===1&&right-x>78)text(ticks(f),x,h-13,axis,'center');
    }
   }
   if(j===1)text(ticks(data.fmax)+' Hz',right+6,h-13,axis,'right');
  }
  const nTicks=time?2:4;
  for(let k=0;k<=nTicks;k++){
   const val=time?lo+(hi-lo)*k/nTicks:min+(max-min)*k/nTicks;
   const y=py(val);
   line(l,y,right,y,Math.abs(val)<1e-8?'#3b5574':grid);
   if(!(time&&k===1&&bottom-top<58))text(formatAxis?formatAxis(val):ticks(val,4),l-6,y,axis,'right',font);
  }
  if(!time&&data.closed&&data.view==='loop'){
   const guide=j===0?0:-180;
   ctx.setLineDash([4,4]);
   if(guide>min&&guide<max)line(l,py(guide),right,py(guide),'#ffcc826e');
   if(data.fc)line(freqX(data.fc),top,freqX(data.fc),bottom,'#ffcc826e');
   ctx.setLineDash([]);
  }
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1.8;ctx.lineJoin='round';
  if(time){
   for(let cycle=0;cycle<cycles;cycle++){
    for(let k=0;k<counts;k++){
     const x=l+width*(cycle+data.time[k]/data.t)/cycles;
     const y=py(arr[k]);
     if(k===0&&cycle===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
   }
  }else{
   for(let k=0;k<=data.B;k++){
    const x=l+width*k/data.B;
    if(k===0)ctx.moveTo(x,py(arr[k]));else ctx.lineTo(x,py(arr[k]));
   }
  }
  ctx.stroke();
  if(!time&&data.closed)drawMarks(ctx,freqX,py,j===1,min,max);
  if(time&&data.closed){const x=l+width*data.stepAt/data.t;ctx.setLineDash([3,4]);line(x,top,x,bottom,'#8eabc6');ctx.setLineDash([])}
  ctx.setLineDash([3,3]);line(cx,top,cx,bottom,'#d7edffb3');ctx.setLineDash([]);
  ctx.fillStyle=color;ctx.strokeStyle='#0a172a';ctx.lineWidth=1.8;
  ctx.beginPath();ctx.arc(cx,py(arr[time?pt.k:fpos]),4.1,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 if(time){
  const a=data.aux,i=data.i,v=data.v,k=pt.k;
  if(data.closed){
   track(0,'占空比 D (%)','%',blue,a,Math.min(...a),Math.max(...a),fmt(a[k],4)+' %',x=>compact(x,6));
   track(1,(kind==='fly'?'励磁电流 im':'电感电流 iL')+' (A)','A',gold,i,data.imin,data.imax,fmt(i[k],5)+' A',x=>compact(x,5));
   track(2,'输出电压 Vo (V)','V',cyan,v,data.vmin,data.vmax,labelV(v[k])+' V',x=>compact(x,6));
   $('#point').textContent='#'+(pos+1)+' / '+counts;
  }else{
  track(0,plans[kind].aux?plans[kind].aux+' (V)':data.sc?'飞跨电压 Vf (V)':'开关节点 Vsw (V)','V',blue,a,Math.min(...a),Math.max(...a),labelV(a[k])+' V',data.sc?x=>compact(x,6):null);
  track(1,plans[kind].current?plans[kind].current+' (A)':data.sc?'飞跨电流 If (A)':'电感电流 iL (A)','A',gold,i,data.imin,data.imax,fmt(i[k],4)+' A');
  const useUV=data.vmax-data.vmin<.001,unit=useUV?'µV':'mV';
  const delta=x=>ticks((x-data.out)*(useUV?1e6:1e3),3);
  const dv=(v[k]-data.out)*(useUV?1e6:1e3);
  const readout=fmt(dv,3)+' '+unit;
  if(plans[kind].wave)track(2,plans[kind].wave+' (V)','V',cyan,v,data.vmin,data.vmax,labelV(v[k])+' V');
  else track(2,'输出纹波 ΔVo ('+unit+')','V',cyan,v,data.vmin,data.vmax,readout,delta);
  highlight(pt.on,data,k);
  $('#point').innerHTML=plans[kind].wave?'#'+(pos+1)+' / '+counts*cycles:math('Vo')+' '+fmt(v[k],6)+' V';
  }
  updateDetail(pt);
  $('#time').setAttribute('aria-label',`采样点 ${pos+1}/${counts*cycles}，时间 ${fmt(pt.us,5)} 微秒，${data.closed?'占空比 '+fmt(a[k],4)+'%':'电压 '+labelV(a[k])+' V'}，电流 ${fmt(i[k],4)} A，输出 ${fmt(v[k],6)} V`);
  $('#timeValue').textContent=fmt(pt.us,5)+' µs';
 }else{
  track(0,'幅值 (dB)','dB',blue,data.db,Math.min(...data.db),Math.max(...data.db),fmt(data.db[fpos],3)+' dB');
  track(1,'相位 (°)','°',purple,data.deg,Math.min(...data.deg),Math.max(...data.deg),fmt(data.deg[fpos],2)+'°');
  labelMark(data,freqX,w,h);
  $('#freqValue').textContent=labelF(data.hz[fpos]);
  $('#freq').setAttribute('aria-label',`频点 ${fpos+1}/${data.B+1}，${labelF(data.hz[fpos])}，幅值 ${fmt(data.db[fpos],3)} dB，相位 ${fmt(data.deg[fpos],2)} 度`);
 }
}

const clamp=(v,max)=>Math.min(max,Math.max(v,0));
for(const cv of all('canvas')){
 const time=cv.id==='time';
 const set=n=>{
  if(time)pos=clamp(n,data.time.length*cycles-1);else {cursorMoved=true;fpos=clamp(n,data.B)}
  schedule(false,cv.id);
 };
 function point(e){
  if(!data)return;
  const rect=cv.getBoundingClientRect(),l=leftPad(rect.width),q=clamp((e.clientX-rect.left-l)/(rect.width-l-17),1);
  if(!time)return set(Math.round(q*data.B));
  const t=q*cycles,cycle=Math.min(cycles-1,Math.floor(t)),phase=t-cycle;
  const u=phase*data.t;
  let first=0,last=data.time.length-1;
  while(last-first>1){
   const mid=(first+last)>>1;
   if(data.time[mid]<u)first=mid;else last=mid;
  }
  const k=u-data.time[first]<data.time[last]-u?first:last;
  set(cycle*data.time.length+k);
 }
 let fixed=false;
 const pin=next=>{
  fixed=next;
  cv.closest('.plot').classList.toggle('fixed-point',fixed);
  cv.title=fixed?'已固定，单击释放游标':'单击固定游标';
 };
 cv.onpointerdown=e=>{
  cv.setPointerCapture(e.pointerId);
  pin(e.pointerType==='mouse'?!fixed:true);
  point(e);
 };
 cv.onpointermove=e=>{if((e.pointerType==='mouse'&&!fixed)||cv.hasPointerCapture(e.pointerId))point(e)};
 cv.onkeydown=e=>{
  if(e.key==='Escape')pin(false);
  const dir={ArrowLeft:-1,ArrowRight:1,Home:-10000,End:10000}[e.key];
  if(dir){e.preventDefault();pin(true);set((time?pos:fpos)+dir*(e.shiftKey?10:1))}
 };
 const box=cv.closest('.plot');
 box.querySelectorAll('.ruler button').forEach((b,j)=>b.onclick=()=>{pin(true);set((time?pos:fpos)+(j?1:-1))});
 box.querySelector('.zoom').onclick=()=>{
  const on=box.classList.toggle('expanded');
  box.querySelector('.zoom').setAttribute('aria-pressed',String(on));
  box.querySelector('.zoom').title=on?'还原':'放大';
 };
 new ResizeObserver(()=>schedule(false,cv.id)).observe(cv);
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('.expanded'))$('.expanded .zoom').click();
});

const detail=$('#detail'),slider=$('#sample'),view=$('#viewport');
let magnification=1;
function magnify(level){
 magnification=Math.max(1,Math.min(4,level));
 const w=view.clientWidth,h=view.clientHeight;
 const x=(view.scrollLeft+w/2)/($('#circuitView').clientWidth||w);
 const y=(view.scrollTop+h/2)/($('#circuitView').clientHeight||h);
 view.style.setProperty('--size',magnification*100+'%');
 view.scrollLeft=x*$('#circuitView').clientWidth-w/2;
 view.scrollTop=y*$('#circuitView').clientHeight-h/2;
 view.classList.toggle('movable',magnification>1);
 $('#shrink').disabled=magnification===1;$('#grow').disabled=magnification===4;
}
let drag;
view.onpointerdown=e=>{
 if(e.pointerType!=='mouse'||e.button!==0||magnification<=1)return;
 view.setPointerCapture(e.pointerId);
 drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop];
};
view.onpointermove=e=>{
 if(!drag||!view.hasPointerCapture(e.pointerId))return;
 view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY;
};
view.onlostpointercapture=()=>{drag=null};
function updateDetail(pt){
 if(!detail.open)return;
 const plan=plans[kind],k=pt.k;
 $('#diagramStage').innerHTML=$('#stage').innerHTML;
 slider.max=data.time.length*cycles-1;slider.value=pos;
 slider.style.setProperty('--pct',100*pos/Number(slider.max)+'%');
 $('#prevPoint').disabled=!pos;$('#nextPoint').disabled=pos===Number(slider.max);
 $('#instant').textContent=fmt(pt.us,5)+' µs';
 if(data.closed){$('#readings').innerHTML=math('D '+fmt(data.aux[k],4)+' %　·　I '+fmt(data.i[k],5)+' A　·　Vo '+fmt(data.v[k],5)+' V');return}
 $('#readings').innerHTML=math([(plan.aux||(data.sc?'Vf':'Vsw'))+' '+compact(data.aux[k],5)+' V',
  (plan.current||(data.sc?'If':'iL'))+' '+compact(data.i[k],5)+' A',
  (plan.wave||'Vo')+' '+compact(data.v[k],6)+' V'].join('　·　'));
}
$('#inspect').onclick=$('#circuitView').onclick=()=>{
 if(!data||recompute||detail.open)return;
 $('#diagramTitle').textContent=$('#title').textContent;
 $('#diagramInfo').innerHTML=$('#summary').innerHTML;
 view.style.setProperty('--size','100%');view.append($('#circuitView'));detail.showModal();
 const box=$('#circuitView svg').viewBox.baseVal;
 const zoom=Math.max(box.width/view.clientWidth,box.height/view.clientHeight);
 magnify(Math.ceil(zoom*2)/2);updateDetail(readPoint(pos));slider.focus({preventScroll:true});
};
$('#grow').onclick=()=>magnify(magnification+.5);
$('#shrink').onclick=()=>magnify(magnification-.5);
$('#fit').onclick=()=>magnify(1);
$('#closeDiagram').onclick=()=>detail.close();
detail.onclose=()=>$('#drawing').append($('#circuitView'));
slider.oninput=()=>{pos=slider.valueAsNumber;schedule(false,'time')};
$('#prevPoint').onclick=()=>{slider.stepDown();slider.oninput()};
$('#nextPoint').onclick=()=>{slider.stepUp();slider.oninput()};

$('#help').onclick=()=>$('#guide').showModal();
$('#dismiss').onclick=()=>$('#guide').close();
$('#export').onclick=()=>{
 if(recompute){cancelAnimationFrame(frame);render()}
 const plan=plans[kind];
 if(!data)return;
 if(data.closed)return feedbackCSV();
 const config=plan.fields?plan.fields.map(f=>f[1]+'_'+f[2]):['Vin_V','fs_kHz','D_pct',data.sc?'Cf_uF':'L_uH','Co_uF','R_ohm','Rs_mohm'];
 const csv=[['topology','response',...config].join(','),[kind,plan.bode||tf.value,...params].join(','),'',
 plan.model?'time_us,state,'+(plan.aux||'Vsw')+'_V,'+(plan.current||'iL')+'_A,'+(plan.wave||'Vo')+'_V'+(plan.wave?'':',dVo_mV'):'time_us,phase,'+(data.sc?'Vfly_V,Ifly_A':'Vsw_V,iL_A')+',Vo_V,dVo_mV'];
 for(let j=0;j<data.time.length*cycles;j++){
  const {k,on,us}=readPoint(j);
  const tag=data.extra?data.stage[k]:on?1:2;
  const row=[us,tag,data.aux[k],data.i[k],data.v[k]];
  if(!plan.wave)row.push(1000*(data.v[k]-data.out));
  csv.push(row.join(','));
 }
 csv.push('','frequency_Hz,gain_dB,phase_deg');
 for(let j=0;j<=data.B;j++)csv.push([data.hz[j],data.db[j],data.deg[j]].join(','));
 download(csv,`Deane-${kind}-${tf.value}.csv`);
};
function download(csv,name){
 const url=URL.createObjectURL(new Blob(['\ufeff',csv.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
};
if(location.protocol==='file:'){
 $('#brand').href=$('#return').href='http://127.0.0.1:4176/topics/';
}

const FB=PowerModel.feedback,loopSolve=FB.create(),loopIds=['buck','boost','inv','fly'];
let order=0,parts=[],edit=false;
const defaultInfo=['#freqHelp','#limits'].map(k=>$(k).textContent);
const loopView=$('#loopView'),spanSelect=$('#window');
const frequency=f=>f>=1e6?compact(f/1e6,4)+' MHz':f>=1000?compact(f/1000,4)+' kHz':compact(f,4)+' Hz';
const induct=()=>kind==='fly'?'Lm':'L';
function editPage(comp){
 edit=!!order&&comp;
 $('#fields').hidden=edit;
 $('#feedbackFields').hidden=!edit;
 all('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.page===+edit)));
 if(!order)return;
 $('#title').textContent=edit?(order===3?'Ⅲ':'Ⅱ')+' 型补偿网络':plans[kind].name;
 $('#stage').textContent=edit?'电压模式':'平均模型';
 const host=$('#circuitView');
 if(!edit){
  drawCircuit(host,kind);
  if(kind==='fly'){
   const t=Array.from(host.querySelectorAll('text')).find(n=>n.textContent==='Np : Ns');
   if(t)t.innerHTML=symbols.svg('Lm · r   |   Np : Ns');
  }else{
   const t=host.querySelector('.el-L text');if(t)t.innerHTML=symbols.svg('L · r');
  }
  $('#summary').innerHTML=math('工作点 D · '+induct()+' 含等效串联电阻 r，Co 为输出电容');
  return;
 }
 host.innerHTML=`<svg viewBox="0 0 460 214" role="img" aria-label="反相运放补偿网络"><g class="wire">
  <path d="M24 124H100v-6h34v12h-34v-6M134 124H259M259 103v88l86-44zM345 147H430M259 170H231v17m-11 0h22m-18 5h14m-10 5h6"/>
  <path d="M196 124V31H287m0-12v24m8-24v24m0-12H393V147M196 79H229v-6h35v12h-35v-6M264 79H324m0-12v24m8-24v24m0-12H393"/>
  ${order===3?'<path d="M45 124V79H68v-6h34v12H68v-6M102 79H139m0-12v24m8-24v24m0-12H173v45"/><text x="71" y="61">R3</text><text x="130" y="61">C3</text><circle class="node" cx="45" cy="124" r="3"/><circle class="node" cx="173" cy="124" r="3"/>':''}
  <g class="node"><circle cx="196" cy="124" r="3.5"/><circle cx="196" cy="79" r="3.5"/><circle cx="393" cy="79" r="3.5"/><circle cx="393" cy="147" r="3.5"/></g>
  <text x="107" y="109">R1</text><text x="235" y="61">R2</text><text x="315" y="61">C1</text><text x="306" y="21">C2</text>
  <text x="266" y="131">−</text><text x="266" y="174">+</text>
  <text class="port" x="16" y="151">ΔU − ΔVref</text><text class="port" x="399" y="133">ΔVc</text>
 </g></svg>`;
 host.querySelectorAll('text').forEach(t=>{t.innerHTML=symbols.svg(t.textContent)});
 $('#summary').innerHTML=math('ΔVc → PWM → ΔD → 功率级 → ΔU　·　单位负反馈');
}
function buildComponents(){
 const parent=$('#feedbackFields');
 parent.replaceChildren();
 FB.ranges.forEach(([label,unit,min,max],j)=>{
  if(order===2&&(j===4||j===5))return;
  const el=document.createElement('div');el.className='field';
  el.innerHTML=`<div><label for="part${j}">${math(label)}</label><div class="entry"><input type="number" id="part${j}" step="any" min="${min}" max="${max}" aria-label="${label} ${unit}"><span>${unit}</span></div></div><input type="range" min="0" max="1000" aria-label="${label} 滑块">`;
  const [input,bar]=el.querySelectorAll('input');
  function sync(x,dirty=true){
   const v=Math.max(min,Math.min(max,x));parts[j]=+v.toPrecision(5);
   input.value=parts[j];
   bar.value=1000*(j===6?(v-min)/(max-min):Math.log(v/min)/Math.log(max/min));
   bar.style.setProperty('--pct',+bar.value/10+'%');
   bar.setAttribute('aria-valuetext',parts[j]+' '+unit);
   if(dirty){changed=true;schedule(true)}
  }
  sync(parts[j],false);
  bar.oninput=()=>sync(j===6?min+bar.value/100:min*(max/min)**(bar.value/1000));
  input.onchange=()=>sync(Number.isFinite(input.valueAsNumber)?input.valueAsNumber:parts[j]);
  input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
  parent.append(el);
 });
}
function initLoop(){
 document.body.classList.toggle('feedback',!!order);
 $('#levelBar').hidden=$('#loopBar').hidden=!loopIds.includes(kind);
 showLevel();
 all('[data-loop]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.loop===order)));
 $('#waveTitle').textContent=order?'阶跃响应':'时域波形';
 $('#loopNote').textContent='切换闭环，查看参考阶跃、补偿网络和零极点';
 $('#loopNote').classList.remove('warn');
 $('#freqHelp').textContent=order?'901 个对数频点。环路增益 T、功率级 Gd、补偿器 Gc 和闭环 H 分别标记各自的零极点。图上 ○ 为零点，× 为极点，按根的模值标记。':defaultInfo[0];
 $('#limits').textContent=order?'连续导通小信号模型。阶跃加在目标输出幅值上，观察平均电流、电压与占空比。若占空比越界或响应发散，曲线将截断。不模拟真实限幅、断续导通和开关纹波。':defaultInfo[1];
 if(order){
  cycles=1;pos=320;fpos=520;
  parts=FB.preset(kind,params,order);buildComponents();
  $('#explain').textContent='负反馈，PWM 斜坡幅值 1 V。工作点由 Vin、D 与负载确定。补偿器元件值在调节功率级时保持不变，可手动重配。';
  $('#basis').textContent='闭环小信号';
 }
 for(const id of ['#freqHelp','#description','#explain'])symbols.format($(id));
 editPage(!!order);
}
function updateHash(){
 if(location.protocol!=='file:')history.replaceState(null,'','#'+kind+(advanced?'/advanced/'+strategy:'')+(order?'/'+order:''));
}
all('[data-loop]').forEach(b=>b.onclick=()=>{
 const next=+b.dataset.loop;
 if(next===order)return;
 const old=params.slice(),dirty=changed,oldPreset=preset.value;
 order=next;loopView.value='loop';spanSelect.value='0';
 topology(kind,old);preset.value=oldPreset;changed=dirty;updateHash();
});
all('[data-page]').forEach(b=>b.onclick=()=>editPage(+b.dataset.page===1));
$('#retune').onclick=()=>{
 const step=parts[6];parts=FB.preset(kind,params,order);parts[6]=step;
 buildComponents();editPage(true);changed=true;schedule(true);
};
loopView.onchange=spanSelect.onchange=()=>schedule(true);
all('.formulaJump').forEach(b=>b.onclick=()=>{
 if($('.expanded'))$('.expanded .zoom').click();
 $('#analysis').scrollIntoView({block:'start'});
});
$('#toPlots').onclick=()=>$('.plots').scrollIntoView({block:'center'});
$('#marks').onclick=e=>{
 const button=e.target.closest('button');
 if(!button||button.disabled)return;
 cursorMoved=true;fpos=+button.dataset.index;schedule(false,'freq');
 $('#freq').focus({preventScroll:true});$('#bodePlot').scrollIntoView({block:'center'});
};

symbols.format($('#analysis>p'));
const frac=(a,b)=>`<span class="frac"><span>${a}</span><span>${b}</span></span>`;
function equations(o){
 const g=o.g,c=o.c,L=induct(),fly=kind==='fly',up=kind==='boost',buck=kind==='buck',third=order===3;
 
 const s1=third?' (1 + s/ωz2)':'',s2=third?' (1 + s/ωp2)':'';
 const eq=t=>`<div class="eq">${t.split(/(?<=，)|　/).map(part=>'<span>'+part.trim()+'</span>').join('')}</div>`;
 const panel=(key,name,t)=>`<section class="${o.view===key?'selected':''}"><h3>${name}</h3>${t}</section>`;
 const b=fly?'1/n':buck?'0':'1',q=fly?'(1 − D)/n':buck?'1':'1 − D';
 const nr=buck?'Vin':`qE − bI (${L}s + r)`;
 const info=panel('plant','01　功率级 · 占空比至输出幅值',
  eq('Gd(s) = '+frac(nr,`(${L}s + r)(Co s + 1/R) + q²`))+
  `<p>${fly?'n = Ns/Np，Lm 为原边励磁电感。':''}a = ${up?'1':'D'}，q = ${q}，b = ${b}，E = ${up?'U':buck?'Vin':'Vin + bU'}。</p>`+
  eq(`I = ${frac('a Vin', 'r + Rq²')}　 U = RqI`)+
  `<p>I = ${compact(g.I)} A，U = ${compact(g.U)} V，${kind==='inv'?'Vo = −U，按输出幅值反馈。':'Vo = U。'}Co 对应输出电容，r 为串联损耗。</p>`+
  eq(`A = ${L}Co，B = ${L}/R + rCo，F = q² + r/R`)+
  eq('s_p = '+frac('−B ± √(B² − 4AF)','2A')+(buck?'':`　s_z = ${frac('qE − bIr','bI '+L)}`))+
  `<p>${buck?'理想 Buck 无有限零点。':'s_z 为正时是右半平面零点，会增加相位滞后。'} LC 固有频率 ${frequency(g.f0)}。</p>`);
 const network=panel('comp','02　'+(third?'Ⅲ':'Ⅱ')+' 型补偿器 · 运放 RC 网络',
  eq('Gc(s) = '+frac('K (1 + s/ωz1)'+s1,'s (1 + s/ωp1)'+s2))+
  eq('K = '+frac('1','R1 (C1 + C2)')+` = ${compact(c.K,5)} s⁻¹`)+
  eq('ωz1 = '+frac('1','R2 C1')+'　ωp1 = '+frac('C1 + C2','R2 C1 C2'))+
  (third?eq('ωz2 = '+frac('1','(R1 + R3) C3')+'　ωp2 = '+frac('1','R3 C3')):'')+
  `<p>积分极点 s = 0。其余零点 s = −ωz，极点 s = −ωp。${third?'R3 和 C3 串联后与 R1 并联。':''}电路输入 ΔU − ΔVref 经反相放大，ΔVc = Gc (ΔVref − ΔU)。</p>`);
 const loop=panel('loop','03　环路增益 · 负反馈',eq('T(s) = Gc(s) Gd(s) / Vm')+`<p>Vm = 1 V，ΔD = ΔVc / Vm。交越频率 fc 满足 |T(j2πfc)| = 1，PM = 180° + ∠T(j2πfc)。${o.crossings>1?'本次有 '+o.crossings+' 次穿越。':''}</p>`);
 const servo=panel('servo','04　闭环跟踪 · 参考到输出幅值',eq('H(s) = '+frac('ΔU','ΔVref')+' = '+frac('T(s)','1 + T(s)'))+`<p>若 T = N / P，则闭环极点满足 P(s) + N(s) = 0。最右极点实部 ${compact(o.alpha,5)} s⁻¹。阶跃后目标 Vo = ${compact(o.out*(1+parts[6]/100),6)} V。</p>`);
 // Typeset only text inside the equation templates, never tag names or attributes.
 $('#formula').innerHTML=(info+network+loop+servo).replace(/>([^<>]+)</g,(_,plain)=>'>'+math(plain)+'<');
 $('#marks').innerHTML=o.points.map(m=>{
  const unavailable=m.f<o.fmin||m.f>o.fmax;
  const freq=m.f?frequency(m.f):'原点';
  return `<button class="${m.pole?'pole':'zero'}" data-index="${m.index??0}" ${unavailable?'disabled':''}>
   ${m.pole?'×':'○'} ${m.src}${m.pole?'极点':'零点'} ${m.pair?'×2 ':''}${m.rhp?'右半平面 ':''}${freq}${unavailable&&m.f?' · 图外':''}
   <small><var>s</var> = ${compact(m.re,4)}${m.pair?' ± j'+compact(m.im,4):''} s⁻¹</small></button>`;
 }).join('');
}
function feedbackMetrics(o){
 all('.metrics span').forEach((el,j)=>el.innerHTML=math(['工作点 Vo','交越频率 fc','相位裕度 PM','闭环极点判据'][j]));
 $('#responseSymbol').innerHTML=math(({loop:'T',servo:'H',comp:'Gc',plant:'Gd'})[o.view]+'(s)');
 $('#meanV').innerHTML=qty(o.out,'V');
 $('#meanI').textContent=o.fc?frequency(o.fc):'未交越';
 $('#ripV').textContent=o.fc?fmt(o.pm,1)+'°':'—';
 $('#ripI').textContent=o.stable?'稳定':o.alpha===0?'临界':'不稳定';
 $('#ripI').style.color=o.stable?'var(--cyan)':'#ff907b';
 $('#loopNote').classList.toggle('warn',!!o.warning);
 $('#loopNote').textContent=o.warning||`参考阶跃 ${parts[6]>0?'+':''}${parts[6]}%　·　目标 ${compact(o.out*(1+parts[6]/100),5)} V`;
 $('#mode').textContent='CCM 平均模型 · '+(order===2?'Ⅱ':'Ⅲ')+' 型补偿 · 参考电压阶跃';
 equations(o);
}
function drawMarks(ctx,xFor,yFor,phase,lo,hi){
 ctx.save();ctx.lineWidth=2;
 for(const m of data.points){
  if(m.f<data.fmin||m.f>data.fmax)continue;
  const y=phase?m.phase:m.mag;
  if(y<lo||y>hi)continue;
  const x=xFor(m.f),v=yFor(y);
  ctx.strokeStyle=m.pole?'#ffc174':'#4ef7ce';
  ctx.fillStyle='#09182c';
  ctx.beginPath();
  if(m.pole){
   for(const shift of m.pair?[-4.5,4.5]:[0]){
    ctx.moveTo(x+shift-3.6,v-3.6);ctx.lineTo(x+shift+3.6,v+3.6);
    ctx.moveTo(x+shift-3.6,v+3.6);ctx.lineTo(x+shift+3.6,v-3.6);
   }
  }else{
   ctx.arc(x,v,5,0,tauUI);ctx.fill();
  }
  ctx.stroke();
 }
 ctx.restore();
}
const tauUI=2*Math.PI;

function rootLabel(m,o){
 if(m.src==='补偿器'){
  if(!m.f)return 's = 0';
  const a=m.pole?o.c.p:o.c.z;
  const first=a.length===1||Math.abs(m.f*tauUI-a[0])<=Math.abs(m.f*tauUI-a[1]);
  return m.pole?(first?'ωp1 = (C1 + C2) / (R2 C1 C2)':'ωp2 = 1 / (R3 C3)'):
   (first?'ωz1 = 1 / (R2 C1)':'ωz2 = 1 / ((R1 + R3) C3)');
 }
 if(m.src==='闭环')return 'P(s) + N(s) = 0';
 return m.pole?'A s² + B s + F = 0':`s_z = (qE − bIr) / (bI ${induct()})`;
}
function labelMark(o,xFor,w,h){
 const tag=$('#markerTip');
 tag.hidden=true;
 if(!o.closed||!cursorMoved)return;
 const x=xFor(o.hz[fpos]);
 let near=null,dist=3.5;
 for(const m of o.points){
  if(m.f<o.fmin||m.f>o.fmax)continue;
  const d=Math.abs(x-xFor(m.f));
  if(d<dist){near=m;dist=d}
 }
 if(!near)return;
 const m=near;
 tag.innerHTML=`<b class="${m.pole?'pole':'zero'}">${m.pole?'×':'○'} ${m.src}${m.pole?'极点':'零点'}${m.rhp?' · 右半平面':''} ${frequency(m.f)}</b><br>${math(rootLabel(m,o))}`;
 tag.hidden=false;tag.style.left=x>w/2?'7px':'auto';tag.style.right=x>w/2?'auto':'7px';
 tag.style.top=Math.max(28,(h-25)*.5-66)+'px';
}

function feedbackCSV(){
 const cfg=['Vin_V','fs_kHz','D_pct',induct()+'_uH','Co_uF','R_ohm','r_mohm'];
 if(kind==='fly')cfg.push('Ns_Np');
 const enabled=order===2?[0,1,2,3,6]:[0,1,2,3,4,5,6];
 const lines=[['topology','order','response',...cfg,...enabled.map(j=>['R1_kohm','R2_kohm','C1_nF','C2_nF','R3_kohm','C3_nF','step_pct'][j])].join(','),
  [kind,order,data.view,...params,...enabled.map(j=>parts[j])].join(','),'','time_us,D_pct,I_A,Vo_V'];
 for(let j=0;j<data.time.length;j++)lines.push([data.time[j],data.aux[j],data.i[j],data.v[j]].join(','));
 lines.push('','frequency_Hz,gain_dB,phase_deg');
 for(let j=0;j<=data.B;j++)lines.push([data.hz[j],data.db[j],data.deg[j]].join(','));
 lines.push('','type,source,frequency_Hz,real_rad_s,imag_rad_s');
 for(const m of data.points)for(const y of m.pair?[m.im,-m.im]:[0])lines.push([m.pole?'pole':'zero',m.src,m.f,m.re,y].join(','));
 download(lines,`Deane-${kind}-type${order}-${data.view}.csv`);
}


let advanced=false,strategy='peak',loading=false,labUI;
function showLevel(){
 $('#advanced').hidden=$('#benchmark').hidden=!advanced;
 $('#basicLevel').setAttribute('aria-pressed',String(!advanced));
 $('#proLevel').setAttribute('aria-pressed',String(advanced));
 $('#levelHint').textContent=advanced?'切换控制方式，沿信号路径观察输出响应':'切换进阶，查看模拟电路、Bode 图与控制策略';
}
function updateAdvanced(){
 if(!advanced||loading)return;
 if(!window.createAdvanced||!PowerModel.sweep){
  loading=true;
  const el=$('#advanced');el.textContent='正在载入扫频模型…';
  const load=name=>new Promise((ok,fail)=>{
   const tag=document.createElement('script');tag.src='./'+name+'.js?v=read1';tag.onload=ok;tag.onerror=fail;document.head.append(tag);
  });
  Promise.all(['sweep','advanced'].map(load)).then(()=>{loading=false;updateAdvanced()}).catch(()=>{
   loading=false;el.innerHTML='<button>载入失败，点此重试</button>';el.firstChild.onclick=updateAdvanced;
  });
  return;
 }
 if(!labUI)labUI=window.createAdvanced($('#advanced'),{
  choose(v){strategy=v;updateHash();updateAdvanced()},
  setOrder(v){$('[data-loop="'+v+'"]').click()},
  power() {if(order)editPage(false);$('.workspace').scrollIntoView({block:'start'})},
  comp(){if(!order)$('[data-loop="2"]').click();editPage(true);$('.workspace').scrollIntoView({block:'start'})},
  download
 });
 labUI({kind,params,order,parts,strategy});
}
$('#basicLevel').onclick=$('#proLevel').onclick=e=>{
 advanced=e.currentTarget.id==='proLevel';showLevel();updateHash();updateAdvanced();
};
$('#backAdvanced').onclick=()=>$('#levelBar').scrollIntoView({block:'start'});
function fromHash(){
 const [key,mode,control,comp]=location.hash.slice(1).split('/');
 advanced=loopIds.includes(key)&&mode==='advanced';
 if(advanced)strategy=['voltage','avg','peak','cot','hys','v2'].includes(control)?control:'peak';
 const type=advanced?comp:mode;
 order=loopIds.includes(key)&&['2','3'].includes(type)?+type:0;
 topology(keys.includes(key)?key:'buck');
}
window.addEventListener('hashchange',fromHash);
fromHash();

})();
