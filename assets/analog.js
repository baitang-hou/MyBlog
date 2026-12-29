(()=>{
'use strict';
const {path:p,dot,label:t,arrow,svg,ground:g,R,C,L,diode,sw,rect,ink,blue,green,amber,light}=Textbook.symbols;
const $=id=>document.getElementById(id), models=window.analogModels;
const panel=$('analogPanel'),dialog=$('figDlg'),knob=$('knob'),menu=$('courseList');
let n=1,on=true;
const fmt=x=>+x.toFixed(3);
const txt=(x,y,s,c=ink)=>t(x,y,s,c,19);
const wire=(d)=>p(d,ink,2.1);
const node=(x,y)=>dot(x,y,3.6);
const terminal=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="4" stroke="'+ink+'" stroke-width="2" fill="white"/>';
const output=(x,y,s='@V_o')=>terminal(x,y)+txt(x,y-13,s,blue);
const supply=(x,y,s)=>wire('M'+(x-12)+' '+y+'h24')+txt(x,y-12,s);
const circle=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="white" stroke="'+ink+'" stroke-width="2"/>';
function source(x,name,ac=false){
 return wire('M'+x+' 55v54m0 42v54')+circle(x,130,21)
 + (ac?wire('M'+(x-13)+' 130q6 -15 13 0t13 0'):txt(x,126,'+')+txt(x,145,'−'))+txt(x,35,name);
}
const resistor=(x,y,title,vertical=false)=>R(x,y,vertical?90:0)+(vertical?t(x+16,y+6,title,ink,18,'start'):txt(x,y-17,title));
const vertical=(x,title)=>wire('M'+x+' 55v51m0 48v51')+resistor(x,130,title,true);
function divider(name,r,load,ac){
 return source(70,name,ac)+wire('M70 55H196M244 55H450M70 205H366')+resistor(220,55,r)+vertical(366,load)+node(366,55)+output(450,55)+g(366,205);
}
function npn(x,y){
 return wire('M'+x+' '+y+'h20m0 -29v58m0 -15l35 22v9m-35 -59l35 -22v-9')
 +arrow(x+39,y+26,x+55,y+36,ink)+txt(x+75,y+6,'@Q');
}
function op(x,y){
 return wire('M'+x+' '+(y-52)+'v104l103 -52z')+txt(x+16,y-19,'−')+txt(x+16,y+31,'+');
}
function noninv(r){
 return op(256,143)+wire('M256 118H160V45H257M305 45H401V143H359M401 143H458M160 118H124M76 118H48V142M256 168H129')
 +resistor(281,45,r)+resistor(100,118,'1 kΩ')+g(48,142)+node(160,118)+node(401,143)+output(129,168,'@V_i')+output(458,143);
}
function diagram(x){
 const v=fmt(x)+' '+models[n-1].unit;
 const osc=()=>source(70,n===4?'100 mV':'1 V',true);
 let a='';
 switch(n){
 case 1:a=divider('100 mV','1 kΩ',v);break;
 case 2:a=divider('4.5 V','0.5 Ω',v);break;
 case 3:{
  const tap=172-.84*x;
  a=source(70,'1 V',true)+wire('M70 55H224V88H217V172H231V88H224M224 172V205H70M224 205H399M260 '+tap+'H310V55H462')+arrow(260,tap,231,tap,ink)+vertical(399,'10 kΩ')+node(399,55)+node(224,205)+txt(165,135,'10 kΩ')+txt(271,tap-12,v,green)+g(224,205)+output(462,55);break;
 }
 case 4:a=osc()+wire('M70 55H196M228 55H450M70 205H337')+C(212,55)+txt(212,30,'1 μF')+vertical(337,'10 kΩ')+node(337,55)+g(337,205)+output(450,55);break;
 case 5:a=wire('M90 55H356V114M356 146V205H90M165 55V90M165 170V205')+L(165,130,90)+C(356,130,90)+txt(107,135,v)+txt(416,136,'10 nF')+node(165,55)+node(165,205)+terminal(90,55)+terminal(90,205)+arrow(192,76,296,76)+txt(241,105,'@i_C',green);break;
 case 6:a=osc()+wire('M70 55H130M210 55H264M296 55H390V106M390 154V205H70')+L(170,55)+C(280,55)+txt(170,25,'10 mH')+txt(280,25,'1 μF')+resistor(390,130,'10 Ω',true)+arrow(215,185,114,185)+txt(165,171,'@i',green);break;
 case 7:a=source(70,'5 V')+wire('M70 55H196M244 55H355V107M355 153V205H70')+resistor(220,55,v)+diode(355,130,90)+arrow(377,117,397,98)+arrow(384,128,404,109)+txt(407,155,'LED')+arrow(110,78,166,78)+txt(135,103,'@I_F',green);break;
 case 8:a=npn(250,148)+supply(305,38,'5 V')+wire('M305 38V46M305 94V103M305 193V208M250 148H169M121 148H60')+g(305,208)+resistor(305,70,'470 Ω',true)+resistor(145,148,v)+output(60,148,'3.3 V')+arrow(332,90,332,122)+txt(358,119,'@I_C',green);break;
 case 9:a=npn(274,131)+supply(221,35,'12 V')+wire('M145 48V35H329V36M145 96V153M145 201V216H329V213M329 86V84M329 176V165M145 131H274')
 +resistor(145,72,v,true)+resistor(145,177,'10 kΩ',true)+resistor(329,60,'3.3 kΩ',true)+resistor(329,189,'1 kΩ',true)+node(145,131)+node(221,35)+g(238,216);break;
 case 10:a=wire('M96 55H449M96 205H375M96 55V94L67 130L96 166L125 130L96 94M96 166V205')+arrow(96,110,96,150,ink)+txt(161,137,'@g_m @v_be')+vertical(239,'2.2 kΩ')+vertical(375,v)+node(239,55)+node(239,205)+node(375,55)+output(449,55)+g(239,205);break;
 case 11:a=source(98,'2 V 峰值',true)+wire('M98 55H340M98 205H340')+vertical(340,v)+arrow(157,77,259,77)+txt(207,103,'@i_o',green)+txt(217,165,'扬声器等效负载');break;
 case 12:a=source(74,'12 V')+wire('M74 55H385V62M385 108V119H263V124M263 55V67M263 103V119M263 196V205H74M225 176H130')+circle(263,85,18)+txt(263,92,'M')+diode(385,85,-90)+sw(263,160,90,on,-1)+node(263,55)+node(263,119)+txt(420,90,'@D_F')+output(130,176,'PWM')+g(263,205)+txt(316,170,'@Q');
 a+=p(on?'M74 109V55H263V67M263 103V136H243V184H263V205H74V151':'M263 103V119H385V55H263V67',green,3,'class="flow"')+arrow(202,69,202,109);break;
 case 13:a=sw(243,71,90,false,-1)+wire('M243 35V25H311V36M205 87H76M243 107V126H451M243 126V143M243 191V211H371V191M371 143V126')+g(311,36)+g(243,211)+resistor(243,167,'1 kΩ',true)+resistor(371,167,v,true)+node(243,126)+node(371,126)+output(76,87,'@v_i')+output(451,126,'@v_o')+txt(172,57,'@Q');break;
 case 14:a=osc()+wire('M70 55H196M244 55H450M70 205H337M337 55V114M337 146V205')+C(337,130,90)+txt(386,136,'1 nF')+resistor(220,55,'10 kΩ')+node(337,55)+g(337,205)+output(450,55);break;
 case 15:case 17:a=noninv(v);break;
 case 16:a=op(261,144)+wire('M261 119H197V46H272M320 46H405V144H364M405 144H460M197 119H129M81 119H40M197 119V181H129M81 181H40M261 169H237V207')+resistor(296,46,'10 kΩ')+resistor(105,119,'10 kΩ')+resistor(105,181,'20 kΩ')+node(197,119)+node(405,144)+g(237,207)+output(40,119,'@V_1')+output(40,181,'@V_2')+output(460,144);break;
 case 18:a=op(271,107)+wire('M271 82H238V38H411V107H374M411 107H463M271 132H124M76 132H36M166 132V159M166 191V209')+resistor(100,132,'15.9 kΩ')+C(166,175,90)+txt(219,182,'10 nF')+node(166,132)+node(411,107)+output(36,132,'@V_i')+g(166,209)+output(463,107);break;
 case 19:a=wire('M45 55H124M170 55H451M240 55V114M240 146V205H353')+diode(147,55)+txt(147,29,'理想整流')+C(240,130,90)+txt(190,136,'1 μF')+vertical(353,'100 kΩ')+node(240,55)+node(353,55)+g(240,205)+output(45,55,'@V_i')+output(451,55);break;
 case 20:a=divider('2 V','50 Ω',v,true);break;
 case 21:a=wire('M120 63V39H363V63M120 111V151M363 111V151M120 199V213H363V199M120 131H188M363 131H295')+supply(237,39,'5 V')+node(237,39)+node(120,131)+node(363,131)+g(238,213)+R(120,87,90)+R(120,175,90)+R(363,87,90)+R(363,175,90)+txt(73,93,'@R')+txt(63,181,'@R + Δ@R')+txt(405,93,'@R')+txt(405,181,'@R')+terminal(188,131)+terminal(295,131)+txt(241,137,'+  @V_o  −',blue);break;
 case 22:a=supply(102,34,'@V_CC')+wire('M102 34V39M102 87V101M102 149V180M102 212V218M102 94H271M102 163H225V139H271M225 163H271M387 121H454')+R(102,63,90)+R(102,125,90)+C(102,196,90)+txt(156,67,'10 kΩ')+txt(155,131,v)+txt(155,203,'10 nF')+node(102,94)+node(102,163)+node(225,163)+g(102,218)+rect(271,66,116,121,'555')+txt(287,100,'7')+txt(287,146,'6')+txt(287,170,'2')+txt(371,127,'3')+output(454,121);break;
 case 23:a=wire('M116 47V107M116 153V199M352 35V42M352 90V102M352 192V199M352 96H452')+diode(116,130,90)+terminal(116,47)+terminal(116,199)+arrow(90,68,90,98)+txt(67,92,'@I_F',green)+txt(116,226,'输入回路')+supply(352,35,'5 V')+resistor(352,66,'2 kΩ',true)+npn(297,147)+arrow(156,114,250,130)+arrow(156,135,250,151)+txt(207,94,'光耦合',green)+g(352,199)+node(352,96)+output(452,96);break;
 case 24:a=source(70,v)+wire('M70 55H165M295 55H450M70 205H362M230 80V141')+rect(165,30,130,50,'线性稳压器')+vertical(362,'25 Ω')+node(362,55)+g(230,141)+g(362,205)+output(450,55,'5 V');break;
 }
 return svg(500,242,a,$('diagramTitle').textContent);
}
function curve(m,x){
 const {min,max,fn,out,scale,threshold}=m;
 const values=Array.from({length:601},(_,j)=>min+(max-min)*j/600);
 const ys=values.map(fn),low=Math.min(0,...ys),high=Math.max(0,...ys);
 const X=a=>77+380*(a-min)/(max-min),Y=b=>47+148*(high-b)/(high-low);
 let layer=t(18,25,out+' ('+scale+')',blue,19,'start');
 for(let j=0;j<=4;j++){
  const u=min+(max-min)*j/4,h=low+(high-low)*j/4;
  layer+=p('M77 '+Y(h)+'H457M'+X(u)+' 47V195','#dbe7f1',1)
   +t(67,Y(h)+6,fmt(h),ink,16,'end')+t(X(u),218,fmt(u),ink,16);
 }
 layer+=p('M77 47V195M77 '+Y(0)+'H457',light,1.4);
 if(threshold!=null)layer+=p('M77 '+Y(threshold)+'H457',amber,1.6,'stroke-dasharray="6 4"');
 layer+=p(values.map((u,i)=>(i?'L':'M')+X(u).toFixed(2)+' '+Y(ys[i]).toFixed(2)).join(''),blue,2.8);
 const y=fn(x);
 layer+=p('M77 '+Y(y)+'H'+X(x)+'V195',green,1.7,'stroke-dasharray="5 4"')+dot(X(x),Y(y),8,'white')+dot(X(x),Y(y),6,green);
 return svg(500,263,layer+txt(269,249,m.key+' ('+m.unit+')'),out+'随'+m.key+'的变化');
}
const scopes={
 3:x=>[3,'ms',1000,'@v_s','V',1,'@v_o','V',1,0],
 4:x=>[50,'ms',x,'@v_s','mV',100,'@v_o','mV',100,Math.atan(1/(2*Math.PI*.01*x))],
 6:x=>[2,'ms',x,'@v_s','V',1,'@i','mA',100,-Math.atan((2*Math.PI*x*.01-1e6/(2*Math.PI*x))/10)],
 10:x=>[3,'ms',1000,'@v_be','mV',5,'@v_o','mV',450,Math.PI],
 12:x=>[100,'μs',20000,'PWM','',1,'@v_M','V',12,0],
 13:x=>[3,'ms',1000,'@v_i','mV',100,'@v_o','mV',100,0],
 14:x=>[100,'μs',1000*x,'@v_s','V',1,'@v_o','V',1,-Math.atan(2*Math.PI*x*.01)],
 15:x=>[3,'ms',1000,'@v_i','mV',20,'@v_o','mV',650,0],
 17:x=>[100,'μs',20000,'@v_i','mV',10,'@v_o','mV',500,-Math.atan(20/models[16].fn(x))],
 18:x=>[2,'ms',x,'@v_i','V',1,'@v_o','V',1,-Math.atan(2*Math.PI*15900e-8*x)],
 22:x=>[1,'ms',1000*models[21].fn(x),'输出','V',5,'@v_C','V',5,0]
};
function timePlot(m,x){
 const [end,unit,f,inName,inUnit,vp,outName,outUnit,limit,phase]=scopes[n](x);
 const cycles=end*f*(unit==='ms'?.001:.000001);
 const drive=n===12||n===22,duty=n===12?x/100:(10+x)/(10+2*x);
 const amplitude=n===12?12:n===17?10*(1+x)/Math.hypot(1,20/m.fn(x)):m.fn(x);
 let layer='';
 for(let j=0;j<=4;j++){
  const u=77+j*95;
  layer+=p('M'+u+' 35V242','#d5e4ee',1)+t(u,267,fmt(end*j/4),ink,17);
 }
 for(let j=0;j<2;j++){
  const top=38+123*j,range=j?limit:vp,base=top+(drive?76:38),h=drive?76:38;
  const suffix=j?outUnit:inUnit;
  layer+=t(20,top-12,(j?outName:inName)+(suffix?' ('+suffix+')':''),j?green:blue,19,'start')+
   p('M77 '+top+'H457M77 '+(top+76)+'H457','#d5e4ee',1)+p('M77 '+base+'H457',light,1.2)+
   t(66,top+5,range,ink,16,'end')+t(66,top+80,drive?0:-range,ink,16,'end');
  const pts=[];
  for(let k=0;k<=1200;k++){
   const u=k/1200,angle=2*Math.PI*u*cycles,part=(u*cycles)%1;
   let val=drive?(part<duty?range:0):(j?amplitude:vp)*Math.cos(angle+(j?phase:0));
   if(j&&n===22)val=5*(part<duty?1-2/3*2**(-part/duty):2/3*2**(-(part-duty)/(1-duty)));
   pts.push((k?'L':'M')+(77+380*u).toFixed(2)+' '+(base-val*h/range).toFixed(2));
  }
  layer+=p(pts.join(''),j?green:blue,2.1);
 }
 return svg(500,307,layer+txt(267,295,'时间 ('+unit+')'),'输入输出时域对照');
}
function view(m,x){
 const time=$('timeView').getAttribute('aria-pressed')==='true'&&scopes[n];
 $('analogCurve').innerHTML=time?timePlot(m,x):curve(m,x);
 $('guide').textContent=time?(n===22?'取电源 5 V。高电平时电容充电，低电平时放电。':n===12?'上方为栅极驱动逻辑，下方为绕组端电压。':n===17?'以 20 kHz、10 mV 正弦信号观察闭环幅值与相位。':([3,10,13,15].includes(n)?'输入为 1 kHz 正弦波。':'')+'上下两行共用时间轴，幅度分别标定。'):m.guide;
}
function switchView(time){
 $('timeView').setAttribute('aria-pressed',String(time));
 $('sweepView').setAttribute('aria-pressed',String(!time));
}
$('timeView').onclick=()=>{switchView(true);render()};
$('sweepView').onclick=()=>{switchView(false);render()};
function render(){
 const m=models[n-1],x=+knob.value;
 $('knobValue').textContent=fmt(x)+' '+m.unit;
 $('analogDrawing').innerHTML=diagram(x);
 view(m,x);
 let extra='';
 if(n===2)extra=m.fn(x)<3.8?'欠压报警':'高于门限';
 if(n===8)extra=60*2.6/x>=4.8/.47?'饱和区':'放大区';
 if(n===9)extra='集电极电流 '+fmt(100*(12-m.fn(x))/431)+' mA';
 if(n===11)extra='电流峰值 '+fmt(2/x)+' A';
 if(n===12)extra='导通 '+fmt(.5*x)+' μs';
 if(n===17)extra='增益 '+(x+1)+' 倍';
 if(n===22)extra='占空比 '+fmt(100*(10+x)/(10+2*x))+'%';
 if(n===23)extra=m.fn(x)<=.8000001?'满足低电平':'未达低电平';
 if(n===24)extra='效率 '+fmt(500/x)+'%';
 $('result').textContent=m.out+' '+fmt(m.fn(x))+' '+m.scale+(extra?'　·　'+extra:'');
}
function expand(open){
 $('courseNav').classList.toggle('expanded',open);
 $('pick').setAttribute('aria-expanded',String(open));
}
function select(){
 if(dialog.open)dialog.close();
 n=Number(/^#c([1-9]|1\d|2[0-4])$/.exec(location.hash)?.[1]||1);
 const m=models[n-1],active=$('c'+n),link=menu.querySelector('[href="#c'+n+'"]');
 document.querySelectorAll('.analog article').forEach(a=>a.hidden=a!==active);
 menu.querySelector('[aria-current]')?.removeAttribute('aria-current');
 link.setAttribute('aria-current','page');
 for(const d of menu.children)d.open=d.contains(link);
 $('pick').textContent='☰　'+link.textContent.replace(/^(\d+)/,'$1　');
 expand(false);
 menu.scrollTop=link.offsetTop-menu.clientHeight/2;
 $('backSec').disabled=n===1;$('nextSec').disabled=n===models.length;
 active.querySelector('.demo').append(panel);
 window.CourseReader.follow(active.querySelector('.demo'),true);
 panel.hidden=false;panel.scrollTop=0;
 $('diagramTitle').textContent=active.querySelectorAll('h3')[2].textContent.split('· ').pop();
 $('modelNote').textContent=m.note;
 $('analogViews').hidden=!scopes[n];switchView(false);
 $('knobName').textContent=m.key;
 Object.assign(knob,{min:m.min,max:m.max,step:m.step,value:m.start});
 panel.querySelector('.gateMode')?.remove();
 if(n===12){
  const control=document.createElement('div');control.className='gateMode';
  control.innerHTML='<button>导通</button><button>续流</button>';
  const set=i=>{on=i===0;Array.from(control.children).forEach((b,j)=>{b.classList.toggle('sel',i===j);b.setAttribute('aria-pressed',i===j)});render()};
  Array.from(control.children).forEach((b,i)=>b.onclick=()=>set(i));
  $('analogDrawing').after(control);set(0);
 }
 render();
 if(location.hash.startsWith('#c'))window.scrollTo({top:$('main').querySelector('header').getBoundingClientRect().bottom+scrollY,behavior:'instant'});
}
$('pick').onclick=()=>{const opened=$('pick').getAttribute('aria-expanded')!=='true';expand(opened);if(opened)menu.scrollTop=menu.querySelector('[aria-current]').offsetTop-menu.clientHeight/2};
$('backSec').onclick=()=>location.hash='c'+(n-1);
$('nextSec').onclick=()=>location.hash='c'+(n+1);
document.addEventListener('click',e=>{if(!$('courseNav').contains(e.target))expand(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)});
$('zoomFig').onclick=()=>{dialog.append(panel);dialog.showModal();dialog.scrollTop=0};
$('shutFig').onclick=()=>dialog.close();
dialog.onclose=()=>{$('c'+n).querySelector('.demo').append(panel);$('zoomFig').focus({preventScroll:true})};
$('resetModel').onclick=()=>{knob.value=models[n-1].start;panel.querySelector('.gateMode button')?.click();render()};
knob.oninput=render;
window.addEventListener('hashchange',select);
select();
})();
