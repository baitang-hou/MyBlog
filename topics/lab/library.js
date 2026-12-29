(function(core){

'use strict';
const groups=['基础 DC/DC','进阶 DC/DC','交错并联','隔离变换','谐振变换','双向与 DAB','逆变器','保护与缓冲'];
const P=core.plans;
Object.assign(P.buck,{group:0,name:'同步 Buck',short:'同步 Buck'});
P.sc.group=P.boost.group=P.inv.group=0;
const Vin=['输入电压','Vin','V',3,400,1],fs=['开关频率','fs','kHz',40,400,1],duty=['占空比','D','%',15,75,.1],
 L=['电感','L','µH',20,300,1],C=['输出电容','C','µF',47,470,1],R=['负载电阻','R','Ω',2,100,.5],
 Rs=['等效电阻','r','mΩ',10,300,1],turn=['匝数比','Ns/Np','倍',.1,3,.05],
 Cx=['耦合电容','Cx','µF',5,100,1],D=[Vin,fs,duty,L,C,R,Rs],bridge=[...D,turn];
function add(id,group,name,model,fields,base,desc,extra={}){
 const second=base.slice(),third=base.slice();
 const key=fields.findIndex(f=>f[1]==='R');
 if(key>=0){
  second[key]=Math.min(fields[key][4],base[key]*2);
  third[key]=Math.max(fields[key][3],base[key]*.5);
 }else{second[0]=base[0]*1.25;third[0]=base[0]*.75}
 P[id]={group,name,model,fields,desc,sets:[['标准工况',...base],[key>=0?'轻载':'高输入',...second],[key>=0?'重载':'低输入',...third]],...extra};
}
const passive='开关级按强制连续导通计算，允许电感电流为负。';
add('diode',0,'Buck · 二极管','diode',[...D.slice(0,6),['正向压降','Vf','V',0,1.2,.05]],[12,100,45,47,100,8,.5],'非同步降压，二极管为恒压降模型。小纹波近似，电感电流降至零时自动切换为 DCM，频响为分区平均模型。');
P.diode.sets[1]=['轻载 · DCM',12,100,45,47,100,55,.5];
for(const [id,name] of [['sepic','SEPIC'],['cuk','Ćuk 反相'],['zeta','Zeta']]){
 add(id,1,name,'coupled',[...D,Cx,['第二电感','L₂','µH',20,300,1]],[12,100,55,68,100,12,60,22,68],'四状态分段模型，两个电感互不耦合，等效电阻分别串入各电感。'+passive,{aux:'耦合电压 Vcx',current:'输入侧 iL₁'});
}
for(const n of [2,4])for(const stepUp of [false,true]){
 const name=stepUp?'Boost':'Buck';
 add(name.toLowerCase()+n,2,n+' 相交错 '+name,'interleave',D,[stepUp?12:24,100,38,47,100,5,40],`各相参数相同，相差 ${360/n}°，共用一个输出电容。显示第一相开关节点和所有电感电流之和。`+passive,{n,stepUp,current:'合计电流 ΣiL'});
}
for(const [id,name,base,desc] of [
 ['fly','Flyback 反激',[48,100,42,150,220,12,80,.5],'L 为原边励磁电感，导通储能，关断向副边释放，图中显示原边励磁电流。'],
 ['forward','Forward 正激',[48,100,40,68,100,6,60,.5],'理想复位，原副边复位匝数相等，占空比限制在 48% 以内。'],
 ['half','半桥 DC/DC',[96,100,62,100,220,8,60,.5],'半桥原边脉冲幅值为母线电压的一半。'],
 ['full','全桥 DC/DC',[96,100,62,100,220,8,60,.5],'全桥原边脉冲幅值为母线电压。'],
 ['psfb','PSFB 移相全桥',[200,100,108,100,220,10,60,.2],'两桥臂均为 50% 占空比。移相 180° 对应整流后满占空比，忽略换流丢失。']]){
 const f=bridge.slice(),bi=['half','full','psfb'].includes(id);
 if(id==='forward')f[2]=['占空比','D','%',10,48,.1];
 if(bi)f[2]=id==='psfb'?['桥臂移相','φ','°',10,170,1]:['有效占比','D','%',10,95,.1];
 add(id,3,name,'isolate',f,base,desc+(bi?'每周期两次整流脉冲，L 为副边滤波电感。':'')+'理想变压器和同步整流，不计算漏感尖峰或磁饱和。'+passive,{aux:'原边电压 Vp',current:id==='fly'?'励磁电流 im':'滤波电流 iL'});
}
for(const id of ['src','llc','cllc']){
 const f=[Vin,[...fs.slice(0,5),.001],['谐振电容','Cr','nF',10,300,1],['谐振电感','Lr','µH',5,150,1],turn,R,Rs];
 if(id==='llc'){
  f[1][3]=20;f[5]=[...R.slice(0,5),.0001];
 }
 const a=[200,130,47,33,.25,12,100];
 if(id!=='src'){f.push(['励磁电感','Lm','µH',30,900,1]);a.push(id==='llc'?132:180)}
 if(id==='cllc'){f.push(['折算电感','L₂′','µH',5,150,1],['折算电容','C₂′','nF',10,300,1]);a.push(33,47)}
 if(id==='llc'){a[4]=.5;a[5]=16}
 add(id,4,id.toUpperCase()+' 谐振','tank',f,a,'时域按全桥方波、理想整流桥及大输出电容求周期稳态，忽略死区、器件寄生参数与输出纹波。副边电流按交流侧带符号显示。Bode 图采用基波近似（FHA），含匝比与串联损耗。CLLC 副边谐振参数折算到原边。不能据此判断实际 ZVS。',{aux:'全桥电压 Vab',current:'谐振电流 ir',wave:'副边电压 Vs',bode:'基波增益 · FHA'});
 const fr=1000/(2*Math.PI*Math.sqrt(a[2]*a[3]/1000));
 P[id].sets=[.8,1,1.2].map((ratio,j)=>[['欠谐振','串联谐振附近','过谐振'][j]+' · '+ratio+' 倍',a[0],+(ratio*fr).toFixed(3),...a.slice(2)]);

}
for(const up of [false,true])add(up?'bidirUp':'bidirDown',5,up?'双向 DC/DC · 放电升压':'双向 DC/DC · 充电降压','port',D,[up?24:48,100,50,68,220,6,45],'非隔离双向半桥。输入为送能端，接收端用电阻等效；切换方向会交换端口，电流沿能量传输方向为正。'+passive,{stepUp:up});
for(const id of ['sps','eps','dps','tps']){
 const f=[Vin,fs,['外移相','φ','°',5,85,1],['漏感','Lk','µH',10,200,1],C,R,Rs,turn],a=[100,100,36,40,220,20,100,.5];
 if(id!=='sps'){f.push([id==='dps'?'共同脉宽':'原边脉宽','α','°',45,180,1]);a.push(130)}
 if(id==='tps'){f.push(['副边脉宽','β','°',45,180,1]);a.push(104)}
 const note={sps:'两桥均为满脉宽。',eps:'原边脉宽可调，副边满脉宽。',dps:'两个桥共用相同的脉宽。',tps:'两个桥的脉宽可独立设置。'}[id];
 add(id,5,'DAB · '+id.toUpperCase(),'dab',f,a,note+'每半周最大脉宽 180°，外移相为副边脉冲中心滞后原边的角度。负载为电阻与电容并联。原边漏感含串联电阻，忽略励磁、电容 ESR 和死区。',{aux:'原边桥压 Vp',current:'漏感电流 ik'});
}
for(const id of ['single','three','svpwm']){
 const name=id==='single'?'单相 SPWM':id==='three'?'三相 SPWM':'三相 SVPWM';
 add(id,6,name,'ac',[Vin,['载波比','N','倍',30,240,1],['调制度','m','%',10,id==='svpwm'?115:100,1],['滤波电感','L','mH',.5,10,.1],['滤波电容','C','µF',2,40,1],R,Rs,['基波频率','f₁','Hz',40,100,1]],[200,120,80,3,10,20,150,50],(id==='single'?'单相全桥单极性调制，显示桥间差分输出。':'三相平衡星形浮动中性点负载，显示 A 相对中性点的电压和电流。')+(id==='svpwm'?'采用最大最小值中点零序注入。':'')+'对称中心对齐 PWM，每载波周期采样一次。频响为每相 LC 网络，不含调制器。',{aux:id==='single'?'桥间电压 Vab':'相电压 Van',current:'电感电流 iL',wave:'负载电压 Vo',bode:'LC 滤波器'});
}
add('sspc',7,'SSPC 过流关断','event',[Vin,['保护阈值','Itrip','A',2,40,.5],['故障电阻','Rf','Ω',.2,10,.1],['线路电感','L','µH',10,200,1],['动作延时','td','µs',1,100,1],R,Rs],[28,10,1,60,12,14,80],'初始带载，20 µs 时并入故障电阻。持续越限后延时关断，电流由理想续流支路衰减。频响仅为故障前导通态。',{aux:'开关电压 Vds',current:'线路电流 iL',wave:'负载电压 Vo',bode:'导通态 RL'});
add('soft',7,'线性 FET 软启动','event',[Vin,['限流值','Ilim','A',.5,15,.1],['斜坡时间','tr','ms',.2,15,.1],['输出电容','C','µF',100,3000,10],R,Rs],[28,4,5,680,20,70],'按目标输出斜率充电，受限流、导通电阻和负载约束。频响仅为完全导通时的线性 RC 网络，不评估结温和安全工作区。',{aux:'管压降 Vds',current:'管电流 Id',wave:'输出电压 Vo',bode:'导通态 RC'});
add('snub',7,'能量回收缓冲','event',[['初始电压','V₀','V',40,400,1],['回收母线','Vbus','V',5,300,1],['缓冲电容','Cs','nF',10,300,1],['回收电感','L','µH',5,300,1],Rs],[100,60,100,47,100],'简化回收阶段：预充电电容经串联 RL 和理想二极管向恒压母线释放能量。首个零电流点截止。允许电容反向；未包含前级尖峰捕获和复位。频响为导通时串联 RLC 的电容电压传递。',{aux:'母线电压 Vbus',current:'回收电流 ir',wave:'电容电压 Vc',bode:'导通态 RLC'});


const T=2*Math.PI,B=600;
const vec=n=>new Float64Array(n);
function eye(n){const a=vec(n*n);for(let j=0;j<n;j++)a[j*n+j]=1;return a}
function mul(a,b,n,out=vec(n*n)){
 for(let j=0;j<n*n;j+=n)for(let k=0;k<n;k++){
  let s=0;for(let l=0;l<n;l++)s+=a[j+l]*b[l*n+k];out[j+k]=s;
 }
 return out;
}
function exp(A,t,n){
 let scale=0;
 for(let j=0;j<A.length;j++)scale=Math.max(scale,Math.abs(A[j]));
 const k=Math.max(0,Math.ceil(Math.log2(4*n*scale*t))),factor=t/2**k;
 let y=eye(n),q=y.slice(),tmp=vec(n*n);
 for(let j=1;j<=12;j++){
  mul(q,A,n,tmp);
  for(let l=0;l<y.length;l++)y[l]+=(tmp[l]*=factor/j);
  const swap=tmp;tmp=q;q=swap;
 }
 for(let j=0;j<k;j++){mul(y,y,n,tmp);const swap=y;y=tmp;tmp=swap}
 return y;
}
// Complex LU of (zI-F), scaled states are physical units. Reuse the scratch arrays across the sweep.
function resolver(F,n,N){
 const w=n+1,re=vec(n*w),im=vec(n*w);
 return (zr,zi,out)=>{
  for(let j=0;j<n;j++)for(let k=0;k<w;k++){
   const b=j*w+k;
   re[b]=k===n?F[j*N+n]:(j===k?zr:0)-F[j*N+k];im[b]=j===k?zi:0;
  }
  for(let k=0;k<n;k++){
   let best=-1,b=k;
   for(let j=k;j<n;j++){
    const ix=j*w+k,a=re[ix]**2+im[ix]**2;
    if(a>best){best=a;b=j}
   }
   if(!(best>1e-32))throw Error('工作点接近奇异，请调整参数');
   const row=k*w;
   if(b!==k)for(let l=k;l<w;l++){
    const u=row+l,v=b*w+l;
    let a=re[u];re[u]=re[v];re[v]=a;a=im[u];im[u]=im[v];im[v]=a;
   }
   const ar=re[row+k]/best,ai=-im[row+k]/best;
   for(let l=k;l<w;l++){
    const u=row+l,a=re[u],b=im[u];re[u]=a*ar-b*ai;im[u]=a*ai+b*ar;
   }
   for(let j=0;j<n;j++)if(j!==k){
    const u=j*w,a=re[u+k],b=im[u+k];
    for(let l=k;l<w;l++){
     re[u+l]-=a*re[row+l]-b*im[row+l];
     im[u+l]-=b*re[row+l]+a*im[row+l];
    }
   }
  }
  for(let j=0;j<n;j++){out[j]=re[j*w+n];out[j+n]=im[j*w+n]}
 };
}
function sweep(o,fmin,fmax,transfer,ref=0){
 o.fmin=fmin;o.fmax=fmax;
 const xy=vec(2);
 for(let j=0;j<=B;j++){
  const f=o.hz[j]=fmin*(fmax/fmin)**(j/B);
  transfer(f,xy);
  o.db[j]=20*Math.log10(Math.max(1e-14,Math.hypot(xy[0],xy[1])));
  let a=Math.atan2(xy[1],xy[0])*360/T;
  while(a-ref>180)a-=360;
  while(a-ref< -180)a+=360;
  o.deg[j]=ref=a;
 }
}
function lowpass(o,l,c,r,rs){
 // Voltage across parallel C and R, driven via series r and L.
 sweep(o,1,1e6,(f,z)=>{
  const w=T*f/1e6,a=1+rs/r-w*w*l*c,b=w*(l/r+rs*c),den=a*a+b*b;
  z[0]=a/den;z[1]=-b/den;
 });
}
function phases(id,p,plan){
 const [vin,fs,duty,l,c,r,res,n=1,L2]=p,rs=res/1000,dt=1000/fs;
 const d=id==='psfb'?duty/180:duty/100;
 const dim=plan.model==='coupled'?4:plan.n?plan.n+1:2,N=dim+2;
 const edges=[0,1],mod=x=>x-Math.floor(x);
 function pulse(x,width){edges.push(mod(x),mod(x+width))}
 if(plan.n)for(let j=0;j<plan.n;j++)pulse(j/plan.n,d);
 else if(plan.model==='dab'){
  for(const [shift,width] of [[0,(p[8]||180)/360],[duty/360,(id==='dps'?p[8]:p[9]||180)/360]]){
   for(const center of [shift,shift+.5])pulse(center-width/2,width);
  }
 }else if(['half','full','psfb'].includes(id)){pulse(0,d/2);pulse(.5,d/2)}
 else pulse(0,d);
 if(id==='forward')edges.push(2*d);
 const list=[];edges.sort((a,b)=>a-b);
 for(let k=1;k<edges.length;k++){
  const len=edges[k]-edges[k-1];if(len<1e-11)continue;
  const t=(edges[k]+edges[k-1])/2,on=t<d,A=vec(N*N);
  let drive=0,stage=on?'导通':'续流',aux,cur,mask=on?1:0;
  // x0 = iL, x1 = output, x2/x3 = additional energy-storage states.
  A[N+1]=-1/(r*c);A[(dim+1)*N+1]=1;
  A[0]=-rs/l;
  if(plan.model==='coupled'){
   const s=id==='sepic',z=id==='zeta',q=+on,h=1-q;
   // [i1, vo (positive magnitude), vCx, i2]
   A[1]=s?-h/l:0;A[2]=-h/l;A[dim]=(z?q:1)/l;
   A[3*N+3]=-rs/L2;A[3*N+2]=q/L2;A[3*N+1]=-(s?h:1)/L2;A[3*N+dim]=z?q/L2:0;
   A[2*N]=h/n;A[2*N+3]=-q/n;
   A[N]=s?h/c:0;A[N+3]=(s?h:1)/c;
   aux=x=>x[2];cur=x=>x[0];
  }else if(plan.n){
   let gates='',count=0;
   for(let j=0;j<plan.n;j++){
    const ix=j?j+1:0,g=+(mod(t-j/plan.n)<d),b=plan.stepUp?1-g:1;
    gates+=g;count+=g;drive|=g<<j;
    A[ix*N+ix]=-rs/l;A[ix*N+1]=-b/l;A[ix*N+dim]=(plan.stepUp?1:g)/l;A[N+ix]=b/c;
   }
   mask=+gates[0];stage='PWM '+gates;
   aux=x=>plan.stepUp?(1-mask)*x[1]:mask*vin;
   cur=x=>{let s=x[0];for(let j=2;j<dim;j++)s+=x[j];return s};
  }else if(plan.model==='dab'){
   // Bits 0/1 and 2/3 are the two upper gates of each bridge.
   // Preserve the zero vector (both high or both low) for the schematic.
   const pair=(u,width)=>+(mod(u+width/720)<.5) | (+(mod(u-width/720)<.5)<<1);
   const diff=g=>(g&1)-((g>>1)&1);
   drive=pair(t,p[8]||180) | (pair(t-duty/360,id==='dps'?p[8]:p[9]||180)<<2);
   const a=diff(drive),b=diff(drive>>2);
   A[dim]=a/l;A[1]=-b/(n*l);A[N]=b/(n*c);
   mask=a?1:0;stage='桥态 '+[a,b].map(g=>['−','0','+'][g+1]).join(' / ');
   aux=()=>a*vin;cur=x=>x[0];
  }else{
   let a,b,primary;
   if(plan.model==='port'){
    a=plan.stepUp?1:+on;b=plan.stepUp?+!on:1;
    primary=x=>plan.stepUp?b*x[1]:a*vin;
   }else if(id==='fly'){
    a=+on;b=on?0:1/n;
    primary=x=>a*vin-b*x[1];stage=on?'原边储能':'副边释能';
   }else if(id==='forward'){
    a=on?n:0;b=1;primary=()=>on?vin:t<2*d?-vin:0;
    stage=on?'正激传能':t<2*d?'磁芯复位':'续流';
   }else{
    const g=(mod(2*t)<d?(t<.5?1:-1):0)*(id==='half'?.5:1);
    drive=+(t<.5) | (+(mod(t-d/2)<.5)<<1);
    a=Math.abs(g)*n;b=1;primary=()=>g*vin;mask=g?1:0;
    stage=g===0?'续流':g>0?'正半周':'负半周';
   }
   A[dim]=a/l;A[1]=-b/l;A[N]=b/c;
   aux=primary;cur=x=>x[0];
  }
  list.push({A,dur:len*dt,stage,mask,drive,aux,cur});
 }
 return {list,dim,N,dt};
}
function switched(o,id,p,plan,alloc){
 const {list,dim,N,dt}=phases(id,p,plan),sign=id==='cuk'?-1:1;
 let total=eye(N),size=0;
 for(const part of list){
  part.steps=Math.max(8,Math.round(part.dur*512/dt));size+=part.steps+1;
  total=mul(exp(part.A,part.dur,N),total,N);
 }
 const resolve=resolver(total,dim,N),buf=vec(2*dim);
 resolve(1,0,buf);
 let x=vec(N),next=vec(N);
 for(let j=0;j<dim;j++)x[j]=buf[j]*p[0];
 x[dim]=p[0];
 o.t=dt;alloc(size);
 let k=0,start=0;
 for(const part of list){
  const step=exp(part.A,part.dur/part.steps,N);
  for(let j=0;j<=part.steps;j++){
   o.time[k]=start+part.dur*j/part.steps;o.i[k]=part.cur(x);o.aux[k]=part.aux(x);
   o.v[k]=sign*x[1];o.stage[k]=part.stage;o.drive[k]=part.drive;o.gate[k++]=part.mask;
   if(j===part.steps)break;
   for(let u=0;u<N;u++){let s=0;for(let h=0;h<N;h++)s+=step[u*N+h]*x[h];next[u]=s}
   const sw=x;x=next;next=sw;
  }
  start+=part.dur;
 }
 o.out=sign*x[dim+1]/dt;o.io=o.out/p[5];
 const base=(dim+1)*N;
 sweep(o,10,250*p[1],(f,z)=>{
  const w=T*f*dt/1e6;
  resolve(Math.cos(w),Math.sin(w),buf);
  let a=total[base+dim],b=0;
  for(let j=0;j<dim;j++){a+=total[base+j]*buf[j];b+=total[base+j]*buf[j+dim]}
  z[0]=sign*a/dt;z[1]=sign*b/dt;
 },sign<0?-180:0);
}


function diode(o,p,alloc){
 const [vin,fs,D,l,c,r,vf]=p,t=1000/fs,d=D/100;
 const ccm=d*vin-(1-d)*vf,mode=ccm/r>=(vin-ccm)*t*d/(2*l);
 const K=d*d*t*(vin+vf)/(2*l);
 const out=mode?ccm:(Math.sqrt((vf+r*K)**2+4*r*K*vin)-vf-r*K)/2;
 const top=(vin-out)*d*t/l,base=mode?out/r-top/2:0;
 const decay=Math.min(1-d,d*(vin-out)/(out+vf));
 const part=128;
 let j=0,charge=0,mean=0;
 const knots=[[0,d,base,base+top,vin,'导通'],[d,d+decay,base+top,base,-vf,'续流']];
 if(!mode)knots.push([d+decay,1,0,0,out,'零电流']);
 alloc(knots.length*(part+1));
 for(const [start,end,a,b,u,s] of knots){
  const h=t*(end-start)/part;
  for(let k=0;k<=part;k++){
   o.time[j]=t*start+h*k;o.i[j]=a+(b-a)*k/part;o.stage[j]=s;o.gate[j]=+(start===0);
   o.v[j]=charge/c;o.aux[j++]=u;
   if(k<part){
    const dq=(a+(b-a)*(k+.5)/part-out/r)*h;
    mean+=(charge+dq/2)*h;charge+=dq;
   }
  }
 }
 for(let i=0;i<j;i++)o.v[i]+=out-mean/(c*t);
 o.t=t;o.out=out;o.io=out/r;o.note=mode?'CCM · 小纹波近似':'DCM · 小纹波近似';
 const h=mode?d:d*d*t*(2*vin+vf-out)/(2*l*(out+vf));
 sweep(o,1,fs*250,(f,z)=>{
  const w=T*f/1e6,a=mode?1-w*w*l*c:1/r+K*(vin+vf)/(out+vf)**2,b=w*(mode?l/r:c);
  z[0]=h*a/(a*a+b*b);z[1]=-h*b/(a*a+b*b);
 });
}
// Normalized half-cycle shooting. u=+1, time in 1/wr, i in Vin/Zr.
// is is the primary-referred rectifier current, M = Vo/(n Vin).
// Enforce half-wave antisymmetry and zero mean output capacitor current.
function rectified(o,p,X,Y,alloc,stride=1,seed=null){
 const [vin,fs,cr,l,n,r,res,lm,l2,c2]=p;
 const {fn,zr}=o.tank, R=r/(n*n*zr),rho=res/1000/zr;
 const k=lm?l/lm:0,b=l2?l2/l:0,c=c2?cr/c2:0;
 const H=Math.PI/fn,samples=Math.min(2048,Math.max(1792,Math.ceil(H*90)));
 // Refine the integration grid independently of display sampling.
 const N=samples*stride,h=H/N;
 const B=h/(1+h*rho/2+h*h/4),D=B+h*k,F=1/(1/D+b/h+h*c/4);
 const A=4*zr/Math.PI,G=8*R/Math.PI**2;
 const initial=[A*X[1],-A*X[0]/fn,4*Y[1]/(Math.PI*n*G),-4*c*Y[0]/(Math.PI*n*G*fn),Math.hypot(...Y)/n];
 const scales=initial.map(x=>Math.max(1,Math.abs(x)));
 const sI=vin/zr;
 function residual(x,save=false){
  let [i,v,j,w,m]=x,q=0,loss=0,pin=0,off=0;
  const emit=(u,t)=>{
   const idx=u+samples+1;
   const vp=Math.abs(j)>1e-9?Math.sign(j)*m:(1-v-rho*i)/(1+k)-w;
   for(const a of [u,idx]){
    const sign=a===u?1:-1;
    o.time[a]=(t+(sign<0?1:0))*o.t/2;
    o.gate[a]=+(sign>0);o.aux[a]=sign*vin;o.i[a]=sign*i*sI;
    o.im[a]=sign*(i-j)*sI;o.is[a]=sign*j*sI/n;
    o.vcr[a]=sign*v*vin;o.v[a]=sign*n*vin*Math.max(-m,Math.min(m,vp));
    o.stage[a]=(sign>0?'正半周':'负半周')+(Math.abs(j)<1e-9?' · 整流截止':sign*j>0?' · 正向整流':' · 反向整流');
   }
  };
  for(let a=0;a<N;a++){
   if(save&&a%stride===0)emit(a/stride,a/N);
   // Trapezoidal companion circuits. Solve the ideal bridge complementarity
   // constraint: clamp to +/-M in conduction, otherwise set next is to zero.
   const di=B*(1-v-rho*i),vp0=(j+di)/D;
   const free=vp0-w+(b/h-h*c/4)*j;
   const j1=F*(free>m?free-m:free< -m?free+m:0);
   const i1=i+di-B*(vp0-j1/D);
   if(!j1&&!j)off++;
   v+=h*(i+i1)/2;w+=h*c*(j+j1)/2;
   q+=(Math.abs(j)+Math.abs(j1))/2;
   pin+=(i+i1)/2;loss+=rho*((i+i1)/2)**2;
   i=i1;j=j1;
  }
  if(save){
   emit(samples,1);
   Object.assign(o.tank,{off:off/N,pin:pin/N*vin*sI,loss:loss/N*vin*sI,M:m});
  }
  return [i+x[0],v+x[1],j+x[2],w+x[3],(m-R*q/N)/Math.max(1,R)];
 }
 const norm=a=>Math.max(...a.map(Math.abs));
 function shoot(start){
  let x=start;
  for(let iter=0;iter<22;iter++){
   const err=residual(x),size=norm(err);
   if(size<2e-9&&x[4]>0)return x;
   const mat=err.map((e,j)=>[0,0,0,0,0,-e]);
   for(let j=0;j<5;j++){
    const z=x.slice(),eps=scales[j]*1e-7;z[j]+=eps;
    residual(z).forEach((v,i)=>mat[i][j]=(v-err[i])/eps);
   }
   for(let j=0;j<5;j++){
    let best=j;
    for(let i=j+1;i<5;i++)if(Math.abs(mat[i][j])>Math.abs(mat[best][j]))best=i;
    [mat[j],mat[best]]=[mat[best],mat[j]];
    const pivot=mat[j][j];if(Math.abs(pivot)<1e-13)return;
    for(let k=j;k<=5;k++)mat[j][k]/=pivot;
    for(let i=0;i<5;i++)if(i!==j){
     const a=mat[i][j];for(let k=j;k<=5;k++)mat[i][k]-=a*mat[j][k];
    }
   }
   let step=1;
   for(;step>1e-6;step/=2){
    const z=x.map((v,j)=>v+step*mat[j][5]);
    if(z[4]>0&&norm(residual(z))<size){x=z;break}
   }
   if(step<=1e-6)return;
  }
 }
 const x=(seed&&shoot(seed))||shoot(initial)||shoot([0,0,0,0,.1])||shoot([0,0,0,0,1]);
 if(!x)return false;
 const len=2*(samples+1)+1;alloc(len);
 o.im=vec(len);o.is=vec(len);o.vcr=vec(len);
 residual(x,true);
 // Store both limits at the final switching edge, as at T/2.
 for(const a of [o.gate,o.stage,o.aux,o.i,o.im,o.is,o.vcr,o.v])a[len-1]=a[0];
 o.time[len-1]=o.t;
 o.out=x[4]*vin*n;o.io=o.out/r;
 const err=Math.abs(o.tank.pin-o.tank.loss-o.out*o.io)/Math.max(1e-9,o.out*o.io);
 o.tank.error=err;
 if(err>.0025&&stride<16){
  const next=stride*Math.min(16/stride,Math.max(2,Math.ceil(err/.002)));
  return rectified(o,p,X,Y,alloc,next,x);
 }
 return err<.01;
}
function gainLLC(f,k,q){
 return f>0?1/Math.hypot(1+(1-1/(f*f))/k,q*(f-1/f)):0;
}
core.gainLLC=gainLLC;
// Basics 07 and interview 29–31. n=0.5, Rac=20 ohms for Q=.5.
core.studyLLC=x=>[200,+(x*1000/T).toFixed(3),100,10,.5,+(5*Math.PI**2/8).toFixed(4),100,50];

function tank(o,id,p,alloc){
 const [vin,fs,cr,l,n,r,res,lm,l2,c2]=p,ra=8*r/(Math.PI*n)**2;
 // Primary-side impedances with a referred secondary branch.
 const X=vec(2),Y=vec(2);
 function ac(f,z){
  const w=T*f/1e6,x=w*l-1000/(w*cr),s=id==='cllc'?w*l2-1000/(w*c2):0;
  const a=ra/(ra*ra+s*s),b=-s/(ra*ra+s*s)-(lm?1/(w*lm):0);
  const pr=a/(a*a+b*b),pi=-b/(a*a+b*b);
  const ar=res/1000+pr,ai=x+pi,den=ar*ar+ai*ai;
  X[0]=ar/den;X[1]=-ai/den;
  const hr=pr*X[0]-pi*X[1],hi=pr*X[1]+pi*X[0];
  z[0]=n*ra*(hr*ra+hi*s)/(ra*ra+s*s);
  z[1]=n*ra*(hi*ra-hr*s)/(ra*ra+s*s);
 }
 sweep(o,1000,3e6,ac);
 ac(fs*1000,Y);
 const fr=1000/T/Math.sqrt(l*cr/1000),zr=Math.sqrt(1000*l/cr);
 o.tank={fr,fn:fs/fr,zr,q:zr/ra,lambda:(lm||0)/l,fha:Math.hypot(...Y)/n};
 o.t=1000/fs;
 if(rectified(o,p,X,Y,alloc)){
  o.note='开关稳态 · '+(Math.abs(fs/fr-1)<.00002?'接近串联谐振':fs<fr?'欠谐振':'过谐振')+' · 串联谐振 '+fr.toFixed(3)+' kHz';
  return;
 }
 o.im=o.is=o.vcr=null;
 o.out=vin*Math.hypot(...Y);o.io=o.out/r;
 o.note='开关解未收敛，仅显示 FHA · 串联谐振 '+(1000/T/Math.sqrt(l*cr/1000)).toFixed(1)+' kHz';
 alloc(513);
 for(let j=0;j<=512;j++){
  const w=T*j/512,a=4*vin/Math.PI*Math.sin(w),b=4*vin/Math.PI*Math.cos(w);
  o.time[j]=j*o.t/512;o.aux[j]=a;o.v[j]=Y[0]*a+Y[1]*b;o.i[j]=X[0]*a+X[1]*b;
  o.gate[j]=+(j<256);o.stage[j]=o.gate[j]?'正半周':'负半周';
 }
}
function inverter(o,id,p,alloc){
 const [vin,N,M,L,c,r,res,f]=p,l=L*1000,rs=res/1000;
 const t=1e6/f,h=t/N,m=M/100,single=id==='single',sv=id==='svpwm';
 const A=new Float64Array([-rs/l,-1/l,1/l,1/c,-1/(r*c),0,0,0,0]);
 const edges=[];
 let total=eye(3);
 for(let k=0;k<N;k++){
  const θ=T*(k+.5)/N,ref=single?[m*Math.sin(θ),-m*Math.sin(θ)]:[0,-T/3,T/3].map(a=>m*Math.sin(θ+a));
  const bias=sv?(Math.max(...ref)+Math.min(...ref))/2:0;
  const start=ref.map(v=>Math.max(0,Math.min(.5,(1-v+bias)/4)));
  const times=[0,...start,...start.map(v=>1-v),1].sort((a,b)=>a-b);
  for(let j=1;j<times.length;j++){
   const q=(times[j]+times[j-1])/2,dt=(times[j]-times[j-1])*h;
   if(dt<1e-9)continue;
   const gate=start.map(a=>+(q>=a&&q<1-a));
   const u=vin*(single?gate[0]-gate[1]:(2*gate[0]-gate[1]-gate[2])/3);
   const count=Math.max(1,Math.ceil(dt/h*10));
   const step=exp(A,dt/count,3);
   edges.push({dt,count,step,u,bits:gate.join(''),drive:gate.reduce((m,v,i)=>m|(v<<i),0)});
   const next=exp(A,dt,3);next[2]*=u;next[5]*=u;total=mul(next,total,3);
  }
 }
 const start=vec(4);resolver(total,2,3)(1,0,start);
 let x=start[0],y=start[1],time=0,sum=0,rms=0,j=0;
 alloc(edges.reduce((n,e)=>n+e.count+1,0));
 for(const {dt,count,step:s,u,bits,drive} of edges){
  for(let k=0;k<=count;k++){
   o.time[j]=time;o.aux[j]=u;o.v[j]=y;o.i[j]=x;o.drive[j]=drive;o.gate[j]=+bits[0];o.stage[j++]='PWM '+bits;
   if(k===count)break;
   const a=s[0]*x+s[1]*y+s[2]*u,b=s[3]*x+s[4]*y+s[5]*u;
   sum+=(b*b+y*y)*dt/(2*count);rms+=(a*a+x*x)*dt/(2*count);
   x=a;y=b;time+=dt/count;
  }
 }
 o.t=t;o.out=Math.sqrt(sum/t);o.io=o.out/r;o.irms=Math.sqrt(rms/t);
 o.note='LC 滤波 · 载波 '+(N*f/1000).toFixed(2)+' kHz';
 lowpass(o,l,c,r,rs);
}
function event(o,id,p,alloc){
 const [vin,b,c,d,e,r,s]=p;
 let end,fn;
 if(id==='sspc'){
  const rs=s/1000,rf=c*r/(c+r),i0=vin/(r+rs),ip=vin/(rf+rs),tau=d/(rf+rs);
  const cross=i0>=b?0:ip<=b?Infinity:20-tau*Math.log((ip-b)/(ip-i0));
  const off=cross+e;
  function before(u){return u<20?i0:ip+(i0-ip)*Math.exp(-(u-20)/tau)}
  end=Number.isFinite(off)?Math.max(20,off)+6*d/rf:20+6*tau;
  fn=u=>{
   const open=u>=off;
   const i=open?before(off)*Math.exp(-(Math.max(0,Math.min(u,20)-off)*r+Math.max(0,u-Math.max(off,20))*rf)/d):before(u);
   return [open?vin:rs*i,i,i*(u<20?r:rf),open?'已关断':u>=cross?'延时保护':u>=20?'故障':'正常'];
  };
  lowpass(o,d,0,r,rs);
 }else if(id==='soft'){
  const rs=r/1000,tr=c*1000,target=vin*e/(rs+e);
  const speed=target/tr,limit=b*e;
  const start=Math.min(tr,Math.max(0,(b-d*speed)*e/speed));
  const detach=vin-rs*b,at=start*speed;
  const stop=limit>target&&start<tr?start-d*e*Math.log(Math.max(1e-15,(limit-detach)/(limit-at))):Infinity;
  const rc=d*rs*e/(rs+e);
  end=Math.max(tr*1.3,(Number.isFinite(stop)?stop+7*rc:start<tr?start+5*d*e:tr));
  fn=u=>{
   const ramp=u<start,sat=!ramp&&u<stop&&start<tr;
   const v=ramp?speed*u:sat?limit+(at-limit)*Math.exp(-(u-start)/(d*e)):start>=tr?target:target+(detach-target)*Math.exp(-(u-stop)/rc);
   return [vin-v,ramp?d*speed+v/e:sat?b:(vin-v)/rs,v,ramp?'斜坡':sat?'限流':'全导通'];
  };
  lowpass(o,0,d,e,rs);
 }else{
  const rs=e/1000,alpha=rs/(2*d),w=Math.sqrt(1000/(c*d)-alpha*alpha),stop=Math.PI/w;
  end=stop*1.5;
  fn=u=>{
   const t=Math.min(u,stop),q=Math.max(vin-b,0)*Math.exp(-alpha*t);
   return [b,q*Math.sin(w*t)/(w*d),vin<=b?vin:b+q*(Math.cos(w*t)+alpha/w*Math.sin(w*t)),u<stop&&vin>b?'回收中':'二极管截止'];
  };
  lowpass(o,d,c/1000,Infinity,rs);
 }
 alloc(1025);
 for(let j=0;j<=1024;j++){
  const u=end*j/1024,[a,i,v,stage]=fn(u);
  o.time[j]=u;o.aux[j]=a;o.i[j]=i;o.v[j]=v;o.stage[j]=stage;o.gate[j]=+(stage!=='已关断'&&stage!=='二极管截止');
 }
 o.t=end;o.out=o.v[1024];o.io=Math.max(...o.i);
 o.note='单次事件 · '+P[id].bode+' 频响';
}
function create(){
 const basic=core.create();
 const storage=Array.from({length:4},()=>vec(8192)),gates=new Uint8Array(8192),drive=new Uint8Array(8192),labels=Array(8192);
 const hz=vec(B+1),db=vec(B+1),deg=vec(B+1);
 return function solve(id,p,control=false){
  const plan=P[id];
  if(!plan.model)return basic(id,p,control);
  const o={type:id,hz,db,deg,B,extra:true,model:plan.model,gate:gates,drive,stage:labels,vin:p[0]};
  function alloc(n){
   if(n>8192)throw Error('采样点超出范围');
   [o.time,o.i,o.v,o.aux]=storage.map(a=>a.subarray(0,n));
  }
  switch(plan.model){
   case 'diode':diode(o,p,alloc);break;
   case 'tank':tank(o,id,p,alloc);break;
   case 'event':event(o,id,p,alloc);break;
   case 'ac':inverter(o,id,p,alloc);break;
   default:switched(o,id,p,plan,alloc);
  }
  o.vmax=Math.max(...o.v);o.vmin=Math.min(...o.v);
  o.imax=Math.max(...o.i);o.imin=Math.min(...o.i);
  if(!Number.isFinite(o.out+o.io+o.imax+o.imin+o.vmax+o.vmin+Math.max(...db)+Math.min(...deg)))throw Error('无法求解，请重置参数');
  return o;
 };
}

core.transition=exp;
core.groups=groups;core.solveAll=create;
})(typeof window==='undefined'?require('./model.js').PowerModel:window.PowerModel);
