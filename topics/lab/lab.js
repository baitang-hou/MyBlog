(()=>{

'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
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
let pos=136,fpos=330,cycles=3,dirtyTime=true,dirtyBode=true;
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
  try{data=solve(kind,params,tf.value==='duty')}
  catch(e){$('#state').textContent='请重置参数';$('.results').style.visibility='hidden';return}
  $('.results').style.visibility='';

  pos=Math.min(pos,data.time.length*cycles-1);
  const ac=data.model==='ac',tank=data.model==='tank',event=data.model==='event';
  const ripple=data.vmax-data.vmin;
  const labels=event?['末态电压','峰值电流','电压变化范围','电流变化范围']:ac?['输出有效值','负载电流 RMS','电压峰峰值','电感电流 RMS']:tank?['直流输出估算','负载电流估算','副边交流峰峰值','谐振电流峰峰值']:['平均输出电压','平均负载电流','输出纹波 · 峰峰值',data.sc?'飞跨电流峰峰值':'电流峰峰值'];
  all('.metrics span').forEach((s,i)=>s.textContent=labels[i]);
  $('#meanV').innerHTML=qty(data.out,'V');
  $('#meanI').innerHTML=qty(data.io,'A');
  $('#ripV').innerHTML=ripple<1&&ripple>0?qty(1000*ripple,'mV'):qty(ripple,'V');
  $('#ripI').innerHTML=qty(ac?data.irms:data.imax-data.imin,'A');
  $('#mode').textContent=data.note||(data.sc?'两相串并联 · 有限通路电阻':data.extra?'分段开关模型 · 输入至输出':data.imin<0?'同步整流 · 存在反向电流':'同步整流 · 正向连续电流');

  $('#state').textContent=changed?'自定义参数':'预设已载入';
  recompute=false;dirtyTime=dirtyBode=true;
 }
 if(dirtyTime)paint(true);
 if(dirtyBode)paint(false);
 dirtyTime=dirtyBode=false;
}
function tune(){
 params=plans[kind].sets[+preset.value].slice(1);
 changed=false;pos=136;fpos=330;
 $('#fields').replaceChildren();
 (plans[kind].fields||(kind==='sc'?scCfg:cfg)).forEach(([name,sym,unit,min,max,step],i)=>{
  const el=document.createElement('div');el.className='field';
  el.innerHTML=`<div><label for="val${i}">${name}<i>${sym}</i></label><div class="entry"><input type="number" inputmode="decimal" id="val${i}" aria-label="${name} ${unit}"><span>${unit}</span></div></div><input type="range" aria-label="${name}滑块 ${unit}">`;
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
   changed=params.some((p,j)=>p!==plans[kind].sets[+preset.value][j+1]);schedule(true);
  }
  slider.oninput=()=>update(slider.valueAsNumber);
  box.onchange=()=>update(Number.isFinite(box.valueAsNumber)?box.valueAsNumber:params[i]);
  box.onkeydown=e=>{if(e.key==='Enter')box.blur();if(e.key==='Escape'){box.value=params[i];box.blur()}};
  box.onblur=()=>{box.value=params[i]};
  $('#fields').append(el);
 });
 schedule(true);
}

const groups=PowerModel.groups,keys=Object.keys(plans);
const lastSelected=groups.map((_,j)=>keys.find(id=>plans[id].group===j));
$('.categories').innerHTML=groups.map((name,j)=>`<button data-group="${j}">${name}</button>`).join('');
$('.categories').onclick=e=>{const b=e.target.closest('button');if(b)select(lastSelected[b.dataset.group])};
$('nav').onclick=e=>{const b=e.target.closest('[data-type]');if(b)select(b.dataset.type)};
function select(id){
 if(!keys.includes(id))return;
 if(location.protocol!=='file:')history.replaceState(null,'','#'+id);
 topology(id);
}
function topology(id){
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
 tune();
}

