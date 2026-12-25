(function(core){
'use strict';
// Fixed-time perturbations on the two sides of each moving edge.
// Time coordinate θ=t/Ts. Currents in A, capacitor voltage magnitude in V.
const tau=2*Math.PI;
const plus=([x,y],[u,v])=>[x+u,y+v],scale=([x,y],a)=>[x*a,y*a];
const mul=([x,y],[u,v])=>[x*u-y*v,x*v+y*u];
const div=([x,y],[u,v])=>[(x*u+y*v)/(u*u+v*v),(y*u-x*v)/(u*u+v*v)];
const ph=a=>[Math.cos(a),Math.sin(a)],arg=a=>Math.atan2(a[1],a[0])*360/tau;
const db=a=>20*Math.log10(Math.max(1e-12,Math.hypot(...a)));
const det=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]);
function sweep(id,p,order,parts,mode,set,steps=240,M=32){
 const g=core.feedback.plant(id,p),c=core.feedback.compensation(parts,order);
 const {L,Co,D,r,R,fs}=g,T=1/fs,vin=p[0],n=id==='fly'?p[7]:1;
 const peak=mode==='peak',avg=mode==='avg',cot=mode==='cot',hys=mode==='hys',v2=mode==='v2',free=cot||hys;
 const {Rs,Vm,Ki,Ma,Ri,delay}=set;
 const h=peak?[Rs,0]:free||v2?[Ri,1]:[0,0], sense=([i,u])=>h[0]*i+h[1]*u;
 // One exact affine flow per segment, iterated on a small integration grid.
 function phase(on,duration){
  const a=on||id==='boost'?1:0,b=(on?id==='buck'?1:0:1/n);
  const F=([i,u])=>[(a*vin-b*u-r*i)*T/L,(b*i-u/R)*T/Co];
  const dt=duration/M;
  function step(state,drive=0){
   let i=state[0],u=state[1],di=i,du=u;
   for(let k=1;k<=12;k++){
    const old=di;
    di=((k===1?a*drive:0)-b*du-r*di)*T*dt/(L*k);
    du=(b*old-du/R)*T*dt/(Co*k);
    i+=di;u+=du;
   }
   return [i,u];
  }
  function run(x,v){for(let j=0;j<M;j++)x=step(x,v);return x}
  return {step,run,F,dt};
 }
 const on=phase(true,D),off=phase(false,1-D),cycle=(x,v)=>off.run(on.run(x,v),v);
 const A=cycle([1,0],0),B=cycle([0,1],0),C=cycle([0,0],vin);
 const delta=(1-A[0])*(1-B[1])-A[1]*B[0];
 const valley=[((1-B[1])*C[0]+B[0]*C[1])/delta,((1-A[0])*C[1]+A[1]*C[0])/delta];
 const top=on.run(valley,vin),lo=off.F(valley),hi=on.F(top);
 const jump=(x,before,after,t)=>plus(x,scale(plus(before,scale(after,-1)),t));
 const ramp=peak||v2?Ma*T*1e6:Vm;
 const slope=sense(hi)+(free?0:ramp),rise=sense(lo);
 const m1=Rs*hi[0]*fs/1e6,m2=-Rs*off.F(top)[0]*fs/1e6;
 const band=sense(top)-sense(valley);
 if(free&&rise>=-1e-9)throw Error('开通前反馈未下降。请增大纹波注入电阻或更换工作点。');
 if(!avg&&!cot&&slope<=1e-9)throw Error('关断比较斜率不足，请增大补偿斜坡或调整纹波注入。');
 if(hys&&band<=0)throw Error('当前阈值顺序无效，请增大纹波注入。');
 const warn=[];
 if(valley[0]<0)warn.push('谷值为负，按强制连续电流计算，二极管整流可能进入断续模式');
 if(peak&&Math.abs((Ma-m2)/(m1+Ma))>=1)warn.push('峰值内环有倍周期风险，尝试加大补偿斜坡');
 const compare=[];
 let x=valley,early=false;
 for(let j=0;j<=M*2;j++){
  if(j)x=(j<=M?on:off).step(x,vin);
  const theta=j<=M?j*D/M:D+(j-M)*(1-D)/M;
  const raw=sense(x);
  compare.push({theta,raw,total:raw+(free?0:ramp*theta)});
  if(!j||j===2*M)continue;
  if(!avg&&!cot&&j<M&&sense(x)+ramp*(j/M-1)*D>=sense(top)&&!hys)early=true;
  if(hys&&j<M&&sense(x)>=sense(top))early=true;
  if(free&&j>M&&sense(x)<=sense(valley))early=true;
 }
 if(early)throw Error('比较器会提前翻转，指定的工作点不可达。请增大斜坡或纹波注入。');
 // Basis responses for i[n], u[n], previous cycle mean current and held command.
 // Composite Boole quadrature, M is a multiple of four per switching segment.
 const weight=j=>2*(j===0||j===M?7:j%2?32:j%4?12:14)/45;
 const traces=[];
 function column(i,u,mean,w){
  const a=[i,u],tr=free?(w-sense(a))/rise:0;
  let state=jump(a,lo,on.F(valley),tr),sum=0;
  const trace=new Float64Array(2*M+2);traces.push(trace);
  function advance(seg,idx){
   trace[idx]=state[1];sum+=state[0]*weight(0)*seg.dt;
   for(let j=1;j<=M;j++){
    const next=seg.step(state);
    state=next;sum+=state[0]*weight(j)*seg.dt;
    trace[idx+j]=state[1];
   }
  }
  advance(on,0);
  const tf=cot?tr:avg?Ki*(w-Rs*mean)/Vm:(w-sense(state))/slope;
  state=jump(state,hi,off.F(top),tf);
  advance(off,M+1);
  return [state[0],state[1],avg?sum:0];
 }
 const a=column(1,0,0,0),b=column(0,1,0,0),l=column(0,0,1,0),d=column(0,0,0,1);
 // Characteristic polynomial and adjugate of zI−Φ.
 const t=a[0]+b[1]+l[2],s=a[0]*b[1]-a[1]*b[0]+a[0]*l[2]-a[2]*l[0]+b[1]*l[2]-b[2]*l[1],v=det(a,b,l);
 const apply=x=>a.map((q,j)=>q*x[0]+b[j]*x[1]+l[j]*x[2]);
 const ad=apply(d),dd=apply(ad);
 if(!free&&!(Math.abs(v)<1&&1-t+s-v>0&&1+t+s+v>0&&Math.abs(s-t*v)<1-v*v))
  warn.push('内环存在单位圆上或圆外的极点，仅显示形式频响');
 const rows=[],angles={};
 function angle(name,y){
  let f=arg(y),last=angles[name]??0;
  while(f-last>180)f-=360;
  while(f-last< -180)f+=360;
  return angles[name]=f;
 }
 // Integrate separately on each side of the moving edge, keeping both limits.
 const grid=Array.from({length:2*M+2},(_,j)=>{
  const k=j%(M+1),seg=j>M?off:on;
  const theta=(j>M?D:0)+k*seg.dt;
  return [theta,seg.dt*weight(k),Math.cos(tau*theta),Math.sin(tau*theta)];
 });
 for(let j=0;j<=steps;j++){
  const f=10*(.49*fs/10)**(j/steps),w=tau*f/fs,z=ph(w),z2=ph(2*w);
  const den=plus(plus(ph(3*w),scale(z2,-t)),plus(scale(z,s),[-v,0]));
  const X=d.map((u,k)=>div(plus(plus(scale(z2,u),scale(z,ad[k]-t*u)),[dd[k]-t*ad[k]+s*u,0]),den));
  let rr=0,ri=0,lr=0,li=0,ur=0,ui=0;
  for(let k=0;k<grid.length;k++){
   const [theta,weight,cs,sn]=grid[k];
   let re=traces[3][k],im=0;
   for(let m=0;m<3;m++){re+=traces[m][k]*X[m][0];im+=traces[m][k]*X[m][1]}
   const ca=Math.cos(w*theta),sa=Math.sin(w*theta);
   const real=weight*(re*ca+im*sa),imag=weight*(im*ca-re*sa);
   rr+=real;ri+=imag;lr+=real*cs-imag*sn;li+=imag*cs+real*sn;ur+=real*cs+imag*sn;ui+=imag*cs-real*sn;
  }
  const G=[rr,ri],omega=2*fs*Math.tan(w/2);
  let gc=[0,-c.K/omega];
  c.z.forEach((zero,i)=>{gc=mul(gc,div([1,omega/zero],[1,omega/c.p[i]]))});
  const drive=mul(gc,ph(-delay*w)),loop=mul(X[1],drive);
  const gain=div(drive,plus([1,0],loop)),H=mul(gain,G);
  const hold=scale(ph(-(delay+.5)*w),2*Math.sin(w/2)/w);
  const row={f,plant:db(G),servo:db(H),loop:db(loop),hold:db(hold),low:db([lr,li]),high:db([ur,ui]),gain:db(gain),
   plantPhase:angle('plant',G),servoPhase:angle('servo',H),loopPhase:angle('loop',loop),holdPhase:angle('hold',hold)};
  if(!Object.values(row).every(Number.isFinite))throw Error('此工作点频响奇异，请调整参数。');
  rows.push(row);
 }
 return {rows,compare,fs,m1,m2,band,threshold:sense(valley),valley,top,warn,D,ramp,delay};
}
core.sweep=sweep;
})(typeof window==='undefined'?require('./model.js').PowerModel:window.PowerModel);
