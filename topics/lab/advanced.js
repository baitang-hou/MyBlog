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
/* Natural trailing-edge PWM. Fixed-frequency Buck, ideal error amplifier.
   At each moving edge the duty impulse samples every translated harmonic.
   The periodic control ripple slope cancels the unshifted non-DC sum. */
function analogBuck(p,parts,order,Vm,N=40){
 const {fs,P,D,U,f0}=PowerModel.feedback.plant('buck',p);
 const c=PowerModel.feedback.compensation(parts,order);
 const mul=([a,b],[x,y])=>[a*x-b*y,a*y+b*x];
 const div=([a,b],[x,y])=>[(a*x+b*y)/(x*x+y*y),(b*x-a*y)/(x*x+y*y)];
 function at(f){
  const w=2*Math.PI*f;
  const g=div([p[0],0],[P[0]-P[2]*w*w,P[1]*w]);
  let h=[0,-c.K/w];
  c.z.forEach((z,i)=>h=mul(h,div([1,w/z],[1,w/c.p[i]])));
  return [g,h,mul(g,h)];
 }
 let slope=Vm;
 for(let k=1;k<=N;k++)slope-=2*at(k*fs)[2][0];
 if(!(slope>0))throw Error('关断时净斜率非正，请提高载波幅值或降低补偿增益。');
 const grid=new Set(Array.from({length:1201},(_,i)=>10*(5*fs/10)**(i/1200)));
 for(let k=0;k<=5;k++){
  if(k)grid.add(k*fs);
  for(let j=-120;j<=120;j++){
   const f=k*fs+j*f0/40;
   if(f>=10&&f<=5*fs)grid.add(f);
  }
  for(const sign of [-1,1])for(let j=1;j<=55;j++){
   const f=k*fs+sign*fs*10**(-j/10);
   if(f>=10&&f<=5*fs)grid.add(f);
  }
 }
 const rows=[];
 for(const f of [...grid].sort((a,b)=>a-b)){
  if(rows.length&&f-rows.at(-1).f<1e-9*fs&&f%fs!==0)continue;
  const [g,h,t]=at(f),a=[slope,0];
  const zero=f%fs===0;
  if(!zero)for(let k=-N;k<=N;k++)if(k){
   const term=at(f+k*fs)[2];a[0]+=term[0];a[1]+=term[1];
  }
  const z=[a[0]+t[0],a[1]+t[1]],r={f};
  const channels={loop:div(t,a),servo:div(mul(g,[1+h[0],h[1]]),z),plant:div(g,[slope,0]),inject:div(g,z)};
  for(const [key,v] of Object.entries(channels)){
   const nullPoint=zero&&key!=='plant';
   r[key]=nullPoint?null:20*Math.log10(Math.hypot(...v));
   r[key+'Phase']=nullPoint?null:Math.atan2(v[1],v[0])*180/Math.PI;
  }
  rows.push(r);
 }
 return {rows,fs,D,U,slope,f0};
}
if(typeof module!=='undefined')module.exports=analogBuck;
function analogMap(){
 const [vin,fs,d,L,C,R,r]=config.params,[r1,r2,c1,c2,r3,c3]=parts.map(short);
 const wire=(p,s='#78befe')=>'<path stroke="'+s+'" d="'+p+'"/>';
 const label=(x,y,t)=>'<text class="minor" x="'+x+'" y="'+y+'">'+t+'</text>';
 const dot=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#83d8ff"/>';
 const res=(x,y)=>'M'+x+' '+y+'h12l5 -8 10 16 10 -16 10 16 10 -16 5 8h12';
 const cap=(x,y)=>'M'+x+' '+y+'h20m0 -14v28m10 0v-28m0 14h20';
 const ground=(x,y)=>'M'+x+' '+y+'h-14h28m-24 5h20m-16 5h12';
 const teal='#54e3cc',violet='#c4a6ff';
 $('#systemName').textContent='同步 Buck · 模拟电压模式 / '+(order===2?'Ⅱ':'Ⅲ')+' 型补偿';
 const el=$('#systemMap');el.setAttribute('viewBox','0 0 1000 440');
 el.setAttribute('aria-label','同步半桥、LC 滤波、反相误差放大器与锯齿 PWM 比较器');
 el.innerHTML=wire('M53 43H210V63M210 103V145M210 185V208H53V146M53 106V43M210 103l-16 -35M210 185l-16 -35M210 124H300'+
 'a14 14 0 0 1 28 0a14 14 0 0 1 28 0a14 14 0 0 1 28 0a14 14 0 0 1 28 0H460'+res(460,124)+'M534 124H952M669 124V160M652 160H686M652 170H686M669 170V208H842V195l-8 -5 16 -8 -16 -8 16 -8 -16 -8 8 -5V124'+ground(669,208)+ground(53,208))+
 '<circle cx="53" cy="126" r="20" stroke="#78befe" stroke-width="2" fill="none"/>'+
 label(53,122,'+')+label(53,139,'−')+label(116,119,vin+' V')+label(240,84,'Q₁')+label(240,169,'Q₂')+
 label(356,90,'L = '+L+' µH')+label(497,90,'r = '+r+' mΩ')+label(733,173,C+' µF')+label(890,178,R+' Ω')+
 label(935,100,'Vₒ')+label(660,44,'fₛ = '+fs+' kHz     D = '+short(d)+'%')+
 wire('M952 124V330H861'+res(787,330)+'M787 330H595M660 330V247H534'+cap(484,247)+'M484 247H455V350H510M660 288H609'+res(535,288)+'M535 288H520'+cap(470,288)+'M470 288H455',violet)+
 (order===3?wire('M920 330V394H883'+cap(833,394)+'M833 394H818'+res(744,394)+'M744 394H715V330',violet)+label(818,425,'R₃ '+r3+' kΩ   C₃ '+c3+' nF')+dot(920,330)+dot(715,330):'')+
 label(824,305,'R₁ '+r1+' kΩ')+label(585,233,'C₂ '+c2+' nF')+label(563,275,'R₂ '+r2+' kΩ')+label(393,290,'C₁ '+c1+' nF')+
 wire('M595 304V396L510 350Z M595 370H674M455 350H440V330H330M330 304V396L245 350Z M330 370H375M375 370v26h65M384 388l14 -12v12l14 -12v12l14 -12v12M245 350H135V305M115 245V165H177M155 245V178a13 13 0 0 0 0 -26V83H177',teal)+
 '<rect x="69" y="245" width="132" height="60" rx="8" stroke="#54e3cc" fill="#112c40"/>'+
 label(135,271,'互补驱动')+label(135,292,'Q₁ / Q₂')+label(580,335,'−')+label(580,376,'+')+label(316,337,'+')+label(316,377,'−')+
 label(643,394,'Vref '+short(model.U)+' V')+label(548,417,'误差放大器')+label(282,417,'PWM')+label(393,317,'Vc')+label(410,420,set.Vm+' V')+
 [[210,124],[669,124],[842,124],[660,330],[660,288],[455,288],[455,350]].map(a=>dot(...a)).join('');
 $('#edgePreview').innerHTML='';
 $('#principle').textContent='理想互补开关，Q₁ 在载波低于控制电压时导通。下方补偿元件与电路同步，参考电压取稳态输出均值。';
}
function analogPlot(){
 const {rows,fs}=model,w=chart.clientWidth;
 if(!w)return;
 const end=w-18,start=50,span=end-start;
 const x=f=>start+span*Math.log(f/10)/Math.log(fs/2);
 const txt=(x,y,v,a='end')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'">'+v+'</text>';
 let s='';
 for(let j=0;j<2;j++){
  const key=view+(j?'Phase':''),values=rows.map(r=>r[key]).filter(v=>v!==null);
  const step=j?90:Math.max(10,10*Math.ceil((Math.max(...values)-Math.min(...values))/60));
  const min=j?-180:step*Math.floor(Math.min(...values)/step),max=j?180:step*Math.ceil(Math.max(...values)/step);
  const top=j?239:38,bottom=top+156,y=v=>bottom-156*(v-min)/(max-min);
  s+=txt(start-7,top-15,j?'°':'dB');
  for(let v=min;v<=max;v+=step)s+='<path stroke="'+(v?'#243c55':'#496581')+'" d="M50 '+y(v)+'H'+end+'"/>'+txt(43,y(v)+4,v);
  let prev=-90;
  for(let f=10;f<5*fs;f*=10)for(let i=1;i<=9&&f*i<=5*fs;i++){
   const X=x(f*i);
   s+='<path stroke="'+(i===1?'#34526e':'#162e46')+'" d="M'+X+' '+top+'v156"/>';
   if(j&&i===1&&X-prev>52&&end-X>38){s+=txt(X,417,f<1000?f:f/1000+'k','middle');prev=X}
  }
  if(j)s+=txt(end,417,'Hz');
  let d='',last=null;
  for(const r of rows){
   const v=r[key];
   if(v!==null)d+=(last===null||j&&Math.abs(v-last)>180?'M':'L')+x(r.f).toFixed(3)+' '+y(v).toFixed(3);
   last=v;
  }
  s+='<path stroke="'+color[j?3:0]+'" stroke-width="1.8" d="'+d+'"/>';
  for(let k=1;k<=5;k++){
   const X=x(k*fs);
   s+='<path stroke="#ffc478" opacity=".65" stroke-dasharray="4 4" d="M'+X+' '+top+'v156"/>';
   if(!j&&(k===1||k===5||w>720||w>580&&k===2))s+=txt(X,k%2?17:33,(k===1?'':k)+'fₛ','middle');
  }
 }
 chart.innerHTML='<svg viewBox="0 0 '+w+' 430">'+s+'<path id="proCursor" stroke="#fff" stroke-dasharray="3 4"/></svg>';
 $('#sweepKey').innerHTML='<b>幅值 / dB</b><b class="phaseLabel">相位 / °</b><b>开关频率 '+hz(fs)+'</b>';
 analogRead(current);
}
function analogRead(i){
 const {rows,fs}=model;
 current=Math.max(0,Math.min(rows.length-1,i));
 const r=rows[current],X=50+(chart.clientWidth-68)*Math.log(r.f/10)/Math.log(fs/2);
 $('#proCursor')?.setAttribute('d','M'+(X+2)+' 38v357');
 bar.max=rows.length-1;bar.value=current;bar.style.setProperty('--pct',100*current/bar.max+'%');
 chart.setAttribute('aria-valuemax',bar.max);chart.setAttribute('aria-valuenow',current);chart.setAttribute('aria-valuetext',hz(r.f));
 $('#proFreq').textContent=hz(r.f)+(locked?' · 已固定':'');
 const line=(t,v)=>'<div><span>'+t+'</span><strong>'+v+'</strong></div>';
 $('#proValues').innerHTML=line('增益',r[view]===null?'−∞ dB':r[view].toFixed(2)+' dB')+line('相位',r[view]===null?'未定义':r[view+'Phase'].toFixed(2)+'°')+line('归一化频率',short(r.f/fs)+' × fₛ')+
 '<div>'+[1,2,3,4,5].map(k=>'<button data-h="'+k+'">'+k+'fₛ</button>').join('')+'</div>';
 $('#proInfo').textContent=({loop:'保留其他边带反馈的同频返回比。',plant:'断开增量反馈，在 PWM 比较端注入。',servo:'在运放同相输入端注入参考扰动。',inject:'闭环下在 PWM 比较端叠加微扰。'})[view]+'相位按 ±180° 显示。理想积分器在整倍频处产生直流混频，闭环同频增益趋零，零点相位无定义。';
}
function analogMath(){
 const m=t=>'<math display="block">'+t+'</math>',f=(a,b)=>'<mfrac><mrow>'+a+'</mrow><mrow>'+b+'</mrow></mfrac>',v=t=>'<mi>'+t+'</mi>',sub=(a,b)=>'<msub>'+v(a)+v(b)+'</msub>';
 const section=(title,formula,desc)=>'<section><h3>'+title+'</h3>'+m(formula)+'<p>'+desc+'</p></section>';
 const eq='<mo>=</mo>',plus='<mo>+</mo>',minus='<mo>−</mo>',s=v('s'),one='<mn>1</mn>',F=sub('f','s'),H=v('H'),A=v('A'),P=v('P'),G=sub('G','c');
 $('#proMath').innerHTML=section('功率级与模拟补偿',P+eq+f(sub('V','in'),one+plus+'<mo>(</mo>'+v('r')+plus+s+v('L')+'<mo>)(</mo>'+f(one,v('R'))+plus+s+v('C')+'<mo>)</mo>')+'<mspace width="1em"/>'+G+eq+f(sub('Z','f'),sub('Z','i')),
 '反馈阻抗为 C₂ 与 R₂、C₁ 串联支路并联。输入阻抗为 R₁，Ⅲ 型另并联 R₃、C₃ 串联支路。补偿增益取反相通道的负值。')+
 section('边带反馈',H+eq+P+G+'<mspace width="1em"/>'+A+eq+sub('V','m')+plus+'<munder><mo>∑</mo><mrow><mi>k</mi><mo>≠</mo><mn>0</mn></mrow></munder><mo>[</mo>'+sub('H','k')+'<mo stretchy="false">(</mo>'+v('f')+'<mo stretchy="false">)</mo>'+minus+sub('H','k')+'<mo stretchy="false">(</mo><mn>0</mn><mo stretchy="false">)</mo><mo>]</mo>',
 'Hₖ(f) 在 s = j2π(f + kfₛ) 处求值。取 ±40 阶，减去稳态开关纹波斜率项。')+
 section('同频返回比与参考响应',v('T')+eq+f(H,A)+'<mspace width="1em"/>'+f(sub('v','o'),sub('v','ref'))+eq+f(P+'<mo>(</mo>'+one+plus+G+'<mo>)</mo>',A+plus+H),
 '固定频率、后沿 PWM、强制连续导通、理想运放。频域小信号仿真仅表示指定周期轨道的同频响应，不是纹波频谱。未计寄生、死区和运放带宽，不能单独据此判稳。');
}

