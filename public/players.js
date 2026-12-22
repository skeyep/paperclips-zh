// A public, approximate browser count for this deployment only. Never include
// a per-player identifier, a save, or a page URL in the counter request.
(() => {
  'use strict';
  if (location.origin !== 'https://skeyep.github.io' ||
      !/^\/paperclips-zh\/public\/(?:index\.html)?$/.test(location.pathname)) return;

  const key = 'skeyep_paperclips_zh_players_v1';
  const marker = 'paperclips.zh.counted';
  const label = document.getElementById('playerCount');
  let latest = -1;
  let busy = false;

  function show(n) {
    if (!Number.isSafeInteger(n) || n < 0 || n < latest) return;
    latest = n;
    label.lastElementChild.textContent = n.toLocaleString('en-US');
    label.hidden = false;
  }

  async function request(action) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 6000);
    try {
      const response = await fetch('https://countapi.mileshilliard.com/api/v1/' + action + '/' + key, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: abort.signal, keepalive: action === 'hit'
      });
      const data = await response.json();
      if (response.ok && data.key === key && /^\d+$/.test(String(data.value))) show(Number(data.value));
      if (action === 'get' && response.status === 404 && data.error === 'Key not found') show(0);
      if (action === 'hit' && response.status === 429) localStorage.removeItem(marker);
    } catch {
      // Leave the footer unchanged offline. Don't repeat an ambiguous write.
    } finally {
      clearTimeout(timer);
    }
  }

  async function register() {
    if (localStorage.getItem(marker)) return;
    localStorage.setItem(marker, '1');
    await request('hit');
  }

  async function play(event) {
    if (busy || !event.isTrusted || !(window.clips > 0) ||
        !event.target.closest('main button[onclick], main .projectButton')) return;
    busy = true;
    try {
      if (navigator.locks) await navigator.locks.request(marker, register);
      else await register();
      if (localStorage.getItem(marker)) document.removeEventListener('click', play);
    } catch {
      // No persistent storage means no reliable way to count this browser once.
      document.removeEventListener('click', play);
    } finally {
      busy = false;
    }
  }

  if (!navigator.webdriver) document.addEventListener('click', play);
  window.addEventListener('storage', e => {
    if (e.key === marker && e.newValue) setTimeout(() => request('get'), 1500);
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (!busy && latest < 0) request('get');
    }, {rootMargin: '220px'});
    observer.observe(label.parentElement);
  } else request('get');
})();
