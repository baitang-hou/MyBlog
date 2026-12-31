(()=>{
'use strict';

const B=window.Buck,$=id=>document.getElementById(id),put=(id,v)=>$(id).innerHTML=v,fmt=(x,n=2)=>x==null?'—':!isFinite(x)?'∞':Math.abs(x)>=1e5||Math.abs(x)>0&&Math.abs(x)<.001?x.toExponential(2):String(+x.toFixed(n)),hz=x=>x==null?'—':x>=1000?fmt(x/1000,4)+' kHz':fmt(x)+' Hz',pct=x=>fmt(x*100)+'%',clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lessons=[
 ['相位裕度有 99°，为什么还会失稳？','播放 R₁ 扫描，留意谐振峰何时越过零线。切换到极点图，观察哪一对极点先越过虚轴。',['环路增益','谐振区','Nyquist','闭环极点','阶跃响应','闭环跟踪'],['第一次穿越的裕度为正，就一定稳定吗？','不一定','一定','还要找全其余穿越，并检查闭环极点。20 kΩ 是一个反例。']],
 ['同一个环路，为什么有三种响应？','在同一组元件上切换激励入口。先比较加、卸载，再拉长边沿，看振铃和恢复时间怎样变化。',['负载增加','负载卸除','参考 +2%','输入 +5%','三通道'],['负载突然增加，谁先提供额外电流？','误差放大器','输出电容','电感电流连续，最初的电流缺口由电容补足。']],
 ['允许跌落 50 mV，电容应该多大？','先看阻抗峰，再看电压最低点。锁定阻容后加大输出电容，可分清电容变化与补偿器重算的影响。',['阻抗与瞬态','环路增益','卸载响应'],['目标阻抗减半，电路响应会自动变好吗？','不会','会','目标线是规格。只有改变电路或激励，实际响应才会改变。']],
 ['同样的目标，Ⅱ型还是Ⅲ型？','先在同一目标下比较，再试 4.5 kHz。切到 E24 检查取整误差，锁定阻容后可改变输入和负载。',['环路增益','补偿器','闭环极点','负载阶跃'],['需提升 137°，一对超前零极点够吗？','够','不够','每对有限正零极点的相位提升小于 90°。可用两对分担。']],
 ['为什么电流会隔一个周期跳动？','给谷值加 2 mV 扰动。从无斜坡切到临界附近，再加大斜坡，观察第 31、32 周期的差别。',['谷值误差','比较器','峰值','占空比'],['λ = −0.45 时，谷值误差怎样变化？','交替衰减','交替增大','负号让相邻周期反向，模小于一让幅度衰减。']],
 ['靠近开关频率时，平均模型漏了什么？','拖动频率探针靠近 100 kHz。切到边带图，寻找被 LC 谐振放大的差频分量。',['同频增益','同频相位','边带','开关频率附近','保持与延迟','截断对比'],['开关频率 100 kHz，注入 98 kHz，差频是多少？','198 kHz','2 kHz','下边带是两者之差的绝对值，可能接近 LC 谐振。']]
];
const specs={r1:['输入电阻 R₁','kΩ',18,100,.1],rise:['边沿时间','µs',0,500,1],di:['负载变化','A',.02,.3,.01],band:['恢复误差带 ±','mV',1,20,1],end:['观察窗口','ms',2,30,1],C:['输出电容 C','µF',47,470,1],esr:['电容 ESR','mΩ',0,150,1],tol:['允许偏差','mV',10,100,1],fc:['目标穿越频率','Hz',1800,9000,10],pm:['目标相位裕度','°',30,85,1],vin:['输入电压','V',8,18,.5],R:['负载电阻','Ω',2,8,.1],d:['占空比 D','%',35,80,1],ramp:['补偿斜率','mV/µs',0,35,.01],probe:['注入频率','kHz',.1,499.9,.01],delay:['计算延迟','周期',0,3,1]};
let lesson,view,x,A,model,plots,marker,anim,phase=true,running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const key=s=>'buck-lesson-'+lesson+'-'+s,read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
function flow(){
 $('sw1').setAttribute('stroke',phase?'#65f2d2':'#9cbdd8');$('sw2').setAttribute('stroke',phase?'#9cbdd8':'#ffd39c');
 $('current').setAttribute('d',(phase?'M47 97V44H147V64H175V44H210V104':'M210 208V170H190V142H210V104')+'H248q12-40 24 0q12-40 24 0q12-40 24 0q12-40 24 0H522v22l-9 5 18 9-18 9 18 9-18 9 9 5v36H'+(phase?'47v-72':'210'));
 $('current').style.stroke=phase?'#65f2d2':'#ffd39c';$('current').style.animationPlayState=running?'running':'paused';
 put('ph',phase?'上管导通 · 电流上升':'下管续流 · 电流下降');put('motion',running?'Ⅱ　暂停电流':'▷　播放电流');
}
$('motion').onclick=()=>{running=!running;flow()};
let elapsed=0;
setInterval(()=>{if(!running||!x||document.hidden||$('circuit').getBoundingClientRect().bottom<0)return;
 elapsed+=.08;let d=lesson===5?x.d/100:5*(1+.04/x.R)/x.vin;
 if(elapsed>4*(phase?d:1-d)){phase=!phase;elapsed=0;flow()}
},80);
function start(i,scroll=false){
 stop();lesson=i;view=0;marker=null;A=null;
 x={...B.def,end:8,...[{}, {type:3},{type:3,synth:true,esr:20},{type:3,synth:true,fc:2350,pm:60},{},{type:3,probe:97.67}][i-1]};
 const [q,h,,quiz]=lessons[i-1];put('question',q);put('hint',h);
 document.querySelectorAll('[data-go]').forEach((b,j)=>{b.setAttribute('aria-pressed',j===i-1);$('read'+(j+1)).hidden=j!==i-1;b.classList.toggle('done',!!read('buck-lesson-'+(j+1)+'-done'))});
 put('quiz',`<p>${quiz[0]}</p><button data-answer="1">${quiz[1]}</button><button data-answer="2">${quiz[2]}</button>`);put('answer','');$('notes').value=read(key('notes'))||'';put('saved','仅保存在本机浏览器');put('next',i===6?'返回第一课 ↑':'下一课 · '+document.querySelector(`[data-go="${i+1}"]`).lastChild.textContent+' →');
 flow();controls();render();if(scroll)document.querySelector('.bc-path').scrollIntoView({block:'start'});
}
const items=(a,attr,sel)=>a.map((s,i)=>`<button data-${attr}="${i}" aria-pressed="${i===sel}">${s}</button>`).join('');
const presets=[
 [['100 kΩ',{r1:100}],['25 kΩ',{r1:25}],['20 kΩ',{r1:20}]],
 [['快边沿',{rise:1}],['慢边沿',{rise:430}]],
 [['小电容',{C:47}],['低 ESR',{esr:2}],['高 ESR',{esr:100}]],
 [['同目标',{synth:true,fc:2350,pm:60}],['4.5 kHz',{synth:true,fc:4500,pm:55}],['原示例',{synth:false}]],
 [['无斜坡',{ramp:0}],['临界附近',{d:70,ramp:5.11}],['加斜坡',{ramp:10}]],
 [['低频',{probe:2}],['差频共振',{probe:97.67}],['高频',{probe:280}]]
];
const play=[['r1',100,20],['rise',1,450],['C',47,380],['fc',2250,5000],['ramp',0,18],['probe',90,99.9]];
function controls(){
 let list=[['r1'],['rise','di','band','end'],['C','esr','tol','di','rise','fc','pm'],['fc','pm','vin','R'],['ramp','d'],['probe','delay']][lesson-1];
 let html=`<div class="bc-opts">${items(presets[lesson-1].map(p=>p[0]),'preset',-1)}</div>`;
 if([2,4].includes(lesson))html+=`<div class="bc-opts">${items(['Ⅱ 型','Ⅲ 型'],'type',x.type-2)}</div>`;
 if(lesson===4&&!x.synth)list=['vin','R'];
 if(x.synth)html+=`<div class="bc-opts">${items(['理想值','E24'],'round',x.round)}<button id="lock">${x.lock?'解锁阻容':'锁定阻容'}</button></div>`;
 for(const k of list){const [title,u,min,max,step]=specs[k];html+=`<label>${title}<output id="v${k}"></output><input aria-label="${title}" type="range" id="k${k}" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${x[k]}" ${x.lock&&['fc','pm'].includes(k)?'disabled':''}></label>`}
 put('controls',html);stop();
}
function stop(){cancelAnimationFrame(anim);anim=null;if(lesson)put('play','▶　扫描'+specs[play[lesson-1][0]][0])}
$('play').onclick=()=>{
 if(anim){stop();return}
 if(lesson===4){x.synth=true;x.lock=null;controls()}
 const [k,a,b]=play[lesson-1],begin=performance.now();let last=-200;
 const tick=t=>{
  const u=clamp((t-begin)/6000,0,1);
  if(t-last>50||u===1){last=t;const input=$('k'+k);input.value=a+(b-a)*(lesson===1?1-(1-u)**2:u);x[k]=+input.value;render()}
  if(u<1)anim=requestAnimationFrame(tick);else stop()
 };put('play','Ⅱ　停止扫描');anim=requestAnimationFrame(tick)
};
$('controls').oninput=e=>{stop();x[e.target.dataset.k]=+e.target.value;render()};
$('notes').oninput=e=>put('saved',write(key('notes'),e.target.value)?'已保存在本机浏览器':'存储不可用，请复制笔记');
function go(i){history.pushState(null,'','#'+i);start(i,true)}
document.querySelector('.bc').addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;const d=btn.dataset;
 if(d.go)return go(+d.go);
 if(d.answer){const yes=+d.answer===[1,2,1,2,1,2][lesson-1];put('answer',(yes?'答对了。':'再想一想。')+lessons[lesson-1][3][3]);if(yes){write(key('done'),'1');document.querySelector(`[data-go="${lesson}"]`).classList.add('done')}return}
 if(d.view!=null){view=+d.view;marker=null;render();return}
 if(btn.id==='lock'){x.lock=x.lock?null:model.ds}
 else if(d.preset!=null){Object.assign(x,presets[lesson-1][+d.preset][1]);if(lesson===4)x.lock=null}
 else if(d.type!=null||d.round!=null){if(d.type!=null)x.type=+d.type+2;else x.round=+d.round;x.lock=null}
 else return;
 controls();render()
});
$('reset').onclick=()=>start(lesson);
$('next').onclick=()=>go(lesson%6+1);
$('saveA').onclick=()=>{A={x:{...x},m:model};render()};
$('clearA').onclick=()=>{A=null;render()};

