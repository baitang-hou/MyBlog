(function(core){
'use strict';

const tau=2*Math.PI;
const mul=(a,b)=>{
 const z=Array(a.length+b.length-1).fill(0);
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)z[i+j]+=a[i]*b[j];
 return z;
};
// Ascending powers of s. The controlled variable U is the magnitude of Vo.
function plant(id,p){
 const [vin,fs,d,l,c,R,rs,n]=p,D=d/100,L=l*1e-6,Co=c*1e-6,r=rs/1000;
 const b=id==='buck'?0:id==='fly'?1/n:1,q=id==='buck'?1:b*(1-D);
 const a=id==='boost'?1:D,ad=id==='boost'?0:1;
 const I=a*vin/(r+q*q*R),U=R*q*I,E=ad*vin+b*U;
 const N=[q*E-b*I*r],P=[q*q+r/R,L/R+r*Co,L*Co];
 if(b)N.push(-b*I*L);
 const f0=Math.sqrt(P[0]/P[2])/tau,Q=Math.sqrt(P[2]*P[0])/P[1];
 return {D,L,Co,R,r,b,q,I,U,E,N,P,f0,Q,fs:fs*1e3,sign:id==='inv'?-1:1};
}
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
function response(N,P,f){
 const [a,b]=at(N,f*tau),[c,d]=at(P,f*tau);
 const db=20*Math.log10(Math.max(1e-30,Math.hypot(a,b)/Math.hypot(c,d)));
 return [db,Math.atan2(b*c-a*d,a*c+b*d)*360/tau];
}
const limit=(x,l,h)=>Math.min(h,Math.max(l,x));
function preset(id,params,order){
 const {P,N,Q,f0,fs}=plant(id,params);
 const fz=N.length>1?Math.abs(N[0]/N[1])/tau:Infinity;
 const fast=order===3;
 const fc=fast?Math.min(2.1*f0,fs/11,fz/3.25):Math.min(f0*.09,f0/(6*Q),fs/60,fz/20);
 const z1=f0*(fast ? .32 : .22),p1=f0*(fast ? 12 : .34);
 const z2=f0*.58,p2=f0*17;
 const K=tau*fc*10**(-response(N,P,fc)[0]/20)*Math.hypot(1,fc/p1)/Math.hypot(1,fc/z1)*
  (fast?Math.hypot(1,fc/p2)/Math.hypot(1,fc/z2):1);
 const r1=100,c=1e6/(r1*K),c2=c*z1/p1,c1=c-c2,r2=1e6/(tau*z1*c1);
 const r3=r1/(p2/z2-1),c3=1e6/(tau*p2*r3);
 return [r1,r2,c1,c2,r3,c3,2].map((x,i)=>+limit(x,...ranges[i].slice(2,4)).toPrecision(5));
}
const ranges=[['R1','kΩ',.1,1000],['R2','kΩ',.01,5000],['C1','nF',.01,100000],['C2','nF',.001,10000],['R3','kΩ',.01,1000],['C3','nF',.001,10000],['参考阶跃','%',-5,5]];
// Simultaneous complex root iteration for the fourth/fifth order characteristic.
// Start each group at the radius estimated from successive dominant monomials.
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
function marks(rr,pole,src){
 const marks=[];
 for(const [re,im] of rr){
  if(im<0)continue;
  const f=Math.hypot(re,im)/tau;
  marks.push({f,re,im,pole,src,pair:!!im,rhp:re>0});
 }
 return marks;
}

// State vector [Δi, ΔU, integrator, lead-filter states…, ΔVref].
// Each lead (1+s/z)/(1+s/p) uses a low-pass state driven by the previous stage.
function transient(g,c,step,poles,arrays,span){
 const {U,I,L,Co,r,R,b,q,E,sign,D}=g;
 const n=c.z.length+4,last=n-1,A=new Float64Array(n*n),d=new Float64Array(n);
 A[2*n+1]=-c.K;A[2*n+last]=c.K;d[2]=1;
 for(let j=0;j<c.z.length;j++){
  const idx=3+j,ratio=c.p[j]/c.z[j];
  for(let k=0;k<n;k++){A[idx*n+k]=c.p[j]*d[k];d[k]*=ratio}
  A[idx*n+idx]-=c.p[j];d[idx]+=1-ratio;
 }
 for(let j=0;j<n;j++){A[j]=E*d[j]/L;A[n+j]=-b*I*d[j]/Co}
 A[0]-=r/L;A[1]-=q/L;A[n]+=q/Co;A[n+1]-=1/(R*Co);
 const alpha=Math.max(...poles.map(z=>z[0]));
 const stable=alpha<0;
 const window=span?span/1000:limit(7/Math.max(.01,Math.abs(alpha)),.0001,.35);
 const size=arrays[0].length,pre=100,h=window/(size-1-pre);
 const F=core.transition(A,h,n);
 let x=new Float64Array(n),next=x.slice(),end=size,limited=false;
 const [time,i,v,aux]=arrays;
 for(let j=0;j<size;j++){
  if(j===pre)x[last]=U*step/100;
  let duty=D;
  for(let k=0;k<n;k++)duty+=d[k]*x[k];
  if(!(duty>=0&&duty<=1&&Math.abs(x[1])<U*2&&Number.isFinite(x[0]))){
   limited=true;end=j;break;
  }
  time[j]=j*h*1e6;i[j]=I+x[0];v[j]=sign*(U+x[1]);aux[j]=duty*100;
  for(let k=0;k<n;k++){
   let value=0;
   for(let m=0;m<n;m++)value+=F[n*k+m]*x[m];
   next[k]=value;
  }
  const tmp=x;x=next;next=tmp;
 }
 return {stable,limited,alpha,stepAt:time[pre],t:time[end-1],time:time.subarray(0,end),i:i.subarray(0,end),v:v.subarray(0,end),aux:aux.subarray(0,end)};
}
function create(){
 const B=900,hz=new Float64Array(B+1),db=hz.slice(),deg=hz.slice();
 const arrays=Array.from({length:4},()=>new Float64Array(2001));
 return (id,p,order,parts,view='loop',span=0)=>{
  const g=plant(id,p),c=compensation(parts,order);
  const N=mul(g.N,c.N),P=mul(g.P,c.P);
  const den=P.map((a,i)=>a+(N[i]||0));
  const poles=roots(den);
  const wave=transient(g,c,parts[6],poles,arrays,span);
  const stage=marks(roots(g.N),false,'功率级'),ctrl=marks(roots(c.N),false,'补偿器');
  const ps=marks(roots(g.P),true,'功率级'),pc=marks(roots(c.P),true,'补偿器');
  const select={
   loop:[N,P,[...stage,...ctrl,...ps,...pc]],
   servo:[N,den,[...stage,...ctrl,...marks(poles,true,'闭环')]],
   plant:[g.N,g.P,[...stage,...ps]],
   comp:[c.N,c.P,[...ctrl,...pc]]
  };
  const [num,div,points]=select[view];
  points.sort((a,b)=>a.f-b.f);
  const fmin=1,fmax=Math.max(1e5,10**Math.ceil(Math.log10(g.fs)));
  let last=0,phase=0,fc=0,pm=0,crossings=0;
  const unwrap=(a,ref)=>a-360*Math.round((a-ref)/360);
  for(let j=0;j<=B;j++){
   const f=hz[j]=fmin*(fmax/fmin)**(j/B);
   const [gain,angle]=response(N,P,f);
   const ph=unwrap(angle,phase);
   if(j&&last*gain<=0&&last!==gain){
    if(gain<=0&&last>0&&!fc){
     const t=last/(last-gain);fc=hz[j-1]*(f/hz[j-1])**t;pm=180+phase+(ph-phase)*t;
    }
    if(gain!==0)crossings++;
   }
   phase=ph;last=gain;
   const [val,a]=view==='loop'?[gain,ph]:response(num,div,f);
   db[j]=val;deg[j]=unwrap(a,j?deg[j-1]:view==='comp'||view==='loop'?-90:0);
  }
  for(const m of points){
   if(m.f>0){
    m.index=limit(Math.round(Math.log(m.f/fmin)/Math.log(fmax/fmin)*B),0,B);
    const [mag,ang]=response(num,div,m.f);m.mag=mag;m.phase=unwrap(ang,deg[m.index]);
   }
  }
  const {i,v}=wave;
  const idealRipple=(p[0]-g.r*g.I-(id==='buck'?g.U:0))*g.D/(g.L*g.fs);
  const warning=[!wave.stable?'闭环不稳定':null,wave.limited?'超出线性范围，波形已截断':null,
   g.I<Math.abs(idealRipple)/2?'电感电流可能反向':null,g.N[0]<=0?'静态增益非正':null,
   crossings>1?'多次穿越，显示首个下降交越':null,fc>g.fs/10?'交越频率偏高':null].filter(Boolean).join(' · ');
  return {...wave,hz,db,deg,B,fmin,fmax,points,g,c,poles,fc,pm,crossings,warning,view,order,closed:true,extra:true,
   out:g.sign*g.U,io:g.sign*g.U/g.R,imin:Math.min(...i),imax:Math.max(...i),vmin:Math.min(...v),vmax:Math.max(...v)};
 };
}
core.feedback={create,preset,ranges,plant,compensation};
})(typeof window==='undefined'?require('./model.js').PowerModel:window.PowerModel);
