// Abbreviate for the space a field has. Keep the unabridged value for focus,
// touch and pointer inspection. Formatting never feeds values into the simulation.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const meter = document.querySelector('.meter');
  const clipsText = get('clips');
  const countShort = get('clipCountCrunched');
  const tail = get('clipTail');
  const small = matchMedia('(max-width: 710px)');
  const numeric = /^[+-]?\d[\d,]*(?:\.\d+)?(?:e[+-]?\d+)?$/i;
  const cache = new WeakMap();
  const stock = /^stock\d(Price|Amount|Total|Profit)$/;
  const limits = {
    investmentBankroll:10, secValue:10, portValue:10, funds:11,
    operations:10, maxOps:10, maxStorage:10, storedPower:10,
    margin:9, processors:5, memory:5, nextTrust:11, clipmakerRate:11,
    unsoldClips:11, probeTrustDisplay:6, probeTrustUsedDisplay:6,
    maxTrustDisplay:6, performance:7, colonizedDisplay:7
  };
  const excluded = new Set(['clips','clipCountCrunched','throttleLevel']);
  const bubble = document.createElement('div');
  bubble.className = 'full-number';
  bubble.setAttribute('aria-hidden','true');
  bubble.hidden = true;
  document.body.appendChild(bubble);
  let current = null;

  function updateBubble(full) {
    if (full.length < 40 || !full.includes(',')) bubble.textContent = full;
    else bubble.replaceChildren(...full.split(/(?<=,)/).flatMap((part,i) =>
      i ? [document.createElement('wbr'),part] : [part]));
  }
  function hide() { current=null; bubble.hidden=true; }
  function show(target) {
    if (!target || !target.dataset.fullNumber) return;
    current = target;
    updateBubble(target.dataset.fullNumber);
    bubble.hidden = false;
    const r = target.getBoundingClientRect();
    const left = Math.min(innerWidth-bubble.offsetWidth-9, r.right-bubble.offsetWidth);
    bubble.style.left = Math.max(9,left)+'px';
    bubble.style.top = (r.top > bubble.offsetHeight+12 ? r.top-bubble.offsetHeight-6 : r.bottom+6)+'px';
  }
  function expose(el, full) {
    if (el.dataset.fullNumber === full) return;
    if (full) {
      if (!el.hasAttribute('data-full-number') && el !== meter) el.tabIndex = 0;
      el.dataset.fullNumber = full;
      el.setAttribute('aria-label', full);
      if (current === el) updateBubble(full);
    } else if (el.hasAttribute('data-full-number')) {
      delete el.dataset.fullNumber;
      el.removeAttribute('aria-label');
      if (el !== meter) el.removeAttribute('tabindex');
      if (current === el) hide();
    }
  }
  const find = target => target.closest?.('[data-full-number]');
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'touch') show(find(e.target));
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType !== 'touch' && current && !current.contains(e.relatedTarget)) hide();
  });
  document.addEventListener('focusin', e => show(find(e.target)));
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', e => { if (!find(e.target)) hide(); });
  document.addEventListener('click', e => show(find(e.target)));
  document.addEventListener('keydown', e => { if(e.key==='Escape') hide(); });
  document.addEventListener('scroll',hide,true);
  window.addEventListener('resize',hide);

  function shortValue(value, narrow) {
    if (!narrow) return spellf(value);
    const sign = value < 0 ? '−' : '';
    const n = Math.abs(value);
    let label = numberCruncher(n,1).replace(' ','');
    if (label.length + sign.length > 6) label = numberCruncher(n,0).replace(' ','');
    if (label.length + sign.length > 7) label = n.toExponential(1).replace('.0e','e').replace('e+','e');
    return sign + label;
  }
  Paperclips.fitNumber = (el, raw) => {
    if (excluded.has(el.id)) return raw;
    const last = cache.get(el);
    if (last?.raw === raw) return last.text;
    const narrow = stock.test(el.id);
    const limit = narrow ? 6 : (limits[el.id] || 13);
    let text = raw;
    if ((raw.length > limit || raw.includes('e+')) && numeric.test(raw)) {
      const value = Number(raw.replaceAll(',',''));
      if (Math.abs(value) >= 10000 && Number.isFinite(value)) {
        text = shortValue(value, narrow || limit <= 6);
      }
    }
    if (text !== raw || last?.text !== last?.raw) {
      expose(el, text === raw ? '' : raw);
    }
    cache.set(el,{raw,text});
    return text;
  };
  for (const el of document.querySelectorAll('.workspace span[id], .workspace td[id]')) {
    if (!el.children.length && el.textContent) setReadout(el,el.textContent);
  }

  // Keep the unit on the baseline. A long Chinese unit must not displace
  // the value or leak into the product view.
  const unit = document.createElement('span');
  unit.className = 'output-unit';
  let key = '', lastLabel = '';
  function sizeMeter() {
    const raw = clipsText.textContent;
    const short = countShort.textContent;
    const final = milestoneFlag >= 15;
    const compact = final || raw.length >= (small.matches ? 9 : 11);
    const showTail = final && dismantle >= 3;
    if (showTail) setReadout(tail, '…' + raw.slice(-3));
    if (tail.hidden === showTail) tail.hidden = !showTail;
    if (compact && short !== lastLabel) {
      const split = short.indexOf(' ');
      if (split > 0) {
        unit.textContent = short.slice(split);
        countShort.replaceChildren(short.slice(0,split), unit);
      }
      lastLabel = short;
    } else if (!compact) lastLabel = '';
    const length = compact ? short.length : raw.length;
    const limit = small.matches ? 5 : 8;
    const next = [compact,length,limit].join(':');
    if (next !== key) {
      key = next;
      meter.classList.toggle('compact', compact);
      const budget = compact ? limit*.96 : limit;
      meter.style.setProperty('--digits', Math.min(1,budget/Math.max(1,length))+'em');
    }
    expose(meter, compact ? raw : raw !== short ? short : '');
  }
  Paperclips.game.onRender(sizeMeter);
})();