function graph(m,p){
 const chart=(title,rows,cols,names,unit='Hz',o={})=>({title,rows,cols,names,unit,log:unit==='Hz',...o});
 const loop=zoom=>['增益 · dB','相位 · °'].map((s,i)=>chart(s,m.rows,[i+1],[i?'环路相位':'环路增益'],'Hz',{ref:i?-180:0,marks:m.marks,fc:m.fc,range:zoom?[1500,3200]:[1,lesson===1?1e4:1e5],short:true}));
 const pole=()=>[chart('闭环极点 · 虚部 / krad·s⁻¹',m.poles.map(([a,b])=>[a/1000,b/1000]),[1],['极点'],'krad/s',{pole:true})];
 const step=(kind,short=false)=>{
  const t=B.transient(m,p,kind);return chart('输出偏移 · mV',t.rows,[1,2,3],['ΔVₒ','上限','下限'],'ms',{t,short})
 };
 if(lesson===1){
  if(view<2)return loop(view);
  if(view===2)return [chart('Nyquist · 虚部',m.rows.map(r=>[r[3],r[4],-r[4],r[0]]),[1,2],['正频率','镜像'],'实部',{ny:true})];
  if(view===3)return pole();
  if(view===4)return [step(0)];
  return [chart('参考跟踪 · dB',m.rows,[6],['闭环增益'],'Hz',{ref:-3.01})]
 }
 if(lesson===2){
  if(view<4)return [step([2,3,0,1][view])];
  const a=[2,0,1].map(k=>B.transient(m,p,k));return [chart('输出偏移 · mV',a[0].rows.map((r,i)=>[r[0],...a.map(t=>t.rows[i][1])]),[1,2,3],['加载','参考','输入'],'ms',{t:a[0]})]
 }
 if(lesson===3){
  if(view===1)return loop(false);
  if(view===2)return [step(3)];
  return [chart('输出阻抗 · Ω',m.rows.map(r=>[r[0],r[7],p.tol/p.di/1000,r[8]]),[1,2,3],['闭环','目标','开环'],'Hz',{range:[10,1e5],short:true}),step(2,true)]
 }
 if(lesson===4){
  if(view===0)return loop(false);
  if(view===2)return pole();if(view===3)return [step(2)];
  const g=m.gc,rows=m.rows.map(([f])=>{
   let a=g.K/(Math.PI*2*f),b=-90;
   g.z.forEach((z,i)=>{let u=f*2*Math.PI/z,v=f*2*Math.PI/g.p[i];a*=Math.hypot(1,u)/Math.hypot(1,v);b+=(Math.atan(u)-Math.atan(v))*180/Math.PI});
   return [f,B.db(a),b]});
  return ['增益 · dB','相位 · °'].map((s,i)=>chart(s,rows,[i+1],['补偿器'],'Hz',{short:true,marks:m.marks.slice(0,g.z.length*2)}))
 }
 if(lesson===5){
  if(view===1)return [chart('关断比较 · mV',m.wave,[1,2,3,4],['采样','斜坡','相加','阈值'],'µs')];
  if(view===3)return [chart('实际导通占比 · %',m.rows,[5],['逐周期'],'周期')];
  return [chart(view?'峰值采样 · mV':'谷值偏移 · mV',m.rows,view?[1,2]:[3,4],['冻结输出','逐周期'],'周期',{points:true})]
 }
 const sp=(title,cols,names,o={})=>chart(title,m.rows,cols,names,'f / fₛ',{log:true,range:[.001,5],...o});
 if(view===2)return [sp('相对同频 · dBc',[4,5],['下边带','上边带'])];
 if(view===4)return [sp('保持增益 · dB',[6],['ZOH'],{short:true,range:[.001,.9999]}),sp('展开相位 · °',[14],['保持 + 延迟'],{short:true,range:[.001,.9999]})];
 if(view===5)return [sp('模拟 PWM · dB',[10,11,2],['±20','±40','±80']),sp('复响应偏差 · %',[15,12],['20 / 80','40 / 80'],{short:true,ref:.1})];
 return [sp(view===1?'相位主值 · °':'注入增益 · dB',view===1?[7,8,9]:[1,2,3],['平均','模拟 PWM','数字'],view===3?{log:false,range:[.9,1.1]}:{wrap:view===1})];
}
function table(headers,rows){return `<div class="bc-table"><table><thead><tr>${headers.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(t=>`<td>${t}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function explain(m){
 let title='',body='',metrics=[],extra='';
 if(lesson<=4){
  const {stable,fc,sigma,ds}=m;
  if(ds){
   extra=`<p>${x.lock?'阻容已锁定，以下为设计时的数据':'设计点'}　${hz(ds.fc)} / ${ds.pm}°　·　功率级 ${fmt(B.db(ds.g))} dB，${fmt(ds.phase)}°　·　需提升 ${fmt(ds.boost)}°，每级 ${fmt(ds.each)}°</p>`;
   if(!m.fail)extra+=`<p>k = ${fmt(ds.k,4)}　·　K = ${fmt(ds.K)} s⁻¹　·　设计零点 ${hz(ds.z/6.2831853)}　·　设计极点 ${hz(ds.p/6.2831853)}</p>`+table(['元件','理想值','实际代入'],ds.rc.map((a,i)=>[['R₁ / kΩ','R₂ / kΩ','C₁ / nF','C₂ / nF','R₃ / kΩ','C₃ / nF'][i],fmt(ds.ideal[i],5),fmt(a,5)]))
  }
  if(m.fail){title='当前目标无解';body=m.fail+' 请调整目标或补偿类型。'}
  else {
   const state=stable?'稳定':sigma>1e-5?'失稳':'临界';
   title=state+'　'+(stable?(fc.length>1?'有多次穿越，逐一检查裕度':'所有闭环极点均在左半平面'):`最右极点实部为 ${fmt(sigma)} s⁻¹`);
   body=`${fc.map(v=>v.dir+' '+hz(v.f)+'（'+fmt(v.pm)+'°）').join('　')}。`+(stable?` 最慢衰减时间常数约 ${fmt(1000/-sigma)} ms。`:' 振荡无法自行衰减，稳态带宽与恢复指标不适用。');
   metrics=[['闭环',state],['穿越次数',fc.length],['最右实部',fmt(sigma,1)+' s⁻¹'],['增益裕度',fmt(m.gm)+' dB']];
   if(lesson===1)extra+=`<p>最小距离 ≈ ${fmt(m.min,4)}　·　跟踪带宽 ${hz(m.band)}　·　跟踪峰值 ${stable?fmt(Math.max(0,m.peak))+' dB':'—'}</p><p>○ 补偿零点 ${hz(m.gc.z[0]/(2*Math.PI))}　·　× 补偿极点 ${hz(m.gc.p[0]/(2*Math.PI))}，另有原点积分极点　·　×² LC ${hz(m.f0)}</p>`;
   if(lesson===2||lesson===3){
    const t=plots.find(v=>v.t)?.t||B.transient(m,x,2),peak=Math.max(-t.low,t.high),ok=peak<=x.tol;
    metrics=lesson===2?[['最低偏移',fmt(t.low)+' mV'],['最高偏移',fmt(t.high)+' mV'],['目标偏移',fmt(t.dc)+' mV'],['带内恢复',t.recovery==null?'未测得':fmt(t.recovery,3)+' ms']]:[['目标阻抗',fmt(x.tol/x.di/1000,3)+' Ω'],['峰值偏差',fmt(peak)+' mV'],['窗口内',stable?(ok?'达标':'超限'):'失稳'],['闭环阻抗峰',stable?fmt(Math.max(...m.rows.map(r=>r[7])))+' Ω':'—']];
    if(lesson===2){title=['加载后先跌落','卸载后先上冲','跟踪新的参考值','抑制输入变化','三条曲线对应三次独立实验'][view];body=(view===4?'上方读数针对加载。':'')+`在 ${x.end} ms 内检查终值 ±${x.band} mV。`+(t.recovery==null?'窗口结束时还在误差带外，请增大观察窗口。':'恢复时间按窗口内最后一次回到带内估算。')}
    else if(stable){title=ok?'在当前边沿和窗口内，电压偏差达标':'电压偏差超过允许值';body=`${x.di} A / ${x.rise} µs，观察 ${x.end} ms。阻抗目标用作参考，达标判断取时域绝对峰值。`+body}
   }
   if(lesson===4)extra+=table(['穿越方向','频率','相位裕度'],fc.map(v=>[v.dir,hz(v.f),fmt(v.pm)+'°']));
  }
 }else if(lesson===5){
  metrics=[['特征值 λ',fmt(m.lambda,4)],['边界 mV/µs',fmt(m.boundary,3)],['奇偶峰差',fmt(m.delta,3)+' mV'],['调制增益',fmt(m.gain*1000)+' V⁻¹']];
  title=Math.abs(m.lambda)<1?'冻结模型的谷值误差逐周期衰减':'冻结模型的谷值误差不收敛';
  body=`上升斜率 ${fmt(m.m1)}、下降斜率的绝对值 ${fmt(m.m2)}，单位 mV/µs。峰差取逐周期模型最后两次峰值。`+(m.clip?` 两模型中至少一个触及导通时间限制，共 ${m.clip} 个周期。`:' 比较器图放大最后 4 个周期。');
 }else{
  const r=m.probe,f=x.probe;
  metrics=[['下边带',fmt(Math.abs(f-100))+' kHz'],['上边带',fmt(f+100)+' kHz'],['40 / 80 偏差',fmt(r[12],5)+'%'],['平均模型偏差',r[13]==null?'超出比较区':fmt(r[13],4)+'%']];
  title=r[12]>=.1?'当前探针未通过截断收敛检查':`探针 ${fmt(f)} kHz　·　下边带 ${fmt(r[4])} dBc`;
  body=`模拟 PWM 同频增益 ${fmt(r[2])} dB，数字模型 ${fmt(r[3])} dB。`+(f>=50?' 已超过数字采样的奈奎斯特频率。':'')+' 整数倍开关频率不取样。偏差只在 f ≤ 10 kHz 且截断检查通过时报告。';
 }
 put('meters',metrics.map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join(''));
 put('result',`<h3>${title}</h3>${body}`);put('details',extra);
}

function teaching(){
 const m=model;
 let cue;
 if(lesson===1)cue=`<b>R₁ ↓　→　环路增益 ↑</b>相对 100 kΩ，增益抬高 ${fmt(B.db(100/x.r1))} dB。<br>第一次穿越 ${fmt(m.fc[0].pm)}°<br>最后一次穿越 ${fmt(m.fc.at(-1).pm)}°<br>${m.stable?'主导项衰减':'主导项增长'}，${fmt(Math.abs(1000/m.sigma))} ms 后约为原来的 ${m.stable?'37%':'2.72 倍'}。`;
 if(lesson===2)cue=`<b>${['加负载 → 电容放电','卸负载 → 电容充电','参考端 → 误差信号','输入端 → 电感电压','同一系统，三个入口'][view]}</b>`+([0,1,4].includes(view)?`若边沿为零，初始斜率为 ${view===1?'+':'−'}${fmt(x.di*1000/x.C)} mV/µs。当前边沿是 LC 周期的 ${pct(x.rise*m.f0/1e6)}。`:view===2?'目标抬高 100 mV。看输出越过新目标多少，再看回到误差带需要多久。':'输入抬高 600 mV。电感两端起初多出约 252 mV 的周期平均驱动电压。');
 if(lesson===3)cue=`<b>ΔV / ΔI = ${fmt(x.tol/1000/x.di,3)} Ω</b>理想快边沿的瞬时压降约 ${fmt(x.di*x.esr*x.R/(x.R+x.esr/1000))} mV。<br>LC 固有频率 ${hz(m.f0)}<br>ESR 零点 ${x.esr?hz(1e9/(2*Math.PI*x.esr*x.C)):'在无穷远'}`;
 if(lesson===4)cue=m.ds?`<b>${m.ds.fail?'无法实现':'相位提升分配'}</b>${fmt(m.ds.boost)}° ÷ ${x.type-1} = ${fmt(m.ds.each)}° / 级。<br>${m.ds.fail?'每级必须小于 90° 且大于 0°。':`理想零点 ${hz(m.ds.z/(2*Math.PI))}<br>理想极点 ${hz(m.ds.p/(2*Math.PI))}`}`:`<b>实验室原示例</b>预设使用不同的带宽，切回「同目标」可按统一条件设计。`;
 if(lesson===5)cue=`<b>谷值误差递推</b>2 mV × (${fmt(m.lambda,3)})<br>下一谷值偏差 ${fmt(2*m.lambda,3)} mV。<br>本次提前关断 ${fmt(2000/(m.m1+x.ramp),1)} ns。`;
 if(lesson===6)cue=`<b>下边带　${fmt(Math.abs(100-x.probe))} kHz</b>注入频率 / 开关频率 = ${fmt(x.probe/100,4)}。<br>下边带与同频幅值之比约为 ${fmt(10**(m.probe[4]/20),3)} 倍。`;
 put('cue',cue);
}

const colors=['#69f0d2','#ffcf8f','#9dbaff','#ffa9d6'];
function draw(g,a,index,{width:w,height:h}){
 const canvas=$('plot'+index),c=canvas.getContext('2d'),dpr=Math.min(2,devicePixelRatio);
 const width=Math.round(w*dpr),height=Math.round(h*dpr);
 if(canvas.width!==width||canvas.height!==height){
  canvas.width=width;canvas.height=height;
 }else if(c.reset)c.reset();
 else canvas.width=width;
 c.scale(dpr,dpr);
 const l=w<430?48:64,r=w-14,t=20,b=h-27,W=r-l,H=b-t;
 const inRange=v=>!g.range||v[0]>=g.range[0]&&v[0]<=g.range[1];
 const series=[g,a].filter(Boolean);
 let xs=[],ys=[];
 for(const s of series)for(const row of s.rows)if(inRange(row)){xs.push(row[0]);for(const k of s.cols)ys.push(row[k])}
 let [xmin,xmax]=g.range||[Math.min(...xs),Math.max(...xs)],min=Math.min(...ys),max=Math.max(...ys);
 if(g.ref!=null){min=Math.min(min,g.ref);max=Math.max(max,g.ref)}
 if(g.ny){min=-1.5;max=1.5;xmin=-2.7;xmax=.7}
 if(g.pole&&lesson===1){xmin=-7.5;xmax=1;min=-16;max=16}
 else if(g.pole){xmax=Math.max(.25,-xmin*.08,xmax*1.1);xmin*=1.08}
 
 const pad=Math.max((max-min)*.12,.002);min-=pad;max+=pad;
 const val=f=>g.log?Math.log10(f):f,xx=v=>l+W*(val(v)-val(xmin))/(val(xmax)-val(xmin)),yy=v=>b-H*(v-min)/(max-min);
 function line(x,y,x1,y1,color,dashed=false){c.strokeStyle=color;c.lineWidth=1;c.setLineDash(dashed?[4,4]:[]);c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke();c.setLineDash([])}
 function label(x,y,z,align='center',color='#bed1e6'){c.fillStyle=color;c.textAlign=align;c.font='bold '+(w<430?12:14)+'px Arial';c.fillText(z,x,y)}
 const ticks=w<410?3:5;
 for(let i=0;i<=ticks;i++){
  const q=l+W*i/ticks,f=g.log?xmin*(xmax/xmin)**(i/ticks):xmin+(xmax-xmin)*i/ticks;
  line(q,t,q,b,'#294965');label(q,b+20,f>=1000?fmt(f/1000,1)+'k':fmt(f,3),i===ticks?'right':i===0?'left':'center')
 }
 for(let i=0;i<=4;i++){
  const q=t+H*i/4;line(l,q,r,q,'#294965');label(l-7,q+4,fmt(max-(max-min)*i/4,max-min>40?0:2),'right')
 }
 c.save();c.beginPath();c.rect(l-1,t-8,W+3,H+14);c.clip();
 const ref=g.ref??0;line(l,yy(ref),r,yy(ref),'#ffcf8fbb',true);
 if(g.pole||g.ny)line(xx(0),t,xx(0),b,'#83a9dc');
 if(g.ny){label(xx(-1),yy(0)+5,'✕','center','#ff9e85');label(xx(-1),yy(0)+23,'−1')}
 function dot(x,y,k,shape){c.fillStyle=k;c.strokeStyle=k;c.lineWidth=2;c.beginPath();if(shape){c.moveTo(x-5,y-5);c.lineTo(x+5,y+5);c.moveTo(x-5,y+5);c.lineTo(x+5,y-5);c.stroke()}else{c.arc(x,y,3.4,0,2*Math.PI);c.fill()}}
 for(const [i,s] of series.entries())s.cols.forEach((k,j)=>{
  c.lineWidth=i?1.55:2.35;c.strokeStyle=colors[j];c.globalAlpha=i?.58:1;c.setLineDash(i?[6,5]:[]);c.beginPath();let prev;
  for(const row of s.rows){
   const x=xx(row[0]),y=yy(row[k]);
   if(g.pole){dot(x,y,i?'#ffc783':colors[j],true);continue}
   if(!prev||g.wrap&&Math.abs(prev[k]-row[k])>180||lesson===6&&Math.floor(prev[0])!==Math.floor(row[0]))c.moveTo(x,y);else c.lineTo(x,y);prev=row
  }
  c.stroke();c.setLineDash([]);if(g.points)for(const row of s.rows)dot(xx(row[0]),yy(row[k]),colors[j]);c.globalAlpha=1
 });
 for(const [f,mark] of g.marks||[]){const x=xx(f);line(x,t,x,b,'#91aed377',true);label(x,t+5,mark,'center','#e1edff')}
 for(const {f,dir,pm} of g.fc||[]){const x=xx(f),y=yy(g.ref===0?0:pm-180);dot(x,y,'#ffc783');label(x,y+(dir==='↑'?-10:20),dir,'center','#ffc783')}
 if(lesson===6)line(xx(x.probe/100),t,xx(x.probe/100),b,'#ffa9d6');
 c.restore();
 const allowed=g.rows.filter(inRange);
 function probe(u,v){
  let row=allowed[0],dist=Infinity;
  for(const q of allowed){const e=Math.hypot(xx(q[0])-u,g.ny||g.pole?yy(q[1])-v:0);if(e<dist){row=q;dist=e}}
  const label=(q,s)=>s.names.map((n,i)=>n+' '+fmt(q[s.cols[i]],4)).join('　');
  const prefix=g.ny?hz(row[3])+'　实部 '+fmt(row[0],4):g.unit==='Hz'?hz(row[0]):fmt(row[0],4)+' '+g.unit;
  let msg=prefix+'　'+label(row,g);
  if(a&&!g.ny&&!g.pole&&row[0]>=a.rows[0][0]&&row[0]<=a.rows.at(-1)[0]){
   const q=a.rows.reduce((s,v)=>Math.abs(v[0]-row[0])<Math.abs(s[0]-row[0])?v:s);
   msg+='　/ A ≈ '+label(q,a)
  }
  $('readout'+index).textContent=msg;
  const pin=$('pin'+index);pin.style.left=clamp(xx(row[0]),l,r)+'px';pin.style.top=clamp(yy(row[g.cols[0]]),t,b)+'px';
  return row;
 }
 let pos=allowed.indexOf(probe(lesson===6?xx(x.probe/100):marker!=null?l+marker*W:l+.48*W,h/2));
 canvas.follow=probe;canvas.onpointermove=canvas.onpointerdown=e=>{if(e.pointerType==='touch'&&e.type==='pointermove'&&!e.buttons)return;marker=clamp((e.offsetX-l)/W,0,1);pos=allowed.indexOf(probe(e.offsetX,e.offsetY));if(plots.length===2&&plots[0].unit===plots[1].unit)$('plot'+(1-index)).follow(e.offsetX,e.offsetY)};
 canvas.onkeydown=e=>{if(!['ArrowRight','ArrowLeft'].includes(e.key))return;e.preventDefault();pos=clamp(pos+(e.key==='ArrowRight'?1:-1),0,allowed.length-1);let q=allowed[pos];probe(xx(q[0]),yy(q[g.cols[0]]))};
}
// Let the browser finish layout before sizing the first chart, then reuse
// the measured CSS boxes across parameter changes and cursor updates.
const chartSizes=new WeakMap();
let drawFrame=0;
const chartObserver=window.ResizeObserver && new ResizeObserver(entries=>{
 for(const {target,contentRect} of entries)chartSizes.set(target,contentRect);
 redraw();
});
function redraw(){
 cancelAnimationFrame(drawFrame);drawFrame=0;
 if(!plots?.length)return;
 const sizes=plots.map((_,i)=>{
  const el=$('plot'+i);
  return chartObserver?chartSizes.get(el):{width:el.clientWidth,height:el.clientHeight};
 });
 if(sizes.some(s=>!s?.width||!s.height))return;
 const a=A?graph(A.m,A.x):null;
 plots.forEach((g,i)=>draw(g,a?.[i],i,sizes[i]));
}
function scheduleDraw(){
 if(!drawFrame)drawFrame=requestAnimationFrame(redraw);
}
function render(){
 if(lesson===6&&x.probe%100===0){x.probe+=.01;$('kprobe').value=x.probe}
 document.querySelectorAll('[data-k]').forEach(el=>{const k=el.dataset.k;put('v'+k,fmt(x[k])+ ' '+specs[k][1])});
 const d=lesson===5?x.d/100:5*(1+.04/x.R)/x.vin;
 put('vIn',x.vin+' V');put('vOut',fmt(lesson===5?12*d:5)+' V');put('cap',x.C+' µF');put('res',x.R+' Ω');
 $('gate').setAttribute('d',`M363 47h18v-24h${60*d}v24h${60*(1-d)}v-24h${60*d}v24h${60*(1-d)}`);
 put('cond',`${x.vin} V → ${fmt(lesson===5?12*d:5)} V　·　D = ${pct(d)}<br>100 kHz　·　47 µH　·　${x.C} µF　·　${x.R} Ω<br>`+(lesson===5?'峰值电流模式 · 外环固定':`${x.type===2?'Ⅱ':'Ⅲ'} 型${x.synth?(x.lock?' · 阻容已锁定':' · 随设计参数重算'):' · 原示例'}　·　r = 40 mΩ`));
 if(!$('views').children.length||$('views').dataset.lesson!=lesson){put('views',items(lessons[lesson-1][2],'view',view));$('views').dataset.lesson=lesson}
 Array.from($('views').children).forEach((v,i)=>v.setAttribute('aria-pressed',i===view));
 model=lesson===5?B.pcm(x):lesson===6?B.spectrum(x):B.loop(x);
 teaching();plots=model.fail?[]:graph(model,x);explain(model);
 $('saveA').disabled=$('csv').disabled=!!model.fail;if($('lock'))$('lock').disabled=!!model.fail;
 $('clearA').hidden=!A;
 put('snapshot',A?'虚线 / 橙色极点为 A　·　'+(lesson<=4?`${A.x.type===2?'Ⅱ':'Ⅲ'} 型 / `:'')+Object.keys(specs).filter(k=>$('k'+k)).map(k=>specs[k][0]+' '+A.x[k]+specs[k][1]).join('　'):'');
 if(model.fail){chartObserver?.disconnect();put('charts',`<div class="bc-empty"><b>该组目标无法实现</b><p>${model.fail}</p>每级需要 ${fmt(model.ds.each)}°，试试同目标或Ⅲ型。</div>`);return}
 const markup=plots.map((g,i)=>`<div class="bc-caption">${g.title}　${g.unit}<span>${g.names.map((s,j)=>`<i style="color:${colors[j]}">● ${s}</i>`).join('')}</span></div><div class="bc-plot"><canvas tabindex="0" aria-label="${g.title}，用左右键读数" class="${g.short?'short':''}" id="plot${i}"></canvas><span id="pin${i}"></span></div><div class="bc-read" id="readout${i}"></div>`).join('');
 if($('charts').dataset.key!==markup||!$('plot0')){
  chartObserver?.disconnect();
  put('charts',markup);$('charts').dataset.key=markup;
  if(chartObserver){
   plots.forEach((_,i)=>chartObserver.observe($('plot'+i)));
   return;
  }
 }
 scheduleDraw()
}
$('csv').onclick=()=>{
 const rows=[['Buck',lesson,lessons[lesson-1][2][view]]];
 for(const [label,p,m] of [['当前',x,model],...(A?[['A',A.x,A.m]]:[])]){
  rows.push([label],...Object.entries(specs).map(([k,[title,u]])=>[title,u,p[k]]),['补偿类型',p.type],['综合设计',!!p.synth],['E24',!!p.round]);
  if(m.rc)rows.push(['R1 kΩ','R2 kΩ','C1 nF','C2 nF','R3 kΩ','C3 nF'],m.rc);
  if(lesson===6){rows.push(['f/fs','平均 dB','模拟 dB','数字 dB','下 dBc','上 dBc','保持 dB','平均 °','模拟 °','数字 °','20阶 dB','40阶 dB','40/80 %','平均偏差 %','延迟 °','20/80 %'],...m.rows);continue}
  for(const g of graph(m,p))rows.push([g.title],[g.unit,...g.names,...(g.ny?['Hz']:[])],...g.rows.map(r=>[r[0],...g.cols.map(k=>r[k]),...(g.ny?[r[3]]:[])]))
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=`Buck-0${lesson}-${view+1}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
};
const hash=()=>/^[1-6]$/.test(location.hash.slice(1))?Number(location.hash.slice(1)):1;
window.addEventListener('hashchange',()=>{if(location.hash!=='#derive'&&lesson!==hash())start(hash(),true)});
window.addEventListener('resize',scheduleDraw);
document.querySelector('a[href="#derive"]').onclick=e=>{e.preventDefault();$('derive').scrollIntoView()};
start(hash());

})();
