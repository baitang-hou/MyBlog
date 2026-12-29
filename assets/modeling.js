(()=>{
'use strict';
const {path:p,dot,label:t,arrow,svg,R,C,L,diode,rect,ink,blue,green,amber,light}=Textbook.symbols;
const $=id=>document.getElementById(id);
const panel=$('analogPanel'),dialog=$('figDlg'),knob=$('knob'),menu=$('courseList');
let n=1,alternate=false;
const {PI,exp,sin,cos,sqrt,log10,hypot,atan}=Math, tau=2*PI;
const fmt=(v,k=3)=>+v.toFixed(k);
const L0=47e-6,C0=100e-6,w0=1/sqrt(L0*C0);
const models=[
 ['电感','μH',24,100,1,47,'同步 Buck · 上管导通','蓝线为两周期电感电流，平均电流保持 1 A。'],
 ['新占空比','%',41,50,1,45,'同步 Buck · 占空比阶跃','零时刻从 40% 跳到设定值。虚线是新稳态。'],
 ['扰动倍率','倍',0,3,.1,1,'平均开关节点 · 乘积项','蓝线为完整增量，橙色虚线为一阶近似。'],
 ['注入频率','Hz',100,5000,1,2322,'负载扰动 · 输出阻抗','扫频曲线取模值，标记处注入 20 mA 峰值。'],
 ['负载电阻','Ω',1,10,.5,5,'LC 双极点 · 单位阶跃','虚线为稳态值，横轴范围固定。'],
 ['串联电阻','mΩ',20,160,5,80,'滤波网络 · 电容 ESR','蓝线含 ESR，橙色虚线为理想电容。圆点标出零点频率。'],
 ['占空比增量','百分点',.2,1.4,.1,1,'Boost · 主开关导通','以原稳态为基准。零时刻增加占空比，观察小信号输出。'],
 ['负载电阻','Ω',2,20,.1,10,'非同步 Buck · 续流二极管','电流到零后，二极管截止。连续模式要计入谷值。'],
 ['环路增益','倍',0,20,1,9,'负反馈 · 输出扰动','只改变指定频点的正实环路增益。'],
 ['交越频率','kHz',.5,10,.1,2,'单次穿越 · 环路增益','蓝线为环路幅值，标记处为单位增益。'],
 ['输入功率','W',24,240,.2,96,'输入滤波 · 恒功率负载','端口电压保持 24 V。一次项系数过零，阻尼改变符号。'],
 ['电容','nF',50,250,10,100,'RC 低通 · 一阶验证','同一电容值下对照阶跃和扫频。']
];
function drawing(){
 if(n===7)return Textbook.converter('boost',0);
 if([1,2,3,4,5].includes(n))return Textbook.buck(false,true);
 if(n===9||n===10)return svg(550,160,arrow(10,52,92,52)+t(46,37,'@v_ref')+
 rect(92,32,42,40,'Σ')+t(81,68,'+')+t(94,92,'−')+arrow(134,52,200,52)+t(167,37,'误差')+
 rect(200,25,185,54,n===9?'补偿 · PWM · 功率级':'积分器 · 一阶对象',blue)+arrow(385,52,530,52)+t(496,36,'@v_o')+
 dot(447,52)+p('M447 52V123H368M205 123H113')+arrow(113,123,113,72)+rect(205,102,163,42,'采样网络  H',green),'负反馈框图');
 let a;
 if(n===8)return svg(550,194,p('M53 48H91M139 48H246M326 48H468V80M468 128V166H53V112M53 102V48M36 102H70M44 112H62M176 48V84M176 130V166M380 48V91M380 123V166')+t(85,115,'@V_g')+p('M91 48L131 27')+dot(91,48)+dot(139,48)+t(90,26,'@Q')+dot(176,48)+dot(176,166)+diode(176,107,-90)+t(145,113,'@D_F')+L(286,48)+t(286,20,'@L')+C(380,107,90)+t(352,114,'@C')+dot(380,48)+dot(380,166)+R(468,104,90)+t(504,109,'@R')+arrow(234,81,291,81)+t(267,106,'@i_L',green),'非同步 Buck');
 const rc=n===12,input=n===11;
 a=p((input?'M60 48H90M138 48H165':'M60 48H165')+'M245 48H426M60 166H426')+dot(60,48)+dot(60,166)+t(60,110,n===6?'@v_sw':'@v_g')+t(60,73,'+')+t(60,153,'−')+t(494,110,'@v_o')+t(450,55,'+')+t(450,171,'−');
 a+=rc?R(205,48)+p('M165 48H181M229 48H245')+t(205,27,'@R'):L(205,48)+t(205,21,'@L');
 if(input)a+=R(114,48)+t(114,29,'@r');
 a+=dot(316,48)+dot(316,166)+C(316,125,90)+t(283,132,'@C')+p('M316 141V166');
 a+=n===6?R(316,78,90)+t(282,84,'@r_C')+p('M316 48V54M316 102V109'):p('M316 48V109');
 if(!rc)a+=input?rect(384,83,84,48,'恒功率')+p('M426 48V83M426 131V166'):R(426,107,90)+p('M426 48V83M426 131V166')+t(401,113,'@R');
 return svg(540,192,a,models[n-1][6])
}
function chart(xlabel,ylabel,xs,ys,fn,mark=null,compare=null,log=false){
 const start=xs[0],end=xs.at(-1),low=ys[0],high=ys.at(-1);
 const scale=x=>log?log10(x):x;
 const X=x=>77+430*(scale(x)-scale(start))/(scale(end)-scale(start));
 const Y=y=>270-218*(y-low)/(high-low);
 let a=t(12,29,ylabel,ink,19,'start')+t(527,333,xlabel,ink,19,'end');
 for(const x of xs)a+=p('M'+X(x)+' 52V270',light,.85)+t(X(x),297,x>=1000?x/1000+'k':x,ink,17);
 for(const y of ys)a+=p('M77 '+Y(y)+'H507',y===0?ink:light,y===0?1.4:.85)+t(66,Y(y)+6,y,ink,17,'end');
 function line(f,c,attr=''){
  let d='';
  for(let i=0;i<=640;i++){
   let v=start+(end-start)*i/640;
   if(log)v=start*(end/start)**(i/640);
   d+=(i?'L':'M')+fmt(X(v))+' '+fmt(Y(f(v)));
  }
  return p(d,c,2.8,attr)
 }
 a+=line(fn,blue);
 if(compare)a+=line(compare,amber,'stroke-dasharray="8 6"');
 if(mark!==null)a+=p('M'+X(mark)+' 52V270',green,1.6,'stroke-dasharray="5 5"')+dot(X(mark),Y(fn(mark)),5.5,green);
 return svg(550,349,a,ylabel+' 随 '+xlabel+' 变化');
}
function step(t,w,alpha,target,slope=0){
 const wd=sqrt(w*w-alpha*alpha);
 return target+exp(-alpha*t)*(-target*cos(wd*t)+(slope-alpha*target)/wd*sin(wd*t))
}
function render(){
 const x=+knob.value;
 $('knobValue').textContent=x+' '+models[n-1][1];
 let graph,result;
 const ms=[0,1,2,3,4],freq=[100,300,1000,3000,10000,30000,100000];
 switch(n){
 case 1:{
  const d=5/12,di=70*d/x;
  const wave=u=>{const a=(u%10)/10;return 1+di*((a<d?a/d:(1-a)/(1-d))-.5)};
  graph=chart('时间 (μs)','电感电流 (A)',[0,5,10,15,20],[0,.5,1,1.5,2],wave,d*10,()=>1);
  result='谷值 '+fmt(1-di/2)+' A　峰值 '+fmt(1+di/2)+' A　纹波 '+fmt(di)+' A';break
 }
 case 2:{
  const end=x*.12;
  graph=chart('时间 (ms)','输出电压 (V)',ms,[4.5,5,5.5,6,6.5,7,7.5],u=>4.8+step(u/1000,w0,1000,end-4.8),null,()=>end);
  result='新稳态 '+fmt(end)+' V　电流初始斜率 '+fmt((end-4.8)/.047,2)+' A/ms';break
 }
 case 3:{
  const f=a=>.48*a+.012*a*a;
  graph=chart('扰动倍率','输出增量 (V)',[0,.5,1,1.5,2,2.5,3],[0,.4,.8,1.2,1.6],f,x,a=>.48*a);
  result='完整增量 '+fmt(f(x),5)+' V　误差 '+fmt(12*x*x)+' mV';break
 }
 case 4:{
  const z=f=>tau*f*L0/hypot(1-(tau*f/w0)**2,tau*f*L0/5);
  graph=chart('频率 (Hz)','输出阻抗模值 (Ω)',[100,1000,2000,3000,4000,5000],[0,1,2,3,4,5,6],z,x);
  result='阻抗 '+fmt(z(x))+' Ω　电压峰值 '+fmt(20*z(x))+' mV';break
 }
 case 5:{
  const alpha=1/(2*x*C0);
  graph=chart('时间 (ms)','归一化输出',ms,[0,.5,1,1.5,2],u=>step(u/1000,w0,alpha,1),null,()=>1);
  result='阻尼比 '+fmt(alpha/w0,4)+'　包络时间常数 '+fmt(1000/alpha)+' ms';break
 }
 case 6:{
  const h=(f,r)=>{const u=tau*f;return 20*log10(hypot(1,u*r*C0)/hypot(1-u*u*L0*C0*(1+r/5),u*(L0/5+r*C0)))};
  const z=1000/(tau*x*C0);
  graph=chart('对数频率 (Hz)','电压增益 (dB)',freq,[-80,-60,-40,-20,0,20],u=>h(u,x/1000),z,u=>h(u,0),true);
  result='零点 '+fmt(z/1000)+' kHz　该处增益 '+fmt(h(z,x/1000),2)+' dB';break
 }
 case 7:{
  const a=1/(2*24*1e-4),v=t=>step(t,5000,a,.48*x,-200*x);
  graph=alternate?chart('时间 (ms)','输出增量 (V)',ms,[-.25,0,.25,.5,.75,1,1.25,1.5],u=>v(u/1000)):
   chart('时间 (μs)','输出增量 (mV)',[0,10,20,30,40,50],[-3,0,3,6,9],u=>1000*v(u/1e6));
  result='初始斜率 −'+fmt(200*x)+' V/s　最终增量 +'+fmt(.48*x)+' V';break
 }
 case 8:{
  const k=2/x,d=.4,m=k<1-d?2/(1+sqrt(1+4*k/d**2)):d;
  const min=Math.max(0,12*m/x-6*(1-m)*d);
  const i=u=>Math.max(0,min+1.2*(Math.min(u,4)-m*u));
  graph=chart('时间 (μs)','电感电流 (A)',[0,2,4,6,8,10],[0,1,2,3,4],i,4);
  result=(k<1-d?'DCM':'CCM')+'　输出 '+fmt(12*m)+' V　空闲 '+fmt((1-d/m)*100,1)+'%';break
 }
 case 9:{
  graph=chart('正实环路增益','输出扰动峰值 (mV)',[0,5,10,15,20],[0,20,40,60,80],u=>80/(1+u),x);
  result='输出扰动 '+fmt(80/(1+x))+' mV　参考增益 '+fmt(5*x/(1+x));break
 }
 case 10:{
  const k=tau*1000*x*hypot(1,x/5);
  graph=chart('对数频率 (Hz)','环路增益 (dB)',freq,[-80,-60,-40,-20,0,20,40,60],f=>20*log10(k/(tau*f*hypot(1,f/5000))),x*1000,null,true);
  result='相位裕度 '+fmt(90-atan(x/5)*180/PI,1)+'°　K = '+fmt(k,1)+' s⁻¹';break
 }
 case 11:{
  const f=u=>8-30*u/576;
  graph=chart('输入功率 (W)','特征多项式一次项系数 (μs)',[0,60,120,180,240],[-6,-3,0,3,6,9],f,x);
  result='增量电阻 −'+fmt(576/x)+' Ω　'+(f(x)>0?'正阻尼':f(x)<0?'负阻尼':'临界振荡');break
 }
 case 12:{
  const hz=1e6/(tau*x);
  graph=alternate?chart('对数频率 (Hz)','增益 (dB)',freq,[-50,-40,-30,-20,-10,0],f=>-20*log10(hypot(1,f/hz)),hz,null,true):
  chart('时间 (μs)','输出增量 (mV)',[0,200,400,600,800,1000],[0,20,40,60,80,100],u=>100*(1-exp(-u/x)),x);
  result='时间常数 '+x+' μs　极点 '+fmt(hz/1000)+' kHz';break
 }
 }
 $('analogCurve').innerHTML=graph;
 $('result').textContent=result;
}
function view(second){
 alternate=second;
 $('sweepView').setAttribute('aria-pressed',String(!second));
 $('timeView').setAttribute('aria-pressed',String(second));
 render()
}
$('sweepView').onclick=()=>view(false);
$('timeView').onclick=()=>view(true);
function expand(open){
 $('courseNav').classList.toggle('expanded',open);
 $('pick').setAttribute('aria-expanded',String(open));
}
function select(){
 if(dialog.open)dialog.close();
 n=Number(/^#c([1-9]|1[0-2])$/.exec(location.hash)?.[1]||1);
 const m=models[n-1],active=$('c'+n),link=menu.querySelector('[href="#c'+n+'"]');
 document.querySelectorAll('.analog article').forEach(a=>a.hidden=a!==active);
 menu.querySelector('[aria-current]')?.removeAttribute('aria-current');
 link.setAttribute('aria-current','page');
 for(const d of menu.children)d.open=d.contains(link);
 $('pick').textContent='☰　'+link.textContent.replace(/^(\d+)/,'$1　');
 expand(false);
 menu.scrollTop=link.offsetTop-menu.clientHeight/2;
 $('backSec').disabled=n===1;$('nextSec').disabled=n===models.length;
 active.querySelector('.demo').append(panel);
 window.CourseReader.follow(active.querySelector('.demo'),true);
 panel.hidden=false;panel.scrollTop=0;
 $('diagramTitle').textContent=m[6];
 $('modelNote').textContent=m[7];
 $('analogDrawing').innerHTML=drawing();
 $('analogViews').hidden=![7,12].includes(n);
 $('sweepView').textContent=n===7?'前 50 μs':'阶跃响应';
 $('timeView').textContent=n===7?'完整响应':'扫频响应';
 $('knobName').textContent=m[0];
 Object.assign(knob,{min:m[2],max:m[3],step:m[4],value:m[5]});
 view(false);
 if(location.hash.startsWith('#c'))window.scrollTo({top:$('main').querySelector('header').getBoundingClientRect().bottom+scrollY,behavior:'instant'});
}
$('pick').onclick=()=>{const opened=$('pick').getAttribute('aria-expanded')!=='true';expand(opened);if(opened)menu.scrollTop=menu.querySelector('[aria-current]').offsetTop-menu.clientHeight/2};
$('backSec').onclick=()=>location.hash='c'+(n-1);
$('nextSec').onclick=()=>location.hash='c'+(n+1);
document.addEventListener('click',e=>{if(!$('courseNav').contains(e.target))expand(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)});
$('zoomFig').onclick=()=>{dialog.append(panel);dialog.showModal();dialog.scrollTop=0};
$('shutFig').onclick=()=>dialog.close();
dialog.onclose=()=>{$('c'+n).querySelector('.demo').append(panel);$('zoomFig').focus({preventScroll:true})};
$('resetModel').onclick=()=>{knob.value=models[n-1][5];view(false)};
knob.oninput=render;
window.addEventListener('hashchange',select);
select();
})();
