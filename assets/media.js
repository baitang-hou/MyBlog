(() => {
  'use strict';
  // Capture before project/article error handlers so a failed primary can recover.
  function fallback(asset) {
    const url = asset && asset.dataset && asset.dataset.mediaFallback;
    if (!url || asset.dataset.mediaRetried) return false;
    asset.dataset.mediaRetried = 'true';
    if (asset.tagName.toLowerCase() === 'image') asset.setAttribute('href', url);
    else asset.src = url;
    return true;
  }
  document.addEventListener('error', event => {
    if (fallback(event.target)) event.stopImmediatePropagation();
  }, true);
  window.deaneMediaFallback = fallback;
})();
