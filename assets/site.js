(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  // Keep the native disclosure usable even when scripts are unavailable.
  function closeWorkMenu(e) {
    const menu = document.querySelector('.work-menu[open]');
    if (!menu) return;
    if (e.type === 'keydown') {
      if (e.key !== 'Escape') return;
      menu.querySelector('summary').focus();
    } else if (menu.contains(e.target) && (e.type !== 'click' || !e.target.closest('.work-links a'))) return;
    menu.open = false;
  }
  for (const event of ['click', 'focusin', 'keydown']) document.addEventListener(event, closeWorkMenu);
  window.addEventListener('pagehide', () => {
    const menu = document.querySelector('.work-menu');
    if (menu) menu.open = false;
  });
  // Warm only the document the visitor pauses over. Leave navigation to the browser.
  const nav = $('.site-header nav');
  const connection = navigator.connection;
  if (nav && !connection?.saveData && !/2g/.test(connection?.effectiveType || '')) {
    const warmed = new Set();
    let pending;
    const cancel = () => clearTimeout(pending);
    const prepare = link => {
      cancel();
      if (!link || warmed.size >= 2 || warmed.has(link.href) ||
          link.origin !== location.origin || link.pathname === location.pathname) return;
      pending = setTimeout(() => {
        if (document.hidden || !(link.matches(':hover') || link.matches(':focus-visible'))) return;
        const hint = document.createElement('link');
        hint.rel = 'prefetch';
        hint.href = link.href;
        hint.fetchPriority = 'low';
        warmed.add(link.href);
        document.head.append(hint);
      }, 100);
    };
    nav.addEventListener('pointerover', e => {
      if (e.pointerType !== 'mouse') return;
      const link = e.target.closest('a[href]');
      if (!link?.contains(e.relatedTarget)) prepare(link);
    });
    nav.addEventListener('pointerleave', cancel);
    nav.addEventListener('focusin', e => {
      if (e.target.matches('a:focus-visible')) prepare(e.target);
    });
    nav.addEventListener('focusout', cancel);
    nav.addEventListener('pointerdown', cancel);
    window.addEventListener('pagehide', cancel);
  }
  // A deep link is also a site entry. Keep later trips home as short as any other navigation.
  if (document.body.classList.contains('inner-page')) {
    try { sessionStorage.setItem('deane-intro-v1', '1'); } catch (_) {}
  }
  const motion = $('.motion-toggle');
  if (motion) {
    const hero = $('.hero');
    if (hero && 'IntersectionObserver' in window) {
      let inView = true;
      const sync = () => hero.classList.toggle('hero-idle', !inView || document.hidden);
      new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); }).observe(hero);
      document.addEventListener('visibilitychange', sync);
      sync();
    }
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