preset.onchange=tune;$('#resetBtn').onclick=tune;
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
const leftPad=w=>w<350?51:60;
function readPoint(index){
 const n=data.time.length,k=index%n;
 return {k,on:data.extra?!!data.gate[k]:k<=data.N,us:data.t*Math.floor(index/n)+data.time[k]};
}

function paint(time){
 const cv=$(time?'#time':'#freq'),ctx=cv.getContext('2d');
 const w=cv.clientWidth,h=cv.clientHeight;
 if(!w||!h)return;
 const scale=Math.min(1.5,window.devicePixelRatio||1,Math.sqrt(2100000/(w*h)));
 const W=Math.round(w*scale),H=Math.round(h*scale);
 if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 ctx.setTransform(W/w,0,0,H/h,0,0);ctx.clearRect(0,0,w,h);
 const l=leftPad(w),right=w-17,width=right-l,font=w<390?10.5:11.5;
 const rows=time?3:2,bh=(h-25)/rows,counts=data.time.length;
 const pt=readPoint(pos);
 const cx=l+width*(time?pt.us/(data.t*cycles):fpos/data.B);
 function line(x,y,x1,y1,stroke,weight=1){
  ctx.strokeStyle=stroke;ctx.lineWidth=weight;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke();
 }
 function text(str,x,y,color,align='left',size=font,heavy=false){
  ctx.fillStyle=color;ctx.font=(heavy?'600 ':'')+size+'px Consolas,"Microsoft YaHei",monospace';
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(str,x,y);
 }
 const freqX=f=>l+width*Math.log(f/data.fmin)/Math.log(data.fmax/data.fmin);
 function track(j,title,unit,color,arr,lo,hi,shown,formatAxis){
  const top=bh*j+29,bottom=bh*(j+1)-6;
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
  const ty=j*bh+14;
  text(title,11,ty,color,'left',font+1,true);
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
    if(j===2 && (k===0||k===divisions||(right-x>63&&(w>=480||k%2===0)))){
     const ms=data.t*cycles>=1000,t=data.t*cycles*k/divisions/(ms?1000:1);
     text(k===divisions?compact(t,3)+(ms?' ms':' µs'):compact(t,3),x,h-13,axis,k===divisions?'right':'center');
    }
   }
  }else{
   for(let decade=data.fmin;decade<=data.fmax;decade*=10){
    for(let m=1;m<10;m++){
     const f=decade*m;
     if(f>data.fmax)break;
     const x=freqX(f);
     line(x,top,x,bottom,m===1?'#354d69':'#1a3049');
     if(j===1&&m===1&&right-x>53)text(ticks(f),x,h-13,axis,'center');
    }
   }
   if(j===1)text(ticks(data.fmax)+' Hz',right+6,h-13,axis,'right');
  }
  const nTicks=time?2:4;
  for(let k=0;k<=nTicks;k++){
   const val=time?lo+(hi-lo)*k/nTicks:min+(max-min)*k/nTicks;
   const y=py(val);
   line(l,y,right,y,Math.abs(val)<1e-8?'#3b5574':grid);
   if(!(time&&k===1&&bottom-top<58))text(formatAxis?formatAxis(val):ticks(val,4),l-6,y,axis,'right',font-.5);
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
  ctx.setLineDash([3,3]);line(cx,top,cx,bottom,'#d7edffb3');ctx.setLineDash([]);
  ctx.fillStyle=color;ctx.strokeStyle='#0a172a';ctx.lineWidth=1.8;
  ctx.beginPath();ctx.arc(cx,py(arr[time?pt.k:fpos]),4.1,0,Math.PI*2);ctx.fill();ctx.stroke();
 }
 if(time){
  const a=data.aux,i=data.i,v=data.v,k=pt.k;
  track(0,plans[kind].aux?plans[kind].aux+' (V)':data.sc?'飞跨电压 Vf (V)':'开关节点 Vsw (V)','V',blue,a,Math.min(...a),Math.max(...a),labelV(a[k])+' V',data.sc?x=>compact(x,6):null);
  track(1,plans[kind].current?plans[kind].current+' (A)':data.sc?'飞跨电流 If (A)':'电感电流 iL (A)','A',gold,i,data.imin,data.imax,fmt(i[k],4)+' A');
  const useUV=data.vmax-data.vmin<.001,unit=useUV?'µV':'mV';
  const delta=x=>ticks((x-data.out)*(useUV?1e6:1e3),3);
  const dv=(v[k]-data.out)*(useUV?1e6:1e3);
  const readout=fmt(dv,3)+' '+unit;
  if(plans[kind].wave)track(2,plans[kind].wave+' (V)','V',cyan,v,data.vmin,data.vmax,labelV(v[k])+' V');
  else track(2,'输出纹波 ΔVo ('+unit+')','V',cyan,v,data.vmin,data.vmax,readout,delta);
  highlight(pt.on,data,k);updateDetail(pt);
  $('#point').textContent=plans[kind].wave?'#'+(pos+1)+' / '+counts*cycles:'Vo '+fmt(v[k],6)+' V';
  $('#time').setAttribute('aria-label',`采样点 ${pos+1}/${counts*cycles}，时间 ${fmt(pt.us,5)} 微秒，电压 ${labelV(a[k])} V，电流 ${fmt(i[k],4)} A，输出 ${fmt(v[k],6)} V`);
  $('#timeValue').textContent=fmt(pt.us,5)+' µs';
 }else{
  track(0,'幅值 (dB)','dB',blue,data.db,Math.min(...data.db),Math.max(...data.db),fmt(data.db[fpos],3)+' dB');
  track(1,'相位 (°)','°',purple,data.deg,Math.min(...data.deg),Math.max(...data.deg),fmt(data.deg[fpos],2)+'°');
  $('#freqValue').textContent=labelF(data.hz[fpos]);
  $('#freq').setAttribute('aria-label',`频点 ${fpos+1}/${data.B+1}，${labelF(data.hz[fpos])}，幅值 ${fmt(data.db[fpos],3)} dB，相位 ${fmt(data.deg[fpos],2)} 度`);
 }
}

