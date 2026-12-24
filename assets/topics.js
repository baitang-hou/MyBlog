(() => {
  'use strict';
  const one = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const slides = all('[data-slide]'), dialog = one('dialog');
  const search = one('.search input'), empty = one('.empty');
  const storageKey = 'deane-topic-sg26';
  let index = 0, filter = 'all', saved = false, toastTimer;
  function move(next) {
    index = (next + slides.length) % slides.length;
    slides.forEach((s, i) => { s.hidden = i !== index; });
    all('.indicators button').forEach((b, i) => b.setAttribute('aria-pressed', i === index));
    one('#position').textContent = String(index + 1).padStart(2, '0');
  }
  all('[data-step]').forEach(b => b.onclick = () => move(index + Number(b.dataset.step)));
  all('[data-select]').forEach(b => b.onclick = () => move(Number(b.dataset.select)));
  one('.hero').addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    move(index + (e.key === 'ArrowRight' ? 1 : -1));
    one('.indicators [aria-pressed=true]').focus({preventScroll:true});
  });
  function normalize(str) { return str.replace(/\s/g, '').toLowerCase(); }
  function update(){
    const query = normalize(search.value);
    all('[data-filter]').forEach(b => {
      const chosen = b.dataset.filter === filter;
      b.classList.toggle('chosen', chosen);
      b.setAttribute('aria-pressed', chosen);
    });
    all('[data-save]').forEach(b => {
      b.setAttribute('aria-pressed', saved);
      b.querySelector('span').textContent = saved ? '取消收藏' : '收藏资料';
    });
    all('.card').forEach(card => {
      card.hidden = !normalize(card.dataset.search).includes(query) ||
        (filter === 'saved' && (!saved || !card.hasAttribute('data-info')));
    });
    empty.hidden = !!one('.card:not([hidden])');
    one('.empty span').textContent = query ? '没有匹配的专题。' : '还没有收藏的资料。';
  }
  all('[data-filter]').forEach(b => b.onclick = () => {filter = b.dataset.filter;update();});
  one('[data-reset]').onclick = () => {filter = 'all';search.value = '';update();search.focus();};
  search.addEventListener('input',update);
  all('[data-info]').forEach(b => b.onclick = () => dialog.showModal());
  one('.close').onclick = () => dialog.close();
  dialog.addEventListener('click',e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  function restore(){
    try { saved = localStorage.getItem(storageKey) === '1'; } catch {}
    update();
  }
  all('[data-save]').forEach(b => b.onclick = () => {
    saved = !saved;
    let msg = saved ? '已加入「我的收藏」' : '已取消收藏';
    try { if(saved)localStorage.setItem(storageKey,'1');else localStorage.removeItem(storageKey); }
    catch { msg += '，仅本页有效'; }
    update();
    if(dialog.open)dialog.close();
    one('#toast').textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {one('#toast').textContent = '';},2200);
  });
  window.addEventListener('pageshow',restore);
  window.addEventListener('storage',restore);
  restore();
})();
