// Sample actual returns and held stocks. The bounded history is for display
// only. It never changes prices, orders, balances or the simulation clock.
(() => {
  'use strict';
  const panel = document.getElementById('investmentEngine');
  const rows = [...panel.querySelectorAll('tbody tr')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tapes = new Map();
  const history = [];
  let selected = null, visible = false, invested = false;
  let lastTotal, lastTick, oldSelection;
  let timeOffset = 0;
  const money = n => (n < 0 ? '−' : '') + '$' +
    (Math.abs(n) >= 1e7 ? spellf(Math.abs(n)) : formatWithCommas(Math.abs(n)));
  const signed = n => (n > 0 ? '+' : '') + money(n);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi,n));

  function figure(name, label, height) {
    const el = document.createElement('figure');
    el.className = name;
    el.hidden = true;
    el.innerHTML = '<figcaption><b></b><span></span><small></small></figcaption><canvas role="img"></canvas>';
    panel.querySelector('.stocks').before(el);
    const canvas = el.querySelector('canvas');
    const chart = {
      el, canvas, ctx:canvas.getContext('2d'), width:0, height,
      caption:el.querySelector('b'), value:el.querySelector('span'),
      axis:el.querySelector('small'), cursor:null
    };
    chart.caption.textContent = label;
    if (!chart.ctx) return chart;
    new ResizeObserver(([entry]) => {
      const width = chart.width = Math.round(entry.contentRect.width);
      if (!width) return;
      const ratio = Math.min(2,devicePixelRatio);
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
      chart.ctx.setTransform(ratio,0,0,ratio,0,0);
      paint();
    }).observe(canvas);
    function inspect(e) {
      chart.cursor = e.clientX-canvas.getBoundingClientRect().left;
      paint();
    }
    function reset() {
      if (chart.cursor === null) return;
      chart.cursor = null;
      paint();
    }
    canvas.addEventListener('pointermove',inspect,{passive:true});
    canvas.addEventListener('pointerdown',inspect,{passive:true});
    canvas.addEventListener('pointerleave',reset);
    canvas.addEventListener('pointercancel',reset);
    return chart;
  }

  const returns = figure('returns','累计投资收益',105);
  const candle = figure('tape','',62);
  const drawable = c => c.ctx && !c.el.hidden && c.width > 65;
  const line = (ctx,x1,y1,x2,y2) => {
    ctx.beginPath();
    ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
  };
  // Shared right-hand price scale. If normal abbreviations erase the entire
  // spread, label the exact dollars, or the difference from the latest point.
  function scale(c, lo, hi, reference) {
    const {ctx,width,height} = c;
    const bottom = c === returns ? height-22 : height-10;
    ctx.clearRect(0,0,width,height);
    ctx.font = '11px Consolas,monospace';
    ctx.fillStyle = '#53575a';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    let format = money;
    if (lo !== hi && money(lo) === money(hi)) {
      const exact = n => (n < 0 ? '−' : '') + '$' + formatWithCommas(Math.abs(n));
      const widest = Math.max(ctx.measureText(exact(lo)).width,ctx.measureText(exact(hi)).width);
      format = widest <= width*.4-15 && exact(lo) !== exact(hi)
        ? exact : n => 'Δ '+signed(n-reference);
    }
    const high = format(hi), low = format(lo);
    const gutter = clamp(Math.max(ctx.measureText(high).width,ctx.measureText(low).width)+10,44,width*.4);
    const end = Math.floor(width-gutter);
    const y = n => hi === lo ? (10+bottom)/2 : 10+(hi-n)*(bottom-10)/(hi-lo);
    ctx.strokeStyle = '#c9cbcd';
    ctx.setLineDash([2,4]);
    for (const v of new Set([lo,hi])) {
      const py = Math.round(y(v))+.5;
      ctx.fillText(format(v),width-2,py,gutter-6);
      line(ctx,0,py,end,py);
    }
    if (c === returns && lo < 0 && hi > 0) {
      const py = Math.round(y(0))+.5;
      ctx.strokeStyle = '#81868a';
      line(ctx,0,py,end,py);
      if (py > 22 && py < bottom-12) ctx.fillText('$0',width-2,py);
    }
    ctx.setLineDash([]);
    return {end,y,bottom};
  }

  // Preserve true time spacing. Trim idle time before the first change and
  // focus on recent trades if an old price jump hides the current range.
  function visibleHistory(width) {
    const moves = [];
    for (let i=1; i<history.length; i++) {
      if (history[i].value !== history[i-1].value) moves.push(i);
    }
    if (!moves.length) return history;
    const count = clamp(Math.floor(width/15),12,32);
    let first = moves.at(-count) ?? moves[0];
    if (moves.length > 8) {
      const recent = moves.at(-8);
      const span = start => {
        const values = history.slice(start-1).map(p=>p.value);
        return Math.max(...values)-Math.min(...values);
      };
      if (span(recent) < span(first)*.18) first = recent;
    }
    return history.slice(first-1);
  }

  function drawReturns() {
    if (!drawable(returns) || !history.length) return;
    const {ctx,width,height,cursor} = returns;
    const points = visibleHistory(width);
    const values = points.map(p=>p.value);
    const latest = points.at(-1);
    const lo = Math.min(...values), hi = Math.max(...values);
    const {end,y,bottom} = scale(returns,lo,hi,latest.value);
    const span = latest.time-points[0].time;
    const x = p => end-5-(latest.time-p.time)*(end-8)/Math.max(1,span);
    const at = cursor === null ? latest : points.reduce((a,b) =>
      Math.abs(x(a)-cursor) < Math.abs(x(b)-cursor) ? a : b);
    if (span > 0) {
      ctx.font='10px Consolas,monospace';
      ctx.fillStyle='#606467';
      const ticks = end > 185 && span >= 4 ? [span,Math.round(span/2),0] : [span,0];
      for (const seconds of ticks) {
        ctx.textAlign = seconds === span ? 'left' : seconds ? 'center' : 'right';
        const tx = x({time:latest.time-seconds});
        ctx.fillText(seconds ? '−'+seconds+' s' : '0 s',tx,height-6);
      }
    }
    ctx.beginPath();
    for (const p of points) ctx.lineTo(x(p),y(p.value));
    ctx.strokeStyle='#17191a';
    ctx.lineJoin='round'; ctx.lineWidth=1.85;
    ctx.stroke();
    const base = y(clamp(0,lo,hi));
    ctx.lineTo(x(latest),base);ctx.lineTo(x(points[0]),base);ctx.closePath();
    const tint=ctx.createLinearGradient(0,hi<=0 ? bottom : 0,0,hi<=0 ? 0 : bottom);
    tint.addColorStop(0,'#636a7328');
    tint.addColorStop(1,'#636a7305');
    ctx.fillStyle=tint;ctx.fill();ctx.lineWidth=1;
    if (cursor !== null) {
      ctx.strokeStyle='#8b8d90';line(ctx,x(at),4,x(at),bottom+3);
    }
    ctx.fillStyle='#17191a';
    ctx.beginPath();ctx.arc(x(at),y(at.value),3.8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e5d891';
    ctx.beginPath();ctx.arc(x(at),y(at.value),1.85,0,Math.PI*2);ctx.fill();
    setReadout(returns.value,signed(at.value));
    const seconds = latest.time-(cursor === null ? points[0].time : at.time);
    returns.axis.hidden = cursor === null;
    setReadout(returns.axis,(cursor !== null && seconds ? '−' : '')+seconds+' s');
    returns.canvas.setAttribute('aria-label','累计投资收益 '+signed(latest.value)+'，近 '+span+
      ' 秒，最低 $'+formatWithCommas(lo)+'，最高 $'+formatWithCommas(hi));
  }

  function drawPrice() {
    const tape = tapes.get(selected);
    if (!drawable(candle) || !tape) return;
    const {ctx,cursor,height} = candle;
    const bars = tape.bars;
    const top = Math.max(...bars.map(b=>b.high));
    const floor = Math.min(...bars.map(b=>b.low));
    const {end,y} = scale(candle,floor,top,bars.at(-1).close);
    const dx = end / Math.max(8,bars.length);
    const index = cursor === null ? bars.length-1 :
      clamp(Math.floor((cursor-end)/dx)+bars.length,0,bars.length-1);
    const bar = bars[index];
    setReadout(candle.caption,tape.symbol);
    setReadout(candle.value,money(bar.close));
    setReadout(candle.axis,'5 s');
    candle.canvas.setAttribute('aria-label',tape.symbol+'，每根 K 线 5 秒，最高 '+money(top)+
      '，最低 '+money(floor)+'，当前 '+money(bars.at(-1).close));
    for (let i=0; i<bars.length; ++i) {
      const b=bars[i], x=Math.floor(end-(bars.length-i-.5)*dx)+.5;
      if (cursor!==null && i===index) {
        ctx.fillStyle='#e5d89155';ctx.fillRect(x-dx/2,0,dx,height);
      }
      const half=clamp(Math.floor(dx*.3),1,8);
      const a=y(b.open), z=y(b.close);
      ctx.strokeStyle='#35383b';
      line(ctx,x,y(b.high),x,y(b.low));
      const y0=Math.round(Math.min(a,z))+.5;
      const h=Math.round(Math.abs(z-a));
      if (!h) { line(ctx,x-half,y0,x+half,y0);continue; }
      ctx.fillStyle=b.close>b.open?'#fafafa':'#35383b';
      ctx.fillRect(x-half,y0,2*half,h);
      ctx.strokeRect(x-half,y0,2*half,h);
    }
  }

  function paint() {
    if (!visible || document.hidden) return;
    drawReturns();
    drawPrice();
  }
  function markSelection() {
    rows.forEach((row,i)=>{
      const s=stocks[i];
      row.classList.toggle('selected',Boolean(s && selected===s.id));
      row.tabIndex=s ? 0 : -1;
      if (s) row.setAttribute('aria-label',s.symbol+'，价格 '+money(s.price)+'，盈亏 '+s.profit);
      else row.removeAttribute('aria-label');
    });
    oldSelection=selected;
  }
  function select(i) {
    const stock=stocks[i];
    if (!stock || stock.id===selected) return;
    selected=stock.id;
    markSelection();
    paint();
  }
  rows.forEach((row,i)=>{
    row.addEventListener('pointerenter',e=>{ if (e.pointerType==='mouse') select(i); });
    row.addEventListener('focusin',()=>select(i));
    row.addEventListener('click',()=>select(i));
  });
  function trade(el, side) {
    if (!visible || reduced.matches || !el || document.hidden) return;
    el.animate([
      {backgroundColor:'#e5d891',boxShadow:'inset '+side*5+'px 0 #82784a'},
      {backgroundColor:'transparent',boxShadow:'inset 0 0 transparent'}
    ],{duration:650,easing:'ease-out'});
  }

  function sample() {
    if (!investmentEngineFlag) return;
    const time=Math.floor(performance.now()/1000)+timeOffset;
    const slot=Math.floor(time/5);
    let changed=false;
    let marketValue=0;
    for (const id of tapes.keys()) {
      if (!stocks.some(s=>s.id===id)) {
        tapes.delete(id);
        trade(document.getElementById('investmentBankroll'),-1);
        changed=true;
      }
    }
    stocks.forEach((s,i)=>{
      marketValue+=s.total;
      let tape=tapes.get(s.id);
      if (!tape) {
        tape={symbol:s.symbol,bars:[]};
        tapes.set(s.id,tape);
        if(s.age===0) trade(rows[i],1);
      }
      let b=tape.bars.at(-1);
      if (!b || b.slot!==slot) {
        b={slot,open:s.price,high:s.price,low:s.price,close:s.price};
        tape.bars.push(b);
        if(tape.bars.length>28) tape.bars.shift();
        changed=true;
      } else if (b.close!==s.price) {
        b.high=Math.max(b.high,s.price);b.low=Math.min(b.low,s.price);b.close=s.price;
        changed=true;
      }
    });
    if (!tapes.has(selected)) selected=stocks[0]?.id ?? null;
    if (changed || oldSelection!==selected) markSelection();
    // Keep the strategy controls stationary as positions open and close.
    if (stocks.length && candle.el.hidden) candle.el.hidden=false;
    if (!candle.el.hidden && candle.el.classList.contains('empty') !== !stocks.length) {
      candle.el.classList.toggle('empty',!stocks.length);
    }
    // Identical to ledger + portTotal, computed here from the same tick. Cash
    // transfers cancel out, and realised gains survive selling the last share.
    const total=ledger+(bankroll+marketValue);
    invested ||= Boolean(bankroll || ledger || stocks.length);
    if (invested && (time!==lastTick || total!==lastTotal)) {
      if (time===lastTick) history.pop();
      history.push({time,value:total});
      while (history[0].time < time-120) history.shift();
      lastTick=time; lastTotal=total;
      if (returns.el.hidden) returns.el.hidden=false;
      changed=true;
    }
    if (changed) paint();
  }
  // Keep 120 s of returns and at most 28 candles per held stock. Time is
  // measured while playing: reopening a save does not invent an idle interval.
  Paperclips.marketSnapshot = () => {
    if (!invested || !history.length) return null;
    return {
      history:history.slice(-121),
      selected,
      tapes:[...tapes].filter(([id])=>stocks.some(s=>s.id===id))
        .map(([id,tape])=>({id,bars:tape.bars.slice(-28)}))
    };
  };
  Paperclips.restoreMarket = view => {
    history.length = 0;
    tapes.clear();
    oldSelection = selected = null;
    invested = false;
    lastTick = lastTotal = undefined;
    timeOffset = 0;
    returns.el.hidden = candle.el.hidden = true;
    if (!investmentEngineFlag || !Array.isArray(view?.history)) return;
    for (const p of view.history.slice(-121)) {
      if (!Number.isSafeInteger(p?.time) || p.time < 0 || !Number.isFinite(p.value)) continue;
      if (history.length && p.time <= history.at(-1).time) continue;
      history.push({time:p.time,value:p.value});
    }
    if (!history.length) return;
    lastTick = history.at(-1).time;
    lastTotal = history.at(-1).value;
    timeOffset = lastTick - Math.floor(performance.now()/1000);
    invested = true;
    returns.el.hidden = false;
    const slot = Math.floor(lastTick / 5);
    if (Array.isArray(view.tapes)) {
      for (const entry of view.tapes.slice(0, rows.length)) {
        const stock = stocks.find(s => s.id === entry?.id);
        if (!stock || !Array.isArray(entry.bars)) continue;
        const bars = entry.bars.slice(-28).filter(b=>Number.isSafeInteger(b?.slot) &&
          b.slot <= slot && [b.open,b.close,b.low,b.high].every(Number.isFinite) &&
          b.low <= Math.min(b.open,b.close) && b.high >= Math.max(b.open,b.close));
        if (bars.length) tapes.set(stock.id,{symbol:stock.symbol,bars});
      }
    }
    selected = view.selected ?? null;
    sample();
    paint();
  };
  Paperclips.restoreMarket(Paperclips.marketView);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if (visible) paint();
  }).observe(panel);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) paint(); });
  Paperclips.game.onSlow(sample);
})();
