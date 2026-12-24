// A public, approximate browser count for this deployment only. Never include
// a per-player identifier, a save, or a page URL in the counter request.
(() => {
  'use strict';
  if (location.origin !== 'https://skeyep.github.io' || location.pathname !== '/paperclips-zh/') return;

  // Keep both the pre-migration counter and the original browser marker.
  const key = 'skeyep_paperclips_zh_players_v1';
  const marker = 'paperclips.zh.counted';
  const cache = 'paperclips.zh.playerCount';
  const label = document.getElementById('playerCount');
  const title = label.title;
  const delays = [3000, 15000, 60000];
  let latest = -1;
  let retries = 0;
  let busy = false;
  let synced = false;

  function count(value) {
    if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
    return Number.isSafeInteger(value) && value >= 0 ? value : -1;
  }

  function show(n, cached = false) {
    if (n < 0 || n < latest) return;
    latest = n;
    label.lastElementChild.textContent = n.toLocaleString('en-US');
    label.title = cached ? '上次读取的累计访问浏览器数' : title;
    if (!cached) {
      try {
        if (count(localStorage.getItem(cache)) < n) localStorage.setItem(cache, String(n));
      } catch { /* Read-only visitors can still see the live total. */ }
    }
  }

  async function request(action) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 6000);
    try {
      const response = await fetch('https://countapi.mileshilliard.com/api/v1/' + action + '/' + key, {
        cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
        signal: abort.signal, keepalive: action === 'hit'
      });
      // A rate-limited write was refused. A timeout could have committed,
      // so keep the marker in that case and retry the read only.
      if (action === 'hit' && response.status === 429) localStorage.removeItem(marker);
      if (!response.ok) throw new Error('Counter unavailable');
      const data = await response.json();
      const n = count(data.value);
      if (data.key !== key || n < 0) throw new Error('Invalid counter response');
      show(n);
    } finally {
      clearTimeout(timer);
    }
  }

  async function register() {
    // Recheck inside the cross-tab lock. No durable storage means no hit.
    try {
      if (document.hidden || localStorage.getItem(marker)) return;
      localStorage.setItem(marker, '1');
    } catch { return; }
    await request('hit');
  }

  async function sync() {
    if (synced || busy || document.hidden || navigator.onLine === false) return;
    busy = true;
    try {
      // Verify that the existing key is reachable before claiming a visit.
      // A missing key must never be recreated with a fresh total.
      await request('get');
      if (!navigator.webdriver) {
        if (navigator.locks) await navigator.locks.request(marker, register);
        else await register();
      }
      synced = !document.hidden;
    } catch {
      if (latest < 0) label.title = '暂时无法读取累计访问浏览器数';
      if (retries < delays.length) setTimeout(sync, delays[retries++]);
    } finally {
      busy = false;
    }
  }

  label.hidden = false;
  try { show(count(localStorage.getItem(cache)), true); } catch { /* Storage disabled. */ }
  window.addEventListener('storage', e => {
    if (e.key === cache) show(count(e.newValue));
  });
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
})();
