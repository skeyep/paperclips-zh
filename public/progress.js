// The five existing keys still form one slot. Publish saveGame last, and
// restore the previous values if the browser rejects any of the writes.
const progressStore = (() => {
  'use strict';
  let expected, paused = false, issue = '';
  const keys = ['saveProjectsUses', 'saveProjectsFlags', 'saveProjectsActive', 'saveStratsActive', 'saveGame'];

  function valid(data, slot = '') {
    try {
      const [uses, flags, active, strategies, game] = keys.map(key => JSON.parse(data[key + slot]));
      if (![uses, flags, active, strategies, game.incomeTracker, game.battles, game.battleNumbers,
            game.qChips, game.stocks].every(Array.isArray)) return false;
      if (game.resetFlag != null && game.resetFlag != 2) return false;
      if (uses.length !== flags.length || !flags.length || !strategies.length) return false;
      if (!active.every(id => typeof id === 'string')) return false;
      if (!game.qChips.every(q => q && Number.isFinite(q.waveSeed)) || game.qChips.length !== 10) return false;
      if (game.stocks.length > stockPriceElements.length || !game.stocks.every(s =>
          s && typeof s.symbol === 'string' && [s.amount,s.price,s.total,s.profit].every(Number.isFinite))) return false;
      return [game.clips, game.wire, game.funds, game.margin, game.processors, game.memory, game.operations,
              game.qChipCost, game.trust, game.yomi, game.tourneyCost, game.probeTrust].every(Number.isFinite);
    } catch {
      return false;
    }
  }

  function write(data) {
    const old = Object.keys(data).map(key => [key, localStorage.getItem(key)]);
    let written = 0;
    try {
      for (const [key, prior] of old) {
        if (data[key] !== prior) {
          if (data[key] === null) localStorage.removeItem(key);
          else localStorage.setItem(key, data[key]);
        }
        written++;
      }
    } catch (err) {
      for (const [key, prior] of old.slice(0,written).reverse()) {
        if (prior === null) localStorage.removeItem(key);
        else localStorage.setItem(key, prior);
      }
      throw err;
    }
  }

  function notice(message) {
    if (issue === message) return;
    issue = message;
    displayMessage(message);
  }

  function start() {
    try {
      expected = localStorage.getItem('saveGame');
      if (expected !== null) {
        const data = Object.fromEntries(keys.map(k => [k,localStorage.getItem(k)]));
        if (!valid(data)) throw new Error('存档字段不完整');
        load();
      }
      if (hasPresige()) {
        loadPrestige();
        refresh();
      }
    } catch (err) {
      paused = true;
      console.warn('读取存档失败', err);
      notice('无法读取进度，已暂停自动保存。可导入备份。');
    }
  }

  function commit(slot = 0) {
    if (paused) return false;
    try {
      if (!slot && localStorage.getItem('saveGame') !== expected) {
        paused = true;
        notice('其他标签页已更新进度，刷新可读取。');
        return false;
      }
      const data = collectProgress(slot);
      write(data);
      if (!slot) expected = data.saveGame;
      issue = '';
      return true;
    } catch (err) {
      notice('保存失败，请检查浏览器存储空间或导出存档。');
      return false;
    }
  }

  function checkpoint() {
    if (document.readyState !== 'loading') commit();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) checkpoint();
  });
  window.addEventListener('pagehide', checkpoint);

  return {start, commit, write, valid, suspend() { paused = true; }};
})();
