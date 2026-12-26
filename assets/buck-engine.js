(()=>{
'use strict';
const Buck=(()=>{
const tau=2*Math.PI;
const mul=(a,b)=>{
 const z=Array(a.length+b.length-1).fill(0);
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)z[i+j]+=a[i]*b[j];
 return z;
};
function compensation([r1,r2,c1,c2,r3,c3],order){
 const R1=r1*1e3,R2=r2*1e3,C1=c1*1e-9,C2=c2*1e-9;
 const z=[1/(R2*C1)],p=[(C1+C2)/(R2*C1*C2)];
 if(order===3){z.push(1e6/((r1+r3)*c3));p.push(1e6/(r3*c3))}
 const K=1/(R1*(C1+C2));
 const poly=(arr,v)=>arr.reduce((a,w)=>mul(a,[1,1/w]),v);
 return {z,p,K,N:poly(z,[K]),P:poly(p,[0,1])};
}
function at(a,w){
 let re=0,im=0;
 for(let j=a.length-1;j>=0;j--){const t=re;re=a[j]-im*w;im=t*w}
 return [re,im];
}
function roots(poly){
 const c=poly.slice(),out=[];
 while(c[0]===0&&c.length>1){out.push([0,0]);c.shift()}
 const n=c.length-1;
 if(!n)return out;
 if(n===1)return out.concat([[-c[0]/c[1],0]]);
 if(n===2){
  const d=c[1]**2-4*c[0]*c[2],u=-c[1]/(2*c[2]),v=Math.sqrt(Math.abs(d))/(2*c[2]);
  return out.concat(d>=0?[[u-v,0],[u+v,0]]:[[u,v],[u,-v]]);
 }
 const z=[];
 for(let j=0;j<n;){
  let k=j+1,rad=Infinity;
  for(let l=j+1;l<=n;l++){
   const r=Math.abs(c[j]/c[l])**(1/(l-j));if(r<rad){rad=r;k=l}
  }
  for(let i=j;i<k;i++){
   const a=tau*(i-j+.39)/(k-j);
   z.push([rad*Math.cos(a),rad*Math.sin(a)]);
  }
  j=k;
 }
 for(let iter=0;iter<100;iter++){
  let done=true;
  for(const v of z){
   const [x,y]=v;
   let a=c[n],b=0,u=0,w=0;
   for(let i=n-1;i>=0;i--){
    const t=a,h=u;u=h*x-w*y+a;w=w*x+h*y+b;a=t*x-b*y+c[i];b=b*x+t*y;
   }
   let sr=0,si=0;
   for(const other of z)if(other!==v){
    const dx=x-other[0],dy=y-other[1],r=dx*dx+dy*dy;
    if(r){sr+=dx/r;si-=dy/r}
   }
   u-=a*sr-b*si;w-=a*si+b*sr;
   const den=u*u+w*w;if(!den)continue;
   const dx=(a*u+b*w)/den,dy=(b*u-a*w)/den;
   v[0]-=dx;v[1]-=dy;
   if(Math.hypot(dx,dy)>1e-11*Math.max(Math.hypot(x,y),1e-15))done=false;
  }
  if(done)break;
 }
 for(const v of z){
  const [x,y]=v,m=Math.hypot(x,y);
  let a=c[n],b=0,scale=Math.abs(a);
  for(let j=n-1;j>=0;j--){const h=a;a=h*x-b*y+c[j];b=h*y+b*x;scale=scale*m+Math.abs(c[j])}
  if(!(Math.hypot(a,b)<=1e-7*scale))throw Error('极点求解未收敛');
  if(Math.abs(y)<m*1e-7)v[1]=0;
 }
 return out.concat(z);
}

const PI=Math.PI,deg=180/PI,abs=z=>Math.hypot(...z),plus=([a,b],[c,d])=>[a+c,b+d],sub=([a,b],[c,d])=>[a-c,b-d],times=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],div=([a,b],[c,d])=>[(a*c+b*d)/(c*c+d*d),(b*c-a*d)/(c*c+d*d)],exp=(t,r=1)=>[r*Math.cos(t),r*Math.sin(t)],db=x=>20*Math.log10(Math.max(x,1e-14)),scale=(a,k)=>a.map(x=>x*k),add=(a,b)=>Array.from({length:Math.max(a.length,b.length)},(_,i)=>(a[i]||0)+(b[i]||0)),freq=(a,b,f)=>div(at(a,tau*f),at(b,tau*f)),one=[1,0],log=(a,b,n)=>Array.from({length:n+1},(_,i)=>a*(b/a)**(i/n)),asc=(a,b)=>a-b;
const standards=[10,11,12,13,15,16,18,20,22,24,27,30,33,36,39,43,47,51,56,62,68,75,82,91,100];
const snap=x=>{const u=10**(Math.floor(Math.log10(x))-1);return standards.map(y=>u*y).reduce((a,b)=>Math.abs(a-x)<Math.abs(b-x)?a:b)};
const def={vin:12,R:5,L:47,C:100,esr:0,r1:100,type:2,rise:10,di:.1,tol:50,band:5,fc:4500,pm:55,round:0,d:70,ramp:0,probe:30,delay:1};
function model(x){
 const {vin,R,type}=x,L=x.L*1e-6,C=x.C*1e-6,e=x.esr*.001,r=.04,D=5*(1+r/R)/vin;
 const F=[1,C*e],B=[r,L],P=add(F,mul(B,[1/R,C*(1+e/R)])),f0=Math.sqrt(P[0]/P[2])/tau;
 const gp=f=>freq(scale(F,vin),P,f),angle=f=>Math.atan(C*e*tau*f)-Math.atan2(P[1]*tau*f,P[0]-P[2]*(tau*f)**2);
 return {vin,R,L,C,e,D,F,B,P,f0,gp,angle,type};
}
function design(x,m){
 const {fc,pm,type}=x,n=type-1,w=tau*fc,g=abs(m.gp(fc)),phase=deg*m.angle(fc),boost=pm-90-phase,each=boost/n;
 const info={g,phase,boost,each,fc,pm};
 if(each<=0||each>=90)return {...info,fail:'对称超前网络不可实现。每级提升必须在 0° 与 90° 之间。'};
 const k=Math.tan(PI/4+each/deg/2),K=w/g/k**n,z=w/k,p=w*k,S=1/1e4/K,C2=S/k**2,C1=S-C2,R3=1e4/(k**2-1);
 const ideal=[10,1e-3/(z*C1),C1*1e9,C2*1e9,R3/1000,1e9/(p*R3)].slice(0,type*2);
 return {...info,k,K,z,p,ideal,rc:x.round?ideal.map(snap):ideal.slice()};
}
// Isolate every positive root on monotone intervals, including tangent crossings.
function isolate(a){
 while(a.length>1&&!a.at(-1))a.pop();
 if(a.length<=1)return [];
 if(a.length===2)return -a[0]/a[1]>0?[-a[0]/a[1]]:[];
 const n=a.length-1,hi=2*Math.max(...a.slice(0,n).map((v,i)=>Math.abs(v/a[n])**(1/(n-i))));
 const cut=[0,...isolate(a.slice(1).map((v,i)=>v*(i+1))).filter(x=>x<hi),hi],out=[];
 function val(x){let y=0,h=0;for(let i=n;i>=0;i--){y=y*x+a[i];h=h*x+Math.abs(a[i])}return Math.abs(y)<=1e-12*h?0:y}
 for(let i=1;i<cut.length;i++){
  let l=cut[i-1],r=cut[i],v=val(l),u=val(r);
  if(!u)out.push(r);
  if(Math.sign(v)*Math.sign(u)<0){
   for(let j=0;j<105;j++){let c=(l+r)/2,t=val(c);if(!t){l=r=c;break}if(Math.sign(t)===Math.sign(v))l=c;else r=c}
   out.push((l+r)/2)
  }
 }
 return out;
}
function mag2(a){return mul(a,a.map((v,i)=>i%2?-v:v)).filter((_,i)=>!(i%2)).map((v,i)=>i%2?-v:v)}
const crossings=(a,b,k=1)=>isolate(add(mag2(a),scale(mag2(b),-k*k))).map(v=>Math.sqrt(v)/tau);
function loop(x){
 const m=model(x),{vin,F,B,P,D,f0,type}=m;
 let ds=x.synth?(x.lock||design(x,m)):null;
 if(ds?.fail)return {...m,ds,fail:ds.fail};
 const rc=ds?ds.rc:type===2?[x.r1,3.4848,89.068,163.29]:[100,7.9794,26.742,.73266,3.5323,1.1371];
 const gc=compensation(rc,type),N=scale(mul(F,gc.N),vin),Q=mul(P,gc.P),H=add(N,Q),U=mul(F,gc.P),Z=mul(B,U),line=scale(U,D);
 const poles=roots(H),sigma=Math.max(...poles.map(v=>v[0])),stable=sigma< -1e-5;
 const tf=f=>freq(N,Q,f),phase=f=>deg*(m.angle(f)+gc.z.reduce((s,z,i)=>s+Math.atan(tau*f/z)-Math.atan(tau*f/gc.p[i]),-PI/2));
 const fc=crossings(N,Q).map(f=>{
  const a=abs(tf(f*.99999)),b=abs(tf(f*1.00001));
  return {f,dir:(a-1)*(b-1)>=0?'切':a>b?'↓':'↑',pm:180+phase(f)}
 });
 const neg=mul(N,Q.map((v,i)=>i%2?-v:v)).filter((_,i)=>i%2).map((v,i)=>i%2?-v:v);
 const gm=Math.min(...isolate(neg).map(t=>tf(Math.sqrt(t)/tau)).filter(z=>z[0]<0).map(z=>-db(abs(z))));
 const band=stable?crossings(N,H,Math.SQRT1_2)[0]:null;
 const grid=[...log(1,1e6,510),...Array.from({length:181},(_,i)=>f0*(.7+i/300)),...fc.map(v=>v.f)];
 for(let [a,b] of poles)if(b>0)for(let j=-30;j<=30;j++){let t=(b+j*Math.abs(a)/6)/tau;if(t>1&&t<1e6)grid.push(t)}
 const rows=grid.sort(asc).map(f=>{
  const t=tf(f),d=abs(plus(one,t));return [f,db(abs(t)),phase(f),...t,d,db(abs(t)/d),abs(freq(Z,H,f)),abs(freq(mul(B,F),P,f)),db(abs(freq(line,H,f)))]
 });
 const min=Math.min(...rows.map(r=>r[5])),peak=stable?Math.max(...rows.map(r=>r[6])):null;
 const marks=[...gc.z.map(z=>[z/tau,'○']),...gc.p.map(p=>[p/tau,'×']),[f0,'×²']];
 if(m.e)marks.push([1/(tau*m.e*m.C),'○']);
 return {...m,rc,gc,N,Q,H,Z,line,poles,sigma,stable,fc,gm,rows,min,peak,band,ds,marks,tf,phase};
}
function transient(m,x,kind){
 const rise=x.rise*1e-6,ampl=[.1,.05*m.vin,-x.di,x.di][kind],num=[m.N,m.line,m.Z,m.Z][kind],den=m.H;
 const coeff=den.slice(1).map((v,i)=>v*(i+1)),poly=(a,p)=>a.reduceRight((s,v)=>plus(times(s,p),[v,0]),[0,0]);
 const residues=m.poles.map(p=>div(poly(num,p),times(p,poly(coeff,p))));
 const dc=num[0]/den[0]*1000*ampl;
 function sample(t){
  let y=num[0]/den[0]*(rise?Math.min(1,t/rise):1);
  for(let i=0;i<m.poles.length;i++){
   const p=m.poles[i],e=u=>exp(p[1]*u,Math.exp(p[0]*u));
   const a=rise?div(sub(e(t),e(Math.max(0,t-rise))),scale(p,rise)):e(t);
   y+=times(residues[i],a)[0];
  }
  return [1000*t,1000*y*ampl,dc+x.band,dc-x.band];
 }
 const end=x.end?x.end/1000:Math.min(.012,3/Math.max(1,m.sigma));
 const ts=new Set([0,rise,end,...Array.from({length:1001},(_,i)=>i*end/1000),...log(1e-8,Math.min(.0006,end),250),...Array.from({length:81},(_,i)=>rise*i/80)]);
 const rows=[...ts].filter(t=>t<=end).sort(asc).map(sample),vals=rows.map(v=>v[1]),last=vals.findLastIndex(y=>Math.abs(y-dc)>x.band);
 return {rows,dc,low:Math.min(...vals),high:Math.max(...vals),recovery:m.stable&&last<rows.length-1?rows[last+1][0]:null};
}

// Ideal peak current mode. Exact LC propagation on each subinterval, us and mV.
function pcm(x){
 const D=x.d/100,T=10,V=12*D,L=x.L,C=x.C,R=5,Rs=100,m1=Rs*(12-V)/L,m2=Rs*V/L,ma=x.ramp,alpha=1/(2*R*C),w=Math.sqrt(1/(L*C)-alpha*alpha);
 function move([i,v],g,t){
  const a=i-g/R,b=v-g,h=Math.cos(w*t),k=Math.sin(w*t)/w,r=Math.exp(-alpha*t);
  return [g/R+r*(h*a+k*(alpha*a-b/L)),g+r*(h*b+k*(a/C-alpha*b))];
 }
 const cycle=q=>move(move(q,12,D*T),0,(1-D)*T);
 const c=cycle([0,0]),a=sub([1,0],sub(cycle([1,0]),c)),b=sub([0,1],sub(cycle([0,1]),c)),det=a[0]*b[1]-a[1]*b[0];
 let state=[(c[0]*b[1]-c[1]*b[0])/det,(a[0]*c[1]-a[1]*c[0])/det];
 const th=move(state,12,D*T)[0]*Rs+ma*D*T,th0=Rs*V/R+m1*D*T/2+ma*D*T;
 const initial=state[0];let err=2,rows=[],wave=[],clip=0;state[0]+=err/Rs;
 for(let j=1;j<=32;j++){
  const ton=Math.max(0,Math.min(T,D*T-err/(m1+ma)));
  let lo=0,hi=T;
  for(let k=0;k<36;k++){let t=(hi+lo)/2;if(move(state,12,t)[0]*Rs+ma*t<th)lo=t;else hi=t}
  if(lo===0||hi===T||!ton||ton===T)clip++;
  const top=move(state,12,hi);
  rows.push([j,th0-ma*D*T+err+m1*(ton-D*T),top[0]*Rs,err,(state[0]-initial)*Rs,hi*10]);
  if(j>=29)for(const t of [...Array.from({length:61},(_,k)=>k*T/60),hi].sort(asc)){
   const i=t<=hi?move(state,12,t)[0]:move(top,0,t-hi)[0];
   wave.push([(j-1)*T+t,i*Rs,t*ma,i*Rs+t*ma,th]);
  }
  state=move(top,0,T-hi);err+=(m1+m2)*(ton-D*T);
 }
 return {rows,wave,m1,m2,lambda:(ma-m2)/(ma+m1),boundary:(m2-m1)/2,delta:Math.abs(rows[31][2]-rows[30][2]),gain:1/(T*(ma+m1)),clip};
}
// Trailing-edge PWM. Signed frequencies are retained until summation.
function spectrum(x){
 const fs=1e5,m=loop({...x,type:3,synth:false}),{tf,D,gp}=m;
 const harmonics=Array.from({length:80},(_,i)=>tf((i+1)*fs)[0]*2);
 function point(r){
  const f=r*fs,t=tf(f),p=gp(f),avg=div(p,plus(one,t)),sinc=Math.sin(PI*r)/(PI*r);
  let a=plus(one,t),g0=times(p,exp(-tau*r*D)),s=g0,analog=[],digital;
  for(let k=1;k<=80;k++){
   a=plus(a,sub(plus(tf(f+k*fs),tf(f-k*fs)),[harmonics[k-1],0]));
   for(const j of [r-k,r+k])s=plus(s,times(gp(j*fs),exp(-tau*j*D)));
   if([20,40,80].includes(k))analog.push(div(p,a));
  }
  const cz=times(freq(m.gc.N,m.gc.P,fs*Math.tan(PI*r)/PI),exp(-tau*r*x.delay));
  digital=div(g0,plus(one,times(s,cz)));
  const gain=z=>db(abs(z)),ang=z=>Math.atan2(z[1],z[0])*deg,err=(a,b)=>100*abs(sub(a,b))/abs(b);
  const gap=err(analog[1],analog[2]),d=analog[2];
  return [r,gain(avg),gain(d),gain(digital),gain(gp(f-fs))-gain(p),gain(gp(f+fs))-gain(p),db(Math.abs(sinc)),ang(avg),ang(d),ang(digital),gain(analog[0]),gain(analog[1]),gap,r<=.1&&gap<.1?err(avg,d):null,-180*r-360*x.delay*r,err(analog[0],d)];
 }
 const near=Array.from({length:5},(_,i)=>log(.0001,.15,44).flatMap(v=>[i+1-v,i+1+v]));
 const grid=[...log(.0001,5,460),...near,x.probe/100].filter(r=>r<5&&Math.abs(r-Math.round(r))>1e-6);
 const rows=grid.sort(asc).map(point);
 return {rows,probe:point(x.probe/100)};
}
return {def,loop,transient,pcm,spectrum,design,model,db,crossings};

})();
if(typeof module!=='undefined')module.exports=Buck;else window.Buck=Buck;
})();
