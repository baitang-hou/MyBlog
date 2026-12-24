/* Piecewise linear periodic orbit, µs / µH / µF / A / V / Ω.
   Map exp(M t) advances [iL (or vFly), |vo|, Vin, integral(x0), integral(x1)].
   The signed state of inverting outputs is -x1. */
(function(global){
'use strict';
const plans={
 buck:{name:'Buck 降压',sets:[['12 V 降至 5 V',12,100,42,47,100,5,40],['24 V 降至 12 V',24,150,50,68,220,6,35],['轻载 · 同步整流',12,100,42,33,47,30,45]]},
 boost:{name:'Boost 升压',sets:[['12 V 升至 24 V',12,100,50,68,100,24,40],['5 V 升至 12 V',5,200,59,22,47,12,50],['高负载',12,150,50,47,220,8,55]]},
 inv:{name:'反相 Buck-Boost',sets:[['12 V 转 −12 V',12,100,50,68,100,12,40],['12 V 转 −5 V',12,200,30,47,100,6,35],['9 V 转 −18 V',9,150,67,47,150,20,65]]},
 sc:{name:'开关电容 2:1',sets:[['12 V 转 6 V',12,200,50,10,47,6,80],['5 V 转 2.5 V',5,500,50,22,100,5,50],['低频 · 电荷转移',12,60,50,4.7,47,8,120]]}
};
function multiply(a,b,out){
 for(let i=0;i<25;i+=5)for(let j=0;j<5;j++){
  out[i+j]=a[i]*b[j]+a[i+1]*b[5+j]+a[i+2]*b[10+j]+a[i+3]*b[15+j]+a[i+4]*b[20+j];
 }
 return out;
}
const matrix=()=>new Float64Array(25);
function phase(a,b,c,d,e,f,t){
 const m=matrix(),sum=matrix();
 m[0]=a;m[1]=b;m[2]=c;m[5]=d;m[6]=e;m[7]=f;m[15]=m[21]=1;
 const norm=Math.max(1,Math.abs(a)+Math.abs(b)+Math.abs(c),Math.abs(d)+Math.abs(e)+Math.abs(f));
 const n=Math.max(0,Math.ceil(Math.log2(4*t*norm)));
 for(let i=0;i<25;i++)m[i]*=t/2**n;
 for(let i=0;i<25;i+=6)sum[i]=1;
 let term=sum.slice(),temp=matrix();
 for(let j=1;j<=13;j++){
  multiply(term,m,temp);
  for(let i=0;i<25;i++)sum[i]+=(temp[i]/=j);
  const swap=term;term=temp;temp=swap;
 }
 let result=sum;
 for(let i=0;i<n;i++){
  multiply(result,result,temp);const swap=result;result=temp;temp=swap;
 }
 // Preserve the two integrals exactly as accumulators across phase boundaries.
 return result;
}
function field(type,on,p,t){
 const [vin,fs,d,l,c,r,res]=p,rs=res/1000;
 if(type==='sc'){
  const g=1/rs,sgn=on?-1:1;
  return phase(-g/l,sgn*g/l,on?g/l:0,sgn*g/c,-(g+1/r)/c,on?g/c:0,t);
 }
 const a=(on||type==='boost')?1:0,b=(!on||type==='buck')?1:0;
 return phase(-rs/l,-b/l,a/l,b/c,-1/(r*c),0,t);
}
const row=(m,i,x,y,u)=>m[i]*x+m[i+1]*y+m[i+2]*u;
const N=256,B=600;
function create(){
 const time=new Float64Array(N*2+2),i=new Float64Array(time.length),v=new Float64Array(time.length),aux=new Float64Array(time.length);
 const hz=new Float64Array(B+1),db=new Float64Array(B+1),deg=new Float64Array(B+1);
 function solve(type,p,control=false){
  const [vin,fs,duty,l,c,r,res]=p,t=1000/fs,d=duty/100,sign=type==='inv'?-1:1,sc=type==='sc';
  function cycle(fraction){
   return multiply(field(type,false,p,t*(1-fraction)),field(type,true,p,t*fraction),matrix());
  }
  const m=cycle(d);
  const det=(1-m[0])*(1-m[6])-m[1]*m[5];
  const x=vin*((1-m[6])*m[2]+m[1]*m[7])/det;
  const y=vin*((1-m[0])*m[7]+m[5]*m[2])/det;
  const out=sign*row(m,20,x,y,vin)/t, av=row(m,15,x,y,vin)/t;
  let a=x,b=y,imin=Infinity,imax=-Infinity,vmin=Infinity,vmax=-Infinity;
  for(let k=0;k<2;k++){
   const on=k===0,duration=t*(on?d:1-d);
   // Concentrate half of the samples near fast charge-sharing edges.
   const split=sc?Math.min(duration/2,6*(res/1000)*l*c/(l+c)):duration/2;
   let dt=split/(N/2),step=field(type,on,p,dt);
   for(let j=0;j<=N;j++){
    if(j===N/2 && split<duration/2){
     dt=(duration-split)/(N/2);step=field(type,on,p,dt);
    }
    const h=k*(N+1)+j;
    time[h]=(on?0:d*t)+(j<N/2?j*dt:split+(j-N/2)*dt);
    v[h]=sign*b;
    i[h]=sc?(on?vin-a-b:b-a)*1000/res:a;
    aux[h]=sc?a:type==='buck'?(on?vin:0):type==='boost'?(on?0:b):(on?vin:-b);
    imin=Math.min(imin,i[h]);imax=Math.max(imax,i[h]);vmin=Math.min(vmin,v[h]);vmax=Math.max(vmax,v[h]);
    if(j!==N){const next=row(step,0,a,b,vin);b=row(step,5,a,b,vin);a=next}
   }
  }
  // y[k] is the average within cycle k. Linearize x[k+1] and y[k] at the same orbit.
  let u=m[2],w=m[7],feed=m[22]/t;
  if(control&&!sc){
   const h=1e-5,up=cycle(d+h),down=cycle(d-h);
   const diff=index=>(row(up,index,x,y,vin)-row(down,index,x,y,vin))/(2*h);
   u=diff(0);w=diff(5);feed=diff(20)/t;
  }
  const c0=m[20]/t,c1=m[21]/t;
  const trace=m[0]+m[6],product=m[0]*m[6]-m[1]*m[5];
  const n1=c0*u+c1*w,n0=c0*(m[1]*w-m[6]*u)+c1*(m[5]*u-m[0]*w);
  const fmax=fs*1000/4, fmin=10;
  for(let j=0;j<=B;j++){
   const freq=hz[j]=fmin*(fmax/fmin)**(j/B);
   const omega=2*Math.PI*freq/(1000*fs),re=Math.cos(omega),im=Math.sin(omega);
   // H(z)=sign*(feed + (n1 z + n0)/(z² - trace z + product)).
   const dr=re*re-im*im-trace*re+product,di=im*(2*re-trace),den=dr*dr+di*di;
   const nr=n1*re+n0,ni=n1*im;
   const hr=sign*(feed+(nr*dr+ni*di)/den),hi=sign*(ni*dr-nr*di)/den;
   db[j]=20*Math.log10(Math.max(1e-14,Math.hypot(hr,hi)));
   let angle=Math.atan2(hi,hr)*180/Math.PI;
   const ref=j?deg[j-1]:sign===1?0:-180;
   while(angle-ref>180)angle-=360;
   while(angle-ref< -180)angle+=360;
   deg[j]=angle;
  }
  if(!Number.isFinite(out+av+vmin+vmax+imin+imax+db[0]+deg[B]))throw Error('计算超出范围');
  return {time,i,v,aux,hz,db,deg,t,d,out,av,io:out/r,imin,imax,vmin,vmax,fmin,fmax,sc,type,vin,N,B};
 }
 return solve;
}
global.PowerModel={plans,create};
})(typeof window==='undefined'?module.exports:window);
