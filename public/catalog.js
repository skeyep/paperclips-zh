// UI observers have no write access to the simulation or its random stream.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const meter = document.querySelector('.meter');
  const clipsText = get('clips');
  let previousLength = -1;
  function resizeCount() {
    const digits = clipsText.textContent.length;
    if (digits === previousLength) return;
    previousLength = digits;
    const limit = innerWidth <= 710 ? 5 : 8;
    const exact = milestoneFlag >= 15;
    meter.classList.toggle('compact', digits > limit + 3 && !exact);
    meter.classList.toggle('precise', exact);
    meter.style.setProperty('--digits', Math.min(1, limit / Math.max(1, digits)) + 'em');
  }
  function resetCount() { previousLength=-1; resizeCount(); }
  new ResizeObserver(resetCount).observe(meter.parentElement);
  Paperclips.game.onRender(resizeCount);

  // Both bars use the same 0–100 scale; the striped part is the actual penalty.
  const cycles = get('stolenCycles');
  const chip = get('cycleLevel');
  const slider = get('slider');
  function sliderPaint(range) {
    const fraction = Number(range.value)/Number(range.max);
    range.style.setProperty('--position', fraction*100+'%');
    if (range===cycles) chip.textContent = range.value;
  }
  for (const range of [cycles,slider]) {
    sliderPaint(range);
    range.addEventListener('input', () => sliderPaint(range));
  }
  let lastPenalty=-1;
  Paperclips.game.onSlow(() => {
    const penalty = Math.max(0,Math.min(100,simThrottling));
    if (penalty===lastPenalty) return;
    lastPenalty=penalty;
    cycles.style.setProperty('--loss',penalty+'%');
    get('simControlPanel').classList.toggle('throttled',penalty>0);
  });

  const grid = get('tournamentStuff');
  grid.addEventListener('pointerenter', event => { if(event.pointerType==='mouse') revealGrid(); });
  grid.addEventListener('pointerleave', event => { if(event.pointerType==='mouse') revealResults(); });
  grid.addEventListener('focus', () => { if (grid.matches(':focus-visible')) revealGrid(); });
  grid.addEventListener('blur', revealResults);
  function flipGrid() {
    if (get('tournamentResultsTable').style.display==='none') revealResults();
    else revealGrid();
  }
  grid.addEventListener('pointerup', event => { if(event.pointerType!=='mouse') flipGrid(); });
  grid.addEventListener('keydown', event => {
    if (event.key==='Enter'||event.key===' ') { event.preventDefault(); flipGrid(); }
  });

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
