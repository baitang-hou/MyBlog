window.createAdvanced=(root,actions)=>{

'use strict';
const $=s=>root.querySelector(s),html=labSymbols.html,svg=labSymbols.svg;
const names={voltage:'电压模式',avg:'平均电流',peak:'峰值电流',cot:'恒定导通 COT',hys:'滞环控制',v2:'V² 控制'};
const defaults={Vm:1,Ki:.2,Rs:.1,Ri:.12,Ma:.12,delay:0},set={...defaults};
const knobs={Vm:['载波幅值','V',.2,3,.01],Ki:['内环增益','V/V',.01,2,.01],Rs:['电流采样','Ω',.01,.5,.005],Ma:['补偿斜率','V/µs',0,1,.001],Ri:['纹波注入','Ω',0,.6,.005],delay:['计算延迟','周期',0,2,1]};
const keys={voltage:['Vm'],avg:['Rs','Ki','Vm'],peak:['Rs','Ma'],cot:['Ri'],hys:['Ri'],v2:['Ri','Ma']};
const short=x=>Number(x.toPrecision(4)),hz=x=>x>=1000?short(x/1000)+' kHz':short(x)+' Hz';
const color=['#63baff','#ffbe70','#52e3cd','#c6a6ff'];
let model,config,mode,order,parts,current=202,view='plant',raf=0,locked=false;
root.innerHTML=`<div id="strategies" aria-label="控制策略">${Object.entries(names).map(([v,label])=>`<button data-mode="${v}">${label}</button>`).join('')}</div>
<div class="proGrid">
 <section class="panel sysPanel">
  <div class="headline"><h2><svg><use href="#circuit"/></svg><span id="systemName"></span></h2><button id="powerLink">调功率级 ↘</button></div>
  <div id="systemScroll" tabindex="0" aria-label="系统框图，窄屏可横向滚动"><svg id="systemMap" viewBox="0 0 1000 290" role="img"></svg></div>
  <div id="signalRow"><div id="edgePreview"></div><div id="principle"></div></div>
 </section>
 <section class="panel proTune">
  <div class="headline"><h2><svg><use href="#tune"/></svg>控制参数</h2><button id="restart">重置</button></div>
  <div class="headline"><button id="compLink">电压外环 ↘</button><select id="compType" aria-label="外环补偿器"><option value="2">Ⅱ 型补偿</option><option value="3">Ⅲ 型补偿</option></select></div>
  <div id="advKnobs"></div>
 </section>
</div>
<div id="sweepAlert" role="status"></div>
<div class="proGrid" id="harmonics">
 <section class="panel">
  <div class="headline"><h2><svg><use href="#bode"/></svg>逐频扫描</h2><select id="measurement" aria-label="扫频测量通道"><option value="plant">保持指令 → 输出</option><option value="servo">参考 → 输出</option><option value="loop">采样环路增益</option><option value="hold">采样保持 ZOH</option></select></div>
  <div id="sweepKey"></div>
  <div id="sweepChart" tabindex="0" role="slider" aria-label="扫频游标，方向键微调，单击固定" aria-valuemin="0" aria-valuemax="240"></div>
  <div class="ruler"><button id="leftFreq" aria-label="上一扫频点">‹</button><input id="freqRange" type="range" min="0" max="240" aria-label="扫频频率"><button id="rightFreq" aria-label="下一扫频点">›</button><button id="scan">▶ 扫频</button></div>
 </section>
 <section class="panel readPanel">
  <div class="headline"><h2>频点读数</h2><button id="sweepCSV">导出扫频 ↓</button></div>
  <output id="proFreq"></output><div id="proValues"></div><p id="proInfo"></p>
 </section>
</div>
<details id="derivation" class="panel" open><summary>控制规律与扫频公式</summary><div id="proMath"></div></details>`;
$('#strategies').onclick=e=>{if(e.target.dataset.mode)actions.choose(e.target.dataset.mode)};
$('#powerLink').onclick=actions.power;$('#compLink').onclick=actions.comp;
$('#compType').onchange=e=>actions.setOrder(+e.target.value);
$('#restart').onclick=()=>{Object.assign(set,defaults);fields();calculate()};
function fields(){
 const group=[...keys[mode],'delay'];
 $('#advKnobs').innerHTML=group.map(k=>{
  const [label,unit,min,max,step]=knobs[k];
  return `<div class="field"><div><label for="pro${k}">${label} ${html(k==='delay'?'m':k)}</label><div class="entry"><input type="number" min="${min}" max="${max}" step="${step}" id="pro${k}"><span>${unit}</span></div></div><input type="range" aria-label="${label}滑块" min="${min}" max="${max}" step="${step}"></div>`;
 }).join('');
 group.forEach((k,i)=>{
  const box=$('#pro'+k),bar=$('#advKnobs').children[i].lastChild;
  function assign(v){
   bar.value=v;set[k]=bar.valueAsNumber;box.value=bar.value;
   bar.style.setProperty('--pct',100*(set[k]-bar.min)/(bar.max-bar.min)+'%');
  }
  assign(set[k]);bar.oninput=()=>{assign(bar.value);calculate()};
  box.onchange=()=>{assign(Number.isFinite(box.valueAsNumber)?box.value:set[k]);calculate()};
  box.onkeydown=e=>{if(e.key==='Enter')box.blur()};
 });
}


function diagram(){
 const {kind,params:p}=config,[vin,fs,d,l,c,R]=p;
 const title=PowerModel.plans[kind].name,L=kind==='fly'?'Lm':'L',i=kind==='fly'?'im':'iL';
 const {Rs,Ri,Ma,Vm,Ki,delay}=set;
 const injection=mode==='peak'||mode==='v2',free=mode==='hys'||mode==='cot';
 const ctrl={voltage:['电压 PWM','载波比较'],avg:['电流 PWM','Ki = '+Ki],peak:['逐峰比较','锁存复位'],cot:['单稳触发','Ton = '+short(10*d/fs)+' µs'],hys:['双阈值','置位 / 复位'],v2:['双路电压','纹波比较']}[mode];
 const feed={voltage:['锯齿载波',`Vm = ${Vm} V`],avg:['周期均流',`Rs = ${Rs} Ω`],peak:['电流采样',`Rs = ${Rs} Ω`],cot:['谷值检测',`Ri = ${Ri} Ω`],hys:['纹波检测',`Ri = ${Ri} Ω`],v2:['快速电压反馈',`Ri = ${Ri} Ω`]}[mode];
 const description={
  voltage:'每周期开始时开通，载波上升到保持指令时关断。调高载波幅值会降低调制增益。',
  avg:'采集上一周期的平均电流，经比例内环修正占空比。计算延迟只加在电压外环。',
  peak:'将同步上升的斜坡叠加在电流采样端，达到指令就关断。把补偿斜率调到零，可比较未补偿状态。',
  cot:'反馈下降至阈值时触发定宽脉冲。占空比与标称频率决定导通时间，关断时间随反馈变化。',
  hys:'下阈值开通，上阈值关断。以指定工作点反算阈值间距，改变纹波注入可调节所需回差。',
  v2:'慢速电压外环给出指令，输出电压与注入纹波走快速通道，再叠加同步斜坡决定关断时刻。'
 };
 $('#systemName').textContent=title+' · 系统框图';
 $('#principle').textContent=description[mode];
 const text=(x,y,label,cls='')=>`<text x="${x}" y="${y}" class="${cls}">${svg(label)}</text>`;
 const path=(d,col=0,arrow=true)=>`<path d="${d}" stroke="${color[col]}" ${arrow?'marker-end="url(#proArrow'+col+')"':''}/>`;
 const block=(x,y,w,t1,t2,k=0)=>`<rect x="${x}" y="${y}" width="${w}" height="68" rx="12" stroke="${color[k]}" fill="${color[k]}" fill-opacity=".08"/>${text(x+w/2,y+28,t1)}${text(x+w/2,y+52,t2,'minor')}`;
 const node=(x,y,k)=>`<circle cx="${x}" cy="${y}" r="4" fill="${color[k]}"/>`;
 const circle=(x,y,sign)=>`<circle cx="${x}" cy="${y}" r="15" stroke="#91b5dc" fill="#132b47"/>${text(x,y+6,sign)}`;
 const sensor=mode==='voltage'?'':path('M795 120 V195 H716',2)+text(831,165,mode==='avg'||mode==='peak'?i:'U, '+i,'aqua')+node(795,120,2);
 const outline=mode==='avg'?block(232,161,197,'PWM 载波',`Vm = ${Vm} V`,1)+path('M429 195 H463 V110',1)+path('M555 195 H504 V110',2):
  injection?block(232,161,197,'补偿斜坡',`Ma = ${Ma} V/µs`,1)+path('M429 195 H489',1)+circle(504,195,'+')+path('M555 195 H519',2)+path('M504 180 V110',1):path('M555 195 H504 V110',2);
 const map=$('#systemMap');map.setAttribute('aria-label',title+' '+names[mode]+' '+description[mode]);
 map.innerHTML=`<defs>${color.map((col,j)=>`<marker id="proArrow${j}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="${col}"/></marker>`).join('')}</defs>
 ${text(35,62,'Vref')}${path('M10 76 H75')}${circle(90,76,'Σ')}${text(71,58,'+')}${text(72,110,'−')}
 ${path('M105 76 H139')}${block(139,42,112,order===3?'Ⅲ 型补偿':'Ⅱ 型补偿','Gc(z)')}
 ${path('M251 76 H283')}${block(283,42,112,'采样保持',delay+' 周期延迟')}
 ${path('M395 76 H437')}${text(416,64,'W','minor')}
 ${block(437,42,134,...ctrl,1)}${path('M571 76 H646',1)}${text(609,63,free?'开关':'PWM','minor')}
 <rect x="646" y="31" width="258" height="89" rx="14" stroke="#4f9ee3" fill="#132f4a"/>
 ${text(775,57,title+' · 功率级')}${text(775,82,`${L} ${l} µH    Co ${c} µF`,'minor')}${text(775,103,`R ${R} Ω    D ${d}%    r ${p[6]} mΩ`,'minor')}
 ${text(690,21,`Vin ${vin} V`,'minor')}${text(859,21,`fs ${fs} kHz`,'minor')}
 ${path('M904 76 H984')}${text(961,60,'U')}
 ${path('M935 76 V261 H90 V91',3)}${node(935,76,3)}
 <rect x="337" y="245" width="345" height="34" rx="16" fill="#172541" stroke="#7666a4"/>
 ${text(510,268,'输出采样  ·  U = |Vo|  ·  单位负反馈','minor')}
 ${sensor}${block(555,161,161,...feed,2)}${outline}
 ${injection?path([148,167,186].map(x=>`M${x} 216 l19 -${Math.min(50,Ma*270)} V216`).join(' '),1,false):''}`;
}


const chart=$('#sweepChart'),bar=$('#freqRange');
const side=()=>view==='plant'||view==='servo',band=(r,key)=>r[key]+(view==='servo'?r.gain:0);
function plot(){
 if(!model||!chart.clientWidth)return;
 const {rows,fs}=model,w=chart.clientWidth,h=316,right=w-15,left=48,wide=right-left;
 const X=i=>left+wide*i/240,x=f=>left+wide*Math.log(f/10)/Math.log(.049*fs);
 let drawing='';
 const label=(x,y,v,anchor='end')=>`<text x="${x}" y="${y}" text-anchor="${anchor}">${v}</text>`;
 const line=(x,y,X,Y)=>`<path d="M${x} ${y}L${X} ${Y}" stroke="#273d58"/>`;
 const items=side()?[[r=>r[view],0],[r=>band(r,'low'),1],[r=>band(r,'high'),2]]:[[r=>r[view],0]];
 $('#sweepKey').innerHTML=side()?'<b>基波</b><b>下边带</b><b>上边带</b><b>基波相位</b>':'<b>幅值</b><b class="phaseLabel">相位</b>';
 for(let j=0;j<2;j++){
  const traces=j?[[r=>r[view+'Phase'],3]]:items,y0=j?182:20,H=j?108:130;
  const values=traces.flatMap(([fn])=>rows.map(fn));
  const step=view==='hold'&&!j?1:Math.max(5,Math.ceil((Math.max(...values)-Math.min(...values))/20)*5);
  const lo=Math.floor(Math.min(...values)/step)*step,hi=Math.max(lo+step,Math.ceil(Math.max(...values)/step)*step);
  const y=v=>y0+H*(hi-v)/(hi-lo);
  drawing+=label(left,y0-7,j?'°':'dB','start');
  for(let k=lo;k<=hi;k+=step)drawing+=line(left,y(k),right,y(k))+label(left-7,y(k)+4,k);
  let last=-60;
  for(let f=10;f<=.49*fs;f*=10){
   drawing+=line(x(f),y0,x(f),y0+H);
   if(j&&x(f)-last>38&&right-x(f)>40){drawing+=label(x(f),309,f<1000?f:f/1000+'k','middle');last=x(f)}
  }
  if(j)drawing+=label(right,309,'Hz');
  for(const [fn,k] of traces)drawing+=`<path d="${rows.map((r,i)=>(i?'L':'M')+X(i).toFixed(2)+' '+y(fn(r)).toFixed(2)).join('')}" stroke="${color[k]}" stroke-width="2" stroke-linejoin="round"/>`;
 }
 chart.innerHTML=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${drawing}<path id="proCursor" stroke="#d8ebff" stroke-dasharray="4 3"/></svg>`;
 read(current);
}
function read(k){
 if(!model)return;
 current=Math.min(240,Math.max(k,0));
 const r=model.rows[current],{fs}=model;
 const x=48+(chart.clientWidth-63)*current/240;
 $('#proCursor')?.setAttribute('d',`M${x} 16 V295`);
 chart.setAttribute('aria-valuenow',current);chart.setAttribute('aria-valuetext',hz(r.f));
 bar.value=current;bar.style.setProperty('--pct',current/2.4+'%');
 $('#proFreq').textContent=hz(r.f)+(locked?'  ·  已固定':'');
 const line=(t,v,j)=>`<div><span>${html(t)}</span><strong style="color:${color[j]}">${v}</strong></div>`;
 const d=v=>v.toFixed(2)+' dB',phase=v=>v.toFixed(1)+'°';
 $('#proValues').innerHTML=line(side()?'基波增益':'增益',d(r[view]),0)+line('相位',phase(r[view+'Phase']),3)+
 (side()?line('下边带 · '+hz(fs-r.f),d(band(r,'low')),1)+line('上边带 · '+hz(fs+r.f),d(band(r,'high')),2):'')+
 (view==='hold'?line('等效延时',short((set.delay+.5)*1e6/fs)+' µs',2)+line('归一频率',short(r.f/fs)+' × fs',1):line('保持衰减',d(r.hold),2)+line('保持与延迟',phase(r.holdPhase),3));
 $('#proInfo').textContent={
  plant:'从保持后的指令端注入，外环断开。边带与基波按同一输入幅值计算。切换“参考 → 输出”查看外环影响。',
  servo:'参考端注入，包含离散外环和计算延迟。边带增益相对输入，横轴是注入频率。频响不代表闭环稳定。',
  loop:'采样时刻的返回比包含内环、数字补偿与延迟。边带折叠到同一离散频点，切至输出通道查看。',
  hold:'归一化零阶保持与计算延迟的独立响应。改变延迟可对比相位。该曲线不再乘到开关模型上。'
 }[view];
}
function stop(){cancelAnimationFrame(raf);raf=0;$('#scan').textContent='▶ 扫频'}
function move(i){stop();read(i)}
$('#scan').onclick=()=>{
 if(raf){stop();return}
 locked=false;$('#scan').textContent='Ⅱ 暂停';
 const start=performance.now();let previous=-1;
 function animate(now){
  if(root.hidden||!model){stop();return}
  const k=Math.min(240,Math.max(0,Math.floor((now-start)/32)));
  if(k!==previous){read(k);previous=k}
  if(k===240)stop();else raf=requestAnimationFrame(animate);
 }
 raf=requestAnimationFrame(animate);
};
function locate(e){return Math.round(240*(e.clientX-chart.getBoundingClientRect().left-48)/(chart.clientWidth-63))}
chart.onpointermove=e=>{if(!locked&&!raf&&e.pointerType==='mouse')read(locate(e))};
chart.onclick=e=>{locked=!locked;move(locate(e))};
chart.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(current+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1))}};
$('#leftFreq').onclick=()=>move(current-1);$('#rightFreq').onclick=()=>move(current+1);
bar.oninput=()=>move(+bar.value);
$('#measurement').onchange=e=>{view=e.target.value;plot()};
new ResizeObserver(plot).observe(chart);
$('#sweepCSV').onclick=()=>{
 const headers=['f_Hz','plant_dB','plant_deg','loop_dB','loop_deg','servo_dB','servo_deg','lower_Hz','upper_Hz','plant_lower_dB','plant_upper_dB','servo_lower_dB','servo_upper_dB','hold_dB','hold_deg'];
 const {fs,rows}=model;
 actions.download(['topology,mode,order,Vin_V,fs_kHz,D_pct,L_uH,Co_uF,R_ohm,r_mOhm,n,Vm_V,Ki,Rs_ohm,Ri_ohm,Ma_V_us,delay_cycles,R1_kohm,R2_kohm,C1_nF,C2_nF,R3_kohm,C3_nF',
 [config.kind,mode,order,...config.params.slice(0,7),config.params[7]??1,set.Vm,set.Ki,set.Rs,set.Ri,set.Ma,set.delay,...parts.slice(0,6)].join(','),'',headers.join(','),
 ...rows.map(r=>[r.f,r.plant,r.plantPhase,r.loop,r.loopPhase,r.servo,r.servoPhase,fs-r.f,fs+r.f,r.low,r.high,r.low+r.gain,r.high+r.gain,r.hold,r.holdPhase].join(','))],`Deane-${config.kind}-${mode}-sweep.csv`);
};


