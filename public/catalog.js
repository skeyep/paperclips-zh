// UI observers have no write access to the simulation or its random stream.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const meter = document.querySelector('.meter');
  const slider = get('slider');
  function sliderPaint() {
    slider.style.setProperty('--position', 100 * Number(slider.value) / Number(slider.max) + '%');
  }
  sliderPaint();
  slider.addEventListener('input', sliderPaint);

  const feedback = new Map([
    ['btnMakePaperclip',['clips','wire']],['btnLowerPrice',['margin','demand']],
    ['btnRaisePrice',['margin','demand']],['btnBuyWire',['wire','funds']],
    ['btnMakeClipper',['clipmakerLevel2']],['btnMakeMegaClipper',['megaClipperLevel']],
    ['btnExpandMarketing',['marketingLvl']],['btnAddMem',['memory','maxOps']],
    ['btnAddProc',['processors']],['btnQcompute',['qCompDisplay']],
    ['btnInvest',['investmentBankroll','funds']],['btnWithdraw',['funds','investmentBankroll']],
    ['btnImproveInvestments',['investmentLevel']],['btnNewTournament',['tourneyDisplay']],
    ['btnIncreaseMaxTrust',['maxTrustDisplay']],['btnIncreaseProbeTrust',['probeTrustDisplay']]
  ]);
  const effects = new WeakMap();
  function flash(el) {
    if (reduce.matches || !el) return;
    effects.get(el)?.cancel();
    effects.set(el, el.animate([
      { backgroundColor:'#e5d891',color:'#151617' },{ backgroundColor:'transparent' }
    ],{duration:470,easing:'ease-out'}));
  }
  document.addEventListener('click', e=>{
    const button=e.target.closest('button');
    if (!button || button.disabled) return;
    for(const id of feedback.get(button.id)||[]) {
      if(id!=='clips') flash(get(id));
    }
    if (!reduce.matches && button.id==='btnMakePaperclip') {
      effects.get(meter)?.cancel();
      effects.set(meter,meter.animate(
        [{transform:'translateY(2px)',opacity:.68},{transform:'translateY(0)',opacity:1}],
        {duration:160,easing:'ease-out'}));
    }
  }, true);
  new MutationObserver(()=>flash(get('readout1'))).observe(get('readout1'),{childList:true});

  // Native cursor hotspot with contrasting outline. Keep text selection, resize
  // handles and disabled cursors native and never hide the OS cursor.
  if (fine.matches && !matchMedia('(forced-colors: active)').matches) {
    const tile = document.createElement('canvas');
    tile.width=tile.height=32;
    const c=tile.getContext('2d');
    c.lineJoin='round';
    c.lineWidth=2;
    c.fillStyle='#141516';
    c.strokeStyle='white';
    const arrow=new Path2D('M3 3L21 16L12 16L6 24Z');
    c.stroke(arrow); c.fill(arrow);
    c.fillRect(16,21,7,1.5); c.fillRect(19,18,1.5,7);
    document.documentElement.style.setProperty('--instrument','url('+tile.toDataURL()+') 3 3, auto');
  }
})();

// Fold view content independently of the simulation's unlock/display flags.
(() => {
  const get = id => document.getElementById(id);
  const extra = {
    probeDesignDiv: ['increaseProbeTrustDiv','increaseMaxTrustDiv'],
    battleCanvasDiv: ['honorDiv'],
    swarmEngine: ['swarmSliderDiv']
  };
  for (const title of document.querySelectorAll('.workspace h2')) {
    const section = title.parentElement;
    const label = title.firstChild.textContent.trim();
    const body = document.createElement('div');
    body.id = section.id + '-body';
    body.className = 'fold-body';
    while (title.nextSibling) body.appendChild(title.nextSibling);
    section.appendChild(body);
    const regions = [body, ...(extra[section.id] || []).map(get)];
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'fold';
    toggle.setAttribute('aria-controls', regions.map(el=>el.id).join(' '));
    function fold(closed) {
      for (const region of regions) region.hidden = closed;
      toggle.setAttribute('aria-expanded', String(!closed));
      toggle.setAttribute('aria-label', (closed ? '展开' : '折叠') + label);
      section.toggleAttribute('data-folded', closed);
    }
    title.appendChild(toggle);
    const key = 'paperclips:fold:' + location.pathname + ':' + section.id;
    let closed = false;
    try { closed = sessionStorage.getItem(key) === 'true'; } catch {}
    fold(closed);
    toggle.addEventListener('click', () => {
      fold(!body.hidden);
      try { sessionStorage.setItem(key, String(body.hidden)); } catch {}
    });
  }

  const flow = get('stockFlow');
  const strip = document.querySelector('.allocation');
  let last = '';
  Paperclips.game.onSlow(() => {
    const ready = revPerSecFlag === 1 && Number.isFinite(avgSales);
    if (flow.hidden === ready) flow.hidden = !ready;
    if (ready) {
      const delta = Math.round(clipRate) - Math.round(avgSales);
      const change = Math.abs(delta);
      const sign = delta < 0 ? '−' : delta > 0 ? '+' : '±';
      const quantity = change >= 1000000 ? spellf(change) : formatWithCommas(change);
      setReadout(flow,sign + quantity + '/秒');
      flow.title = '每秒产量 − 每秒平均销量';
    }
    const key = [processors,memory,trust,swarmGifts,humanFlag].join('/');
    if (key === last) return;
    last = key;
    const used = processors + memory;
    const total = Math.max(used, humanFlag ? trust : used + swarmGifts, 1);
    strip.style.setProperty('--processors', processors / total * 100 + '%');
    strip.style.setProperty('--memory', memory / total * 100 + '%');
    strip.style.setProperty('--slots', Math.min(36,total));
    strip.title = '处理器 '+ processors + ' ／ 内存 ' + memory + ' ／ 可分配 ' + (total-used);
  });

  const debit = get('debit');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let total = 0, lastCharge = -Infinity, timer, motion;
  document.addEventListener('paperclips:debit', event => {
    if (document.hidden || !get('funds').getClientRects().length) return;
    const now = performance.now();
    const burst = now - lastCharge < 580;
    total = burst ? total + event.detail : event.detail;
    lastCharge = now;
    const cost = Math.round(total * 100) / 100;
    const value = cost >= 1e7 ? spellf(cost) : formatWithCommas(cost, 2);
    setReadout(debit, '−$' + value);
    debit.hidden = false;
    if (!burst) {
      motion?.cancel();
      if (!reduce.matches) motion = debit.animate(
        [{transform:'translateY(6px)',opacity:0},{transform:'translateY(0)',opacity:1}],
        {duration:155,easing:'ease-out'});
    }
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (reduce.matches) { debit.hidden = true; return; }
      motion = debit.animate([{opacity:1},{opacity:0,transform:'translateY(-9px)'}],
        {duration:280,easing:'ease-in'});
      motion.onfinish = () => { debit.hidden = true; };
    },720);
  });
})();
