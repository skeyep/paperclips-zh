// The canvas observes completed combat ticks. Nothing here advances combat,
// changes a ship, consumes simulation randomness, or participates in a save.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const section = el('battleCanvasDiv'), dock = el('battleDock');
  const panel = el('battleInterfaceDiv'), screen = panel.querySelector('.battle-field');
  const theatre = el('battleTheatre'), zoom = el('battleZoom'), honorRow = el('honorDiv');
  const canvas = el('canvas'), sky = el('battleSky'), c = canvas.getContext('2d');
  const nearSky = el('battleDepth');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const counts = [el('probeFleet'),el('drifterFleet')];
  const bars = counts.map(n => n.nextElementSibling);
  const notice = el('battleNotice'), unscored = el('battleUnscored');
  const tau = Math.PI*2, w = battleWIDTH, h = battleHEIGHT;
  const colors = ['#f5f9ff','#ebd78b'];
  const clamp = t => Math.min(1, Math.max(0,t));
  const ease = t => 1-(1-clamp(t))**3;
  let width=0, height=0, area=0, scale=1, density=1, portrait=false;
  let visible = false, repaint = true, resized = true;
  let current = null, lastTick = -1, lastPhase = '', lastScore = false;
  let lastLeft = -1, lastRight = -1;
  let started = 0, finished = 0, lastPaint = 0;
  const pointer = {active:false,x:0,y:0,u:0,v:0,dx:0,dy:0};
  const scene = {dirty:true, name:'', id:0};

  // Move the very same canvas into the native modal. Keep the original panel
  // height in the page so zooming in and out never changes the scroll target.
  function resetPointer() { pointer.active=false; repaint=true; }
  function zoomLabel(text) {
    zoom.title = text;
    zoom.setAttribute('aria-label',text);
  }
  if (typeof theatre.showModal === 'function') {
    zoom.hidden = false;
    zoomLabel('放大战场');
    zoom.addEventListener('click', () => {
      if (theatre.open) return theatre.close();
      dock.style.height = (dock.offsetHeight + (honorRow.offsetHeight ? honorRow.offsetHeight+35 : 0))+'px';
      theatre.append(panel,honorRow);
      zoomLabel('缩小战场');
      theatre.showModal();
      resetPointer();
      resized = true;
    });
    theatre.addEventListener('click', e => {
      if (e.target===theatre) theatre.close();
    });
    theatre.addEventListener('close', () => {
      dock.append(panel);
      section.after(honorRow);
      dock.style.height = '';
      zoomLabel('放大战场');
      resetPointer();
      resized = true;
      if (section.getClientRects().length) zoom.focus({preventScroll:true});
    });
  }
  canvas.addEventListener('pointermove', e => {
    if (reduce.matches || e.pointerType==='touch') return;
    const x = (e.offsetX-width/2)/scale, y = (e.offsetY-area/2)/scale;
    pointer.x = w/2 + (portrait ? y : x);
    pointer.y = h/2 + (portrait ? -x : y);
    pointer.u = .5-e.offsetX/width;
    pointer.v = .5-e.offsetY/height;
    pointer.active = true;
    repaint = true;
  });
  canvas.addEventListener('pointerleave',resetPointer);
  canvas.addEventListener('pointercancel',resetPointer);

  function invalidate() {
    lastTick=-1;
    lastPaint=0;
    tracks.length=blasts.length=shots.length=0;
    resetPointer();
    pointer.dx=pointer.dy=0;
    sky.style.transform=nearSky.style.transform='';
  }
  reduce.addEventListener('change', invalidate);
  document.addEventListener('visibilitychange',invalidate);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible=entry.isIntersecting;
      if (!visible) invalidate();
      repaint=true;
    }).observe(screen);
  } else visible=true;
  new ResizeObserver(() => { resized=true; }).observe(screen);
  window.addEventListener('resize',()=>{ resized=true; });

  function resize() {
    width = screen.clientWidth;
    height = screen.clientHeight;
    if (!width || !height) return;
    resized=false;
    density = Math.min(2.5, Math.max(1.5,devicePixelRatio), Math.sqrt(2400000/(width*height)));
    canvas.width = Math.round(width*density);
    canvas.height = Math.round(height*density);
    // A quarter turn makes a portrait phone a larger battlefield, without
    // stretching positions or rotating the legend, result, or insignia.
    area=height-parseFloat(getComputedStyle(panel.querySelector('.battle-verdict')).height);
    portrait=area>width;
    scale=.93*Math.min(width/(portrait?h:w), area/(portrait?w:h));
    c.setTransform(scale*density,0,0,scale*density,width*density/2,area*density/2);
    if (portrait) c.rotate(tau/4);
    c.translate(-w/2,-h/2);
    scene.dirty=true;
    repaint=true;
  }

  function parallax(now) {
    const drift=(now-started)*.00034;
    const dx=(pointer.active ? pointer.u*.037 : 0)+Math.sin(drift)*.007;
    const dy=(pointer.active ? pointer.v*.037 : 0)+Math.sin(drift*.68)*.006;
    pointer.dx+=(dx-pointer.dx)*.12;
    pointer.dy+=(dy-pointer.dy)*.12;
    const x=pointer.dx*width, y=pointer.dy*height;
    sky.style.transform='translate3d('+x*.29+'px,'+y*.29+'px,0)';
    nearSky.style.transform='translate3d('+x+'px,'+y+'px,0)';
  }

  // Counts are the same scaled units as the combat grid, not global inventories.
  function counter(side, value, initial) {
    const text = value == null ? '—' : String(value);
    if (counts[side].textContent!==text) counts[side].textContent=text;
    const fraction = String(initial && value ? value/initial : 0);
    if (bars[side].style.getPropertyValue('--fraction')!==fraction)
      bars[side].style.setProperty('--fraction',fraction);
  }
  function updatePanel(fight, phase, now) {
    lastLeft=numLeftShips; lastRight=numRightShips;
    const capacity=Math.max(battleLEFTSHIPS,battleRIGHTSHIPS);
    counter(0,fight ? numLeftShips : null,capacity);
    counter(1,fight ? numRightShips : null,capacity);
    const scored = !!(fight && honorCount);
    if (phase===lastPhase && scored===lastScore) return;
    const verdict = phase==='win' || phase==='loss';
    if (verdict && lastPhase!==phase) finished=now;
    panel.dataset.phase=lastPhase=phase;
    lastScore=scored;
    const label = phase==='win' ? '胜利' : '失败';
    unscored.hidden=!verdict || scored;
    unscored.textContent=verdict && !scored ? label : '';
    const delta = phase==='win' ? '增加 '+honorReward : '减少 '+battleLEFTSHIPS;
    notice.textContent=verdict ? battleName+'，'+label+(scored ? '，荣誉'+delta : '') : '';
    repaint=true;
  }

  // Short, bounded position histories, one sample per fresh simulation step.
  const depth=12;
  const tracks=[], blasts=[], shots=[];
  function sample(now) {
    const fresh=!tracks.length;
    let hero=false, sent=0;
    for (let i=0; i<ships.length; i++) {
      const p=ships[i];
      if (fresh) tracks.push({alive:p.alive, head:0, length:0, path:new Float32Array(depth*2),
        vx:p.vx,vy:p.vy,size:1});
      const t=tracks[i];
      if (!p.alive && !t.alive) continue;
      // Dampen sudden changes in the heading, but always plot the exact position.
      const turn=reduce.matches ? 1 : .38;
      t.vx+=(p.vx-t.vx)*turn;
      t.vy+=(p.vy-t.vy)*turn;
      const cell=grid[p.gy][p.gx];
      t.size+=(1-.24*clamp((cell.numShips-2)/5)-t.size)*.3;
      t.head=(t.head+1)%depth;
      t.path[2*t.head]=p.x;
      t.path[2*t.head+1]=p.y;
      t.length=Math.min(depth,t.length+1);
      t.alive=p.alive;
      if (reduce.matches || fresh) continue;
      if (!p.alive) {
        const final=!hero && (p.team ? !numRightShips : !numLeftShips);
        explode(p,i,now,final);
        if (final) hero=true;
      }
      // Only cells containing both teams engage in the combat engine. Use a
      // nearby opponent in that same cell as a visual cue, never as a target.
      if (sent>=3 || (p.alive && (masterBattleClock+i*17)%13)) continue;
      if (cell.numShips<2) continue;
      for (let j=0;j<cell.numShips;j++) {
        const q=cell.ships[j];
        if (q.team===p.team) continue;
        if (shots.length===24) shots.shift();
        shots.push({x:q.x-q.vx*4,y:q.y-q.vy*4,tx:p.x,ty:p.y,side:q.team,time:now});
        sent++;
        break;
      }
    }
  }

  function explode(p,index,now,final) {
    if (!final) {
      // Merge near-simultaneous hits at the same location, not across the field.
      for (let i=blasts.length-1;i>=0 && now-blasts[i].time<65;i--) {
        const b=blasts[i];
        if ((b.x-p.x)**2+(b.y-p.y)**2<16) return;
      }
    }
    if (blasts.length===32) blasts.shift();
    blasts.push({time:now,x:p.x,y:p.y,dx:p.vx,dy:p.vy,angle:index*2.4,
      life:final ? 930 : 360+(index%6)*22, side:p.team, final});
  }

  function line(x,y,tx,ty) { c.moveTo(x,y); c.lineTo(tx,ty); }
  function arc(x,y,r,a=0,b=tau) { c.beginPath(); c.arc(x,y,r,a,b); c.stroke(); }

  function contrails(side) {
    const ranges = [[1,4,.43,.73],[4,8,.18,.58],[8,depth,.07,.4]];
    c.strokeStyle=colors[side];
    for (const [start,end,opacity,weight] of ranges) {
      c.globalAlpha=opacity*(ships.length>220 ? .77 : 1);
      c.lineWidth=weight;
      c.beginPath();
      for (let i=0; i<ships.length; i++) {
        const p=ships[i], t=tracks[i];
        if (p.team!==side || !p.alive || t.length<=start) continue;
        let k=(t.head-start+1+depth)%depth;
        c.moveTo(t.path[2*k],t.path[2*k+1]);
        const length=Math.min(end,t.length)-start;
        const mid=(k+depth-Math.ceil(length/2))%depth;
        k=(k+depth-length)%depth;
        c.quadraticCurveTo(t.path[2*mid],t.path[2*mid+1],t.path[2*k],t.path[2*k+1]);
      }
      c.stroke();
    }
    c.globalAlpha=1;
  }

  const dart = new Path2D('M1.6 0 L-1.1 .94 L-.54 0 L-1.1 -.94Z');
  const kite = new Path2D('M1.43 0 L-.07 1.1 L-1.24 0 L-.07 -1.1Z M.62 0 L-.07 -.48 L-.62 0 L-.07 .48Z');
  const probe = new Path2D('M1.72 0 L.21 .37 L-.86 1.01 L-1.21 .95 L-.57 .26 L-1.03 .17 L-1.03 -.17 L-.57 -.26 L-1.21 -.95 L-.86 -1.01 L.21 -.37Z');
  const drift = new Path2D('M1.52 0 L-.22 1.08 L-1.24 0 L-.22 -1.08Z M.66 0 L-.21 -.52 L-.67 0 L-.21 .52Z');
  const facets = [new Path2D('M1.72 0 L.21 .37 L-.86 1.01 L-1.21 .95 L-.57 .26 L-1.03 .17 L-1.03 0Z'),
    new Path2D('M1.52 0 L-.22 1.08 L-1.24 0 L-.67 0 L-.21 .52 L.66 0Z')];
  function formation(side, count) {
    const base=(1.76+1.57*(1-clamp(count/100))**2)*(width<355 ? 1.14 : 1);
    const detail=base*scale>=4.25;
    const shape=detail ? (side ? drift : probe) : (side ? kite : dart);
    c.fillStyle=colors[side];
    c.strokeStyle='#070a10';
    c.lineWidth=detail ? .34 : .43;
    c.lineJoin='round';
    for (let i=0;i<ships.length;i++) {
      const p=ships[i];
      if (!p.alive || p.team!==side) continue;
      const t=tracks[i], r=base*t.size;
      const speed=Math.sqrt(t.vx*t.vx+t.vy*t.vy);
      const x=speed ? t.vx/speed : 1, y=speed ? t.vy/speed : 0;
      c.save();
      c.transform(r*x,r*y,-r*y,r*x,p.x,p.y);
      c.stroke(shape);
      c.fill(shape,'evenodd');
      if (detail) {
        c.fillStyle=side ? '#b9a55e' : '#a9baca';
        c.fill(facets[side]);
      }
      c.restore();
    }
  }

  function volleys(now) {
    c.save();
    c.lineCap='round';
    for (let i=shots.length-1;i>=0;i--) {
      const s=shots[i], t=(now-s.time)/145;
      if (t>=1) { shots.splice(i,1); continue; }
      const x=s.x+(s.tx-s.x)*t, y=s.y+(s.ty-s.y)*t;
      c.beginPath(); line(x,y,s.tx,s.ty);
      c.globalAlpha=(1-t)*.28;
      c.lineWidth=2.5; c.strokeStyle=colors[s.side]; c.stroke();
      c.globalAlpha=1-t; c.lineWidth=.72; c.strokeStyle='#fff'; c.stroke();
    }
    c.restore();
  }
  // The hot core and its soft falloff are shared by every hit.
  const bloom=document.createElement('canvas');
  bloom.width=bloom.height=80;
  const bctx=bloom.getContext('2d');
  const falloff=bctx.createRadialGradient(40,40,0,40,40,40);
  falloff.addColorStop(0,'#fff');
  falloff.addColorStop(.085,'#fffae3f0');
  falloff.addColorStop(.22,'#fce2998c');
  falloff.addColorStop(.5,'#eed89429');
  falloff.addColorStop(1,'#e1c56c00');
  bctx.fillStyle=falloff; bctx.fillRect(0,0,80,80);

  function impacts(now) {
    c.save();
    c.globalCompositeOperation='lighter';
    for (let i=blasts.length-1;i>=0;i--) {
      const b=blasts[i], t=(now-b.time)/b.life;
      if (t>=1) { blasts.splice(i,1); continue; }
      const a=1-t, reach=ease(t), size=b.final ? 2.35 : 1;
      const x=b.x+b.dx*reach, y=b.y+b.dy*reach;
      const r=(3+9*reach)*size;
      c.strokeStyle=colors[b.side];
      c.lineWidth=(.32+.42*a)*Math.sqrt(size);
      c.globalAlpha=a*a*.8;
      arc(x,y,r,b.angle,b.angle+tau*.79);
      c.globalAlpha=a*.38;
      arc(x,y,r*1.17,b.angle+tau*.8,b.angle+tau);
      if (b.final) {
        c.globalAlpha=a*a*.6;
        arc(x,y,65*reach,.15,3.7);
        arc(x,y,65*reach,3.9,6.22);
      }
      const flash = Math.max(0,1-t*2.2);
      if (flash) {
        const radius = size*(7+9*reach);
        c.globalAlpha=flash*.79;
        c.drawImage(bloom,x-radius,y-radius,radius*2,radius*2);
        c.globalAlpha=flash*.63;
        c.drawImage(bloom,x-radius*2.1,y-1.3*size,radius*4.2,2.6*size);
      }
      // Ballistic fragments inherit the destroyed unit's momentum.
      c.beginPath();
      for (let j=0;j<(b.final ? 18 : 7);j++) {
        const angle=b.angle+j*2.4;
        const length=reach*(7+8*Math.abs(Math.sin(3*angle)))*size;
        const dx=Math.cos(angle), dy=Math.sin(angle);
        const u=x+dx*length+b.dx*t*3, v=y+dy*length+b.dy*t*3;
        const tail=(.75+a*(j%4))*size;
        line(u,v,u-dx*tail,v-dy*tail);
      }
      c.strokeStyle=b.side ? '#ffe098' : '#e9f4ff';
      c.lineWidth=.75;
      c.globalAlpha=a*a;
      c.stroke();
    }
    c.restore();
  }

  function brackets(x,y,r,n) {
    c.beginPath();
    for (const i of [-1,1]) for (const j of [-1,1]) {
      c.moveTo(x+i*(r-n),y+j*r);
      c.lineTo(x+i*r,y+j*r);
      c.lineTo(x+i*r,y+j*(r-n));
    }
    c.stroke();
  }
  function instruments(active,now) {
    c.save();
    c.save();
    c.setTransform(density,0,0,density,0,0);
    const pad=Math.min(28,width*.035), bottom=height-pad;
    c.lineWidth=1;
    c.strokeStyle='#d5dfec6b';
    c.beginPath();
    for (const x of [pad,width-pad]) {
      const dir=x===pad ? 1:-1;
      for (const y of [pad,bottom]) {
        const v=y===pad ? 1:-1;
        c.moveTo(x+dir*8,y);
        c.lineTo(x,y);
        c.lineTo(x,y+v*8);
      }
      for (let i=-4;i<=4;i++) line(x,area/2+i*8,x+dir*(i ? 2:6),area/2+i*8);
    }
    for (let i=-12;i<=12;i++) {
      const x=width/2+i*width/45;
      line(x,bottom,x,bottom-(i%4 ? 2:5));
    }
    c.stroke();
    c.restore();
    c.lineWidth=.6;
    c.strokeStyle='#d4e0ec45';
    c.setLineDash([1.5,4]);
    arc(w/2,h/2,40);
    c.setLineDash([]);
    c.beginPath();
    line(w/2-5,h/2,w/2+5,h/2);
    line(w/2,h/2-5,w/2,h/2+5);
    c.stroke();
    if (active && !reduce.matches) {
      const t=clamp((now-started)/790);
      if (t<1) {
        // A pair of registration lines closes as both fleets enter.
        const x=w*ease(t)/2;
        c.globalAlpha=Math.sin(Math.PI*t)*.46;
        c.strokeStyle=colors[0]; c.beginPath(); line(x,0,x,h); c.stroke();
        c.strokeStyle=colors[1]; c.beginPath(); line(w-x,0,w-x,h); c.stroke();
      }
    }
    c.restore();
  }

  function tracking(now) {
    let near=null, distance=26*26;
    c.save();
    c.lineWidth=.8;
    for (const p of ships) {
      if (!p.alive) continue;
      if ((p.team ? numRightShips : numLeftShips)<=3) {
        c.strokeStyle=colors[p.team];
        c.globalAlpha=.75;
        brackets(p.x,p.y,8,3);
      }
      if (pointer.active) {
        const d=(pointer.x-p.x)**2+(pointer.y-p.y)**2;
        if (d<distance) { near=p; distance=d; }
      }
    }
    if (near && !reduce.matches) {
      c.strokeStyle=colors[near.team];
      c.globalAlpha=.9;
      c.lineWidth=1/scale;
      const t=now*.0016;
      for (let i=0;i<3;i++) arc(near.x,near.y,11,t+tau*i/3,t+tau*(i+.7)/3);
      c.globalAlpha=.55;
      c.beginPath(); line(near.x,near.y,pointer.x,pointer.y); c.stroke();
    }
    c.restore();
  }

  // Keep the final reward in selectable HTML below the flight area. The
  // center seal contains no text and appears only once the fight has ended.
  const wings=new Path2D('M0 4 L-14 -10 L-36 -15 L-21 1 L-15 2 L-24 -7 L-16 -5 L0 11 L16 -5 L24 -7 L15 2 L21 1 L36 -15 L14 -10Z M-15 7 L0 16 L15 7 L0 22Z M0 -22 L6 -11 L0 -2 L-6 -11Z');
  const broken=new Path2D('M-3 16 L-16 5 L-32 0 L-20 -4 L-11 0 L-6 -7 L0 -10 L-5 4Z M3 17 L7 0 L3 -4 L10 -15 L8 -4 L15 1 L33 -2 L21 6 L14 6Z M-22 -17 L-10 -14 L-17 -10Z M13 13 L21 10 L18 16Z');
  function seal(won,progress) {
    const t=ease(progress), r=35+8*t;
    c.save();
    c.translate(w*.5,h*.5);
    if (portrait) c.rotate(-tau/4);
    c.globalAlpha=t;
    const shade=c.createRadialGradient(0,0,20,0,0,80);
    shade.addColorStop(0,'#0c1015e8'); shade.addColorStop(1,'#0c101500');
    c.fillStyle=shade;
    c.fillRect(-80,-80,160,160);
    const ink=won ? colors[1] : colors[0];
    c.strokeStyle=ink;
    c.globalAlpha=t*.5;
    c.lineWidth=.5;
    c.beginPath();
    for (let i=0;i<72;i++) {
      const a=tau*i/72, x=Math.cos(a), y=Math.sin(a), length=i%6 ? 1 : 3;
      line(x*r,y*r,x*(r+length),y*(r+length));
    }
    for (const direction of [-1,1]) {
      line(direction*(r+6),0,direction*(r+48*t),0);
      line(direction*(r+50*t),-1,direction*(r+50*t),1);
    }
    c.stroke();
    c.globalAlpha=t*.78;
    for (let i=0;i<4;i++) {
      const a=tau*i/4+(1-t)*1.45;
      arc(0,0,r-3,a+.18,a+t*1.22+.18);
    }
    c.globalAlpha=t;
    c.translate(0,(1-t)*(won?13:-13));
    c.scale(.7+t*.3,.7+t*.3);
    const foil=c.createLinearGradient(-22,-13,20,18);
    foil.addColorStop(0,ink); foil.addColorStop(.5,'#fffffa');
    foil.addColorStop(.51,ink); foil.addColorStop(1,won ? '#bb9f50':'#858d97');
    c.fillStyle=foil; c.fill(won ? wings : broken);
    c.restore();
  }

  function render() {
    if (theatre.open && (section.style.display==='none' || section.hasAttribute('data-folded'))) theatre.close();
    if (!battleFlag || document.hidden) return;
    const fight=battles[0] || null;
    const now=performance.now();
    if (current!==fight) {
      current=fight;
      if (fight) {
        scene.name=battleName;
        scene.id=fight.id;
        scene.dirty=true;
      }
      started=now;
      lastPhase='';
      invalidate();
    }
    const phase=!fight ? 'idle' : !battleEndDelay ? 'live' : !numLeftShips ? 'loss' : 'win';
    const settled=phase==='loss' || phase==='win';
    if (lastLeft!==numLeftShips || lastRight!==numRightShips || phase!==lastPhase || lastScore!==!!honorCount)
      updatePanel(fight,phase,now);
    if (!visible || !c || section.hasAttribute('data-folded')) return;
    if (resized) resize();
    if (!width || !height) return;
    if (scene.dirty) {
      Paperclips.paintOrbit(sky,nearSky,width,height,density,scene.name,scene.id);
      scene.dirty=false;
    }
    const motion=!reduce.matches;
    if (!repaint && (!fight || now-lastPaint<(motion ? 12 : 125))) return;
    if (!repaint && masterBattleClock===lastTick) return;
    lastPaint=now;
    repaint=false;
    if (motion) parallax(now);
    c.save();
    c.resetTransform();
    c.clearRect(0,0,canvas.width,canvas.height);
    c.restore();
    instruments(!!fight && !settled,now);
    if (!fight) { lastTick=masterBattleClock; return; }
    if (lastTick!==masterBattleClock) sample(now);
    lastTick=masterBattleClock;
    const progress=!settled ? 0 : motion ? clamp((now-finished-130)/680) : 1;
    c.save();
    if (motion) {
      c.globalAlpha=1;
      if (!settled) { contrails(0); contrails(1); }
      volleys(now);
      impacts(now);
    }
    c.globalAlpha=1-ease(progress)*.71;
    formation(0,numLeftShips);
    formation(1,numRightShips);
    c.restore();
    if (!settled) tracking(now);
    if (progress>0) seal(phase==='win',progress);
  }
  Paperclips.game.onRender(render);
})();