let analog=false;
const select=$('#measurement'),normal=select.innerHTML,heading=$('#harmonics h2');
const oldHeading=heading.innerHTML;
$('#proValues').onclick=e=>{
 if(analog&&e.target.dataset.h){locked=true;move(model.rows.findIndex(r=>r.f===model.fs*Number(e.target.dataset.h)))}
};
function fields(){
 const group=analog?['Vm']:[...keys[mode],'delay'];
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
function plot(){if(analog)return model&&analogPlot();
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
   if(j&&x(f)-last>48&&right-x(f)>43){drawing+=label(x(f),309,f<1000?f:f/1000+'k','middle');last=x(f)}
  }
  if(j)drawing+=label(right,309,'Hz');
  for(const [fn,k] of traces)drawing+=`<path d="${rows.map((r,i)=>(i?'L':'M')+X(i).toFixed(2)+' '+y(fn(r)).toFixed(2)).join('')}" stroke="${color[k]}" stroke-width="2" stroke-linejoin="round"/>`;
 }
 chart.innerHTML=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true">${drawing}<path id="proCursor" stroke="#d8ebff" stroke-dasharray="4 3"/></svg>`;
 read(current);
}
function read(k){if(analog)return model&&analogRead(k);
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
function locate(e){
 if(analog){
 const f=10*(model.fs/2)**((e.clientX-chart.getBoundingClientRect().left-50)/(chart.clientWidth-68));
 let l=0,h=model.rows.length-1;while(l<h){const m=(l+h)>>1;if(model.rows[m].f<f)l=m+1;else h=m}
 return l&&f-model.rows[l-1].f<model.rows[l].f-f?l-1:l;
 }return Math.round(240*(e.clientX-chart.getBoundingClientRect().left-48)/(chart.clientWidth-63))}
chart.onpointermove=e=>{if(!locked&&!raf&&e.pointerType==='mouse')read(locate(e))};
chart.onclick=e=>{locked=!locked;move(locate(e))};
chart.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(current+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1))}};
$('#leftFreq').onclick=()=>move(current-1);$('#rightFreq').onclick=()=>move(current+1);
bar.oninput=()=>move(+bar.value);
$('#measurement').onchange=e=>{view=e.target.value;plot()};
new ResizeObserver(plot).observe(chart);
$('#sweepCSV').onclick=()=>{
 if(analog){
 const keys=['f','loop','loopPhase','servo','servoPhase','inject','injectPhase','plant','plantPhase'];
 return actions.download(['Vin_V,fs_kHz,D_pct,L_uH,C_uF,R_ohm,r_mohm,Vm_V,order,R1_kohm,R2_kohm,C1_nF,C2_nF,R3_kohm,C3_nF',[...config.params.slice(0,7),set.Vm,order,...parts.slice(0,6)].join(','),'','f_Hz,loop_dB,loop_deg,servo_dB,servo_deg,inject_dB,inject_deg,plant_dB,plant_deg',...model.rows.map(r=>keys.map(k=>r[k]??(k.endsWith('Phase')?'':'-Inf')).join(','))],'Buck-analog.csv')
 }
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
 if(analog){
  try{
   model=analogBuck(config.params,parts,order,set.Vm);
   analogMap();analogMath();$('#sweepAlert').textContent='';
   $('#harmonics').hidden=$('#derivation').hidden=false;plot();
  }catch(err){model=null;$('#systemMap').replaceChildren();$('#principle').textContent='';$('#sweepAlert').textContent=err.message;$('#harmonics').hidden=$('#derivation').hidden=true}
  return;
 }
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
 const next=config.kind==='buck'&&cfg.strategy==='voltage';
 if(next!==analog){
  stop();locked=false;analog=next;current=analog?600:202;
  root.classList.toggle('analog',analog);
  $('#systemMap').setAttribute('viewBox','0 0 1000 290');
  $('#systemScroll').setAttribute('aria-label',analog?'模拟闭环电路':'系统框图');
  heading.innerHTML=analog?'<svg><use href="#bode"/></svg>Bode 图 · 开关小信号':oldHeading;
  select.innerHTML=analog?'<option value="loop">环路增益</option><option value="servo">参考 → 输出</option><option value="inject">PWM 注入 → 输出</option><option value="plant">开环 PWM → 输出</option>':normal;
  view=select.value;bar.max=240;chart.setAttribute('aria-valuemax',240);mode=null;
 }
 if(mode!==cfg.strategy){mode=cfg.strategy;fields()}
 $('#compType').value=order;
 root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 calculate();
};
};