function equations(){
 const i=config.kind==='fly'?'im':'iL';
 const {m1,m2,D,band,threshold,fs}=model;
 const unit=' V/µs',val=x=>short(x)+unit;
 const law={
 voltage:['D = W / Vm','ΔD = ΔW / Vm','每周期把指令与从零升至 Vm 的载波比较。'],
 avg:['ΔD[n] = Ki (ΔW[n] − Rs ΔIavg[n−1]) / Vm',`Iavg = (1 / Ts) ∫ ${i}(t) dt`,'在前一周期内积分，比例内环用平均值反馈。'],
 peak:[`Rs ${i}(t) + Ma t = W`,'λ ≈ (Ma − M2) / (M1 + Ma)',`M1 ≈ ${val(m1)}，M2 ≈ ${val(m2)}。按关断点两侧电流斜率乘 Rs，下降取负斜率的相反数。冻结输出电压时，|λ| < 1 要求 Ma > ${val((m2-m1)/2)}。`],
 cot:[`U + Ri ${i} = W`,`Ton = D Ts = ${short(D*1e6/fs)} µs`,'反馈向下穿越阈值时触发。两条开关边沿等量移动，脉宽固定。'],
 hys:[`Y = U + Ri ${i}`,`Vlo = ${short(threshold)} V，Vhi = ${short(threshold+band)} V`,`回差 ${short(band*1000)} mV。反馈下降至下限开通，升至上限关断。指令扰动使两条阈值同步平移。`],
 v2:[`U + Ri ${i} + Ma t = W`,`Ma D Ts = ${short(set.Ma*D*1e6/fs)} V`,'采用固定频率后沿调制。Ri 是外加纹波的等效跨阻，斜坡每周期复位。']
 }[mode];
 const section=(name,...items)=>`<section><h3>${name}</h3>${items.map((s,i)=>i===items.length-1?`<p>${html(s)}</p>`:`<div>${html(s)}</div>`).join('')}</section>`;
 const variable=mode==='cot'||mode==='hys';
 $('#proMath').innerHTML=section('01　'+names[mode],...law)+
 section('02　开关边沿与离散状态','Δx[n+1] = Φ Δx[n] + Γ ΔW[n]','X = (zI − Φ)⁻¹ Γ，z = exp(j2π f Ts)',
 `Ts = 1 / fs。状态含 ${i} 和 U，均流模式另存上周期平均电流。开关时刻偏移乘以切换前后的状态导数差，得到扰动跳变。${variable?'按标称周期对变频边沿做局部线性化，忽略长期频率漂移。':'每周期起点采样，保持指令至周期结束。'}`)+
 section('03　基波与一阶边带','Gk = ∫₀¹ ΔU(θ) exp(−j2π (f / fs + k) θ) dθ','k = 0, −1, +1　·　θ = t / Ts',
 '单位指令扰动下，分导通、关断两段积分。基波取 f，下、上边带按正频率显示为 fs − f 和 fs + f。每条幅值曲线都取 20 log₁₀ |Gk|。')+
 section('04　采样保持与计算延迟','H0 = sin(π f Ts) / (π f Ts)','∠Hhold = −360° (m + ½) f Ts',
 'H0 为当前频带内的幅值，m 为额外延迟周期。保持效应已包含在逐周期指令模型里，单独的 ZOH 通道用来对照。')+
 section('05　采样环路与参考跟踪','T = Gc(z) z⁻ᵐ Gs，Gs = ΔU[n] / ΔW[n]','Hk = Gk Gc(z) z⁻ᵐ / (1 + T)',
 '外环采用下方同一组补偿元件，按 s = 2 fs (z − 1) / (z + 1) 离散化。计算环路返回比时取周期起点的输出采样，计算连续输出时取各频率分量。')+
 section('06　扫频范围与限制',`10 Hz ≤ f ≤ ${hz(.49*fs)}`,'逐频求解 241 个小信号工作点。按固定周期轨道、理想开关和连续导通建模，忽略饱和、死区和随机抖动。变频模式显示标称频率附近的边带近似。扫频曲线不能单独判定稳定性。');
}

