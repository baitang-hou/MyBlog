(()=>{
const JSONSVG=JSON.parse(document.getElementById("buckStates").textContent);
const {sin,cos,sqrt,hypot,PI,log,max,min}=Math;
const curves=[
 ['占空比','%',0,100,30,1,'铜损','W',x=>.8*x/100,'固定峰值 4 A，电阻 50 mΩ。'],
 ['输入','V',-2,2,.5,.1,'输出','V',x=>max(-5,min(5,-4*x)),'输出摆幅限制为 ±5 V。'],
 ['总栅阻','Ω',5,50,20,1,'平台时间','ns',x=>2*x,'固定驱动 10 V，平台 4 V。'],
 null,
 ['匝数比','',1,4,2,.1,'漏极关断平台','V',x=>24+12*x,'不计漏感尖峰，调节占空比保持输出。'],
 ['换流电流','A',.5,4,1.5,.1,'所需时间','ns',x=>90/x,'恒流换流，目标死区为 50 ns。'],
 ['归一化频率','',.2,2,.8,.01,'谐振腔增益','',x=>1/hypot(1+(1-1/x**2)/5,.5*(x-1/x)),'基波近似，品质因数固定为 0.5。'],
 ['占空比','%',0,100,25,1,'合成纹波','A',x=>{let a=min(x,100-x)/100;return 12*a*(1-2*a)},'输出跟随占空比，两相理想交错 180°。'],
 ['移相角','°',0,180,30,1,'传输功率','W',x=>1152*x/180*(1-x/180),'折算电压相等。比较 30° 与 150°。'],
 ['触发角','°',0,150,60,1,'平均电压','V',x=>440*sqrt(2)/PI*cos(x*PI/180),'假定直流电流连续并满足换相条件。'],
 ['母线电容','µF',200,1200,470,10,'低频纹波','V',x=>1e9/(100*PI*x*400),'固定 1 kW、50 Hz，取峰峰值。'],
 ['母线电压','V',200,600,400,10,'SVPWM 上限','V',x=>x/sqrt(2),'线电压基波有效值，在线性区比较。'],
 ['坐标偏差','°',-30,30,10,1,'无功功率','kvar',x=>4.875*sin(x*PI/180),'固定估计坐标系中的电流指令。'],
 ['电感','µH',10,150,47,1,'固有频率','kHz',x=>1000/(2*PI*sqrt(x*100)),'电容 100 µF，忽略串联电阻。'],
 ['超前角','°',10,80,60,1,'零点频率','kHz',x=>5/Math.tan(PI/4+x*PI/360),'穿越频率固定 5 kHz，对称配置零极点。'],
 ['补偿斜率','mV/µs',0,12,5,.1,'扰动倍率','',x=>(x-7)/(x+3),'倍率绝对值小于 1 时，局部扰动衰减。'],
 ['采样频率','kHz',50,300,100,5,'相位变化','°',x=>-2700/x,'穿越频率固定，一周期计算延迟与半周期保持延迟。'],
 ['串联电阻','mΩ',0,250,50,5,'一次项系数','µs',x=>.1*x-100/9.6,'在本题范围内，系数为负时模型不稳定。'],
 ['匝数','匝',10,35,18,1,'峰值磁密','T',x=>141/(40*x),'调气隙维持电感量，曲线为连续趋势，设计取整数匝。'],
 ['限流','A',.5,4,2,.1,'峰值温升','K',x=>48*x*(1-log(1+2.4/x)/(2.4/x)),'单时间常数模型，未计热积累。'],
 ['并联电容','pF',0,600,300,10,'振铃频率','MHz',x=>40/sqrt(1+x/100),'保持原电感不变，原电容 100 pF。'],
 ['电流提前','ns',0,15,2,1,'测得能量','µJ',x=>100+4*x,'积分窗口包含提前的电流上升段。'],
 ['LLC 分压比','%',0,100,80,1,'总效率','%',x=>87+.1*x,'两级效率固定，曲线端点为单模块供电的理论极限。'],
 ['标称电感','µH',15,50,27,1,'最坏纹波','A',x=>5*(1-5/16)/(.2*.8*x),'输入 16 V，考虑 −20% 电感容差。']
];
// Auxiliary curves use the same operating point as the example slider.
function compare(i,x,y){
 const tau=2*PI,rad=x*PI/180,fmt=n=>+n.toFixed(3);
 const lines=(title,axis,end,rows,mark=null)=>{
  const w=440,h=rows.length*82+56;
  let s='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+title+'">';
  const label=(u,v,t,c='#244765',side='start')=>'<text x="'+u+'" y="'+v+'" fill="'+c+'" text-anchor="'+side+'" font-size="16">'+t+'</text>';
  s+=label(6,19,title,'#066c64');
  const X=t=>90+336*t/end;
  rows.forEach(([name,low,high,fn],k)=>{
   const top=32+82*k,Y=v=>top+55*(high-v)/(high-low);
   const c=k%2?'#007a69':'#175fa5';
   s+=label(4,top+32,name,c)+label(84,top+6,fmt(high),'#516d86','end')+label(84,top+58,fmt(low),'#516d86','end');
   s+='<path d="M90 '+top+'h336v55H90Z M258 '+top+'v55" stroke="#d0e0eb" fill="none"/>';
   if(low<0&&high>0)s+='<path d="M90 '+Y(0)+'h336" stroke="#adbfcf"/>';
   const points=typeof fn==='function'?Array.from({length:361},(_,n)=>{const t=n*end/360;return [t,fn(t)]}):fn;
   s+='<polyline points="'+points.map(([t,v])=>X(t).toFixed(2)+','+Y(v).toFixed(2)).join(' ')+'" stroke="'+c+'" stroke-width="2" fill="none"/>';
  });
  if(mark!==null)s+='<path d="M'+X(mark)+' 27V'+(h-50)+'" stroke="#c2571c" stroke-dasharray="4 3"/>';
  return s+label(90,h-18,0)+label(258,h-18,fmt(end/2),'#244765','middle')+label(426,h-18,fmt(end)+' '+axis,'#244765','end')+'</svg>'
 };
 switch(i){
 case 2:return lines('输入阶跃与理想限幅输出','相对时间',2,[
  ['输入 V',-2,2,[[0,.5],[1,.5],[1,x],[2,x]]],['输出 V',-5,5,[[0,-2],[1,-2],[1,y],[2,y]]]],1);
 case 3:return lines('平台段栅漏电荷 · 恒流近似','ns',100,[['nC',0,12,t=>min(12,12*t/y)]],y);
 case 5:{
  const d=x/(2+x),r=2*d,avg=2/(x*(1-d));
  return lines('励磁电流 · 折算到原边','µs',20,[['A',0,4,t=>{const u=t/10%1;return avg+r*((u<d?u/d:(1-u)/(1-d))-.5)}]],10*d)
 }
 case 6:return lines('可转移电荷 · 橙线为死区终点','ns',60,[['nC',0,90,t=>min(90,x*t)]],50);
 case 8:{
  const d=x/100,phase=t=>{const u=t/10%1;return 12*((u<d?u*(1-d):d*(1-u))-d*(1-d)/2)};
  return lines('两相电流交流分量与叠加结果（A）','µs',20,[['相 A',-1.5,1.5,phase],['相 B',-1.5,1.5,t=>phase(t+5)],['合成',-1,1,t=>phase(t)+phase(t+5)]])
 }
 case 9:{
  const d=x/180,m=24*d;
  return lines('漏感电压与电流 · 等幅单移相','µs',20,[['V',-96,96,t=>t%5<5*d?(t%10<5?96:-96):0],['A',-24,24,t=>(t%10<5?1:-1)*min(m,-m+9.6*(t%5))]])
 }
 case 10:return lines('全控桥输出 · 橙线为首个触发点','ms',40,[['V',-320,320,t=>220*sqrt(2)*sin(t*PI/10)*(Math.floor(t/10-x/180)%2===0?1:-1)]],x/18);
 case 11:return lines('两工频周期 · 母线电压取交流分量','ms',40,[['kW',0,2,t=>1-cos(t*tau/10)],['V',-20,20,t=>-y/2*sin(t*tau/10)]]);
 case 12:return lines('线性区上限 · 线电压基波（V）','°',360,[['正弦',-600,600,t=>sqrt(.75)*x*sin(PI*t/180)],['矢量',-600,600,t=>x*sin(PI*t/180)]]);
 case 13:return lines('并网电压与注入电流 · 单相分量','°',360,[['电网 V',-325,325,t=>325*cos(t*PI/180+rad)],['注入 A',-10,10,t=>10*cos(t*PI/180)]]);
 case 15:{
  // Hold 20 dB at 5 kHz while changing the symmetric lead pair.
  const z=y,p=25/z,db=r=>20*Math.log10(r),X=f=>58+360*(Math.log10(f/5)+3)/6;
  const Y=g=>125-(g-20)*1.32;
  const gain=f=>20+db(z/f*hypot(1,f/z)/hypot(1,f/p));
  const curve=Array.from({length:241},(_,n)=>{const f=5*10**(n/40-3);return X(f)+','+Y(gain(f))}).join(' ');
  const xp=X(p),yp=Y(gain(p));
  return `<svg viewBox="0 0 440 274" role="img" aria-label="Ⅱ型补偿器幅频响应">
    <g fill="#214866" font-size="16"><text x="8" y="20">Ⅱ 型 · 幅值 (dB)</text><text x="420" y="20" text-anchor="end">○ 零点　× 极点</text>
    ${[-40,0,20,40,80].map(g=>'<path d="M58 '+Y(g)+'H418" stroke="#d3e1eb"/><text x="50" y="'+(Y(g)+5)+'" text-anchor="end">'+g+'</text>').join('')}
    ${[.005,.05,.5,5,50,500,5000].map(f=>'<path d="M'+X(f)+' 35V215" stroke="#d3e1eb"/><text x="'+X(f)+'" y="232" text-anchor="middle">'+f+'</text>').join('')}
    <text x="16" y="261" fill="#145fa5">精确值</text><text x="90" y="261" fill="#c53332">手算渐近线</text><text x="420" y="261" text-anchor="end">频率 (kHz)</text></g>
    <polyline fill="none" stroke="#145fa5" stroke-width="3.4" points="${curve}"/>
    <path fill="none" stroke="#ce302c" stroke-width="1.8" d="M58 ${Y(20+db(z/.005))}L${X(z)} 125H${xp}L418 ${Y(20-db(5000/p))}"/>
    <circle cx="${X(z)}" cy="${Y(gain(z))}" r="5" fill="white" stroke="#008070" stroke-width="2"/>
    <path d="M${xp-5} ${yp-5}l10 10m0 -10l-10 10" stroke="#8e4025" stroke-width="2.5"/>
   </svg><small>极点频率 ${fmt(p)} kHz。调整积分系数，保持 5 kHz 处增益 20 dB。原点极点在对数轴外。</small>`
 }
 case 16:{
  const a=Array.from({length:7},(_,n)=>[n,2*y**n]),lim=max(2,Math.ceil(Math.abs(a[6][1])));
  return lines('谷值偏差 · 离散点连线，线性外推','周期',6,[['mV',-lim,lim,a]])
 }
 case 17:return lines('5 kHz 正弦与延迟一拍的零阶保持','µs',200,[['原始',-1,1,t=>sin(t*PI/100)],['保持',-1,1,t=>sin((Math.floor(t*x/1000)-1)*10*PI/x)]]);
 case 18:{
  const a=y/20,w=sqrt((1-x/9600)/.01-a*a);
  return lines('归一化自然响应 · 初始斜率为零','ms',2,[['相对值',-3,3,t=>Math.exp(-a*t)*(cos(w*t)+a*sin(w*t)/w)]])
 }
 case 19:return lines('线性磁路 · 峰值对应 3 A','A',3,[['T',0,.36,t=>y*t/3]]);
 case 20:{
  const tc=24/x;
  return lines('橙线为温升峰值时刻 · 单次充电','ms',tc,[['W',0,24*x,t=>24*x*(1-t/tc)],['K',0,Math.ceil(y),t=>48*x*((1+10/tc)*(1-Math.exp(-t/10))-t/tc)]],10*log(1+tc/10))
 }
 case 21:return lines('振铃频率对照 · 归一化，忽略衰减','ns',100,[['原始',-1,1,t=>cos(tau*.04*t)],['并联后',-1,1,t=>cos(tau*y*t/1000)]]);
 case 22:{
  const power=(t,dt)=>4*min(1,max(0,(t-15+dt)/20))*min(1,max(0,(65-t)/30));
  return lines('开通功率 · 橙线为真实电流起点','ns',65,[['真 kW',0,4,t=>power(t,0)],['测 kW',0,4,t=>power(t,x)]],15)
 }
 case 23:return lines('输出支路电流（A）与 LLC 分压比','%',100,[['LLC',0,20,t=>.194*t],['升降压',0,20,t=>.174*(100-t)]],x);
 case 24:{
  const cycle=t=>{const u=t/5%1;return 3+y*((u<.3125?u/.3125:(1-u)/.6875)-.5)};
  return lines('满载电感电流 · 16 V 输入，负偏差','µs',10,[['A',2,4,cycle]])
 }
 default:return ''
 }
}
function chart(i){
 if(i===4)return;
 const host=el('c'+i).querySelector('.labplot');
 const [name,unit,a,b,init,step,out,u,f,note]=curves[i-1];
 host.innerHTML='<b>参数验证　·　'+out+'</b><svg viewBox="0 0 440 282"></svg><label>'+name+'<input type="range" min="'+a+'" max="'+b+'" step="'+step+'" value="'+init+'"><output></output></label><div class="reading"></div><small>'+note+'</small><button>恢复例题参数</button><div class="compare"></div>';
 if(i===1)host.insertAdjacentHTML("afterbegin",'<b>周期电流　·　两周期</b><svg class="pulse" viewBox="0 0 440 136"></svg>');
 const input=host.querySelector('input'),pts=Array.from({length:301},(_,k)=>a+(b-a)*k/300),values=pts.map(f),lo=min(...values),hi=max(...values),X=x=>68+346*(x-a)/(b-a),Y=y=>222-176*(y-lo)/(hi-lo),fmt=x=>+x.toFixed(3);
 const txt=(x,y,v,h='middle')=>'<text x="'+x+'" y="'+y+'" fill="#31526a" font-size="16" text-anchor="'+h+'">'+v+'</text>';
 let plot=txt(8,22,out+(u?' ('+u+')':''),'start')+txt(427,273,name+(unit?' ('+unit+')':''),'end');
 for(let k=0;k<=4;k++){
 let v=lo+(hi-lo)*k/4,t=a+(b-a)*k/4;
 plot+='<path d="M68 '+Y(v)+'H414 M'+X(t)+' 46V222" stroke="#d1e0eb"/>'+txt(59,Y(v)+5,fmt(v),'end')+txt(X(t),244,fmt(t))}
 plot+='<polyline points="'+pts.map((x,k)=>X(x)+','+Y(values[k])).join(' ')+'" stroke="#155fa4" stroke-width="2.6" fill="none"/>';
 if(i===7)host.insertAdjacentHTML('beforeend','<a class="studyTank" target="_blank" rel="noopener">带入当前频率，对照全桥 LLC 开关波形 ↗</a>');
 input.oninput=()=>{let x=+input.value,y=f(x);
 if(i===7)host.querySelector('.studyTank').href='/topics/lab/#llc/study/'+x;
 host.querySelector('.compare').innerHTML=compare(i,x,y);
 if(i===1){
  let path='',t=1.8*x;
  for(let j of [0,1])path+='M'+(46+180*j)+(x===0?' 94h180':x===100?' 27h180':' 94v-67h'+t+'v67h'+(180-t));
  host.querySelector('.pulse').innerHTML=txt(8,16,'电流 (A)','start')+txt(32,32,'4')+txt(32,99,'0')+txt(46,117,'0')+txt(226,117,'10')+txt(406,117,'20 µs')+'<path d="M46 94H406M226 24V94" stroke="#b1c9d7" stroke-dasharray="4 3"/><path d="'+path+'" stroke="#007868" stroke-width="2.4" fill="none"/>';
 }
 host.querySelector('svg:not(.pulse)').innerHTML=plot+'<path d="M68 '+Y(y)+'H'+X(x)+'V222" stroke="#068678" stroke-dasharray="4 3" fill="none"/><circle cx="'+X(x)+'" cy="'+Y(y)+'" r="6" stroke="white" stroke-width="2" fill="#018376"/>';
 host.querySelector('output').textContent=x+' '+unit;host.querySelector('.reading').textContent=out+'　'+fmt(y)+' '+u+(i===1?'　有效值 '+fmt(4*sqrt(x/100))+' A':i===9?'　峰值 '+fmt(24*x/180)+' A':i===12?'　SPWM '+fmt(x*sqrt(3/8))+' V':'')};
 host.querySelector('button').onclick=()=>{input.value=init;input.oninput()};input.oninput()
}
const el=id=>document.getElementById(id);
const references={3:23,5:32,6:25,7:30,8:6,11:44,14:12,15:14,16:19,17:17,21:23,22:23,24:6};
const dialog=el('figDlg');
let home;
function restore(){
 if(home){home.append(dialog.querySelector('aside'));home=null}
}
dialog.onclose=restore;
el('shutFig').onclick=()=>dialog.close();
el('zoomFig').onclick=()=>{
 const panel=document.querySelector('.foundation article:not([hidden]) aside');
 home=panel.parentNode;dialog.append(panel);dialog.showModal()
};
const menu=el('courseList'),pick=el('pick'),zoom=el('zoomFig');
function showMenu(open){
 pick.setAttribute('aria-expanded',String(open));
 el('courseNav').classList.toggle('expanded',open);
}
pick.onclick=()=>showMenu(pick.getAttribute('aria-expanded')!=='true');
menu.addEventListener('click',e=>{
 if(e.target.closest('a')) showMenu(false);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&pick.getAttribute('aria-expanded')==='true'){showMenu(false);pick.focus()}
});
document.addEventListener('click',e=>{if(!el('courseNav').contains(e.target))showMenu(false)});
const reader=el('reader'),sheet=reader.querySelector('.sheet'),stack=el('bookStack');
const books=JSON.parse(el('bookSizes').textContent),pageInput=el('bookPage');
const chapters=JSON.parse(el('chapterIndex').textContent),chapter=el('bookChapter');
const bookNames={cn:'阮新波《电力电子技术》',en:'Fundamentals of Power Electronics · 3rd ed.'};
const pageCache=new Map();
let book='',page=1,focusRef=null,refs=[],frame=0,oldWidth=0,fraction=0;
function fitReader(){
 if(reader.hidden)return;
 const top=innerWidth<1200?66:16;
 reader.style.maxHeight=innerWidth<960?'':Math.max(220,reader.parentNode.getBoundingClientRect().bottom-top-1)+'px';
}
window.addEventListener('scroll',fitReader,{passive:true});
window.addEventListener('resize',fitReader);
function markPage(){
 const section=chapters[book].findLast(([n])=>n<=page);
 chapter.value='';
 chapter.title=section[1];
 if(document.activeElement!==pageInput)pageInput.value=page;
 el('prevBook').disabled=page===1;
 el('nextBook').disabled=page===books[book].length;
 refs.forEach((ref,i)=>{
  const active=ref.dataset.book===book&&+ref.dataset.page===page;
  ref.setAttribute('aria-expanded',String(active));
  el('bookLinks').children[i].setAttribute('aria-pressed',String(active));
 });
}
let markConfig;
function getWatermark(){
 if(!markConfig)markConfig=fetch('/assets/reading-watermark.json',{cache:'no-store'})
  .then(r=>{if(!r.ok)throw Error('watermark');return r.json()})
  .then(({lines})=>{
   if(!Array.isArray(lines)||!lines.length||!lines.every(t=>typeof t==='string'&&t.trim()))throw Error('watermark');
   return lines;
  }).catch(e=>{markConfig=null;throw e});
 return markConfig;
}
function composite(img,w,h,lines){
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h+64;
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',img.alt);
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.fillStyle='#fff';ctx.fillRect(0,0,w,canvas.height);
 const count=Math.ceil(h/32);
 if(img.naturalWidth!==w||img.naturalHeight!==count*32)throw Error('page size');
 let y=0;
 for(let group=0;group<5;group++)for(let i=group;i<count;i+=5){
  ctx.drawImage(img,0,y,w,32,0,32*i,w,32);
  y+=32;
 }
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#173d60';
 ctx.globalAlpha=.125;
 const spacing=Math.min(38,240/lines.length);
 ctx.font='600 '+Math.floor(spacing*.85)+'px "Microsoft YaHei","PingFang SC",sans-serif';
 for(let row=0;row<5;row++)for(let col=0;col<3;col++){
  ctx.save();ctx.translate(w*(col+.5)/3+(row%2?30:-30),h*(row+.5)/5);ctx.rotate(-Math.PI/7);
  lines.forEach((t,i)=>ctx.fillText(t,0,(i-(lines.length-1)/2)*spacing,w*.29));
  ctx.restore();
 }
 ctx.globalAlpha=.84;ctx.font='26px "Microsoft YaHei","PingFang SC",sans-serif';
 ctx.fillText(lines.join('　·　'),w/2,h+32,w-64);
 return canvas;
}
function mount(n){
 if(pageCache.has(n))return;
 const box=stack.children[n-1],img=new Image();
 const record={box,img},[w,h]=books[book][n-1];
 pageCache.set(n,record);
 img.alt=bookNames[book]+' · PDF 第 '+n+' 页';
 img.decoding='async';
 img.fetchPriority=n===page?'high':'low';
 img.src='/assets/reading/'+book+'-'+n+'.jpg?v=strips1';
 Promise.all([img.decode(),getWatermark()]).then(([,lines])=>{
  if(pageCache.get(n)!==record)return;
  box.replaceChildren(composite(img,w,h,lines));
  record.img=null;
 }).catch(()=>{
  if(pageCache.get(n)!==record)return;
  const retry=document.createElement('button');
  retry.textContent='第 '+n+' 页加载失败，点击重试';
  retry.onclick=()=>{pageCache.delete(n);mount(n)};
  box.replaceChildren(retry);
 });
}
function updatePages(){
 if(reader.hidden||!sheet.clientWidth)return;
 // Arithmetic on the reserved page boxes works before images finish decoding.
 const y=sheet.scrollTop+Math.min(80,sheet.clientHeight*.22);
 let lo=0,hi=stack.childElementCount;
 while(lo+1<hi){
  const mid=(lo+hi)>>1;
  if(stack.children[mid].offsetTop<=y)lo=mid;else hi=mid;
 }
 page=lo+1;
 const target=stack.children[lo];
 fraction=(sheet.scrollTop-target.offsetTop)/target.offsetHeight;
 let last=page;
 while(last<stack.childElementCount&&stack.children[last].offsetTop<sheet.scrollTop+sheet.clientHeight)last++;
 const first=Math.max(1,page-2),end=Math.min(stack.childElementCount,last+2);
 for(const [num,{box,img}] of pageCache){
  if(num<first||num>end){box.replaceChildren();pageCache.delete(num);if(img)img.removeAttribute('src')}
 }
 mount(page);
 for(let n=first;n<=end;n++)mount(n);
 markPage();
}
function jump(n,part=0){
 const count=books[book].length;
 page=Math.max(1,Math.min(count,Math.round(n)||1));
 const row=stack.children[page-1];
 oldWidth=stack.clientWidth;
 sheet.scrollTo({left:0,top:row.offsetTop+part*row.offsetHeight,behavior:'instant'});
 pageInput.value=page;
 updatePages();
}
sheet.addEventListener('scroll',()=>{
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;updatePages()});
},{passive:true});
new ResizeObserver(()=>{
 if(reader.hidden||!stack.clientWidth)return;
 if(oldWidth!==stack.clientWidth)jump(page,fraction);
 else updatePages();
}).observe(sheet);
function loadBook(lang){
 if(book===lang)return;
 book=lang;
 const prompt=new Option('选择章节','');prompt.disabled=true;
 chapter.replaceChildren(prompt,...chapters[book].map(([n,title])=>new Option(title+' · '+n,n)));
 el('bookTitle').textContent=bookNames[book];
 el('pageCount').textContent='共 '+books[book].length+' 页';
 pageInput.max=books[book].length;
 pageInput.title='输入页码并回车，共 '+books[book].length+' 页';
 pageCache.clear();
 const pages=document.createDocumentFragment();
 books[book].forEach(([w,h],i)=>{
  const box=document.createElement('div');
  box.className='bookLeaf';box.dataset.page=i+1;
  box.style.aspectRatio=w+' / '+(h+64);
  pages.append(box);
 });
 stack.replaceChildren(pages);
}
function attachReader(row){
 if(reader.parentNode!==row){
  reader.parentNode.classList.remove('hasBook');
  refs.forEach(r=>r.setAttribute('aria-expanded','false'));
  row.append(reader);
  refs=[...row.querySelectorAll('.pageRef')];
  el('bookLinks').replaceChildren(...refs.map(ref=>{
   const b=document.createElement('button');
   b.textContent=(ref.dataset.book==='cn'?'中':'英')+' '+ref.dataset.page;
   b.title=ref.textContent;
   b.onclick=()=>openPage(ref);
   return b;
  }));
 }
 row.classList.add('hasBook');
 reader.hidden=false;
 fitReader();
}
function openPage(ref){
 focusRef=ref;
 attachReader(ref.closest('.demo'));
 loadBook(ref.dataset.book);
 jump(+ref.dataset.page);
 if(innerWidth<960&&!reader.contains(document.activeElement))el('closeBook').focus({preventScroll:true});
}
function closePage(){
 reader.hidden=true;
 reader.parentNode.classList.remove('hasBook');
 refs.forEach(r=>r.setAttribute('aria-expanded','false'));
 focusRef?.focus({preventScroll:true});
}
document.querySelectorAll('.pageRef').forEach(b=>b.onclick=()=>openPage(b));
el('closeBook').onclick=closePage;
el('prevBook').onclick=()=>jump(page-1);
el('nextBook').onclick=()=>jump(page+1);
chapter.onchange=()=>jump(+chapter.value);
el('pageJump').onsubmit=e=>{e.preventDefault();jump(+pageInput.value);sheet.focus({preventScroll:true})};
pageInput.onfocus=()=>pageInput.select();
pageInput.onblur=()=>{if(!pageInput.validity.valid)pageInput.value=page};
el('zoomBook').onclick=()=>{
 const zoomed=sheet.classList.toggle('zoomed');
 el('zoomBook').textContent=zoomed?'适宽':'放大';
 el('zoomBook').setAttribute('aria-pressed',String(zoomed));
 jump(page,fraction);
};
document.addEventListener('keydown',e=>{
 if(reader.hidden)return;
 if(e.key==='Escape')closePage();
 if(e.target===sheet&&!sheet.classList.contains('zoomed')&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();jump(page+(e.key==='ArrowRight'?1:-1));
 }
});
function choose(n){
 const keepOpen=!reader.hidden;
 if(dialog.open){dialog.close();restore()}
 window.Textbook?.stop();
 const idx=Math.max(1,Math.min(24,Number.isInteger(n)&&n?n:1));
 for(const a of document.querySelectorAll('.foundation article'))a.hidden=a.id!=='c'+idx;
 showMenu(false);
 const active=menu.querySelector('a[href="#c'+idx+'"]');
 menu.querySelector('[aria-current]')?.removeAttribute('aria-current');
 active.setAttribute('aria-current','page');
 for(const group of menu.querySelectorAll('details'))group.open=group.contains(active);
 pick.textContent='☰　'+active.textContent.replace(/^(\d+)/,'$1　');
 if(menu.clientHeight)menu.scrollTop=active.offsetTop-menu.clientHeight/2;
 for(const [key,j] of [['backSec',idx-1],['nextSec',idx+1]]){
  el(key).disabled=j<1||j>24;el(key).onclick=()=>location.hash='c'+j
 }
 if(keepOpen){
  attachReader(el('c'+idx).querySelector('.demo'));
  focusRef=refs[0];
  jump(page,fraction);
 }
 chart(idx);
 const panel=el('c'+idx).querySelector('aside');
 panel.prepend(zoom);
 panel.scrollTop=0;
 const ref=references[idx];
 if(ref&&window.Textbook){
  const host=el('c'+idx).querySelector('aside');
  host.insertAdjacentHTML('beforeend','<details><summary>原理图与时序</summary><small>独立示意，参数不随上方滑块变化。'+(idx===5?'此图为断续模式，例题为连续模式。':idx===8?'图中仅示单相支路。':'')+'</small><div></div></details>');
  const fold=host.lastElementChild;
  fold.ontoggle=()=>{
   if(!fold.open){Textbook.stop();return}
   Textbook.diagram(fold.lastElementChild,ref,null,idx===15?1:0);
   if(!dialog.open&&matchMedia('(min-width:960px)').matches)host.scrollTop=fold.offsetTop-8;
  }
 }
 window.scrollTo(0,document.querySelector('.foundation header').getBoundingClientRect().bottom+window.scrollY)
}
window.onhashchange=()=>choose(+location.hash.slice(2));choose(+location.hash.slice(2));if(!location.hash)window.scrollTo(0,0);
let step=0;
function paint(){
 const v=+el('volt').value,l=+el('ind').value,d=5/v,ton=d*10,A=(v-5)*ton,r=A/l;
 el('vv').textContent=v+' V';el('ll').textContent=l+' µH';
 el('vals').innerHTML=['占空比 '+(100*d).toFixed(2)+'%','导通 '+ton.toFixed(3)+' µs','纹波 '+r.toFixed(3)+' A','谷值 '+(1-r/2).toFixed(3)+' A','峰值 '+(1+r/2).toFixed(3)+' A','伏秒 ±'+A.toFixed(2)+' V·µs'].map(x=>'<span>'+x+'</span>').join('');
 let s='',p=(a,c,w=2,da='')=>'<path fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+da+'" d="'+a+'"/>',t=(x,y,value,c='#173e5e',a='start')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" fill="'+c+'">'+value+'</text>',grid='#b7cfde',teal='#027e70',ink='#185fa6',orange='#b74e10';
 const high=95-(v-5)*4.8,lo=119,swing=min(40,45*r),top=196-swing,bottom=196+swing;
 for(const y of [95,196,303])s+=p('M94 '+y+'H560',grid,1,'4 3');
 for(let i=0;i<2;i++){
 let x=94+230*i,m=x+d*230,end=x+230;
 s+='<rect x="'+(step?m:x)+'" y="22" width="'+(step?end-m:m-x)+'" height="326" fill="#09887a" opacity=".065"/>';
 s+='<path d="M'+x+' 95V'+high+'H'+m+'V95Z" fill="#b6e9df"/><path d="M'+m+' 95V119H'+end+'V95Z" fill="#ffe3cd"/>';
 for(let j of [x,m,end])s+=p('M'+j+' 21V350',grid,1,'3 4');
 s+=p('M'+x+' 119V'+high+'H'+m+'V119H'+end,teal)+p('M'+x+' '+bottom+'L'+m+' '+top+'L'+end+' '+bottom,ink)+p('M'+x+' '+(bottom+107)+'L'+m+' '+(top+107)+'L'+end+' '+(bottom+107),teal);
 s+=t((x+m)/2,18,'Q₁',teal,'middle')+t((m+end)/2,18,'Q₂',orange,'middle')+t(x,370,10*i)+t(m,370,(ton+10*i).toFixed(2),teal,'middle')
 }
 s+=t(554,370,'20')+t(596,370,'t (µs)')+t(8,82,'vL (V)')+t(8,201,'iL (A)')+t(8,309,'iC (A)')+t(566,high+6,'+'+(v-5),teal)+t(566,124,'−5',orange)+t(566,top+4,(1+r/2).toFixed(3),ink)+t(566,bottom+6,(1-r/2).toFixed(3),ink)+t(566,303,'0',teal)+t(77,201,'1',ink,'middle');
 el('waves').innerHTML=s.replace(/>([vi])([LC]) \(/g,'><tspan font-style="italic">$1</tspan><tspan font-size="75%" baseline-shift="-22%">$2</tspan> (');el('ckt').innerHTML=JSONSVG[step];
 el('st').textContent=step?'下管续流，电感电流下降，负伏秒面积用橙色表示。':'上管导通，电感电流上升，正伏秒面积用绿色表示。';
 ['high','low'].forEach((a,i)=>el(a).classList.toggle('sel',step===i))
}
el('high').onclick=()=>{step=0;paint()};el('low').onclick=()=>{step=1;paint()};el('volt').oninput=el('ind').oninput=paint;el('reset').onclick=()=>{el('volt').value=12;el('ind').value=47;step=0;paint()};paint()
})();
