(() => {
  'use strict';
  const root = document.querySelector('.project-story');
  if (!root) return;
  const area = root.querySelector('.story-scroll'), stage = root.querySelector('.story-stage');
  const buttons = [...root.querySelectorAll('[data-step]')], chapters = [...root.querySelectorAll('[data-chapter]')], worlds = [...root.querySelectorAll('[data-world]')];
  const motion = root.querySelector('#story-motion'), next = root.querySelector('#story-next'), count = root.querySelector('#story-count');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const loader = root.querySelector('.scene-loader'), assetStates = new Map();
  let active = -1, paused = reduced.matches, scheduled = false;
  try { paused = paused || localStorage.getItem('deane-project-motion') === 'paused'; } catch (_) {}
  root.classList.add('story-enhanced');
  const clamp = n => Math.max(0, Math.min(1, n));
  function assetStatus() {
    const state = assetStates.get(worlds[active]);
    loader.hidden = !state || state.ready;
    loader.textContent = state && state.failed ? '场景素材暂时无法加载，可继续阅读项目成果。' : '正在准备场景…';
  }
  function prepare(world) {
    if(assetStates.has(world)) return;
    const state = {ready:false,failed:false}; assetStates.set(world,state);
    const assets = [...world.querySelectorAll('img,image')];
    const promises = assets.map(asset=>new Promise(resolve=>{
      const pendingSrc = asset.dataset.src || asset.dataset.href;
      if(!pendingSrc && (asset.tagName.toLowerCase() !== 'img' || asset.complete)) { resolve();return; }
      asset.addEventListener('load',resolve,{once:true});
      asset.addEventListener('error',()=>{state.failed=true;resolve();},{once:true});
      if(asset.dataset.src) { asset.src=asset.dataset.src;delete asset.dataset.src; }
      if(asset.dataset.href) { asset.setAttribute('href',asset.dataset.href);delete asset.dataset.href; }
    }));
    Promise.all(promises).then(()=>{state.ready=!state.failed;assetStatus();});
  }
  function render() {
    const travel = Math.max(1, area.offsetHeight - stage.offsetHeight);
    const position = clamp(-area.getBoundingClientRect().top / travel) * 3;
    const step = Math.round(position);
    stage.style.setProperty('--progress', (position / 3 * 100) + '%');
    stage.style.setProperty('--camera-scale', String(1 + clamp(position) * .22));
    stage.style.setProperty('--system-reveal', String(clamp(position)));
    stage.style.setProperty('--explode', String(clamp((position - 2.45) / .55)));
    worlds.forEach((world, i) => {
      if(Math.abs(position-i)<.8 || i===step)prepare(world);
      const opacity = paused ? Number(i === step) : clamp(1 - Math.abs(position - i));
      world.style.opacity = String(opacity);
      world.style.visibility = opacity > .005 ? 'visible' : 'hidden';
      world.inert = i !== step;
      world.setAttribute('aria-hidden', String(i !== step));
    });
    if (step !== active) {
      active = step; stage.dataset.stage = String(step);
      chapters.forEach((chapter,i) => { chapter.hidden = i !== step; });
      buttons.forEach((button,i) => { if(i === step) button.setAttribute('aria-current','step'); else button.removeAttribute('aria-current'); });
      count.textContent = String(step + 1).padStart(2,'0') + ' / 04';
      next.textContent = step === 3 ? '查看项目成果' : '下一阶段';
    }
    assetStatus();
    scheduled = false;
  }
  function schedule() { if(!scheduled) { scheduled = true; requestAnimationFrame(render); } }
  function go(index) {
    const top = scrollY + area.getBoundingClientRect().top;
    const travel = Math.max(1, area.offsetHeight - stage.offsetHeight);
    scrollTo({top: top + travel * index / 3, behavior: paused ? 'instant' : 'smooth'});
  }
  buttons.forEach((button,i) => {
    button.addEventListener('click',()=>go(i));
    button.addEventListener('keydown',event=>{ let target; if(event.key === 'ArrowRight')target=Math.min(3,i+1); if(event.key === 'ArrowLeft')target=Math.max(0,i-1); if(event.key === 'Home')target=0; if(event.key === 'End')target=3; if(target !== undefined){event.preventDefault();buttons[target].focus();go(target);} });
  });
  next.addEventListener('click',()=>{ if(active < 3) go(active + 1); else document.getElementById('project-results').scrollIntoView({behavior:paused?'instant':'smooth'}); });
  function applyMotion(){root.classList.toggle('story-paused',paused);motion.setAttribute('aria-pressed',String(paused));motion.textContent=paused?'播放动效':'暂停动效';render();}
  motion.addEventListener('click',()=>{paused=!paused;applyMotion();try{localStorage.setItem('deane-project-motion',paused?'paused':'playing');}catch(_){} });
  reduced.addEventListener('change',event=>{if(event.matches){paused=true;applyMotion();}});
  root.querySelectorAll('[data-direction]').forEach(button=>button.addEventListener('click',()=>{root.dataset.direction=button.dataset.direction;root.querySelectorAll('[data-direction]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));}));
  root.querySelectorAll('[data-layer]').forEach(button=>button.addEventListener('click',()=>{const index=button.dataset.layer;root.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layer===index)));const label=root.querySelector('.layer-legend [data-layer="'+index+'"]');root.querySelector('#layer-description').textContent=label.dataset.info;}));
  addEventListener('scroll',schedule,{passive:true}); addEventListener('resize',schedule); addEventListener('pageshow',schedule);
  applyMotion(); render();
})();
