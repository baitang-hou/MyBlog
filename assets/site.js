(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const loader = $('#preloader');
  if (loader) {
    const progress = $('.loader-track'), bar = $('#load-bar'), number = $('#load-number');
    let last = 0;
    const update = value => { last = Math.max(last, value); bar.style.width = last + '%'; number.textContent = last + '%'; progress.setAttribute('aria-valuenow', String(last)); };
    update(70); // DOM and blocking CSS have completed before this deferred script runs.
    const finish = () => { update(100); requestAnimationFrame(() => requestAnimationFrame(() => { loader.classList.add('loader-exit'); document.documentElement.classList.remove('is-loading'); setTimeout(() => { loader.hidden = true; }, 260); })); };
    if (document.readyState === 'complete') finish(); else window.addEventListener('load', finish, { once: true });
    window.addEventListener('pageshow', e => { if (e.persisted) { loader.hidden = true; document.documentElement.classList.remove('is-loading'); } });
  }
  const motion = $('.motion-toggle');
  if (motion) {
    let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { paused = paused || localStorage.getItem('deane-motion') === 'paused'; } catch (_) {}
    const apply = () => { document.body.classList.toggle('motion-paused', paused); motion.setAttribute('aria-pressed', String(paused)); motion.setAttribute('aria-label', paused ? '播放背景动画' : '暂停背景动画'); $('.motion-label').textContent = paused ? '播放动效' : '暂停动效'; $('.motion-icon').textContent = paused ? '▷' : 'Ⅱ'; };
    apply(); motion.addEventListener('click', () => { paused = !paused; apply(); try { localStorage.setItem('deane-motion', paused ? 'paused' : 'playing'); } catch (_) {} });
  }
  const search = $('#post-search');
  if (search) {
    const rows = [...document.querySelectorAll('.post-row')], filters = [...document.querySelectorAll('.filter')];
    let topic = 'all';
    const filter = () => { const query = search.value.trim().toLocaleLowerCase(); let count = 0; rows.forEach(row => { const show = (topic === 'all' || topic === row.dataset.topic) && row.dataset.search.toLocaleLowerCase().includes(query); row.hidden = !show; if (show) count++; }); $('#result-count').textContent = '共 ' + count + ' 篇记录'; $('#no-results').hidden = count !== 0; };
    filters.forEach(button => button.addEventListener('click', () => { topic = button.dataset.filter; filters.forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); }); filter(); }));
    search.addEventListener('input', filter);
    $('#reset-search').addEventListener('click', () => { search.value = ''; filters[0].click(); search.focus(); });
    document.addEventListener('keydown', e => { if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); search.focus(); } if (e.key === 'Escape' && document.activeElement === search) { search.value = ''; filter(); search.blur(); } });
    // Browsers can restore search values when navigating back.
    window.addEventListener('pageshow', filter); filter();
  }
  const article = $('#article-content');
  if (article) {
    article.querySelectorAll('img').forEach(img => {
      const fallback = () => { if (!img.isConnected) return; const box = document.createElement('div'); box.className = 'image-fallback'; const label = document.createElement('span'); label.textContent = '这张外链图片暂时无法显示'; const link = document.createElement('a'); link.href = img.src; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = '查看原图'; box.append(label, link); img.replaceWith(box); };
      img.addEventListener('error', fallback, { once: true }); if (img.complete && !img.naturalWidth && !(window.deaneMediaFallback && window.deaneMediaFallback(img))) fallback();
    });
    const back = $('.back-top'), bar = $('.reading-progress'); let pending = false;
    const update = () => { const max = document.documentElement.scrollHeight - innerHeight; bar.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 100) + '%'; back.hidden = scrollY < 600; pending = false; };
    addEventListener('scroll', () => { if (!pending) { requestAnimationFrame(update); pending = true; } }, { passive: true });
    back.addEventListener('click', () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })); update();
  }
})();