const clamp=(v,max)=>Math.min(max,Math.max(v,0));
for(const cv of all('canvas')){
 const time=cv.id==='time';
 const set=n=>{
  if(time)pos=clamp(n,data.time.length*cycles-1);else fpos=clamp(n,data.B);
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
 $('#diagramStage').textContent=$('#stage').textContent;
 slider.max=data.time.length*cycles-1;slider.value=pos;
 slider.style.setProperty('--pct',100*pos/Number(slider.max)+'%');
 $('#prevPoint').disabled=!pos;$('#nextPoint').disabled=pos===Number(slider.max);
 $('#instant').textContent=fmt(pt.us,5)+' µs';
 $('#readings').textContent=[(plan.aux||(data.sc?'Vf':'Vsw'))+' '+compact(data.aux[k],5)+' V',
  (plan.current||(data.sc?'Ifly':'iL'))+' '+compact(data.i[k],5)+' A',
  (plan.wave||'Vo')+' '+compact(data.v[k],6)+' V'].join('　·　');
}
$('#inspect').onclick=$('#circuitView').onclick=()=>{
 if(!data||recompute||detail.open)return;
 $('#diagramTitle').textContent=plans[kind].name;
 $('#diagramInfo').textContent=$('#summary').textContent;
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
 const url=URL.createObjectURL(new Blob(['\ufeff',csv.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=`Deane-${kind}-${tf.value}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
};
if(location.protocol==='file:'){
 $('#brand').href=$('#return').href='http://127.0.0.1:4176/topics/';
}
function fromHash(){const key=location.hash.slice(1);topology(keys.includes(key)?key:'buck')}
window.addEventListener('hashchange',fromHash);
fromHash();

})();
