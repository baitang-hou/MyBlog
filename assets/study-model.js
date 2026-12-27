'use strict';
(function(){
const logspace=(a,b,n)=>Array.from({length:n+1},(_,i)=>a*(b/a)**(i/n));
const clamp=x=>Math.min(1,Math.max(0,x));
const presets={
 buck:[['esr','输出电容 ESR','mΩ',2,80,1,20],['di','负载增量','A',0.1,1.5,0.1,1],['rise','上升时间','µs',2,120,1,10]],
 opto:[['ctr','光耦 CTR','%',30,250,5,100],['rl','LED 限流电阻','kΩ',1,3.3,.1,1.8],['pole','光耦极点','kHz',2,20,.5,8]],
 pulse:[['skew','电流通道延迟','ns',-20,20,1,0],['start','积分起点','ns',-40,15,1,-10],['stop','积分终点','ns',20,110,1,80],['amps','换流电流','A',5,30,1,20]]
};
const defaults=id=>Object.fromEntries(presets[id].map(([k,,,,,,v])=>[k,v]));
const db=a=>20*Math.log10(a);
const deg=180/Math.PI;
function buck(x,core){
 const p={...core.def,L:100,C:220,R:5/3,esr:20,type:3,synth:true,pm:70,fc:5000,di:x.di,rise:x.rise,band:25,end:.6};
 const locked=core.design(p,core.model(p));
 const m=core.loop({...p,lock:locked,esr:x.esr}),c=m.fc.at(-1);
 const tr=core.transient(m,p,2);
 return {fc:c.f,pm:c.pm,drop:-tr.low,recovery:tr.recovery,stable:m.stable,rc:m.rc,marks:m.marks,asymK:m.vin*m.gc.K/m.P[0]/(2*Math.PI),crossings:m.fc.length,
   bode:logspace(100,40000,460).concat(c.f).sort((a,b)=>a-b).map(f=>[f,db(Math.hypot(...m.tf(f))),m.phase(f)]),
   step:tr.rows.map(([t,v])=>[1000*t,v,x.di*clamp(1000*t/x.rise)])};
}
function opto(x){
 // 5 V pull-up, FB=2 V, 1.5 kΩ. Secondary 12 V supply, 1.2 V LED.
 const max=8.3/x.rl,led=200/x.ctr,ka=10.8-led*x.rl;
 const ok=led>=1-1e-9&&led<=max+1e-9;
 const bias=Array.from({length:221},(_,i)=>[30+i,200/(30+i),10.8-200*x.rl/(30+i)]);
 const fp=x.pole*1000;
 // Illustrative Type II zero cancels a single 500 Hz plant pole.
 const K=3000*Math.hypot(1,3000/20000)*Math.hypot(1,3000/8000);
 const gain=f=>db(K*x.ctr/100/f/Math.hypot(1,f/20000)/Math.hypot(1,f/fp));
 const phase=f=>-90-deg*(Math.atan(f/20000)+Math.atan(f/fp));
 if(!ok)return {ok,led,ka,max,bias,bode:[],fc:null,pm:null,K};
 let lo=1,hi=100000;
 for(let i=0;i<42;i++){const mid=(lo+hi)/2;if(gain(mid)>0)lo=mid;else hi=mid}
 const fc=(lo+hi)/2;
 return {ok,led,ka,max,bias,asymK:K*x.ctr/100,marks:[[fp,'×'],[20000,'×']],fc,pm:180+phase(fc),K,bode:logspace(100,40000,460).concat(fc).sort((a,b)=>a-b).map(f=>[f,gain(f),phase(f)])};
}
function pulse(x,on=true){
 // Synthetic, piecewise linear loss example. Positive skew delays iD only.
 const ramp=(t,a,b)=>clamp((t-a)/(b-a));
 const V=t=>400*(on?1-ramp(t,14,48):ramp(t,0,34));
 const I=t=>x.amps*(on?ramp(t,0,18)+.25*(ramp(t,18,24)-ramp(t,24,42)):1-ramp(t,26,54));
 const wave=[];let energy=0,reference=0;
 for(let i=-160;i<=440;i++){
  const t=i/4,v=V(t),a=I(t-x.skew);
  wave.push([t,v,a,v*a/1000]);
  if(t>=x.start&&t<x.stop){
   const dt=.25,integrate=d=>dt/6000*(V(t)*I(t-d)+4*V(t+dt/2)*I(t+dt/2-d)+V(t+dt)*I(t+dt-d));
   energy+=integrate(x.skew);reference+=integrate(0);
  }
 }
 return {wave,energy,reference,bias:100*(energy/reference-1)};
}
const api={presets,defaults,buck,opto,pulse};
if(typeof module==='object')module.exports=api;else window.Studies=api;
})();
