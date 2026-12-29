(()=>{

'use strict';
const ink='#163c5b',blue='#185faa',green='#007966',amber='#ad501c',light='#adc2d1';
const $=k=>document.getElementById(k);
const path=(d,c=ink,w=1.95,style='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${style}/>`;
const dash=(d,c=light)=>path(d,c,1.25,'stroke-dasharray="4 4"');
const dot=(x,y,r=3,c=ink)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const label=(x,y,s,c=ink,size=18,anchor='middle')=>{
 if(['@P / @V','@I_pk / @n','+Δ@I_L/2','−Δ@I_L/2'].includes(s)){
  const [a,b]=s.split('/'),w=a.length>4?47:26,mid=anchor==='start'?x+w/2:x;
  return label(mid,y-7,a.trim(),c,16)+path('M'+(mid-w/2)+' '+y+'h'+w,c,1.1)+label(mid,y+16,b.trim(),c,16);
 }
 return baseLabel(x,y,s,c,size,anchor)
};
const baseLabel=(x,y,s,c=ink,size=18,anchor='middle')=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" fill="${c}">${String(s).replace(/@([A-Za-zλφΦωΔη]+)(?:_([a-zA-Z0-9,]+))?/g,(_,m,n)=>`<tspan class="sym">${m}</tspan>`+(n?`<tspan class="idx" baseline-shift="-22%" font-size="77%">${n}</tspan>`:''))}</text>`;
const arrow=(x,y,X,Y,c=green)=>{const a=Math.atan2(Y-y,X-x)*180/Math.PI;return path(`M${x} ${y}L${X} ${Y}`,c,1.7)+`<path transform="translate(${X},${Y}) rotate(${a})" d="M0 0L-9 -4V4Z" fill="${c}"/>`};
const svg=(w,h,s,title)=>`<svg class="book" role="img" aria-label="${title}" viewBox="0 0 ${w} ${h}"><title>${title}</title>${s}</svg>`;
const group=(s,x,y,a=0)=>`<g transform="translate(${x},${y}) rotate(${a})">${s}</g>`;
const ground=(x,y)=>group(path('M0 0v5m-12 0h24m-19 5h14m-10 5h6'),x,y);
const rect=(x,y,w,h,t,c=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="white" stroke="${c}" stroke-width="1.7"/>`+label(x+w/2,y+h/2+6,t,c,17);
const R=(x,y,rot=0)=>group(path('M-24 0h7v-6h34v12h-34v-6M17 0h7'),x,y,rot);
const C=(x,y,rot=0)=>group(path('M-16 0H-4M4 0H16M-4 -12V12M4 -12V12'),x,y,rot);
const L=(x,y,rot=0)=>group(path('M-40 0q10 -29 20 0q10 -29 20 0q10 -29 20 0q10 -29 20 0'),x,y,rot);
const diode=(x,y,rot=0,c=ink)=>group(path('M-23 0H-10V-11L10 0L-10 11V0M10 -12V12M10 0H23',c),x,y,rot);
const src=(x,y1=66,y2=170)=>{const m=(y1+y2)/2;return path(`M${x} ${y1}V${m-5}m-16 0h32m-24 10h16m-8 0V${y2}`)+label(x+35,m+6,'@V_in')};
// Local axis is drain (−x) to source (+x). The body is tied to S.
function sw(x,y,a,on,flip=-1,body=false){
 const c=on?green:ink,b=body?green:ink;
 // 1.08:1 outline. D and S are on the same axis. The bulk is shorted to S.
 const fet=path("M-36 0H-14V-20M14 -20V0H36M-18 -20H-10M-4 -20H4M10 -20H18",c,2.05)
  +path("M-18 -26H16V-38M0 -19V0H14",ink,2)
  +'<path d="M0 -19L-5 -8H5Z" fill="'+ink+'"/>'
  +path("M-24 0V17H-9M9 17H24V0M-9 8V26M9 8L-9 17L9 26ZM-9 17H9",b,1.95);
 return group('<g class="n-channel" data-on="'+on+'" transform="scale(1 '+flip+')">'+fet+'</g>',x,y,a)
}
function load(x,y,z,end,top=66,bot=170){
 const m=(top+bot)/2;
 return path(`M${x} ${top}H${end}V${m-24}M${end} ${m+24}V${bot}H${x}M${y} ${top}V${m-16}M${y} ${m+16}V${bot}`)+
 C(y,m,90)+R(end,m,90)+dot(y,top)+dot(y,bot)+label(y-25,m+6,'@C')+label(end-26,m+6,'@R')+
 label(end+32,m-24,'+')+label(end+32,m+5,'@V_o')+label(end+32,m+36,'−')+arrow(y+10,top-11,end-9,top-11)+label((y+end)/2,top-19,'@i_o',green)
}
const triangle=(x,y,name,top='−')=>group(path('M0 0L72 -40V40Z')+label(61,-14,top)+label(61,26,top==='−'?'+':'−')+label(38,6,name,ink,15),x,y);
const saw=(x,y)=>group(path('M0 0l16 -15v15l16 -15v15',blue)+label(54,0,'@v_saw',blue),x,y);
function amp(x,tag){
 return triangle(x,302,'EA'+tag)+path(`M${x} 302h-9V232h19m48 0h9m32 0h12V282H${x+72}`)+R(x+34,232)+C(x+83,232)+dot(x+111,282)+dot(x-9,302)+
 label(x+34,218,'@R_'+tag)+label(x+83,218,'@C_'+tag)
}
function control(type){
 // Independent voltage and current error amplifiers, with series RC feedback.
 const sense=['avg','peak','hys'].includes(type);
 let s=dash('M7 186H639V374H7Z')+path('M22 302V104H38q8 -15 16 0H145')+label(85,149,'@v_dri',green)+
 (type==='hys'?'':path('M539 66H603V210M603 258V296M603 344V353')+dot(539,66)+R(603,234,90)+R(603,320,90)+ground(603,353)+dot(603,282)+label(627,240,'@R_a')+label(627,325,'@R_b')+label(578,261,'@v_fb',blue));
 if(sense)s+=`<ellipse cx="257" cy="66" rx="6" ry="13" fill="none" stroke="${blue}" stroke-width="2"/>`+dash('M257 80V157q14 13 0 26V195H'+(type==='peak'?338:367),blue)+label(308,146,'@R_s @i_L',blue);
 if(type!=='hys'&&type!=='cot'){
  s+=amp(416,'v')+path('M527 282H539M587 282H603M488 322H542')+R(563,282)+label(562,306,'@R_in',ink,16)+label(563,329,'@V_ref');
 }
 if(type==='avg'){
  s+=amp(250,'i')+path('M361 282H380V261M380 213V195H367M322 322H394V302H407M241 302H208V282H174M174 322H194V354')+R(380,237,90)+label(342,266,'@R_s1',ink,16)+label(357,347,'@v_cur',blue)+label(208,272,'@v_mod',green)+saw(194,354)+triangle(102,302,'CMP','+')+path('M102 302H22');
 }else if(type==='vm'){
  s+=label(61,221,'CMP　PWM 比较器',blue,17,'start')+label(61,250,'EAv　电压误差放大器',blue,17,'start')+triangle(159,302,'CMP','+')+path('M159 302H22M231 282H300V302H407M231 322H257V350')+saw(257,350)+label(347,289,'@v_c',blue);
 }else if(type==='cot'){
  s+=triangle(283,302,'CMP')+path('M355 282H603M355 322H406M22 302H113M243 302H283')+label(444,329,'@V_ref')+rect(113,280,130,44,'1-shot　@t_on');
 }else{
  s+=path('M22 302H86')+rect(86,244,72,104,'RS')+label(144,268,'R')+label(144,335,'S');
  if(type==='hys'){
   s+=triangle(222,244,'CMP','+')+triangle(222,331,'CMP')+path('M158 263H183V244H222M158 330H222V331M294 224H367V195M294 264H327M294 311H367V224M294 351H328')+dot(367,224)+label(343,285,'@V_H')+label(351,357,'@V_L')+label(491,262,'@V_H = @R_s @I_max')+label(491,320,'@V_L = @R_s @I_min');
  }else{
   s+=triangle(215,263,'CMP','+')+path('M158 263H215M158 329H188')+label(215,335,'CLK')+path('M287 283H306V302H407')+label(351,325,'@v_c',blue);
   if(type==='peak'){
    s+=`<circle cx="338" cy="243" r="17" fill="white" stroke="${ink}" stroke-width="2"/>`+label(338,250,'Σ')+path('M287 243H321M338 195V226M355 243H377V248')+label(385,264,'@m_a@t',blue)+label(303,229,'@v_s',blue);
   }else{
    s+=path('M287 243H330V195H593V282')+dot(593,282)+label(331,264,'@v_fb',blue);
   }
  }
 }
 return s
}
function buck(type,on,dead=false,idle=false){
 let s=src(46)+path('M46 66H93M165 66H291M371 66H415M46 170H415M213 66V82M213 154V170')+sw(129,66,0,on,-1)+sw(213,118,90,!on&&!dead&&!idle,-1,dead)+
 dot(213,66)+dot(213,170)+L(331,66)+load(415,432,0,539)+label(109,32,'@Q_1')+label(265,129,'@Q_2')+label(217,48,'@v_sw',blue)+label(331,40,'@L')+label(331,92,'+　@v_L　−')+arrow(264,105,315,105)+label(339,112,'@i_L',green)+arrow(451,84,451,133)+label(471,116,'@i_C',green);
 if(!idle){
  const route=(on?'M46 113V66H115V86H143V66H291':dead?'M213 170V142H230V94H213V66H291':'M213 170V132H193V104H213V66H291')+'q10 -29 20 0q10 -29 20 0q10 -29 20 0q10 -29 20 0H539V94M539 142V170H'+(on?46:213);
  s+=path(route,green,3.1,'class="flow"')
 }
 s+=arrow(162,134,181,134,ink)+label(188,156,'@V_GS2');
 if(type)s+=control(type);
 else s+=arrow(145,155,145,98,ink)+label(116,151,'@V_GS1');
 return svg(650,type?382:191,s,'同步 Buck 功率电路'+(type?'与控制网络':''))
}


function trail(d,c=green){return path(d,c,3,'class="flow"')}
function energy(type,on){
 const coil='q10 -29 20 0q10 -29 20 0q10 -29 20 0q10 -29 20 0',down='q29 10 0 20q29 10 0 20q29 10 0 20q29 10 0 20';
 const input='M32 113V66H100'+coil+'H238',fet='V104H218V132H238V170',out='H566V94M566 142V170';
 const cap=trail('M469 102V66'+out+'H469V134',blue);
 if(type==='four')return trail((on?'M23 122V30H166V62H146V90H166V127':'M166 225V193H146V165H166V127')+'H244'+coil+'H401V90H381V62H401V30H574V103.5M574 151.5V225H'+(on?23:166));
 if(type==='inv')return trail((on?'M32 113V66H126V86H154V66H238':'M566 94V66H238')+'V78'+down+'V170H'+(on?'32':'566V142'))+(on?trail('M469 134V170H566V142M566 94V66H469V102',blue):'');
 if(type==='sepic')return on?trail(input+fet+'H32')+trail('M352 170V158q29 -10 0 -20q29 -10 0 -20q29 -10 0 -20q29 -10 0 -20V66H304M296 66H238'+fet+'H352')+cap:
 trail(input+'H296M304 66'+out+'H32')+trail('M352 170V158q29 -10 0 -20q29 -10 0 -20q29 -10 0 -20q29 -10 0 -20V66H442');
 return on?trail(input+fet+'H32')+cap:trail(input+out+'H32')
}
function converter(type,n){
 const on=n===0,off=n===1;
 if(['fly','forward'].includes(type)){
  const fw=type==='forward';
  let s=src(25,44,229)+path('M25 44H190V57M190 137V148M190 220V229H25M257 44V57M257 137V229H368M217 51V144M227 51V144M257 44H286M332 44H353')+sw(190,184,90,on,-1)+L(190,97,90)+L(257,97,-90)+dot(176,55,4)+dot(271,fw?55:139,4)+label(159,98,'@N_p')+label(290,98,'@N_s')+
  label(147,181,'@Q')+diode(309,44,0,(fw?on:off)?green:ink)+label(309,24,'@D_1')+load(368,491,0,568,44,229)+label(154,125,'@v_p')+label(157,69,'+')+label(157,146,'−')+arrow(131,31,181,31)+label(156,21,'@i_p',green);
  if(fw){
   s+=path('M100 44V57M100 137V158M100 204V229M353 44V114M353 160V229H257M353 44H381M461 44H491')+dot(353,44)+dot(353,229)+dot(100,44)+dot(100,229)+L(100,97,-90)+dot(86,138,4)+diode(100,181,-90,off?green:ink)+label(68,191,'@D_r')+label(67,94,'@N_r')+label(127,161,'@i_r',green)+arrow(124,214,124,172)+L(421,44)+label(421,16,'@L')+diode(353,137,-90,on?ink:green)+label(381,144,'@D_2')+label(372,81,'@v_rect')+arrow(400,72,450,72)+label(424,95,'@i_L',green);
  }else s+=path('M353 44H491')+label(357,119,'@L_m')+label(357,143,'折算至原边',ink,16)+arrow(385,70,452,70)+label(418,96,'@i_s',green);
  return svg(640,247,s,fw?'复位绕组单管正激':'反激变换器')
 }
 const inv=type==='inv',sep=type==='sepic',four=type==='four';
 if(four){
  let s=src(23,30,225)+path('M23 30H166V40M166 112V143M166 215V225H23M166 225H401V215M401 143V112M401 40V30H464M166 127H244M324 127H401')+sw(166,76,90,on)+sw(166,179,90,!on)+sw(401,76,90,true,-1)+sw(401,179,90,false,-1)+L(284,127)+dot(166,127)+dot(401,127)+load(401,498,0,574,30,225)+label(284,91,'@L')+arrow(252,153,316,153)+label(284,178,'@i_L',green);
  [[207,63],[207,166],[360,63],[360,166]].forEach(([x,y],i)=>s+=label(x,y,'@Q_'+(i+1)));
  return svg(640,239,s+energy(type,on),'四开关非反相降压区')
 }
 let s=src(32)+path('M32 66H95M185 66H238M32 170H441M238 66V78M238 158V170')+dot(238,66)+dot(238,170);
 if(inv){
  s+=path('M95 66H104M176 66H185M238 66H326M372 66H441')+sw(140,66,0,on,-1)+label(120,31,'@Q')+L(238,118,90)+label(215,124,'@L')+arrow(274,95,274,144)+label(296,124,'@i_L',green)+diode(349,66,180,off?green:ink)+label(349,43,'@D_1')+arrow(415,90,374,90)+label(394,115,'@i_D',green);
 }else{
  s+=path('M95 66H100M180 66H185M238 78V82M238 154V158')+L(140,66)+label(140,38,sep?'@L_1':'@L')+sw(238,118,90,on)+label(277,121,'@Q')+arrow(109,97,164,97)+label(136,124,sep?'@i_L1':'@i_L',green);
  if(sep)s+=path('M238 66H284M316 66H352V78M352 158V170M352 66H384M430 66H441')+C(300,66)+label(300,42,'+ @v_Cb −')+label(300,95,'@C_b')+L(352,118,90)+dot(352,66)+dot(352,170)+label(388,128,'@L_2')+arrow(326,153,326,111)+label(301,142,'@i_L2',green)+diode(407,66,0,off?green:ink)+label(407,43,'@D_1');
  else s+=path('M238 66H326M372 66H441')+diode(349,66,0,off?green:ink)+label(349,43,'@D_1')+arrow(322,96,383,96)+label(352,122,'@i_D',green);
 }
 s+=load(441,469,0,566);
 if(inv)s+=label(597,191,'< 0',amber);
 return svg(640,198,s+energy(type,on),'非隔离变换器')
}
// Values use common per-track scaling within a cycle; coordinates restart at every period.
function timing(kind,phase,id){
 const sync=kind==='dead',fw=kind==='forward',fly=kind==='fly',dcm=kind==='dcm',crm=kind==='crm',boost=['boost','sepic'].includes(kind),inverting=kind==='inv',peak=kind==='peak';
 const d=dcm ? Math.sqrt(2*4.7*.2*5/84) : (fw||fly) ? .36 : peak ? .7 : [10,45].includes(id) ? .5 : id===11 ? (kind==="four"?5/12:5/17) : (boost||inverting) ? .4 : 5/12,b=(fw||fly) ? .72 : dcm ? 2.4*d : 1;
 const box=(a,z=0,last=z)=>[[0,a],[d,a],[d,z],[b,z],[b,last],[1,last]];
 const current=(lo=0,hi=1,last=lo)=>[[0,lo],[d,hi],[b,last],[1,last]];
 const rows=[[(['basic','avg','vm','peak','v2','cot','hys','dcm','four'].includes(kind)?'@Q_1':'@Q'),box(1), '1','0']];
 if(sync){
  rows[0][0]='@Q_1';
  rows.push(['@Q_2',[[0,0],[d+.04,0],[d+.04,1],[.96,1],[.96,0],[1,0]],'1','0'],['@i_L',current(.3,1),'@I_max','@I_min'],['@i_D2',[[0,0],[d,0],[d,1],[d+.04,.95],[d+.04,0],[.96,0],[.96,.35],[1,.3]],'@I_max','0']);
 }else if(fw||fly){
  rows.push(['@v_p',box(1,-1,0),'@V_in','−@V_in'],['@Φ',current(),'@Φ_max','0']);
  if(fw)rows.push(['@v_rect',box(1),'@n@V_in','0'],['@i_L',[[0,.28],[d,1],[1,.28]],'@I_max','@I_min'],['@i_p',[[0,.28],[d,1],[d,0],[1,0]],'@I_pk','0'],['@i_r',[[0,0],[d,0],[d,1],[b,0],[1,0]],'@I_r,pk','0']);
  else rows.push(['@i_p',[[0,0],[d,1],[d,0],[1,0]],'@I_pk','0'],['@i_s',[[0,0],[d,0],[d,1],[b,0],[1,0]],'@I_pk / @n','0']);
 }else{
  if(['vm','avg'].includes(kind))rows.push(['@v_saw',[[0,0],[1,1]],'@V_m','0',[d,kind==='avg'?'@v_mod':'@v_c']]);
  if(peak)rows.push(['@v_s',[[0,.12],[d,1],[1,.81]],'@v_c','',[1,'']]);
  if(kind==='v2'||kind==='cot')rows.push(['@v_fb',current(.1,1),kind==='v2'?'@v_c':'@V_max',kind==='cot'?'@V_ref':'@V_min']);
  const vOff=kind==='sepic'?'−@V_o':boost?'@V_in − @V_o':inverting?'@V_o':'−@V_o';
  rows.push([kind==='sepic'?'@v_L1':'@v_L',box(1,-d/(b-d),b<1?0:-d/(b-d)),boost||inverting?'@V_in':'@V_in − @V_o',vOff]);
  const il=current(crm||dcm?0:.28,1);
  rows.push([kind==='sepic'?'@i_L1':'@i_L',il,'@I_max',crm||dcm?'0':'@I_min',crm||dcm?null:[.64,'']]);
  if(kind==='sepic')rows.push(['@i_L2',il,'@I_2,max','@I_2,min']);
  if(boost||inverting)rows.push(['@i_D',[[0,0],[d,0],[d,1],[1,crm?0:.28]],'@I_D,pk','0']);
  else if(kind==='basic')rows.push(['@i_C',current(-1,1),'+Δ@I_L/2','−Δ@I_L/2']);
 }
 const x0=68,W=160,X=u=>x0+W*u,h=57,H=rows.length*h+63;
 let s='';
 for(let k=0;k<3;k++){
  if(sync){
   for(const [u,v] of [[[0,d]],[[d+.04,.96]],[[d,d+.04],[.96,1]]][phase])s+='<rect x="'+X(k+u)+'" y="16" width="'+W*(v-u)+'" height="'+(H-52)+'" fill="#d4efe9"/>';
   for(const z of [0,d,d+.04,.96])s+=dash('M'+X(k+z)+' 15V'+(H-32));
   continue
  }
  const t=phase===0?0:phase===1?d:b,end=phase===0?d:phase===1?b:1;
  s+=`<rect x="${X(k+t)}" y="16" width="${W*(end-t)}" height="${H-52}" fill="#e0f3ee"/>`;
  for(const u of [0,d,...(b<1?[b]:[])])s+=dash(`M${X(k+u)} 15V${H-32}`);
 }
 s+=dash(`M${X(3)} 15V${H-32}`);
 rows.forEach(([name,r,hi,lo,ref],i)=>{
  const top=25+h*i,mn=Math.min(0,...r.map(p=>p[1])),Y=v=>top+32*(1-v)/(1-mn);
  s+=label(33,top+21,name)+path(`M${x0} ${top-6}V${top+36}M${x0} ${Y(0)}H553`,light,1.2)+label(559,top+(hi==='+Δ@I_L/2'?-5:5),hi,ink,16,'start')+label(559,(lo==='@I_min'||lo==='@I_2,min')?top+27:lo==='−Δ@I_L/2'?top+40:top+37,lo,ink,16,'start');
  if(ref)s+=dash(`M${x0} ${Y(ref[0])}H548`,amber)+label(411,Y(ref[0])-5,ref[1],amber,16,'middle');
  let dpath='';
  for(let k=0;k<3;k++)for(const [t,v] of r)dpath+=(dpath?'L':'M')+X(t+k)+' '+Y(v);
  s+=path(dpath,i%2?green:blue,2.1);
 });
 return svg(652,H,s+label(x0,H-11,'0')+label(X(d),H-11,'@D@T_s')+label(X(1),H-11,'@T_s')+label(X(2),H-11,'2@T_s')+label(X(3),H-11,'3@T_s')+label(592,H-11,'@t'),'三个开关周期的对应波形')
}


const pi=Math.PI;
function response(n,values){
 const [r1,c1,r2,c2,r3,c3]=values.map((x,i)=>x*(i%2?1e-9:1000));
 const zeros=[],poles=[];
 if(n>=2){zeros.push(1/(2*pi*r2*c1));poles.push((c1+c2)/(2*pi*r2*c1*c2))}
 if(n===3){zeros.push(1/(2*pi*(r1+r3)*c3));poles.push(1/(2*pi*r3*c3))}
 const K=1/(r1*(c1+(n>=2?c2:0)));
 function evalAt(f){
  let A=20*Math.log10(K/(2*pi*f)),B=A,P=-90,Q=-90;
  for(const [list,sign] of [[zeros,1],[poles,-1]])for(const a of list){
   const w=f/a;
   A+=sign*10*Math.log10(1+w*w);B+=sign*20*Math.max(0,Math.log10(w));
   P+=sign*180*Math.atan(w)/pi;Q+=sign*Math.max(0,Math.min(90,45*(1+Math.log10(w))));
  }
  return [A,P,B,Q]
 }
 return {zeros,poles,K,evalAt}
}
function bode(n,values){
 const {zeros,poles,evalAt}=response(n,values);
 const grid=Array.from({length:301},(_,i)=>10**(1+i/60));
 const xy=grid.map(f=>[f,...evalAt(f)]),X=f=>51+76*(Math.log10(f)-1);
 let s='';
 for(let i=0;i<2;i++){
  const top=31+i*170;
  const ceil=i?90:Math.max(20,Math.ceil((xy[0][1]+1)/20)*20);
  const floor=i?-120:Math.min(-20,Math.floor((xy.at(-1)[1]-1)/20)*20);
  const Y=v=>top+117*(ceil-v)/(ceil-floor);
  s+=label(50,top-12,i?'相位 / °':'幅值 / dB',ink,16,'start');
  for(let j=i?-90:floor;j<=ceil;j+=i?45:20)s+=path(`M51 ${Y(j)}H431`,j?'#dce6ec':light,1)+label(42,Y(j)+5,j,ink,15,'end');
  for(let j=0;j<=5;j++)s+=path(`M${51+j*76} ${top}v117`,'#dce6ec',1)+label(51+j*76,top+136,['10','100','1k','10k','100k','1M'][j],ink,15);
  const bends=[...new Set([10,1e6,...[...zeros,...poles].flatMap(f=>i?[f/10,f*10]:[f]).filter(f=>f>10&&f<1e6)])].sort((a,b)=>a-b);
  const pts=bends.map(f=>[X(f),Y(evalAt(f)[i+2])]);
  s+=path(xy.map((v,k)=>(k?'L':'M')+X(v[0]).toFixed(1)+' '+Y(v[i+1]).toFixed(2)).join(''),i?green:blue,3.2);
  s+=path(pts.map(([x,y],k)=>(k?'L':'M')+x+' '+y).join(''),'#d71932',1.85,'class="hand-line"');
  for(const [x,y] of pts.slice(1,-1))s+=dot(x,y,2.7,'#d71932');
  for(const [list,zero] of [[zeros,true],[poles,false]])list.forEach((a,j)=>{
   const x=X(a),y=Y(evalAt(a)[i]);if(x<51||x>431)return;
   s+=dash(`M${x} ${top}v117`,light)+(zero?`<circle cx="${x}" cy="${y}" r="5" fill="white" stroke="${green}" stroke-width="2.4"/>`:path(`M${x-5} ${y-5}l10 10m-10 0l10 -10`,amber,2.3));
  });
 }
 return svg(454,360,s+label(411,192,'@f / Hz',ink,15)+label(411,357,'@f / Hz',ink,15),'补偿器实际频响与手算渐近线')
}
function network(n){
 let s=path('M14 138H45M93 138H188V111L262 155L188 199V138M262 155H341M188 174H156V190')+ground(156,190)+R(69,138)+label(68,121,'@R_1')+label(23,119,'@v_in')+label(327,137,'@v_o')+label(201,143,'−')+label(201,181,'+')+dot(121,138)+dot(289,155);
 s+=n===1?path('M121 138V67H185M217 67H289V155')+C(201,67)+label(201,46,'@C_1'):path('M121 138V36H188M220 36H289V155M121 88H146M194 88H227M259 88H289')+R(170,88)+C(243,88)+C(204,36)+dot(121,88)+dot(289,88)+label(204,18,'@C_2')+label(170,71,'@R_2')+label(245,69,'@C_1');
 if(n===3)s+=path('M25 138V199H33M81 199H92M124 199H134V138')+R(57,199)+C(108,199)+dot(25,138)+dot(134,138)+label(57,182,'@R_3')+label(106,180,'@C_3');
 return svg(355,219,s,'反相误差放大器及补偿网络')
}
const hz=f=>f<1000?+f.toFixed(1)+' Hz':+(f/1000).toFixed(2)+' kHz';
const opts=[10,33,4.7,1,1,6.8];
function compText(n,vals){
 const {zeros,poles,K}=response(n,vals);
 const z= n===1?'积分极点在原点。幅值斜率为 −20 dB/dec，相位恒为 −90°。':`○ @f_z1 = 1/(2π@R_2@C_1) = ${hz(zeros[0])} ｜ × @f_p1 = (@C_1 + @C_2)/(2π@R_2@C_1@C_2) = ${hz(poles[0])}`;
 const row=t=>'<div>'+t.split(/　　| ｜ /).map(f=>'<span class="factor">'+rich(f)+'</span>').join('')+'</div>';
 return '<div class="eqnote">'+row('× @f_p0 = 0 Hz　　@K = 1/[@R_1'+(n>1?'(@C_1 + @C_2)':'@C_1')+'] = '+Math.round(K)+' s⁻¹')+row(z)+(n<3?'':row('○ @f_z2 = 1/[2π(@R_1 + @R_3)@C_3] = '+hz(zeros[1])+' ｜ × @f_p2 = 1/(2π@R_3@C_3) = '+hz(poles[1])))+'</div>'
}
const inlineQuotients=[
 ['(5 V + 40 mV) / 12 V','5 V + 40 mV','12 V'],
 ['@G_c @F_m @G_vd / (1 + @T)','@G_c @F_m @G_vd','1 + @T'],['@G_vg / (1 + @T)','@G_vg','1 + @T'],['@f / @fₛ','@f','@f_s'],['Gc Fm Gvd / (1 + T)','@G_c @F_m @G_vd','1 + @T'],['Gvg / (1 + T)','@G_vg','1 + @T'],
 ['f / fₛ','@f','@f_s'],['@Cᵣ/2','@C_r','2'],['Cᵣ/2','@C_r','2'],['dv/dt','d@v','d@t'],['@V_in/(@R_i @C_f)','@V_in','@R_i @C_f'],
 ['(@C_1 + @C_2)/(2π@R_2@C_1@C_2)','@C_1 + @C_2','2π@R_2@C_1@C_2'],
 ['(@V_H − @V_L) / @R_s','@V_H − @V_L','@R_s'],['@D / (1 − @D)','@D','1 − @D']
];
function stacked(s){
 if(!s.includes('/'))return s;
 const frac=(a,b)=>'<span class="iv-quot"><span>'+a+'</span><span>'+b+'</span></span>';
 for(const [match,a,b] of inlineQuotients)if(s.includes(match))s=s.replaceAll(match,frac(a,b));
 return s.replace(/1\/(?:\[([^\]]+)\]|\((2π[^)]+)\))/g,(_,a,b)=>frac('1',a||b))
 .replace(/(@[A-Za-z]+(?:_[A-Za-z0-9]+)?|\d+(?:\.\d+)?)\s*\/\s*(@[A-Za-z]+(?:_[A-Za-z0-9]+)?|\d+(?:\.\d+)?)/g,(_,a,b)=>frac(a,b))
}
const rich=s=>stacked(s).replace(/@([A-Za-zλφΦωηβζρ]+)(?:_([A-Za-z0-9,]+))?/g,(_,v,x)=>`<var>${v}${x?'<sub>'+x+'</sub>':''}</var>`);
function compensation(n){
 const knobs=opts.slice(0,n*2).map((v,j)=>`<label>${rich('@'+(j%2?'C':'R')+'_'+(1+Math.floor(j/2)))}<input type="range" data-part="${j}" min="${v*.5}" max="${v*2}" step="${v/20}" value="${v}"><output>${v} ${j%2?'nF':'kΩ'}</output></label>`).join('');
 return `<div class="comp-pair"><div>${network(n)}<div class="knobs">${knobs}</div></div><div class="bode-box">${bode(n,opts)}</div></div><div class="bode-key">━━ 精确频响　<span>━━ 手算渐近线</span>　○ 零点　× 极点</div><div class="values">${compText(n,opts)}</div>`
}


// Resonant tank with the rectifier/load referred to its primary, under FHA.
function tank(phase){
 const on=phase===0;
 const s=src(35,29,223)+path('M35 29H168V38M168 110V144M168 216V223H35M168 127H217M297 127H327M359 127H589V152M589 200V223H168M438 127V135M438 215V223')+
  sw(168,74,90,on)+sw(168,180,90,!on)+dot(168,127)+dot(168,223)+L(257,127)+C(343,127)+L(438,175,90)+R(589,176,90)+dot(438,127)+dot(438,223)+
  label(217,68,'@Q_1')+label(217,179,'@Q_2')+label(253,91,'@L_r')+label(343,100,'@C_r')+label(477,180,'@L_m')+label(622,182,'@R_ac')+label(211,116,'@v_sw',blue)+arrow(250,155,300,155)+label(324,163,'@i_r',green)+arrow(406,153,406,199)+label(380,182,'@i_m',green)+
  label(524,153,'+')+label(524,183,'@v_p')+label(524,209,'−')+label(348,43,'@f = @f_r　　　 @L_n = 5　　　 @Q = 0.5',blue);
 return svg(660,243,s,'半桥 LLC 与基波等效负载')
}
function tankWave(phase){
 const X=t=>74+t*174;
 let s='';
 for(let i=0;i<3;i++)s+=`<rect x="${X(i+phase/2)}" y="12" width="87" height="205" fill="#e0f3ee"/>`;
 for(let j=0;j<=6;j++)s+=dash(`M${X(j/2)} 12V220`);
 // For f=fr, Zseries=0, normalized im=−cos(wt)/Ln, iR=Q sin(wt).
 ['@v_sw','@v_p','@i_r','@i_m'].forEach((a,i)=>{
  const y=42+52*i;
  s+=label(34,y+5,a)+path(`M74 ${y+(i?0:18)}H596`,light,1.3);
  let d='';
  for(let j=0;j<=360;j++){
   const t=j/120,u=2*pi*t,v=[t%1<.5?1:-1,Math.sin(u),(.5*Math.sin(u)-.2*Math.cos(u))/Math.hypot(.5,.2),-Math.cos(u)][i];
   if(i===0&&j>0&&j%60===0)d+='L'+X(t)+' '+(y+18*v);
   d+=(j?'L':'M')+X(t)+' '+(y-v*18).toFixed(2)
  }
  s+=path(d,i%2?green:blue,2)
 });
 return svg(650,248,s+[0,1,2,3].map(j=>label(X(j),241,j?(j===1?'':j)+'@T_s':'0')).join('')+label(624,241,'@t'),'谐振点基波近似')
}
function testSwitch(on){
 return svg(640,240,src(31,27,211)+path('M31 27H341V40M341 120V130M341 202V211H31M341 27H478V58M478 104V125H341M225 164H254M31 211H478V191M478 159V125')+
 sw(341,166,90,on,-1)+dot(341,27)+dot(341,125)+dot(341,211)+L(341,80,90)+diode(478,81,-90,on?ink:green)+C(478,175,90)+dot(478,125)+label(311,85,'@L')+label(510,85,'@D_F')+label(521,182,'@C_oss')+
 label(296,203,'@Q')+label(426,150,'+')+label(426,176,'@v_DS')+label(426,205,'−')+arrow(290,47,290,114)+label(268,85,'@i_L',green)+arrow(303,130,303,154)+label(288,146,'@i_D',green)+
 R(201,164)+path('M117 164H177')+path('M254 164H283V182H303',blue)+label(201,145,'@R_g')+label(111,151,'@V_drv')+label(249,194,'@v_GS',blue)+arrow(148,127,179,127)+label(162,115,'@i_g',green)+
 label(175,60,'低侧硬开关测试',ink,17),'低侧开关换流电路')
}
function gateWave(on){
 // Two periods. The gate resistor sets i_g = (v_drv - v_GS)/R_g.
 const X=t=>76+235*t;
 let s='';
 for(let k=0;k<2;k++){
  for(const [a,b] of [[.22,.36],[.64,.78]])s+='<rect x="'+X(k+a)+'" width="'+(b-a)*235+'" y="28" height="288" fill="'+((on===(a<.5))?'#ffedd4':'#e3f2fa')+'"/>';
  for(const u of [0,.16,.22,.36,.64,.78,.84])s+=dash('M'+X(k+u)+' 29V318');
 }
 const gate=[[0,0],[.10,0],[.16,.25],[.22,.4],[.36,.4],[.405,.84],[.46,1],[.58,1],[.61,.56],[.64,.4],[.78,.4],[.84,.25],[.9,0],[1,0]];
 const ig=gate.flatMap(([x,v])=>x===.1?[[x,0],[x,1]]:x===.58?[[x,0],[x,-1]]:[[x,(x>.10&&x<.58?1:0)-v]]);
 const rows=[['@i_g',ig,'+','−'],['@v_GS',gate,'@V_drv','0'],['@i_D',[[0,0],[.16,0],[.22,1],[.78,1],[.84,0],[1,0]],'@I_L','0'],
 ['@v_DS',[[0,1],[.22,1],[.36,0],[.64,0],[.78,1],[1,1]],'@V_in','0'],
 ['@p',[[0,0],[.16,0],[.22,1],[.36,0],[.64,0],[.78,1],[.84,0],[1,0]],'@V_in@I_L','0']];
 rows.forEach(([name,pts,hi,lo],i)=>{
  const y=i?74+i*59:55,h=i?42:22;
  s+=label(34,y-(i?12:0),name)+label(564,y-h+6,hi,ink,16,'start')+label(564,i?y+3:y+23,lo,ink,15,'start')+path('M76 '+y+'H548',light,1.2);
  s+=path([0,1].flatMap(k=>pts.map(([x,v])=>[X(k+x),y-h*v])).map(([x,z],j)=>(j?'L':'M')+x+' '+z).join(''),i%2?green:blue);
 });
 s+=label(X(.29),19,'开通平台',amber,16)+label(X(.71),19,'关断平台',amber,16)+label(430,19,'米勒平台区间',ink,16);
 s+=dash('M76 122.5H546',amber)+dot(X(.16),122.5,3.4,amber)+dot(X(.22),116.2,3,amber)+label(81,102,'@V_th',amber,16)+path('M88 106L113.6 122.5',amber,1.1)+label(138,95,'@V_pl',amber,16)+path('M139 98L142 116.2',amber,1.1);
 return svg(650,348,s+label(76,339,'0')+label(311,339,'@T_s')+label(546,339,'2@T_s')+label(610,339,'@t'),'栅极电流、阈值、米勒平台与开关损耗')
}
// CCM averaged equations. Fixed shunt R plus a stepped current sink. RK4, dt <= 0.8 µs.
function transient(boost,mode,near){
 const L=47e-6,C=100e-6,R=boost?12:5,Vo=boost?24:5,D=boost ? .5:5/12;
 const end=near?70:boost?1800:900,pre=end*.12,step=end/2400;
 const data=[],load=mode!==1,shift=mode===2?20:0;
 let i=boost?4:1,v=Vo;

 const fn=(i,v,d,a)=>[(boost?12-(1-d)*v:12*d-v)/L,((boost?1-d:1)*i-v/R-a)/C];
 for(let n=-288;n<=2400;n++){
  const t=n*step,d=D+(mode&&t>=shift ? .01:0),a=t>=0&&load ? .2:0,h=step*1e-6;
  if(n%4===0||n===Math.ceil(shift/step))data.push([t,100*d,a,i,(boost?1-d:1)*i,1000*(v-Vo)]);
  const k=fn(i,v,d,a),b=fn(i+h*k[0]/2,v+h*k[1]/2,d,a),c=fn(i+h*b[0]/2,v+h*b[1]/2,d,a),e=fn(i+h*c[0],v+h*c[1],d,a);
  i+=h*(k[0]+2*b[0]+2*c[0]+e[0])/6;v+=h*(k[1]+2*b[1]+2*c[1]+e[1])/6;
 }
 const X=t=>102+(t+pre)*446/(end+pre);
 const rows=[[load?2:1,load?'Δ@i_load':'@D',load?'A':'%'],...(mode===2?[[1,'@D','%']]:[]),[3,'@i_L','A'],...(boost?[[4,'@i_D,avg','A']]:[]),[5,'Δ@v_o','mV']];
 const H=rows.length*67+67;
 let s=label(X(0),18,load?'切载':'占空比阶跃',amber,16);
 rows.forEach(([j,key,u],k)=>{
  const arr=data.map(r=>r[j]),min=Math.min(...arr),max=Math.max(...arr),top=35+k*67,Y=v=>top+42*(max-v)/(max-min||1);
  const val=v=>+v.toFixed(j===5?2:3);
  s+=label(47,top+19,key)+label(47,top+39,u,ink,15)+path('M102 '+Y(arr[0])+'H548',light,1)+label(557,top+6,val(max),ink,15,'start')+label(557,top+46,val(min),ink,15,'start');
  s+=path(data.map(([t],idx)=>(idx?'L':'M')+X(t).toFixed(2)+' '+Y(arr[idx]).toFixed(2)).join(''),j===5?blue:green,2);
  if(j===5){
   const minAt=data[arr.indexOf(min)][0];
   s+=dot(X(minAt),Y(min),3.5,amber);
  }
 });
 s+=dash('M'+X(0)+' 23V'+(H-33),amber);
 if(mode===2)s+=dash('M'+X(shift)+' 24V'+(H-33),blue)+label(350,18,'20 µs 时占空比增加 0.01',blue,15);
 for(let j=0;j<=4;j++)s+=label(X(j*end/4),H-11,j*end/4,ink,15);
 s+=label(603,H-11,'@t (µs)',ink,16);
 const samples=data.map(r=>r[5]),low=Math.min(...samples),time=data[samples.indexOf(low)][0];
 const note=boost?['加负载瞬间，输出电容补足 0.2 A 缺额。固定占空比时，这一下跌由负载扰动引起，不能据此判定右半平面零点。','占空比由 0.50 增至 0.51，二极管平均电流从 2 A 降至 1.96 A。输出电压先降后升，初始斜率为 −0.4 mV/µs。','切载 20 µs 后施加正占空比阶跃。电感电流连续，二极管平均电流再次下降，电压跌落加深。此处用预设动作展示调节方向。'][mode]:'负载增加 0.2 A，电感电流连续，电容先放电。固定占空比，电阻负载提供阻尼。';
 return svg(650,H,s,'平均模型阶跃响应')+'<div class="note">'+note+' 当前窗口最低偏差 '+low.toFixed(2)+' mV，出现在 '+time.toFixed(1)+' µs。<br>开环平均模型 · 12 V 输入，'+Vo+' V 初始输出，47 µH，100 µF，'+R+' Ω。省略 ESR 和开关纹波。</div>'
}
function extra(id){
 if(id===16){
  return [svg(638,208,src(36,53,174)+path('M36 53H109M189 53H562V86M562 140V174H36M276 53V97M276 129V174M562 86l-21 27 21 27 21-27Z')+L(149,53)+C(276,113,90)+dot(276,53)+dot(276,174)+arrow(562,96,562,130)+label(149,23,'@L_f')+label(241,119,'@C_f')+label(496,120,'@P / @V')+dash('M367 18V198')+arrow(386,40,464,40)+label(427,29,'@I_in',green)+label(392,87,'+')+label(391,121,'@V')+label(393,158,'−')+arrow(330,92,300,92)+label(315,121,'@Z_source',blue)+arrow(416,92,456,92)+label(440,137,'@Z_in',blue),'输入滤波器与恒功率负载'),'输入滤波器与恒功率负载','虚线为阻抗参考面。向左看入源输出阻抗 @Z_source，向右看入后级输入阻抗 @Z_in。后级维持功率 @P 时，端电压 @V 增大会使输入电流 @I_in 减小。']
 }
 if(id===36){
  const cell=(x,n)=>path(`M${x} 35V67M${x} 115V130m-15 0h30m-23 10h16m-8 0V190`)+R(x,91,90)+label(x-35,96,'@R_'+n)+label(x-35,141,'@V_'+n);
  return [svg(620,209,cell(109,1)+cell(490,2)+path('M109 35H490M109 190H490')+arrow(209,35,364,35)+arrow(363,190,209,190)+label(286,22,'@I_circ',green)+label(300,98,'@V_1 > @V_2')+label(300,137,'@I_load = 0'),'并联电源空载环流'),'并联支路 · 空载环流','两支路均允许电流双向流动。若 @V_1 > @V_2，环流 @I_circ 由第一支路正端流出，经 @R_2 返回。']
 }
 if(id===27){
  let s=sw(511,186,90,true,-1)+path('M511 41V150M511 222V257H196M196 257V203M196 171V126H308M356 126H389M435 126H511M196 126V95M196 51V31M196 126H120V155H100M100 193H128')+
  R(332,126)+C(196,187,90)+diode(412,126)+dot(511,126)+dot(196,126)+ground(511,257)+
  `<circle cx="196" cy="73" r="22" fill="none" stroke="${ink}" stroke-width="2"/>`+arrow(196,62,196,85)+triangle(28,173,'CMP','+')+path('M28 173H12')+
  label(196,20,'@V_CC')+label(252,78,'@I_chg')+label(243,112,'@v_DESAT',blue)+label(332,107,'@R_d')+label(412,103,'@D_s')+label(234,193,'@C_b')+label(143,202,'@V_th')+label(511,28,'漏极')+label(463,188,'@Q')+label(595,193,'@v_DS')+label(61,240,'故障输出',ink,16);
  return [svg(640,286,s,'DESAT 导通压降检测'),'DESAT · 隔离次级检测电路','功率管 @Q 导通后，检测二极管 @D_s 将 @v_DESAT 钳位在 @v_DS 与检测支路压降之和。故障时 @D_s 截止，@I_chg 给 @C_b 充电。电压越过 @V_th 后比较器翻转。省略关断放电与隔离回传支路。']
 }
 if(id===37){
  const s=path('M50 47H186V60M186 140V150M186 222V233H50V156M50 124V47M213 48V146M223 48V146M253 47V60M253 140V233H516V145M253 47H327M373 47H516V135M500 135H532M508 145H524')+L(186,100,90)+L(253,100,-90)+dot(172,57,4)+dot(267,145,4)+C(50,140,90)+diode(350,47)+sw(186,186,90,true,-1)+label(86,147,'@C_b')+label(78,79,'+ @V_b')+label(138,105,'@N_p')+label(291,105,'@N_s')+label(137,189,'@Q_r')+label(348,26,'@D_r')+label(563,145,'@V_in')+arrow(401,47,470,47)+label(436,29,'@i_r',green);
  return [svg(630,253,s,'反激回收支路'),'有源吸收 · 反激回收支路','仅画回收阶段的等效电路。@Q_r 导通时缓冲电容 @C_b 向励磁电感传能，关断后 @D_r 导通，回收电流 @i_r 流向输入母线 @V_in。']
 }
 if(id===43){
  const s=src(39,61,237)+path('M39 61H164V80M164 73V80M213 80V61H543V125M543 173V237H39M164 80H213M160 89H218M189 99V188H226M373 61V93M373 141V177M373 225V237M373 168H298M298 208H326M459 61V133M459 165V237M164 61V29H166M212 29H213V61')+
   diode(189,29,180)+dot(164,61)+dot(213,61)+dot(373,61)+dot(373,237)+dot(373,168)+dot(459,61)+dot(459,237)+R(373,117,90)+R(373,201,90)+R(543,149,90)+C(459,149,90)+triangle(226,188,'EA','+')+'<circle cx="189" cy="94" r="5" fill="white" stroke="#163c5b" stroke-width="2"/>'+label(122,105,'PMOS',blue)+label(407,124,'@R_a')+label(407,208,'@R_b')+label(335,156,'@v_fb')+label(344,225,'@V_ref')+label(493,154,'@C_o')+label(572,154,'@R')+label(572,66,'@V_o')+label(216,145,'@v_g',blue)+arrow(411,47,488,47)+label(445,34,'@I_o',green);
  return [svg(620,256,s,'LDO 直流调节回路'),'LDO · 线性调整管与分压反馈','PMOS 工作在线性稳压回路中。@V_o 下降时，分压反馈 @v_fb 降低，误差放大器拉低栅极电压 @v_g，调整管电流增大。省略偏置与补偿支路。']
 }
}


const names={tank:'半桥 LLC',gate:'硬开关换流',basic:'同步 Buck',vm:'电压模式',avg:'平均电流',peak:'峰值电流',hys:'电流滞环',cot:'恒定导通时间',v2:'V² 控制',dcm:'断续导通',boost:'Boost',inv:'反相',four:'四开关',sepic:'SEPIC',fly:'反激',forward:'单管正激',crm:'临界导通'};
const notes={
 tank:'图示副边整流器与负载折算为 @R_ac。取 @f_s = @f_r，@L_n = @L_m / @L_r = 5，@Q = 0.5。@v_sw 为桥臂方波，其余三行为基波近似。@i_r = @i_m + @v_p / @R_ac。实际死区换流还需核对输出电容电荷。',
 gate:'以电感电流 @i_L 近似恒定的钳位感性负载为例。开通时 @i_D 上升，米勒平台期间 @v_DS 下降。关断时电压先升高，电流再转入 @D_F。@p = @v_DS @i_D，图示忽略振铃与反向恢复，换流时间放大。',
 basic:'@Q_1 导通时，@v_L = @V_in − @V_o。@Q_2 续流时，@v_L = −@V_o。电容电流 @i_C = @i_L − @i_o。电流箭头表示参考方向。',
 dcm:'负载 0.20 A，@D ≈ 0.335，@V_o / @V_in = 5/12。续流结束后两管关断，@i_L = 0，@v_L = 0。忽略开关节点振铃。',
 vm:'电压误差放大器输出 @v_c 接比较器正端。当 @v_c > @v_saw 时，@Q_1 导通。载波从 0 升至 @V_m，稳态占空比 @D = @v_c / @V_m。',
 avg:'电压环输出 @v_cur 为电流给定。检测电压 @R_s @i_L 经输入电阻 @R_s1 送至电流误差放大器，输出 @v_mod 与载波 @v_saw 比较。图中按周期内 @v_mod 近似不变绘制。',
 peak:'时钟 CLK 置位。比较电压 @v_s = @R_s @i_L + @m_a@t 达到指令 @v_c 时复位。斜坡在周期起点归零。示例占空比 @D = 0.7，时间 @t 自本周期起点计。',
 cot:'反馈电压 @v_fb 降至基准 @V_ref 时触发单稳态，@Q_1 导通 @t_on。图示假定反馈纹波与电感电流同相，省略最小关断时间限制。',
 hys:'当 @R_s @i_L 达到上阈值 @V_H 时复位，降至下阈值 @V_L 时置位。忽略延迟，电流纹波 Δ@I_L = (@V_H − @V_L) / @R_s。',
 v2:'以定频峰值 V² 为例。分压节点 @v_fb 直接送至快速比较器，电压环输出 @v_c 给出慢变阈值。时钟置位，@v_fb 升至 @v_c 时复位。按输出纹波与电感电流同相近似。',
 boost:'开关 @Q 导通时，@v_L = @V_in。关断时二极管 @D_1 导通，@v_L = @V_in − @V_o，@i_D = @i_L。',
 crm:'整流输入电压 @V_in 在三个周期内近似不变。@i_L 降至零时立即进入下一周期，周期平均电流为峰值 @I_max 的一半。',
 inv:'以输出上端相对公共端定义 @V_o，故 @V_o < 0。关断区间 @v_L = @V_o，二极管电流 @i_D 从输出端流向电感，负载电流与图中 @i_o 参考方向相反。',
 four:'降压区内 @Q_3 常通、@Q_4 常断，左桥臂交替导通。开关节点之间的电感电压 @v_L 在 @V_in − @V_o 与 −@V_o 间切换。',
 sepic:'连续导通且电容纹波较小时，@v_Cb ≈ @V_in。两电感分别按图示电流方向取关联极性。关断时 @i_D = @i_L1 + @i_L2，@V_o / @V_in = @D / (1 − @D)。',
 fly:'断续导通反激。@n = @N_s / @N_p，取 @V_o / @n = @V_in。导通时励磁储能，关断时副边电流 @i_s 从 @I_pk / @n 降至零。忽略漏感尖峰。',
 forward:'令 @N_r = @N_p，@n = @N_s / @N_p。导通时 @v_rect = @n@V_in。复位时 @v_p = −@V_in，@D_r 导通。复位结束后磁通 @Φ 回到初值，@D_2 继续续流。'
};
const catalog={6:['basic'],7:['basic'],8:['basic'],9:['basic','dcm'],10:['boost'],11:['inv','four','sepic'],12:['vm'],13:['vm'],14:['comp'],15:['vm'],17:['vm'],18:['vm','peak','avg'],19:['peak'],20:['cot'],21:['v2','hys'],22:['peak','vm'],23:['gate'],24:['gate'],25:['basic'],26:['gate'],29:['tank'],30:['tank'],31:['tank'],34:['tank'],35:['tank'],47:['gate'],28:['basic'],32:['fly','forward'],44:['boost'],45:['crm'],48:['basic']};
const title={14:'补偿网络与伯德图',18:'同步 Buck · 控制电路',21:'纹波反馈与阈值控制',32:'反激与正激 · 磁通复位',11:'升降压变换器 · 极性与电流方向'};
let timer=0;
function stop(){clearInterval(timer);timer=0}
function diagram(host,id,old,initial=0){
 stop();
 const list=catalog[id],comp=id===14;
 let ix=initial,phase=0,scale=0,near=false;
 const types=comp?['Ⅰ 型','Ⅱ 型','Ⅲ 型']:list.map(t=>names[t]);
 const buttons=(arr,key,idx)=>arr.map((t,i)=>`<button type="button" data-${key}="${i}" aria-pressed="${idx===i}">${t}</button>`).join('');
 host.innerHTML=`<div class="bookView"><div class="stateRow">${types.length>1?buttons(types,'kind',ix):''}</div><div class="circuit"></div><div class="switchRow"></div><div class="note"></div><div class="scaleRow"></div><div class="cycles"></div></div>`;
 const get=s=>host.querySelector('.'+s);
 function paint(reset=true){
  const type=list[ix];
  if(comp){
   get('circuit').innerHTML=compensation(ix+1);
   get('note').innerHTML=rich((ix===0?'Ⅰ型精确曲线与红色渐近线重合。':'')+'按 @G_c = @Z_f / @Z_in 绘图，反相负号已归入求和点。每个转折频率的 0.1 倍到 10 倍之间，红线按分段直线近似相位变化。原点极点无法在对数轴上标出。');
   return
  }
  const ctrl=['vm','avg','peak','cot','v2','hys'].includes(type)?type:null;
  const stages=type==='gate'?['开通','关断']:type==='tank'?['上管导通','下管导通']:type==='forward'?['导通传能','磁芯复位','复位结束']:type==='fly'?['励磁储能','副边放电','退磁结束']:type==='dcm'?['导通','续流','零电流']:id===25?['上管导通','下管续流','死区']:['导通','续流'];
  if(reset){
   get('switchRow').innerHTML=buttons(stages,'interval',phase)+'<button type="button" data-play>▷ 演示</button>';
   get('note').innerHTML=rich(notes[type]+(type==='avg'?' EAv、EAi 分别为电压、电流误差放大器；CMP 为比较器。':type==='gate'?' @V_th 为沟道开始导电的阈值，@V_pl 为米勒平台电压。橙色区间对应 @v_DS 变化；@i_g 流入栅极为正。':'')+(ctrl?' 驱动信号 @v_dri 控制高侧，低侧互补，省略驱动级和死区。':'')+(id===25?' 正电流死区内两管关断，@Q_2 的体二极管电流 @i_D2 = @i_L。图中放大死区，忽略二极管压降。':'')+([44,45].includes(id)?' 图中以整流后的瞬时电压作输入。':''));
  }
  get('switchRow').querySelectorAll('[data-interval]').forEach((b,i)=>b.setAttribute('aria-pressed',phase===i));
  const dead=phase===2&&id===25;
  const circuit=type==='gate'?testSwitch(phase===0):type==='tank'?tank(phase):ctrl||['basic','dcm'].includes(type)?buck(ctrl,phase===0,dead,phase===2&&type==='dcm'):converter(type==='crm'?'boost':type,phase);
  get('circuit').innerHTML=circuit;
  get('circuit').dataset.kind=type;
  const hasEvent=[8,10,12,13,48].includes(id);
  if(reset&&hasEvent)get('scaleRow').innerHTML=buttons(['开关周期','切载响应',...(id===10?['占空比阶跃','切载后调占空比']:[])],'scale',scale);
  if(scale){
   if(!reset&&get('cycles').querySelector('[data-near]'))return;
   get('cycles').innerHTML='<div class="cyHead">平均响应 · 以扰动时刻为零点<button data-near>'+ (near?'查看全程':'放大前 70 µs')+'</button></div>'+transient(id===10,scale-1,near);
   return
  }
  get('cycles').innerHTML='<div class="cyHead">'+(type==='gate'?'换流时序':'稳态波形')+'　<small>'+(type==='gate'?2:3)+' 个周期 · 各行独立标度</small></div>'+(type==='gate'?gateWave(phase===0):type==='tank'?tankWave(phase):timing(id===25?"dead":type,phase,id));
  if(type==='tank')get('cycles').insertAdjacentHTML('beforeend','<a href="/topics/lab/#llc/study/1" target="_blank" rel="noopener">用相同的电感比和品质因数，对照全桥 LLC 开关波形 ↗</a>');
 }
 function playButton(){get('switchRow').querySelector('[data-play]').textContent=timer?'Ⅱ 暂停':'▷ 演示'}
 host.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-scale')||b.hasAttribute('data-near')){
   stop();if(b.hasAttribute('data-scale')){scale=+b.dataset.scale;near=scale===2}else near=!near;
   paint();return
  }
  if(b.hasAttribute('data-kind')){
   stop();ix=+b.dataset.kind;phase=0;
   host.querySelectorAll('[data-kind]').forEach((a,j)=>a.setAttribute('aria-pressed',j===ix));
   if(old)old(ix);
   paint()
  }else if(b.hasAttribute('data-interval')){
   stop();if(scale){scale=0;paint()}phase=+b.dataset.interval;get('switchRow').dataset.seq=[0,2,1][phase];paint(false);playButton()
  }else if(b.hasAttribute('data-play')){
   if(scale){scale=0;paint()}if(timer)stop();else timer=setInterval(()=>{
    if(!host.isConnected||!host.offsetHeight||document.hidden){stop();playButton();return}
    const order=id===25?[0,2,1,2]:null;
    if(order){const a=get('switchRow');a.dataset.seq=(+(a.dataset.seq||0)+1)%4;phase=order[a.dataset.seq]}
    else phase=(phase+1)%host.querySelectorAll('[data-interval]').length;
    paint(false)
   },1200);
   playButton()
  }
 };
 host.oninput=e=>{
  if(!e.target.matches('[data-part]'))return;
  const vals=opts.slice();
  host.querySelectorAll('[data-part]').forEach((a,j)=>{vals[j]=+a.value;a.nextElementSibling.textContent= +vals[j].toFixed(3)+(j%2?' nF':' kΩ')});
  get('bode-box').innerHTML=bode(ix+1,vals);get('values').innerHTML=compText(ix+1,vals)
 };
 paint()
}


function mount(q,change){
 stop();
 const details=$('legacy'),host=$('plate'),more=extra(q.id),use=!!catalog[q.id]||!!more;
 details.open=false;details.hidden=!use||[6,10,11,14,25,32].includes(q.id);
 $('legacyBody').hidden=false;
 if(use){
  details.append($('legacyBody'));
  host.hidden=false;
  if(more){$('caption').textContent=more[1];host.innerHTML='<div class="bookView"><div class="circuit">'+more[0]+'</div><div class="note">'+rich(more[2])+'</div></div>';return}
  $('caption').textContent=title[q.id]||names[catalog[q.id][0]]+' · 电路与波形';
  const initial=({14:2,18:2,32:1})[q.id]||0;
  const sync=i=>{
   const map={9:[0,0],11:[0,2,0],21:[0,0],32:[0,2]};
   change(Math.min(map[q.id]?.[i]??i,Math.max(0,$('stages').childElementCount-1)))
  };
  diagram(host,q.id,sync,initial);sync(initial);
 }else{
  host.hidden=true;host.replaceChildren();
  details.before($('legacyBody'))
 }
}
function zoom(){
 if($('diagram')?.classList.contains("in-trace")){const copy=document.querySelector(".trace-output").cloneNode(true);$("magnify").replaceChildren(copy);$("bigTitle").textContent=$("caption").textContent;$("bigDesc").textContent="";$("big").showModal();return}
 const host=$('plate'),use=!host.hidden;
 const clone=(use?host:$('drawing')).cloneNode(true);clone.removeAttribute('id');
 clone.querySelectorAll('button').forEach(n=>n.remove());clone.querySelectorAll('input').forEach(n=>n.remove());
 $('magnify').replaceChildren(clone);$('bigTitle').textContent=$('caption').textContent;
 $('bigDesc').textContent=use?'':$('desc').textContent;
 $('big').showModal()
}
const terms=[
 ['输入电压','V_in'],['输出电压','V_o'],['电感电压','v_L'],['电感电流','i_L'],['输出电流','I_o'],['负载电流','i_load'],['开关周期','T_s'],['开关频率','f_s'],['周期平均电流','I_avg'],['电感量','L'],['占空比','D'],['穿越频率','f_c'],['相位裕度','φ_m'],['反馈电压','v_fb'],['基准电压','V_ref'],['导通时间','t_on'],['关断时间','t_off'],['斜坡补偿斜率','m_a'],['补偿斜率','m_a'],['环路增益','T'],['输出阻抗','Z_o'],['谐振频率','f_r'],['励磁电感','L_m'],['励磁电流','i_m'],['谐振电感','L_r'],['谐振电容','C_r'],['品质因数','Q'],['栅极电流','i_g'],['漏源电压','v_DS'],['漏极电流','i_D'],['栅源电压','v_GS'],['积分增益','K'],['谐振电流','i_r'],['峰值电流','I_pk']
];
function typography(root,id){
 if(!root)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;const nodes=[];
 while(node=walker.nextNode())if(!node.parentElement.closest('svg,math,var,button,summary,script,style,select,.bookView'))nodes.push(node);
 for(const n of nodes){
  let str=n.nodeValue.replaceAll('Iʟ','@I_L').replace(/(?<=\d)\s+(?=(?:[mknpµμM]?)(?:V|A|F|Hz|H|Ω|W|s|C|J|K|S)(?![A-Za-z]))/g,'\u00a0');
  if(!str.trim())continue;
  str=str.replace(/\b(Gvd|Gvg|Gc|Fm|Zo|Zout)\b/g,t=>'@'+t[0]+'_'+t.slice(1)).replace(/Vᵢₙ/g,'@V_in').replace(/Vₒ/g,'@V_o').replace(/Rᵢ/g,'@R_i').replace(/Cᶠ/g,'@C_f').replace(/([RQCImT])([₀₁₂₃₄₅₆₇₈₉ₐₛ])/g,(_,v,k)=>'@'+v+'_'+('0123456789as'['₀₁₂₃₄₅₆₇₈₉ₐₛ'.indexOf(k)]));
  str=str.replace(/(?<![a-zA-Z_@µμ\d])((?<!\d\s{0,3})[skKH](?!Ω)|[DLRCfnTQPλφβη]|(?<!\d\s{0,3})[VI](?=\s*[=≈]))(?![a-zA-Z_])/g,'@$1');
  if(id>=6&&id<=48){
   for(const [word,v] of terms){
    if(['导通时间','关断时间'].includes(word)&&(str.includes('固定'+word)||str.includes('二极管导通时间')))continue;
    if(word==='峰值电流'&&id!==32)continue;
    if([29,30,31,34,35].includes(id)&&word==='谐振频率')continue;
    str=str.replace(new RegExp(word+'(?!\\s*[@A-Za-z]|模式|控制|检测|指令|误差|保护|环|补偿|路径|估算|范围|增益|阶跃|纹波|放大器|尖峰|谱|采样|扰动|测量|源|限制|固定|变换器|电路|裕度|设计|波形|探头|方向|调节|上限|下限|选型|模型|通道|过高|过低|幅值|斜率|峰峰值)'),word+' @'+v+' ')
   }
  }
  str=str.replaceAll('@D 类','D 类').replace(/@(L|C)ᵣ/g,'@$1_r').replaceAll('@Lₘ','@L_m').replaceAll('@Lₙ','@L_n').replaceAll('@fₛ','@f_s');
  if(!str.includes('@')&&!str.includes('/')){n.nodeValue=str;continue;}
  str=str.replace(/(\d)\s*@([VHAKs])\b/g,'$1\u00a0$2').replace(/\s+([，。；、）])/g,'$1').replace(/ +/g,' ');const tmp=document.createElement('template');tmp.innerHTML=rich(str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'));
  n.replaceWith(tmp.content)
 }
}
// Split only between independent expressions or successive equalities. Never split a fraction.
function arrangeMath(root){
 for(const box of root.querySelectorAll('.iv-math,.cs-math')){
  if(box.classList.contains('formula-row'))continue;
  const m=box.querySelector('math'),row=m?.querySelector('semantics > mrow');
  if(!row)continue;
  const chunks=[[]];let equals=0;
  for(const t of row.children){
   const split=t.localName==='mspace'&&parseFloat(t.getAttribute('width'))>=1;
   if(split){equals=0;if(chunks.at(-1).length)chunks.push([]);continue}
   if(t.localName==='mo'&&['=','≈','⇒'].includes(t.textContent)&&equals++&&chunks.at(-1).length>1)chunks.push([]);
   chunks.at(-1).push(t)
  }
  if(chunks.length===1)continue;
  const parts=chunks.filter(g=>g.length).map(g=>{
   const block=m.cloneNode(false),line=row.cloneNode(false);
   line.append(...g);block.append(line);return block
  });
  box.classList.add('formula-row');box.replaceChildren(...parts)
 }
}
function renderText(id){
 arrangeMath($('card'));
 for(const k of ['summary','bodycopy','problem','calc','solution','ask','answer','desc'])typography($(k),id);
}
if($('big'))$('big').addEventListener('close',()=>$('magnify').replaceChildren());
window.Textbook={buck,converter,stop,mount,zoom,renderText,diagram,response,
 symbols:{path,dot,label,arrow,svg,ground,R,C,L,diode,sw,rect,group,ink,blue,green,amber,light}};
if(document.querySelector('[data-study]')){
 if($('studyBuck'))diagram($('studyBuck'),18);
 const cs=$('main');arrangeMath(cs);
 cs.querySelectorAll('.cs-block p').forEach(x=>typography(x,0))
}

})();
