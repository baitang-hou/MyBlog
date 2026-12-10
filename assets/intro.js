(() => {
  'use strict';
  const root=document.documentElement, panel=document.getElementById('entry-intro');
  if(!panel)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const skip=document.getElementById('intro-skip'),replay=document.getElementById('intro-replay');
  const wheels=[...panel.querySelectorAll('.intro-wheel')],lines=[...panel.querySelectorAll('.intro-mark polyline')];
  const fill=panel.querySelector('.intro-fill'),film=panel.querySelector('.intro-film'),shine=panel.querySelector('.intro-shine');
  const hole=document.getElementById('intro-hole'),group=document.getElementById('intro-mark-group');
  const progress=panel.querySelector('[role="progressbar"]'),bar=document.getElementById('intro-bar'),state=document.getElementById('intro-state');
  const folded=[[-54,-64],[-54,64],[0,64],[48,40],[62,0],[48,-40],[0,-64],[-54,-64]];
  const straight=folded.map((_,i)=>[-196+i*56,0]);
  const clamp=n=>Math.min(1,Math.max(0,n));
  const ease=n=>n<.5?4*n*n*n:1-Math.pow(-2*n+2,3)/2;
  let raf=0,timer=0,start=0,foldStart=null,active=false,ready=document.readyState==='complete',lastProgress=0,returnFocus=null;
  const inertState=new Map();
  function points(amount){return folded.map((p,i)=>p.map((v,j)=>(straight[i][j]+(v-straight[i][j])*amount).toFixed(2)).join(',')).join(' ');}
  function draw(value){
    lastProgress=Math.max(lastProgress,Math.min(100,value));
    const n=lastProgress,ones=n%10,tens=Math.floor(n/10)%10+clamp(ones-9),hundreds=Math.floor(n/100)+clamp(n%100-99);
    [hundreds,tens,ones].forEach((v,i)=>{wheels[i].style.transform='translate3d(0,'+(-v).toFixed(3)+'em,0)';});
    progress.setAttribute('aria-valuenow',String(Math.floor(n)));bar.style.width=n+'%';
  }
  function phase(name){panel.dataset.phase=name;root.dataset.intro=name;}
  function end(){
    active=false;cancelAnimationFrame(raf);clearTimeout(timer);clearTimeout(window.deaneIntroSafety);
    root.classList.remove('is-loading');delete root.dataset.intro;panel.hidden=true;
    inertState.forEach((value,element)=>{element.inert=value;});inertState.clear();
    document.removeEventListener('keydown',onKey);
    try{sessionStorage.setItem('deane-intro-v1','1');}catch(_){}
    if(panel.contains(document.activeElement)){
      const target=returnFocus&&returnFocus.isConnected?returnFocus:document.querySelector('.hero .primary-button');
      if(target)target.focus({preventScroll:true});
    }
  }
  function onKey(event){if(event.key==='Escape'&&active){event.preventDefault();end();}}
  function frame(now){
    if(!active)return;
    const elapsed=now-start;
    if(foldStart===null){
      draw(ready?Math.min(99,elapsed/1000*100):Math.min(92,elapsed/25));
      fill.style.strokeDashoffset=String(1-lastProgress/100);
      if((ready&&elapsed>=1000)||elapsed>=3000){foldStart=now;phase('fold');state.textContent='准备进入';draw(100);}
    }
    const age=foldStart===null?0:now-foldStart;
    const fold=ease(clamp(age/650)),geometry=points(fold);
    lines.forEach(line=>line.setAttribute('points',geometry));
    film.style.opacity=String(clamp((fold-.15)/.8));fill.style.opacity=String(1-fold*.5);
    lines.forEach(line=>{line.style.strokeWidth=String(4+fold*13);});
    shine.style.opacity=age>500&&age<850?'0.9':'0';shine.style.strokeDashoffset=String(.15-1.3*ease(clamp((age-500)/350)));
    if(foldStart!==null&&age>=850){
      if(panel.dataset.phase!=='reveal')phase('reveal');
      const reveal=clamp((age-850)/950),t=ease(reveal),width=panel.clientWidth||innerWidth,height=panel.clientHeight||innerHeight;
      // A widening D-shaped aperture clears every corner before the overlay is removed.
      const base=Math.min(460,width*.8)/460,scale=base+(Math.hypot(width,height)/55-base)*t;
      const transform='translate('+width/2+' '+height/2+') scale('+scale+')';
      hole.setAttribute('points',geometry);hole.setAttribute('fill','black');hole.setAttribute('stroke-width',String(17+55*t));hole.setAttribute('transform',transform);
      group.setAttribute('transform','scale('+(scale/base)+')');group.style.opacity=String(1-clamp(reveal/.2));
      if(reveal>=1){end();return;}
    }
    raf=requestAnimationFrame(frame);
  }
  function begin(manual=false){
    if(active)end();
    if(reduced.matches){end();return;}
    panel.hidden=false;root.classList.add('is-loading');phase('load');state.textContent='准备首页';
    active=true;foldStart=null;start=performance.now();lastProgress=0;returnFocus=manual?replay:null;
    timer=setTimeout(end,5500);clearTimeout(window.deaneIntroSafety);
    group.removeAttribute('transform');group.style.opacity='1';fill.style.opacity='1';film.style.opacity='0';shine.style.opacity='0';draw(0);
    [...document.body.children].filter(el=>el!==panel&&el.tagName!=='SCRIPT').forEach(el=>{inertState.set(el,el.inert);el.inert=true;});
    document.addEventListener('keydown',onKey);scrollTo({top:0,behavior:'instant'});skip.focus({preventScroll:true});
    raf=requestAnimationFrame(frame);
  }
  window.deaneIntroAbort=end;
  window.addEventListener('load',()=>{ready=true;},{once:true});
  skip.addEventListener('click',end);
  if(replay){replay.hidden=reduced.matches;replay.addEventListener('click',()=>begin(true));}
  reduced.addEventListener('change',()=>{if(replay)replay.hidden=reduced.matches;if(reduced.matches)end();});
  window.addEventListener('pageshow',event=>{if(event.persisted)end();});
  if(root.classList.contains('is-loading'))begin();else panel.hidden=true;
})();
