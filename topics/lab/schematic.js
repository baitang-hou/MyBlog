'use strict';
// Keep the electrical notation identical in HTML, SVG and canvas labels.
// IDs, numeric data, exports and accessible text remain plain strings.
window.labSymbols=(()=>{

 const units=new Set(['LC','RC','RL','RLC','PWM','FHA','CCM','DCM','ESR','ZVS','Hz','kHz','MHz','mV','mA','ms','µs','dB']);
 const products={zI:['z','I'],Ls:['L','s'],Lms:['Lm','s'],qE:['q','E'],bI:['b','I'],bIr:['b','I','r'],bU:['b','U'],
  Rq:['R','q'],RqI:['R','q','I'],LCo:['L','Co'],LmCo:['Lm','Co'],rCo:['r','Co'],AF:['A','F']};
 const single=/^[ABCDEHIKLNPRSTUFWXYabfkmnqrstxzαβφωθλΦΓ]$/;
 const indexed=/^(?:Ma|M[12]|Ki|T(?:on|s)|R[si]|G[ks]|H(?:0|hold|k)|V(?:lo|hi)|Iavg|[RCLQSDV][0-9]+|[RCL][ABC]|Q[HL]|[RS]f|Dr|V(?:cr|in|o|ref|c|m|sw|f|cx|p|s|ab|an|ds|bus|gs)|I(?:trip|lim|f|d)|i(?:L\d*|m|r|k|s)|C[oxrsf]|L[rmk]|N[psr]|G[cd]|f[sc0-9]|t[dr]|ω[zp]\d*|s_[zp]|φ\d+)$/;
 function split(word){
  if(units.has(word))return null;
  const plain=word.replace(/[₀₁₂₃]/g,c=>String(c.charCodeAt(0)-0x2080));
  if(plain==='PM')return ['PM',''];
  if(single.test(plain))return [plain,''];
  return indexed.test(plain)?[plain[0],plain.slice(1).replace('_','')]:null;
 }
 function scan(source,write){
  return source.replace(/[A-Za-zωαβφθλΦΓ][A-Za-zωαβφθλΦΓ0-9_₀₁₂₃]*/g,(word,at)=>{
   // A after a number is the ampere, s⁻¹ is a unit. A in 4AF is a coefficient.
   if(source[at-1]==='µ'||source[at-1]==='μ'||word==='m'&&source[at+1]==='Ω')return word;
   if(word==='s'&&source[at+1]==='⁻'||word==='A'&&/(?:\d\s+|\()$/.test(source.slice(0,at)))return word;
   const group=Object.hasOwn(products,word)?products[word]:[word];
   return group.map(w=>{const v=split(w);return v?write(v[0],v[1]):w}).join('');
  });
 }
 const encode=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const html=t=>scan(encode(t),(base,sub)=>'<var>'+base+(sub?'<sub>'+sub+'</sub>':'')+'</var>');
 const svg=t=>scan(encode(t),(base,sub)=>'<tspan class="symbol">'+base+'</tspan>'+(sub?'<tspan class="index">'+sub+'</tspan>':''));
 function format(el){
  if(!el)return;
  const value=el.textContent;
  if(value)el.innerHTML=html(value);
 }
 function canvas(ctx,title,x,y,size,color){
  ctx.save();ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle=color;
  function put(t,font,offset=0){
   ctx.font=font;ctx.fillText(t,x,y+offset);x+=ctx.measureText(t).width;
  }
  // Only the symbol between the quantity name and the unit is mathematical.
  const parts=title.match(/^(.*? )([ΣΔ]?)([A-Za-z0-9₀₁₂]+)( \(.+\))$/);
  const font='700 '+size+'px "Microsoft YaHei",sans-serif';
  const v=parts&&split(parts[3]);
  if(!v)put(title,font);
  else{
   put(parts[1]+parts[2],font);
   const mathFont='"Times New Roman",Cambria,serif';
   put(v[0],'italic 600 '+(size+2)+'px '+mathFont);
   if(v[1])put(v[1],'600 '+(size*.8)+'px '+mathFont,size*.28);
   put(parts[4],font);
  }
  ctx.restore();
 }
 return {html,svg,format,canvas};
})();

// Connections use filled dots. Humps are crossings without a junction.
window.drawCircuit=function(host,id){

 const plan=PowerModel.plans[id],model=plan.model;
 let ink='',width=500,height=194,hint='';
 const rules=[];
 function path(d,cl=''){ink+=`<path class="${cl}" d="${d}"/>`}
 function wire(x,y,X,Y=y){path(`M${x} ${y}L${X} ${Y}`)}
 function dot(x,y,r=3.3,cl='node'){ink+=`<circle class="${cl}" cx="${x}" cy="${y}" r="${r}"/>`}
 function label(x,y,t,cl=''){if(t)ink+=`<text class="${cl}" x="${x}" y="${y}" text-anchor="middle">${labSymbols.svg(t)}</text>`}
 function group(cl,fn,transform=''){
  ink+=`<g class="${cl}" transform="${transform}">`;fn();ink+='</g>';
 }
 function part(x,y,angle,fn){group('',fn,`translate(${x} ${y}) rotate(${angle})`)}
 function device(name,enabled,fn){
  ink+=`<g class="device" data-device="${name}">`;rules.push(enabled);fn();ink+='</g>';
 }
 const high=s=>s.on,low=s=>!s.on,bit=j=>s=>!!(s.bits&(1<<j));
 // The local drain is at −36 and source at +36. Keep the shape isotropic on short bridge legs.
 function mos(x,y,X,Y,name,gate,side,reverse){
  const v=x===X,m=(x+X)/2,n=(y+Y)/2,k=Math.min(1,(v?Y-y:X-x)/72);
  const angle=(v?90:0)+(reverse?180:0),r=36*k;
  device(name,gate,()=>{
   wire(x,y,v?x:m-r,v?n-r:y);wire(v?x:m+r,v?n+r:y,X,Y);
   group('n-channel',()=>{
    path('M-36 0H-14V-20M14 -20V0H36M-18 -20H-10M-4 -20H4M10 -20H18M-18 -26H16V-38M0 -19V0H14M-24 0V17H-9M9 17H24V0M-9 8V26M9 8L-9 17L9 26ZM-9 17H9');
    ink+='<path fill="currentColor" stroke="none" d="M0 -19L-5 -8H5Z"/>';
   },`translate(${m} ${n}) rotate(${angle}) scale(${k} ${reverse?k:-k})`);
   const dx=v?side*(side<0?46:Math.round(26*k+16)):((id==='forward'||id==='fly')?44:-44);
   label(m+dx,n+(v?-2:-12),name);
  })
 }
 function sw(x,y,X,Y,name,gate,side=1){
  // Charge-transfer switches and the external fault contact remain ideal contacts.
  if(id!=='sc'&&name!=='Sf'){
   const reverse=name==='SR'||(name==='S2'&&((y===Y&&id!=='inv')||id==='cuk'))||(id==='forward'&&name==='S1');
   return mos(x,y,X,Y,name,gate,side,reverse)
  }
  const v=x===X,m=(x+X)/2,n=(y+Y)/2;
  device(name,gate,()=>{
   wire(x,y,v?x:m-14,v?n-14:y);wire(v?x:m+14,v?n+14:y,X,Y);
   part(m,n,v?90:0,()=>{
    path('M-14 0L11 -12','open');path('M-14 0H14','closed');
    dot(-14,0,2.9,'terminal');dot(14,0,2.9,'terminal');
   });
   label(m+(v?side*26:0),n+(v?5:-19),name);
  });
 }
 const sh=(x,X,y,...args)=>sw(x,y,X,y,...args);
 const sv=(x,y,Y,...args)=>sw(x,y,x,Y,...args);
 function diode(x,y,X,Y,name,gate,side=1){
  const v=x===X,m=(x+X)/2,n=(y+Y)/2,len=Math.abs(X-x)+Math.abs(Y-y);
  device(name,gate,()=>{
   part(m,n,v?(Y>y?90:-90):(X>x?0:180),()=>{
    path(`M${-len/2} 0H-9M-9 -10V10L9 0ZM9 -11V11M9 0H${len/2}`);
   });
   label(m+(v?side*26:0),n+(v?5:-16),name);
  });
 }
 function passive(type,x,y,X,Y,name,side=1){
  const v=x===X,m=(x+X)/2,n=(y+Y)/2,r=(X-x+Y-y)/2;
  const shape={L:`M${-r} 0H-24${'a6 6 0 0 1 12 0'.repeat(4)}H${r}`,
   C:`M${-r} 0H-4M-4 -13V13M4 -13V13M4 0H${r}`,
   R:`M${-r} 0H-15V-6H15V6H-15V0M15 0H${r}`};
  group('el-'+type,()=>{
   part(m,n,v?90:0,()=>path(shape[type]));
   label(m+(v?side*28:0),n+(v?5:side*-16),name);
  });
 }
 const cap=(x,y,Y,t='Co',side)=>passive('C',x,y,x,Y,t,side);
 const coil=(x,X,y,t='L')=>passive('L',x,y,X,y,t);
 const res=(x,y,Y,t='R',side)=>passive('R',x,y,x,Y,t,side);
 function source(x,y,Y,t='Vin',side=1){
  const m=(y+Y)/2;
  wire(x,y,x,m-16);wire(x,m+16,x,Y);
  part(x,m,0,()=>{dot(0,0,16,'source');path('M-5 -6H5M0 -11V-1M-5 7H5')});
  label(x+side*41,m+5,t,'port');
 }
 function parallel(x,y,Y,X,name='Vo'){
  wire(x,y,X);wire(x,Y,X);cap(x,y,Y);res(X,y,Y);
  dot(x,y);dot(x,Y);label(X,y-11,name,'port');
 }
 function xfmr(x,y,Y,reverse=false){
  const m=(y+Y)/2;
  for(const dir of [-1,1]){
   const a=x+dir*17;
   part(a,m,0,()=>path(`M0 ${y-m}V-24${('a6 6 0 0 '+(dir===1?0:1)+' 0 12').repeat(4)}V${Y-m}`));
   dot(a+dir*10,reverse&&dir===1?m+22:m-22,3.5,'polarity');
   wire(x+dir*2,m-27,x+dir*2,m+27);
  }
  if(y===42)label(x,y-14,'Np : Ns');
  else{label(x,y-14,'T');label(x,Y+23,'Np : Ns')}
 }
 function cross(x,y,X,over){
  const d=Math.sign(X-x);
  path(`M${x} ${y}H${over-6*d}q${6*d} -10 ${12*d} 0H${X}`);
 }
 function basic(){
  const y=42,Y=169;
  source(27,y,Y);wire(27,Y,380);
  parallel(380,y,Y,455,id==='inv'?'−Vo':'Vo');
  if(id==='sc'){
   sh(27,203,y,'S1',high);sh(203,335,y,'S2',low);wire(335,y,380);
   cap(203,y,122,'Cf');dot(203,y);dot(203,122);
   sh(203,335,122,'S3',high);wire(335,122,335,y);dot(335,y);
   sh(86,203,122,'S4',low);wire(86,122,86,Y);dot(86,Y);
   hint='φ1 串联充电 · φ2 并联放电';
  }else{
   if(id==='buck'||id==='diode'||id==='inv')sh(27,195,y,'S1',high);
   else coil(27,195,y);
   dot(195,y);dot(195,Y);
   if(id==='buck'||id==='diode'){
    if(id==='diode')diode(195,Y,195,y,'D',s=>s.stage==='续流');
    else sv(195,y,Y,'S2',low);
    coil(195,380,y);
   }else{
    if(id==='inv')passive('L',195,y,195,Y,'L');else sv(195,y,Y,'S1',high);
    sh(195,380,y,'S2',low);
   }
   hint=id==='diode'?'D 续流 · 轻载时可进入零电流区间':id==='inv'?'反相输出 · S1 与 S2 互补':'同步整流 · S1 与 S2 互补';
  }
 }
 function coupled(){
  width=570;
  const z=id==='zeta',s=id==='sepic',y=42,Y=169;
  source(26,y,Y);wire(26,Y,453);
  if(z)sh(26,163,y,'S1',high);else coil(26,163,y,'L1');
  if(z)passive('L',163,y,163,Y,'L1');else sv(163,y,Y,'S1',high);
  passive('C',163,y,308,y,'Cx');
  if(s){
   passive('L',308,y,308,Y,'L2');sh(308,453,y,'S2',low);
  }else{
   sv(308,y,Y,'S2',low);coil(308,453,y,'L2');
  }
  for(const x of [163,308]){dot(x,y);dot(x,Y)}
  parallel(453,y,Y,527,id==='cuk'?'−Vo':'Vo');
  hint='Cx 传递能量 · '+(s?'L1、L2 同时向输出供电':z?'L2 平滑正向输出':'L2 平滑反相输出');
 }

 function multi(){
  const ac=model==='ac',n=plan.n||3,up=plan.stepUp,origin=up?165:109;
  const last=origin+69*(n-1),end=last+173,y=30,Y=164+52*(n-1);
  height=Y+19;width=end+(ac?158:up?130:140);
  if(up){cap(98,y,Y);res(36,y,Y,'R');label(36,18,'Vo','port');dot(98,y);dot(98,Y)}
  else source(29,y,Y);
  for(const h of [y,Y])wire(up?36:29,h,last);
  for(let j=0;j<n;j++){
   const x=origin+69*j,h=82+j*52,key=ac?'ABC'[j]:j+1;
   const top=s=>bit(j)(s)!==!!up;
   sv(x,y,80,'Q'+(2*j+1),top);sv(x,Y-50,Y,'Q'+(2*j+2),s=>!top(s));
   wire(x,80,x,Y-50);dot(x,h);
   if(j<n-1){dot(x,y);dot(x,Y)}
   let d=`M${x} ${h}`;
   for(let c=x+69;c<=last;c+=69)d+=`H${c-6}q6 -10 12 0`;
   path(d+`H${last+49}`);
   coil(last+49,end,h,'L'+key);
   if(ac){
    const star=end+111;
    passive('R',end,h,star,h,'');label(end+26,h-9,'R'+key);
    wire(end,h,end,h+26);dot(end,h);passive('C',end,h+26,star,h+26,'',-1);
    label(end+81,h+21,'C'+key,'port');
    if(j)dot(star,h);if(j<n-1)dot(star,h+26);
    if(!j){wire(star,h,star,h+26+52*(n-1));label(star+20,h+63,'N','port')}
   }else{
    wire(end,h,end+8);dot(end+8,h);
   }
  }
  if(ac){
   hint='三相星形负载 · PWM 位序 A / B / C，波形显示 A 相';
  }else{
   const bus=end+8;
   wire(bus,82,bus,Y-82);
   if(up){
    wire(bus,82,bus+60);source(bus+60,82,Y,'Vin',1);
    wire(last,Y,bus+60);
   }else{
    wire(bus,82,bus+31);parallel(bus+31,82,Y,bus+88);
    wire(last,Y,bus+31);
   }
   hint=`${n} 相交错 ${360/n}° · PWM 从左至右对应各相${up?'下':'上'}管`;
  }
 }
 function flyForward(){
  const fly=id==='fly',x=fly?172:221,y=42,Y=205,sec=x+17,p=x-17;
  height=230;width=fly?515:660;
  source(27,y,Y);wire(27,y,p);wire(27,Y,p);
  xfmr(x,y,126,fly);
  sv(p,126,Y,'Q1',high,-1);
  if(fly){
   sh(sec,394,y,'SR',low);wire(sec,126,sec,Y);wire(sec,Y,394);
   parallel(394,y,Y,471);
   hint='反激 · 原副边同名端相反，关断时副边释能';
  }else{
   // The reset winding is counter-wound with its dotted end at Dr.
   passive('L',133,y,133,126,'Nr',-1);dot(121,106,3.5,'polarity');
   diode(133,Y,133,126,'Dr',s=>s.stage==='磁芯复位',-1);dot(133,y);dot(133,Y);
   sh(sec,388,y,'S1',high);sv(388,y,Y,'S2',low);dot(388,y);dot(388,Y);
   coil(388,540,y);wire(sec,126,sec,Y);wire(sec,Y,540);parallel(540,y,Y,616);
   hint='正激 · Nr 与原边等匝反绕，Dr 标出复位区间';
  }
 }
 function bridges(){
  const half=id==='half',single=id==='single',dab=model==='dab',tank=model==='tank';
  const y=32,Y=228,a=94,b=166;
  height=250;
  // Separately place the switches above and below both AC terminals.
  function leg(x,num,g,h,rect=false){
   if(rect){diode(x,a,x,y,'D'+num,g);diode(x,Y,x,b,'D'+(num+1),h)}
   else{sv(x,y,a,'Q'+num,g);sv(x,b,Y,'Q'+(num+1),h)}
   wire(x,a,x,b);
  }
  const polarity=s=>tank?(s.on?1:-1):Math.sign(s.aux);
  source(26,y,Y);
  wire(26,y,179);wire(26,Y,179);
  if(half){
   cap(104,y,130,'C1',-1);cap(104,130,Y,'C2',-1);
   dot(104,y);dot(104,Y);dot(104,130);
   leg(179,1,s=>polarity(s)>0,s=>polarity(s)<0);
   cross(104,130,226,179);wire(226,130,226,b);wire(226,b,252);
   wire(179,a,252);dot(179,a);
  }else{
   for(let j=0;j<2;j++){
    const top=tank?(j?low:high):bit(j);
    leg(105+74*j,1+2*j,top,s=>!top(s));
   }
   dot(105,y);dot(105,Y);dot(105,a);dot(179,b);
   cross(105,a,252,179);wire(179,b,252);
  }
  if(single){
   width=532;coil(252,392,a);parallel(392,a,b,477,'Vab');wire(252,b,392);
   hint='单相全桥 · 两个桥臂差分输出，经 LC 滤波';
   return;
  }
  const tx=tank?473:dab?380:308,pri=tx-17,sec=tx+17;
  if(tank){
   coil(252,336,a,'Lr');passive('C',336,a,408,a,'Cr');wire(408,a,pri);
   if(id!=='src'){
    passive('L',408,a,408,b,'Lm',-1);dot(408,a);dot(408,b);
   }
  }else if(dab)coil(252,pri,a,'Lk');
  else wire(252,a,pri);
  wire(252,b,pri);xfmr(tx,a,b);
  const left=sec+(id==='cllc'?207:69),right=left+74;
  if(id==='cllc'){
   coil(sec,sec+84,a,'L2');passive('C',sec+84,a,left,a,'C2');
  }else wire(sec,a,left);
  dot(left,a);dot(right,b);cross(sec,b,right,left);
  const sign=s=>tank?Math.sign(s.sec):polarity(s);
  for(let j=0;j<2;j++){
   const top=dab?bit(2+j):s=>sign(s)===(j?-1:1);
   const bottom=dab||!tank?s=>!top(s):s=>sign(s)===(j?1:-1);
   leg(left+74*j,(tank?1:5)+2*j,top,bottom,tank);
  }
  const out=right+(dab||tank?72:136);
  wire(left,y,right);dot(right,y);wire(left,Y,out);dot(right,Y);
  if(tank||dab)wire(right,y,out);
  else coil(right,out,y,'L');
  parallel(out,y,Y,out+71);width=out+114;
  hint=dab?'原、副边各一座有源全桥 · Lk 为原边等效漏感':tank?'全桥方波 · 按副边电流方向显示整流通路':'同步整流 · 零电压区间由副边下管等效续流';
 }

 function events(){
  const y=45,Y=186;
  height=208;
  if(id==='snub'){
   cap(49,y,Y,'Cs');coil(49,182,y,'L');passive('R',182,y,307,y,'r');
   diode(307,y,421,y,'D',high);source(421,y,Y,'Vbus');wire(49,Y,421);
   label(49,30,'V₀','port');hint='缓冲电容向母线放电 · D 在首个零电流点截止';
  }else if(id==='soft'){
   source(28,y,Y);wire(28,Y,371);
   // A linear pass device, not a hard-switched ideal contact.
   mos(137,y,209,y,'Q1',()=>true,1,false);
   wire(28,y,137);wire(209,y,371);wire(189,83,189,95);label(189,115,'Vgs');
   parallel(371,y,Y,453);
   hint='线性调整管 Q1 · 导通程度由斜坡与限流约束';
  }else{
   width=590;source(26,y,Y);wire(26,Y,538);
   sh(26,203,y,'Q1',high);diode(203,Y,203,y,'D',low);
   dot(203,y);dot(203,Y);coil(203,397,y);
   res(397,y,Y);dot(397,y);dot(397,Y);wire(397,y,538);
   sv(538,y,116,'Sf',s=>s.t>=20);res(538,116,Y,'Rf');
   label(397,28,'Vo','port');hint='20 µs 时 Sf 接入故障支路 · Q1 关断后 D 续流';
  }
 }
 function port(){
  const up=plan.stepUp,y=42,Y=198,m=120;
  height=219;width=537;
  if(up){
   res(33,y,Y);cap(107,y,Y);dot(107,y);dot(107,Y);label(33,27,'Vo','port');
   source(471,m,Y,'Vin',1);wire(33,y,215);wire(33,Y,471);
  }else{
   source(27,y,Y);wire(27,y,215);wire(27,Y,395);parallel(395,m,Y,477);
  }
  sv(215,y,m,'QH',up?low:high);sv(215,m,Y,'QL',up?high:low);dot(215,m);dot(215,Y);
  coil(215,up?471:395,m);
  hint=up?'放电升压 · 低压端 → 高压端（从右向左）':'充电降压 · 高压端 → 低压端（从左向右）';
 }
 switch(model){
  case 'coupled':coupled();break;
  case 'port':port();break;
  case 'interleave':multi();break;
  case 'ac':id==='single'?bridges():multi();break;
  case 'dab':case 'tank':bridges();break;
  case 'isolate':id==='fly'||id==='forward'?flyForward():bridges();break;
  case 'event':events();break;
  default:basic();
 }
 host.innerHTML=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${plan.name} 主电路"><g class="wire">${ink}</g></svg>`;
 const nodes=Array.from(host.querySelectorAll('.device'));
 const badge=document.getElementById('stage');
 const status=document.getElementById('devices');
 document.getElementById('summary').innerHTML=labSymbols.html(hint);
 const s={};
 let previous='';
 return (on,o,k)=>{
  s.on=on;s.t=o.time[k];s.v=o.v[k];s.sec=o.is?o.is[k]:0;s.aux=o.aux[k];s.bits=o.drive?.[k]||0;
  s.stage=o.extra?o.stage[k]:id==='sc'?(on?'φ1 · 串联充电':'φ2 · 并联放电'):(on?'S1 导通':'S2 导通');
  const key=s.stage+'/'+s.bits+'/'+Math.sign(s.sec)+'/'+Math.sign(s.v)+'/'+(s.t>=20);
  if(key===previous)return;
  previous=key;badge.innerHTML=labSymbols.html(s.stage);
  const names=[];
  nodes.forEach((node,j)=>{
   const active=rules[j](s);
   node.classList.toggle('live',active);
   if(active)names.push(node.dataset.device);
  });
  status.innerHTML=names.length?labSymbols.html(names.join(' · ')):'无';
 };
};
