(() => {
'use strict';
// Each preset returns functions in the units printed on the axes. Compute only the selected view.
const {PI:pi,sqrt,sin,cos,exp,hypot,atan,log10,abs,min,max}=Math;
const defs={};
function add(id,title,choices,model){defs[id]={title,choices,model}}
const graph=(xmax,xunit,yunit,lines,note,mark,markName,lo,hi)=>({xmax,xunit,yunit,lines,note,mark,markName,lo,hi});
const period=(x,T)=>x%T/T;
const ramp=(x,peak)=>x<=peak?x/peak:(1-x)/(1-peak);
const wave=(t,d)=>period(t,10)<d?1:0;
const gain=(x,q,n=5)=>1/hypot(1+(1-1/x**2)/n,q*(x-1/x));
const rounded=x=>+x.toPrecision(4);

const line=(title,fn)=>[title,fn];
const double=(a,b)=>[line(...a),line(...b)];
const threshold=(v,upper)=>min(upper,max(0,v));
add(23,'米勒平台',['总栅阻 20 Ω','总栅阻 15 Ω'],i=>{
 const r=i?15:20,dt=12*r/6;
 return graph(84,'时间 (ns)','电荷 (nC)',[line('栅漏电荷',t=>12*threshold((t-12)/dt,1))],
 '从 12 ns 开始计入平台电荷。驱动高电平为 10 V，平台电压为 4 V。平台电流约 '+rounded(6/r)+' A，转移 12 nC 需 '+dt+' ns。假设电荷和平台电压不随工况变化。',12+dt,'平台结束')
});
add(24,'导通损耗',['12 V → 3 V','12 V → 6 V'],i=>{
 const d=i ? .5:.25;
 return graph(12,'负载电流 (A)','损耗 (W)',double(['高侧 8 mΩ',a=>d*.008*(a*a+1/3)],['低侧 4 mΩ',a=>(1-d)*.004*(a*a+1/3)]),'按强制连续导通、2 A 峰峰值纹波估算。占空比 '+100*d+'%，保持各管热态电阻不变，改变占空比会重新分配两管的导通损耗。未计开关损耗。',8,'8 A')
});
add(25,'整流损耗',['驱动 120 mW','驱动 60 mW'],i=>graph(2,'电流 (A)','损耗 (mW)',double(['二极管',a=>240*a],['同步管及驱动',a=>2.4*a*a+(i?60:120)]),'整流占比 0.6，正向压降 0.4 V，同步管 4 mΩ。交点左侧驱动开销占优，右侧需再计入死区与反向恢复损耗。',.3,'0.3 A'));
add(26,'线性充电',['限流 2 A','限流 1 A'],i=>{
 const a=i?1:2,t=24/a;
 return graph(28,'时间 (ms)','管耗 (W)',[line('瞬时耗散',x=>a*max(0,24-x*a))],'24 V 母线向 1 mF 电容恒流充电。峰值 '+24*a+' W，持续 '+t+' ms。两种限流下耗能均为 0.288 J，安全工作区须按不同脉宽校核。',t,'充电结束')
});
add(27,'消隐时序',['100 pF','150 pF'],i=>graph(3,'故障后时间 (µs)','电压增量 (V)',[line('消隐电容',x=>min(6,x*(i?10/3:5)))],'假设故障时检测二极管持续反偏，0.5 mA 恒流充电至 6 V 后锁存。再加 0.3 µs 检测和 0.8 µs 关断，总计 '+(i?'2.9':'2.3')+' µs。',i?1.8:1.2,'检测阈值'));
add(28,'磁通复位',['伏秒平衡','复位不足'],i=>graph(12,'时间 (µs)','磁通密度增量 (mT)',[line('相对初始磁通',x=>{const t=x%4;return (i?20:0)*Math.floor(x/4)+(t<2?t*30:60-(t-2)*(i?20:30))})],'10 匝，截面积 40 mm²。正向 12 V 持续 2 µs，反向 '+(i?'8 V':'12 V')+' 持续 2 µs。'+(i?'每周期累积 20 mT，线性模型仅适用于饱和前。':'每周期净磁通变化为零，峰值仍取决于起始偏置。'),2,'复位开始'));
add(29,'特征频率',['励磁 50 µH','励磁 20 µH'],i=>{
 const m=i?20:50,f=1e3/(2*pi*sqrt((m+10)*.1)),r=(x,l)=>2*pi*x*l*.001-1e4/(2*pi*max(x,.01));
 return graph(220,'频率 (kHz)','电抗 (Ω)',double(['串联支路',x=>r(x,10)],['励磁串入',x=>r(x,m+10)]),'取 10 µH、100 nF。电抗过零给出两种理想特征频率。主谐振为 159.15 kHz，励磁参与时为 '+rounded(f)+' kHz。电抗曲线按纵轴范围截取。',f,'低频谐振',-50,75)
});
add(30,'增益曲线',['电感比 5','电感比 3'],i=>graph(2,'归一化频率','增益',double(['Q = 0.3',x=>x?gain(x,.3,i?3:5):0],['Q = 1',x=>x?gain(x,1,i?3:5):0]),'基波近似下，两条曲线在主谐振处均通过单位增益点。比较降频时的峰值及峰值位置。',1,'主谐振'));
add(31,'死区换流',['1.5 A','2 A'],i=>graph(80,'死区时间 (ns)','电荷 (nC)',double(['可转移电荷',t=>t*(i?2:1.5)],['所需电荷',()=>90]),'按恒流换流估算。50 ns 内可提供 '+(i?100:75)+' nC，需求 90 nC。电荷充足还需结合电流方向和实际栅极时序判定。',50,'开通时刻'));
add(32,'反激储能',['峰值 2 A','峰值 1 A'],i=>graph(20,'时间 (µs)','磁化能量 (µJ)',[line('励磁电感',t=>50*((i?1:2)*max(0,ramp((t%10)/8,.5)))**2)],'示例取 100 µH、100 kHz、原边励磁和退磁各 4 µs，剩余 2 µs 电流为零。每周期储能 '+(i?50:200)+' µJ。保持时长时需同步改变绕组电压。',4,'转入副边'));
add(33,'分压与功率',['输入 5 A','输入 3 A'],i=>graph(1,'LLC 分压比','输出功率 (W)',double(['LLC · 97%',x=>48*(i?3:5)*.97*x],['Buck · 87%',x=>48*(i?3:5)*.87*(1-x)]),'总输入 48 V，输入串联、输出并联。固定效率下的功率分配估算，实际可用区间受两级增益和限流约束。',.8,'80% 分压'));
add(34,'启动时序',['同步建立','分压滞后'],i=>graph(24,'时间 (ms)','电压 (V)',double(['LLC 输入',t=>48*min(t/12,1)-9.6*threshold((t-(i?8:0))/12,1)],['Buck 输入',t=>9.6*threshold((t-(i?8:0))/12,1)]),'给定线性母线斜坡和两级分压时序，依据串联电压之和计算。'+(i?'Buck 分压迟建使 LLC 短时承受更高输入电压。':'两路按 4∶1 同步爬升。')+'此处为时序示例，正文的样机数据仅用于指标对比。',12,'母线建立'));
add(35,'状态平面',['初始偏差 20 V','初始偏差 10 V'],i=>({orbit:i?10:20,note:'以平衡点为坐标原点，横轴为电容电压偏差，纵轴为特性阻抗乘谐振电流。理想无损、激励固定时沿圆弧顺时针运动。开关切换将改变平衡点。'}));
add(36,'均流与环流',['压差 10 mV','压差 2 mV'],i=>graph(60,'总负载电流 (A)','支路电流 (A)',double(['高压支路',a=>a/2+(i?1:5)],['低压支路',a=>a/2-(i?1:5)]),'两路各串联 1 mΩ。环流为 '+(i?1:5)+' A，轻载时负电流表示回灌。若禁止回灌，反向支路截止后分配关系改变。',40,'40 A'));
add(37,'回收周期',['注入 0.1 mJ','注入 0.14 mJ'],i=>graph(15,'主周期序号','电压 (V)',[line('缓冲电容',x=>sqrt(900+(i?140:100)*(x%(i?5:7))))],'2 µF 缓冲电容在 30 V 至 40 V 之间循环，按均匀注入能量、瞬时回收近似。每 '+(i?5:7)+' 个周期触发，主频 100 kHz。',i?5:7,'首次回收',28,42));

add(1,'验收范围',['±2%','±1%'],i=>graph(2,'观察时间 (ms)','电压 (V)',double(['上限',()=>i?5.05:5.1],['下限',()=>i?4.95:4.9]),'额定输出 5 V。按给定容差画出上下限，验收时叠加实测输出并核对整个观察窗口。',.5,'切载',4.85,5.15));
add(2,'过冲比较',['原方案','修改后'],i=>graph(2,'时间 (ms)','偏差 (mV)',[line('示例包络',x=>x<.25?0:(i?75:120)*(x-.25)*5*exp(1-(x-.25)*5))],'示意同一边沿下的过冲。仅峰值取自算例，时间常数为示意设定。峰值减小 45 mV，相对改善 37.5%。',.45,'峰值',0,130));
add(3,'全天耗能',['24 小时','前 4 小时'],i=>graph(i?4:24,'满载时长 (h)','耗能 (Wh)',double(['方案甲',t=>4*t+.3*(24-t)],['方案乙',t=>5*t+.1*(24-t)]),'统计时长保持 24 小时。满载 4 小时时两种方案能耗相等。满载 2 小时时方案乙节省 2.4 Wh。',i?2:4,i?'例题':'交点'));
add(4,'支路偏差',['偏差 2 A','偏差 1 A'],i=>graph(60,'总电流 (A)','支路电流 (A)',double(['支路一',a=>a/2-(i?1:2)],['支路二',a=>a/2+(i?1:2)]),'假设两路均可双向流动，偏差相对平均值固定为给定安培数。总电流 40 A 时，不均流度为 '+(i?5:10)+'%。',40,'40 A'));
add(5,'启动条件',['快速上电','缓慢上电'],i=>graph(15,'时间 (ms)','输入 (V)',double(['电源斜坡',t=>12*min(1,t/(i?10:2))],['使能阈值',()=>8]),'假设输入达到 8 V 时允许启动。两种工况仅改变电源上升时间，复测时应同时记录使能和故障信号。',(i?10:2)*2/3,'达到阈值'));
add(6,'占空比修正',['理想绕组','40 mΩ'],i=>graph(3,'负载电流 (A)','占空比 (%)',[line('12 V 转 5 V',a=>100*(5+a*(i ? .04:0))/12)],'保持连续导通，忽略开关及其他压降。负载 1 A 时，所需占空比为 '+(i?'42.00':'41.67')+'%。',1,'1 A',41.4,43));
add(7,'电感纹波',['47 µH','33 µH'],i=>graph(20,'输入电压 (V)','纹波 (A)',[line('峰峰值',v=>v>=5?5*(1-5/v)/((i?33:47)*.1):NaN)],'5 V 输出、100 kHz，按连续导通计算，仅绘制输入不低于 5 V 的降压区间。',12,'12 V'));
add(8,'电荷缺额',['100 µF','220 µF'],i=>graph(40,'时间 (µs)','压降 (mV)',[line('容性压降',t=>100*min(t,20)/(i?220:100))],'恒定 0.1 A 电流缺额持续 20 µs，之后缺额归零。忽略 ESR 及控制器回充，压降保持在 '+(i?'9.09':'20')+' mV。',20,'缺额结束'));
add(9,'轻载对比',['禁止反向','强制连续'],i=>graph(30,'时间 (µs)','电感电流 (A)',[line('平均 0.2 A',t=>{const u=period(t,10);return i ? .2+7*5/12/4.7*(ramp(u,5/12)-.5):max(0,min(7*u,5*(2.4*sqrt(9.4/84)-u))/4.7)})],'12 V 转 5 V，47 µH，100 kHz。'+(i?'低侧管允许电流反向，谷值约 −0.11 A。':'电流降至零后两管关断，稳态占空比约 0.335。'),10,'第二周期',-.15,.6));
add(10,'零点与负载',['47 µH','100 µH'],i=>graph(24,'负载电阻 (Ω)','零点频率 (kHz)',[line('CCM 模型',r=>r>=4?r*250/(2*pi*(i?100:47)):NaN)],'保持 12 V 转 24 V，比较连续导通模型下电感和负载对零点的影响。此处从 4 Ω 开始绘制。',12,'12 Ω'));
add(11,'电压增益',['反相与 SEPIC','四开关降压区'],i=>graph(.75,'占空比','输出 (V)',i?[line('四开关',d=>12*d)]:double(['反相',d=>-12*d/(1-d)],['SEPIC',d=>12*d/(1-d)]),'12 V 输入、理想连续导通。标线对应输出幅值为 5 V 的工作点。',i?5/12:5/17,'目标点'));
add(12,'二阶响应',['负载 5 Ω','负载 2.5 Ω'],i=>graph(8,'频率 (kHz)','幅值 (dB)',[line('直流归一化',f=>-20*log10(hypot(1-47e-6*1e-4*(2000*pi*f)**2,47e-6*2000*pi*f/(i?2.5:5))))],'47 µH 与 100 µF 的固有频率约 2.32 kHz。负载电阻减半使阻尼增大。',2.32,'固有频率'));
add(13,'负载抑制',['环路增益 9','环路增益 4'],i=>graph(.4,'电流幅值 (A)','偏差 (mV)',double(['开环',a=>400*a],['闭环',a=>400*a/(i?5:10)]),'同一频点的开环输出阻抗为 0.4 Ω，环路增益取正实数。电流扰动 0.2 A 时，闭环电压偏差为 '+(i?16:8)+' mV。',.2,'扰动幅值'));
add(15,'振荡包络',['实部 +268','实部 −268'],i=>graph(6,'时间 (ms)','相对幅值',[line('振荡包络',x=>exp((i?-1:1)*.268*x))],'极点实部单位为每秒。正实部使包络增长，负实部使其衰减。线性模型不包含饱和。',log10(2)/log10(Math.E)/.268,i?'减半':'倍增'));
add(16,'恒功率负载',['240 W','120 W'],i=>graph(72,'输入 (V)','电流 (A)',[line('输入电流',x=>x>=24?(i?120:240)/x:NaN)],'仅画 24 V 至 72 V 的恒功率工作段。电压增大时输入电流减小，局部斜率为负。',48,'48 V'));
add(17,'混叠位置',['100 kS/s','120 kS/s'],i=>graph(150,'模拟频率 (kHz)','折叠频率 (kHz)',[line('基带频率',x=>abs(x-(i?120:100)*Math.round(x/(i?120:100))))],'注入分量为 97.67 kHz，折叠至 '+(i?'22.33':'2.33')+' kHz。改变采样率可辅助区分混叠与真实边带。',97.67,'注入频率'));
add(18,'内环等效',['100 µF','200 µF'],i=>graph(1200,'频率 (Hz)','阻抗幅值 (Ω)',[line('输出并联阻抗',f=>5/hypot(1,2*pi*f*5*(i?2:1)*1e-4))],'内环近似理想电流源且负载为 5 Ω。电容量加倍后，极点频率减半。',i?159.15:318.3,'极点'));
add(19,'谷值误差',['不加斜坡','补偿 10 mV/µs'],i=>graph(5,'开关周期序号','误差 (mV)',[line('逐周期采样',x=>2*(i?-.446:-2.33)**Math.floor(x))],'以 2 mV 初始偏差递推，阶梯仅表示采样值。负特征值导致相邻周期误差符号交替。'));
add(20,'脉宽限制',['1 MHz','500 kHz'],i=>graph(30,'输入 (V)','导通时间 (ns)',double(['目标脉宽',v=>v>=10?1200*(i?2:1)/v:NaN],['最小脉宽',()=>70]),'在 10 至 30 V 输入范围维持 1.2 V 输出。24 V 输入时所需脉宽为 '+(i?100:50)+' ns。',24,'24 V'));
add(21,'滞环电流',['20 µH','40 µH'],i=>graph(12,'时间 (µs)','电流 (A)',[line('电感电流',t=>.8+.4*ramp(period(t,(i?16:8)*(1/7+1/5)),5/12))],'12 V 转 5 V，滞环宽度 0.4 A。电感加倍后，开关周期也加倍。未计传播延迟。'));
add(22,'复位判据',['正常调制','保护截断'],i=>graph(25,'时间 (µs)','驱动逻辑',[line('高侧命令',x=>wave(x,i ? .25:.4))],'正常脉宽 4 µs，假设过流保护在 2.5 µs 提前复位。保护路径与正常调制应分别分析。',i?2.5:4,'关断',-.1,1.2));

add(38,'增益与限幅',['反馈 20 kΩ','反馈 40 kΩ'],i=>graph(3,'输入 (V)','输出 (V)',double(['反相',v=>max(-5,-(i?4:2)*v)],['同相',v=>min(5,(i?5:3)*v)]),'取输入或接地电阻 10 kΩ，假设输出摆幅限制为 ±5 V。进入限幅后，虚短条件不再成立。'));
add(39,'积分响应',['理想积分','并联 1 MΩ'],i=>graph(20,'时间 (ms)','输出 (V)',[line('输出电压',t=>i?-10*(1-exp(-t/10)):-t)],'输入阶跃 0.1 V，输入电阻 10 kΩ，电容 10 nF。'+(i?'泄放支路使输出趋近 −10 V，时间常数为 10 ms。':'每毫秒输出下降 1 V。')+'未计入电源轨限幅。'));
add(40,'镜像误差',['β = 100','β = 50'],i=>graph(2,'参考电流 (mA)','电流 (mA)',double(['理想输出',v=>v],['实际输出',v=>v/(1+2/(i?50:100))]),'匹配且均在放大区，忽略早期效应。两个基极电流使输出相对参考值减少 '+(i?'3.85%':'1.96%')+'。',1,'1 mA'));
add(41,'复位优先',['正常复位','持续复位'],i=>graph(25,'时间 (µs)','逻辑状态',[line('锁存器输出',t=>i?0:wave(t,.3))],'每 10 µs 置位，周期内第 3 µs 复位。复位优先时，复位信号持续有效可阻止下一次开通。',3,'复位',-.1,1.2));
add(42,'导通区间',['甲乙类','乙类','丙类'],i=>{const d=[.64,.5,.33][i],z=cos(pi*d);return graph(100,'时间 (µs)','归一化电流',[line('单管电流',t=>max(0,(cos(2*pi*(t/50-.5))-z)/(1-z)))],'以 20 kHz 正弦输入和理想偏置截断模型为例。每周期导通 '+rounded(50*d)+' µs，导通角 '+rounded(360*d)+'°。',25+25*d,'截止')});
add(43,'压差校核',['输入 3.8 V','输入 4.0 V'],i=>graph(2,'纹波周期','电压 (V)',double(['输入电压',t=>(i?4:3.8)+.2*cos(2*pi*t)],['稳压下限',()=>3.65]),'3.3 V 输出，最大压差 0.35 V。纹波峰峰值 0.4 V，输入谷值为 '+(i?'3.8 V，保留 0.15 V 裕量。':'3.6 V，低于稳压下限 50 mV。'),.5,'输入谷值'));
add(44,'母线功率',['50 Hz','60 Hz'],i=>graph(40,'时间 (ms)','功率 (kW)',double(['瞬时输入',t=>1-cos(4*pi*(i?60:50)*t/1000)],['恒定负载',()=>1]),'理想同相正弦输入。高于负载功率时母线电容储能，低于负载功率时释放。能量峰峰值 '+rounded(1000/(2*pi*(i?60:50)))+' J。'));
add(45,'临界导通',['输入 200 V','输入 100 V'],i=>{
 const v=i?100:200,a=1000/v,b=1000/(400-v);
 return graph(3*(a+b),'时间 (µs)','电流 (A)',double(['电感电流',t=>5*ramp(period(t,a+b),a/(a+b))],['周期平均',()=>2.5]),'固定 5 A 峰值，母线 400 V，电感 200 µH。导通 '+rounded(a)+' µs，关断 '+rounded(b)+' µs。此处对比局部开关周期，未模拟整个工频包络。',a,'关断')
});
add(46,'相位与延迟',['极点 10 kHz','极点 30 kHz'],i=>graph(20,'频率 (kHz)','相位 (°)',double(['RC 低通',f=>-atan(f/(i?30:10))*180/pi],['含 5 µs 延迟',f=>-atan(f/(i?30:10))*180/pi-1.8*f]),'穿越频率为 5 kHz，滤波器与延迟合计滞后 '+rounded(9+atan(5/(i?30:10))*180/pi)+'°。提高极点频率时应复核抗混叠衰减。',5,'穿越'));
add(47,'振铃对比',['原寄生电容','并联 300 pF'],i=>graph(150,'时间 (ns)','偏差 (V)',[line('衰减振铃',t=>10*exp(-t/70)*sin(2*pi*t/(i?50:25)))],'单一 LC 模式下，电容从 100 pF 增至 400 pF，振铃周期从 25 ns 延长到 50 ns。幅值和衰减为示例设定，不用于推断实际损耗。',i?50:25,'一个周期',-10,10));
add(48,'切载缺额',['立即响应','延迟 3 µs'],i=>graph(16,'时间 (µs)','电流增量 (A)',double(['负载',t=>t<2?0:1],['电感',t=>threshold((t-2-(i?3:0))*7/47,1)]),'12 V 转 5 V，47 µH。假设响应后高侧持续导通至电流追平。两条曲线的面积差对应电荷缺额，约 '+(i?'6.36':'3.36')+' µC，未计 ESR。',2,'切载'));

const colors=['#125fb0','#008371'],ink='#214465',grid='#d6e2ed',red='#b5511d';
const path=(d,c=grid,w=1)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linejoin="round"/>';
const txt=(x,y,t,a='middle',c=ink)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" fill="'+c+'">'+t+'</text>';
function draw(g){
 if(g.orbit){
  const r=g.orbit*6;
  return '<svg viewBox="0 0 490 328" role="img" aria-label="归一化状态平面">'+path('M74 158H413M235 6V307',ink,1.3)+txt(246,22,'归一化电流 (V)','start')+txt(481,186,'电压偏差 (V)','end')+
  '<circle cx="235" cy="158" r="'+r+'" fill="none" stroke="'+colors[0]+'" stroke-width="2.6"/><path d="M'+(235+r)+' 168l-6 -13h12Z" fill="'+colors[0]+'"/>'+txt(235+r+9,146,g.orbit,'start')+txt(235-r-8,146,-g.orbit,'end')+txt(224,179,'0')+'</svg>'
 }
 const pts=g.lines.map(([,fn])=>Array.from({length:481},(_,j)=>fn(g.xmax*j/480)));
 const low=g.lo??min(0,...pts.flat().filter(Number.isFinite)),high=g.hi??max(0,...pts.flat().filter(Number.isFinite));
 const X=t=>66+390*t/g.xmax,Y=y=>236-180*(max(low,min(high,y))-low)/(high-low||1);
 let s=txt(8,23,g.yunit,'start')+txt(462,294,g.xunit,'end');
 for(let j=0;j<=4;j++){
  const x=X(g.xmax*j/4),y=56+45*j;
  s+=path('M66 '+y+'H456M'+x+' 56V236')+txt(58,y+6,rounded(high-(high-low)*j/4),'end')+txt(x,261,rounded(j*g.xmax/4))
 }
 s+=path('M66 '+Y(0)+'H456','#9eb6ca',1.5);
 if(g.mark!=null)s+='<path d="M'+X(g.mark)+' 49V238" stroke="'+red+'" stroke-width="1.5" stroke-dasharray="4 4"/>'+txt(max(110,min(408,X(g.mark))),42,g.markName,'middle',red);
 pts.forEach((row,i)=>{let d='';for(let j=0;j<=480;j++){
   if(!Number.isFinite(row[j]))continue;
   if(g.lo!=null&&(row[j]<low||row[j]>high))continue;
   d+=(d?'L':'M')+(66+390*j/480).toFixed(2)+' '+Y(row[j]).toFixed(2)
  }s+=path(d,colors[i],2.5)});
 return '<svg viewBox="0 0 490 309" role="img" aria-label="'+g.yunit+' 随 '+g.xunit+' 变化">'+s+'</svg><div class="key">'+g.lines.map(([t],i)=>'<span style="color:'+colors[i]+'">'+t+'</span>').join('')+'</div>'
}
function mount(id){
 const root=document.getElementById('diagram'),cap=document.getElementById('caption'),title=cap.textContent;
 root.classList.remove('in-trace');
 root.querySelectorAll('.trace-tabs,.trace-view').forEach(e=>e.remove());
 const cfg=defs[id];if(!cfg)return;
 const tabs=document.createElement('div'),view=document.createElement('div');
 tabs.className='trace-tabs';view.className='trace-view';
 const choices=(a)=>a.map(t=>'<button type="button">'+t+'</button>').join('');
 tabs.innerHTML=choices(['原理图解',cfg.title]);
 view.innerHTML='<div class="trace-controls">'+choices(cfg.choices)+'</div><div class="trace-output"></div>';
 root.firstElementChild.after(tabs,view);
 const controls=view.firstElementChild;
 function select(el,i){Array.from(el.children).forEach((a,j)=>a.setAttribute('aria-pressed',i===j))}
 function show(i){select(controls,i);const g=cfg.model(i);view.lastElementChild.innerHTML=draw(g)+'<p>'+g.note+'</p>'}
 function change(i){
  if(i){window.Textbook.stop();let play=root.querySelector('[data-play]');if(play)play.textContent='▷ 演示';show(0)}
  view.hidden=!i;cap.textContent=i?cfg.title:title;root.classList.toggle('in-trace',!!i);select(tabs,i);root.scrollTop=0
 }
 Array.from(tabs.children).forEach((a,i)=>a.onclick=()=>change(i));
 Array.from(controls.children).forEach((a,i)=>a.onclick=()=>show(i));
 change([26,28,30,34,35,44,47].includes(id)?1:0)
}
window.ReviewCurves={mount};
})();