function edgePreview(){
 const {compare,D,threshold,band}=model;
 const rise=mode==='cot'||mode==='hys',ramp=mode==='peak'||mode==='v2';
 const max=compare.length-1,mid=max/2;
 const trip=rise?threshold:compare[mid].total;
 const points=compare.slice(0,rise?max+1:mid+1);
 const vals=points.flatMap(p=>ramp?[p.total,p.raw]:[p.total]);
 const lo=Math.min(...vals),hi=Math.max(...vals);
 const x=t=>5+212*t,y=v=>59-52*(v-lo)/Math.max(1e-8,hi-lo);
 const wave=(key,col)=>`<path d="${points.map((p,j)=>(j?'L':'M')+x(p.theta).toFixed(2)+' '+y(p[key]).toFixed(2)).join('')}" fill="none" stroke="${col}" stroke-width="2.2"/>`;
 const rule=v=>`<path d="M5 ${y(v)}H217" stroke="#efcf96" stroke-dasharray="4 3"/>`;
 const edge=x(D),u=y(compare[mid].total);
 $('#edgePreview').innerHTML=`<svg viewBox="0 0 222 66" aria-label="比较器输入与触发阈值" role="img"><rect x="5" y="2" width="${edge-5}" height="62" fill="#4b98ff20"/>
 ${rule(trip)}${mode==='hys'?rule(trip+band):''}
 ${ramp?wave('raw',color[2]):''}${wave('total',color[0])}
 <path d="M${edge} 2 V64" stroke="#9caec9" stroke-dasharray="3 2"/><circle cx="${edge}" cy="${u}" r="3.7" fill="${color[1]}"/></svg>`;
 $('#principle').insertAdjacentHTML('beforeend',`<div>${ramp?'<b style="color:#52e3cd">原始采样</b>　':''}<b style="color:#74baff">${ramp?'叠加斜坡后':rise?'反馈信号':'载波'}</b>　<b style="color:#ffcc87">${rise?'开通':'关断'}阈值 ${short(trip)} V</b></div>`);
}
function calculate(){
 diagram();
 try{
  model=PowerModel.sweep(config.kind,config.params,order,parts,mode,set);
  $('#sweepAlert').textContent=model.warn.join('。');
 }catch(e){
  model=null;stop();$('#sweepAlert').textContent=e.message;
 }
 $('#harmonics').hidden=$('#derivation').hidden=!model;
 if(model){edgePreview();equations();plot()}else $('#edgePreview').replaceChildren()
}
return cfg=>{
 config=cfg;order=cfg.order||2;parts=cfg.order?cfg.parts:PowerModel.feedback.preset(cfg.kind,cfg.params,order);
 if(mode!==cfg.strategy){mode=cfg.strategy;fields()}
 $('#compType').value=order;
 root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 calculate();
};
};
