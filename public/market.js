// Read-only, per-position OHLC tape. No network feed or extra save data.
(() => {
  'use strict';
  const panel = document.getElementById('investmentEngine');
  const rows = Array.from(panel.querySelectorAll('tbody tr'));
  const chart = document.createElement('figure');
  chart.className = 'tape';
  chart.hidden = true;
  chart.innerHTML = '<figcaption><b></b><span></span><small>5 s</small></figcaption><canvas role="img"></canvas>';
  panel.insertBefore(chart, panel.querySelector('.stocks'));
  const canvas = chart.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const code = chart.querySelector('b');
  const quote = chart.querySelector('span');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tapes = new Map();
  const capacity = 28;
  let selected = null;
  let dirty = false;
  let visible = false;
  let width = 0;
  const height = 82;
  const money = n => '$' + formatWithCommas(n);

  function paint() {
    const tape = tapes.get(selected);
    if (!visible || !width || !tape || document.hidden) return;
    const bars = tape.bars;
    const price = bars.at(-1).close;
    const top = Math.max(...bars.map(b=>b.high));
    const floor = Math.min(...bars.map(b=>b.low));
    code.textContent = tape.symbol;
    quote.textContent = money(price);
    canvas.setAttribute('aria-label',tape.symbol+'，每根 K 线 5 秒，最高 '+money(top)+'，最低 '+money(floor)+'，当前 '+money(price));
    ctx.clearRect(0,0,width,height);
    const end = width-60;
    const dx = end/capacity;
    const y = n => floor===top ? height/2 : 9+(top-n)*(height-18)/(top-floor);
    ctx.font = '11px Consolas,monospace';
    ctx.fillStyle='#525659';
    ctx.textAlign='right';
    ctx.textBaseline='middle';
    ctx.fillText(money(top),width-2,y(top),54);
    if(top!==floor) ctx.fillText(money(floor),width-2,y(floor),54);
    ctx.strokeStyle='#c7cacc';
    ctx.setLineDash([2,4]);
    ctx.beginPath();
    for(const value of [floor,top,price]) {
      ctx.moveTo(0,Math.round(y(value))+.5);
      ctx.lineTo(end,Math.round(y(value))+.5);
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle='#161719';
    for (let i=0; i<bars.length; ++i) {
      const b=bars[i], cx=Math.floor(end-(bars.length-i-.5)*dx)+.5;
      const body=Math.max(2,Math.floor(dx*.67));
      const a=y(b.open), z=y(b.close);
      ctx.beginPath();ctx.moveTo(cx,y(b.high));ctx.lineTo(cx,y(b.low));ctx.stroke();
      const x=cx-Math.floor(body/2), y0=Math.round(Math.min(a,z))+.5;
      const h=Math.max(1,Math.round(Math.abs(z-a)));
      ctx.fillStyle=b.close>b.open?'#fafafa':'#17181a';
      ctx.fillRect(x,y0,body,h);
      ctx.strokeRect(x,y0,body,h);
    }
    dirty=false;
  }

  function markSelection() {
    rows.forEach((row,i)=>{
      const s=stocks[i];
      row.classList.toggle('selected',Boolean(s && selected===s.id));
      row.tabIndex=s ? 0 : -1;
      if (s) row.setAttribute('aria-label',s.symbol+'，价格 '+money(s.price)+'，盈亏 '+s.profit);
      else row.removeAttribute('aria-label');
    });
  }
  function select(i) {
    const stock=stocks[i];
    if (!stock || stock.id===selected) return;
    selected=stock.id; markSelection(); paint();
  }
  rows.forEach((row,i)=>{
    row.addEventListener('pointerenter',e=>{ if (e.pointerType==='mouse') select(i); });
    row.addEventListener('focus',()=>select(i));
    row.addEventListener('click',()=>select(i));
  });
  function trade(el, side) {
    if (!visible || reduced.matches) return;
    el.animate([
      {backgroundColor:'#e5d891',transform:'translateX('+side*4+'px)'},
      {backgroundColor:'transparent',transform:'none'}
    ],{duration:650,easing:'ease-out'});
  }
  function sample() {
    if (!investmentEngineFlag) return;
    const slot=Math.floor(performance.now()/5000);
    for (const id of tapes.keys()) {
      if (!stocks.some(s=>s.id===id)) {
        tapes.delete(id);
        trade(document.getElementById('investmentBankroll'),-1);
        dirty=true;
      }
    }
    stocks.forEach((s,i)=>{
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
        if(tape.bars.length>capacity) tape.bars.shift();
        dirty=true;
      } else if (b.close!==s.price) {
        b.high=Math.max(b.high,s.price);b.low=Math.min(b.low,s.price);b.close=s.price;
        dirty=true;
      }
    });
    if (!tapes.has(selected)) selected=stocks[0]?.id ?? null;
    if(chart.hidden!==!stocks.length) chart.hidden=!stocks.length;
    if (dirty) { markSelection(); paint(); }
  }
  new ResizeObserver(([entry])=>{
    width=Math.round(entry.contentRect.width);
    if(!width) return;
    const ratio=Math.min(2,devicePixelRatio);
    canvas.width=width*ratio;canvas.height=height*ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    paint();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)paint();
  }).observe(panel);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint();});
  Paperclips.game.onSlow(sample);
})();
