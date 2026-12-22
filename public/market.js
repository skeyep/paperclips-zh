// Derived only from the game's ledger, cash and held securities. The view keeps
// a small, in-memory price history. It never places an order or saves a quote.
(() => {
  'use strict';
  const panel = document.getElementById('investmentEngine');
  const rows = [...panel.querySelectorAll('tbody tr')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tapes = new Map();
  const history = [];
  let selected = null, visible = false, invested = false;
  let lastTotal, lastTick, oldSelection;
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
  function scale(c, lo, hi, zero) {
    const {ctx,width,height} = c;
    ctx.clearRect(0,0,width,height);
    ctx.font = '11px Consolas,monospace';
    ctx.fillStyle = '#53575a';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const high = money(hi), low = money(lo);
    const gutter = clamp(Math.max(ctx.measureText(high).width,ctx.measureText(low).width)+10,44,width*.36);
    const end = Math.floor(width-gutter);
    const y = n => hi === lo ? height/2 : 10+(hi-n)*(height-20)/(hi-lo);
    ctx.strokeStyle = '#c9cbcd';
    ctx.setLineDash([2,4]);
    for (const v of new Set([lo,hi])) {
      const py = Math.round(y(v))+.5;
      ctx.fillText(money(v),width-2,py,gutter-6);
      line(ctx,0,py,end,py);
    }
    if (zero && lo < 0 && hi > 0) {
      const py = Math.round(y(0))+.5;
      ctx.strokeStyle = '#81868a';
      line(ctx,0,py,end,py);
      if (py > 21 && py < height-21) ctx.fillText('$0',width-2,py);
    }
    ctx.setLineDash([]);
    return {end,y};
  }

  function drawReturns() {
    if (!drawable(returns) || !history.length) return;
    const {ctx,height,cursor} = returns;
    const values = history.map(p=>p.value);
    const latest = history.at(-1);
    const {end,y} = scale(returns,Math.min(0,...values),Math.max(0,...values),true);
    const span = Math.max(3,latest.time-history[0].time);
    const x = p => end-5-(latest.time-p.time)*(end-8)/span;
    const at = cursor === null ? latest : history.reduce((a,b) =>
      Math.abs(x(a)-cursor) < Math.abs(x(b)-cursor) ? a : b);
    ctx.beginPath();
    for (const p of history) ctx.lineTo(x(p),y(p.value));
    ctx.strokeStyle='#17191a';
    ctx.lineJoin='round'; ctx.lineWidth=1.85;
    ctx.stroke();
    ctx.lineTo(x(latest),y(0));ctx.lineTo(x(history[0]),y(0));ctx.closePath();
    ctx.fillStyle='#636a7318';ctx.fill();ctx.lineWidth=1;
    if (cursor !== null) {
      ctx.strokeStyle='#8b8d90';line(ctx,x(at),4,x(at),height-4);
    }
    ctx.fillStyle='#17191a';
    ctx.beginPath();ctx.arc(x(at),y(at.value),3.8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#e5d891';
    ctx.beginPath();ctx.arc(x(at),y(at.value),1.85,0,Math.PI*2);ctx.fill();
    setReadout(returns.value,signed(at.value));
    const seconds = latest.time-(cursor === null ? history[0].time : at.time);
    setReadout(returns.axis, (cursor !== null && seconds ? '−' : '')+seconds+' s');
    returns.canvas.setAttribute('aria-label','累计投资收益 '+signed(latest.value)+'，最低 '+
      signed(Math.min(...values))+'，最高 '+signed(Math.max(...values)));
  }

  function drawPrice() {
    const tape = tapes.get(selected);
    if (!drawable(candle) || !tape) return;
    const {ctx,cursor,height} = candle;
    const bars = tape.bars;
    const top = Math.max(...bars.map(b=>b.high));
    const floor = Math.min(...bars.map(b=>b.low));
    const {end,y} = scale(candle,floor,top,false);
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
    const time=Math.floor(performance.now()/1000);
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
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if (visible) paint();
  }).observe(panel);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) paint(); });
  Paperclips.game.onSlow(sample);
})();
