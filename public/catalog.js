// UI observers have no write access to the simulation or its random stream.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const meter = document.querySelector('.meter');
  // On narrow displays keep both links and saves on the same line.
  const narrow = matchMedia('(max-width: 710px)');
  function placePrestige() {
    const target = document.querySelector(narrow.matches ? '.eyebrow' : '.sources');
    target.before(get('prestigeDiv'));
  }
  narrow.addEventListener('change', placePrestige);
  placePrestige();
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
    ['btnImproveInvestments',['investmentLevel']],['btnNewTournament',['payoffKey']],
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
    // The progress strip and merged delta give continuous feedback during a hold.
    if (!button || button.disabled || button.hasAttribute('data-repeating')) return;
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
  const summaries = {
    businessDiv: () => ['funds', '资金 $' + get('funds').textContent],
    manufacturingDiv: () => ['clipmakerRate', get('clipmakerRate').textContent + '/秒'],
    creationDiv: () => dismantle >= 3 ? ['transWire', get('transWire').textContent+' 英寸'] :
      ['clipmakerRate2', get('clipmakerRate2').textContent + '/秒'],
    wireProductionDiv: () => ['nanoWire', get('nanoWire').textContent + ' 英寸'],
    spaceDiv: () => ['colonizedDisplay', get('colonizedDisplay').textContent + '%'],
    compDiv: () => humanFlag ? ['trust', '信任度 ' + get('trust').textContent] :
      ['operations', '运算量 ' + get('operations').textContent],
    swarmEngine: () => ['swarmSize', '无人机 ' + get('swarmSize').textContent],
    qComputing: () => ['qChip0', '芯片 ' + qChips.filter(c => c.active).length],
    projectsDiv: () => ['projectListTop', '可用 ' + get('projectListTop').querySelectorAll('button:enabled').length],
    investmentEngine: () => ['portValue', '总资产 $' + get('portValue').textContent],
    strategyEngine: () => ['yomiDisplay', tourneyInProg && rCounter ? get('tourneyDisplay').textContent :
      '预判值 ' + get('yomiDisplay').textContent],
    battleCanvasDiv: () => ['honorDisplay','荣誉 '+get('honorDisplay').textContent],
    powerDiv: () => ['performance', '效率 '+get('performance').textContent+'%'],
    probeDesignDiv: () => ['probeTrustDisplay', get('probeTrustUsedDisplay').textContent + ' / ' + get('probeTrustDisplay').textContent]
  };
  const closedSections = new Set();
  Paperclips.game.onSlow(() => { for (const refresh of closedSections) refresh(); });
  for (const title of document.querySelectorAll('.workspace h2')) {
    const section = title.parentElement;
    const label = title.firstChild.textContent.trim();
    const body = document.createElement('div');
    body.id = section.id + '-body';
    body.className = 'fold-body';
    while (title.nextSibling) body.appendChild(title.nextSibling);
    section.appendChild(body);
    const regions = [body, ...(extra[section.id] || []).map(get)];
    const summary = document.createElement('span');
    summary.className = 'summary';
    title.appendChild(summary);
    const summarize = summaries[section.id];
    function refresh() {
      if (!summarize) return;
      const [id, text] = summarize();
      setReadout(summary,text);
      if (summary.dataset.source !== id) summary.dataset.source = id;
      const source = get(id);
      const raw = source?.dataset.fullNumber;
      if (raw && summary.dataset.fullNumber !== raw) {
        summary.dataset.fullNumber = raw;
        summary.tabIndex = 0;
      } else if (!raw && summary.dataset.fullNumber) {
        delete summary.dataset.fullNumber;
        summary.removeAttribute('tabindex');
      }
    }
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'fold';
    toggle.setAttribute('aria-controls', regions.map(el=>el.id).join(' '));
    function fold(closed) {
      for (const region of regions) region.hidden = closed;
      if (closed) {
        closedSections.add(refresh);
        refresh();
      } else closedSections.delete(refresh);
      toggle.setAttribute('aria-expanded', String(!closed));
      toggle.setAttribute('aria-label', (closed ? '展开' : '折叠') + label);
      section.toggleAttribute('data-folded', closed);
    }
    title.appendChild(toggle);
    const foldKey = path => 'paperclips:fold:' + path + ':' + section.id;
    const key = foldKey(location.pathname);
    let closed = false;
    try {
      let state = sessionStorage.getItem(key);
      if (state === null && location.pathname === '/paperclips-zh/') {
        // A tab opened from the former public/ entry can keep its panel layout.
        state = sessionStorage.getItem(foldKey('/paperclips-zh/public/index.html'))
             ?? sessionStorage.getItem(foldKey('/paperclips-zh/public/'));
        if (state !== null) sessionStorage.setItem(key, state);
      }
      closed = state === 'true';
    } catch {}
    fold(closed);
    toggle.addEventListener('click', () => {
      fold(!body.hidden);
      try { sessionStorage.setItem(key, String(body.hidden)); } catch {}
    });
  }

  const warning = get('releaseWarning');
  if (warning?.showModal) {
    let shownTrust;
    Paperclips.warnUnusedTrust = remaining => {
      shownTrust = remaining;
      get('unusedTrust').textContent = remaining;
      if (!warning.open) warning.showModal();
    };
    // Holding Enter on the project must not activate the newly focused button.
    warning.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.repeat) event.preventDefault();
    });
    get('allocateFirst').addEventListener('click', () => {
      warning.close();
      document.querySelector('#compDiv > h2 .fold[aria-expanded="false"]')?.click();
      const hardware = document.querySelector('#compDiv .hardware');
      hardware.scrollIntoView({block:'center'});
      get('btnAddProc').focus({preventScroll:true});
    });
    get('releaseAnyway').addEventListener('click', () => {
      warning.close();
      // The simulation can award more trust while the dialog is open.
      project35.effect({confirmedTrust:shownTrust});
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
    if (warning?.open) Paperclips.warnUnusedTrust(Math.max(0,trust - used));
    const total = Math.max(used, humanFlag ? trust : used + swarmGifts, 1);
    strip.style.setProperty('--processors', processors / total * 100 + '%');
    strip.style.setProperty('--memory', memory / total * 100 + '%');
    strip.style.setProperty('--next-slot', (used < total ? 100 / total : 0) + '%');
    strip.style.setProperty('--slots', Math.min(36,total));
    strip.title = '处理器 '+ processors + ' ／ 内存 ' + memory + ' ／ 可分配 ' + (total-used);
  });
})();
