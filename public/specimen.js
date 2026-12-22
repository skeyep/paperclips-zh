// A continuous bent wire. All display geometry is independent of the game loop.
(() => {
  'use strict';
  const canvas = document.getElementById('wireArt');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const {sin, cos, sqrt, PI, min, max, abs} = Math;
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
  const TAU = 2 * PI;
  let seed = 617;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), {width:w, height:h});

  // Straight runs and the three return bends. The wire lifts slightly at the tips.
  const wire = [];
  function line(x, y, u, v, lift = 0) {
    for (let i = 0; i < 42; ++i) {
      const t = i / 42;
      wire.push([x + (u-x)*t, y + (v-y)*t, lift * (1-t) ** 3]);
    }
  }
  function bend(x, y, r, start) {
    for (let i = 0; i < 80; ++i) {
      const t = start + PI * i / 80;
      wire.push([x + r*cos(t), y + r*sin(t), 0]);
    }
  }
  line(-1.28, -.76, 1.94, -.76, .1);
  bend(1.94, 0, .76, -PI/2);
  line(1.94, .76, -1.94, .76);
  bend(-1.94, .105, .655, PI/2);
  line(-1.94, -.55, 1.35, -.55);
  bend(1.35, -.02, .53, -PI/2);
  line(1.35, .51, -1.32, .51);
  wire.push([-1.32, .51, 0]);

  // Orthographic projection of the wire, including its out-of-plane curvature.
  function project(x, y, z, roll) {
    const a = .51, b = -.25;
    const u = x*cos(b) + z*sin(b);
    const v = y*cos(a) + (x*sin(b)-z*cos(b))*sin(a);
    return [u*cos(roll)-v*sin(roll), u*sin(roll)+v*cos(roll),
            y*sin(a)+(z*cos(b)-x*sin(b))*cos(a)];
  }

  // Reflect a studio environment in the cylindrical surface. Rasterize once per
  // orientation, never per frame. The sampling scale is capped on high-DPI screens.
  function renderMetal(roll, quality) {
    const w = Math.ceil(5.58*quality), h = Math.ceil(4.24*quality);
    const sprite = sheet(w,h), c = sprite.getContext('2d');
    const pixels = c.createImageData(w,h);
    const data = pixels.data;
    const depth = new Float32Array(w*h).fill(-Infinity);
    const r = quality * .083;
    const path = wire.map(p => project(...p, roll));
    const band = (x, width) => 1/(1+(x/width)**4);
    for (let k = 1; k < path.length; ++k) {
      const [x0, y0, z0] = path[k-1], [x1, y1, z1] = path[k];
      const ax = x0*quality+w/2, ay = y0*quality+h/2;
      const dx = (x1-x0)*quality, dy = (y1-y0)*quality, dz = (z1-z0)*quality;
      const ll = dx*dx+dy*dy, l = sqrt(ll), len3 = sqrt(ll+dz*dz);
      const left = max(0,Math.floor(ax+min(0,dx)-r-1));
      const right = min(w,Math.ceil(ax+max(0,dx)+r+1));
      const top = max(0,Math.floor(ay+min(0,dy)-r-1));
      const bottom = min(h,Math.ceil(ay+max(0,dy)+r+1));
      for (let y=top; y<bottom; ++y) for (let x=left; x<right; ++x) {
        const px=x+.5-ax, py=y+.5-ay;
        // Correct the point of tangency for the slope along the optical
        // axis. Joining projected circles would leave a seam at each link.
        const along=(px*dx+py*dy)/ll;
        const across=(py*dx-px*dy)/l/r;
        if (abs(across)*r>r+.5) continue;
        let front=sqrt(max(0,1-across*across));
        const t=clamp(along+front*r*dz/len3/ll);
        const ux=px-dx*t, uy=py-dy*t;
        const dd=ux*ux+uy*uy;
        if (dd>(r+.5)**2) continue;
        const nx=ux/r, ny=uy/r;
        const nz=sqrt(max(0,1-dd/(r*r)));
        const surface=z0*quality+t*dz+nz*r;
        const i=y*w+x;
        if (surface<=depth[i]) continue;
        depth[i]=surface;
        if ((k===1 && t===0) || (k===path.length-1 && t===1)) front=nz*len3/l;
        const rx=2*nz*nx, ry=2*nz*ny, rz=2*nz*nz-1;
        const field=ry+.18*rx-.24*rz+.14*x/w;
        const strip=sin(5*rx + 3*rz + 6*x/w);
        const soft=clamp(.5-field*1.3);
        const edge=band(front-.28,.114);
        const highlight=band(field+.42,.19)+.9*band(field-.77,.085);
        const grain=(random()-.5)*5;
        const lum=clamp(27+soft*119+highlight*145+edge*114+strip*(21+35*soft)
          +35*band(ry-.46,.27)-34*band(across,.31)+grain, 14, 255);
        const j=i*4;
        data[j]=lum*.984; data[j+1]=lum; data[j+2]=lum*1.016;
        data[j+3]=clamp(r+.5-sqrt(dd))*255;
      }
    }
    c.putImageData(pixels,0,0);
    return {sprite,path};
  }

  // Reuse miniature wire silhouettes rather than building thousands of paths.
  const mini = sheet(116,44);
  const m = mini.getContext('2d');
  m.translate(58,22);
  m.lineWidth=3.2; m.strokeStyle='#303236'; m.lineCap='round';
  m.beginPath();
  wire.forEach(([x,y])=>m.lineTo(x*20,y*20));
  m.stroke();

  // Fixed pools. Large inventories increase the density logarithmically.
  const fleet = Array.from({length:112},(_,i)=>({
    phase:random(), row:random()-.5, depth:random(), spin:random()*TAU,
    lane:i%2?1:-1, speed:.5+random()
  }));
  const points = Array.from({length:610},()=>({
    id:Math.floor(random()*(wire.length-1)), seed:random(), speed:random(),
    radius:random()**2, direction:random()*TAU
  }));
  let w,h,ratio,scale,model,compact,active=true,frame=0,elapsed=0,prev=0;
  let lastCount=-1, pulse=0, target=0, cursor=0;
  const host=canvas.parentElement;
  let pitch=0, targetPitch=0, px0=-2000, py0=-2000, near=0;
  let rect;
  const anchor = document.querySelector('.hero');
  const control = document.getElementById('btnMakePaperclip');

  function layout() {
    const box=host.getBoundingClientRect();
    rect=box;
    if (!box.width || !box.height) return;
    w=box.width; h=box.height; ratio=min(2,devicePixelRatio,Math.sqrt(1800000/(w*h)));
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const narrow=w/h<1.85;
    scale=min(w/(narrow?5.75:6.35),h/(narrow?4.58:3.54));
    if (!model || compact!==narrow) {
      compact=narrow;
      model=renderMetal(compact ? -.48 : -.22,compact?105:194);
    }
    lastCount=-1;
    repaint();
  }
  function wake() {
    if (!frame && active && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function repaint() { prev=0; wake(); }
  function visibility() {
    if (document.hidden || !active) {
      cancelAnimationFrame(frame);
      frame=0;
    } else repaint();
  }
  function draw(now) {
    frame=0;
    if (!model || !active || document.hidden) return;
    const still=reduced.matches;
    const count=max(0, Math.ceil(window.clips || 0));
    if (prev && now-prev < (pulse>.02 ? 1000/48 : 1000/24)-1) { wake(); return; }
    const dt=prev?min(.066,(now-prev)/1000):0;
    prev=now;
    elapsed+=dt;
    const time=still?0:elapsed;
    const amount=Math.log10(count+1);
    lastCount=count;
    pulse=still?0:pulse*Math.exp(-dt*4.5);
    cursor+=(target-cursor)*(1-Math.exp(-dt*6));
    pitch+=(targetPitch-pitch)*(1-Math.exp(-dt*6));
    near+=(px0<0?-near:1-near)*(1-Math.exp(-dt*8));
    canvas.style.transform=still?'none':'perspective(1500px) rotateX('+(-pitch*6)+'deg) rotateY('+(cursor*10)+'deg)';
    const tilt=still?0:sin(time*.58)*.013+cursor*.032-pulse*.025;
    const cx=w*.499,cy=h*(compact ? .49 : .47)+(still?0:sin(time*1.12)*2.8-pulse*5);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.translate(cx,cy);
    const total=min(compact?38:fleet.length,count>0?count-1:0,Math.floor(5+amount*9));
    // The projected swarm sits behind the product, leaving the centre clear.
    for(let i=0;i<total;i++) {
      const item=fleet[i];
      const phase=(item.phase+time*.012*item.speed)%1;
      const u=item.lane*(.28+phase*.30);
      const depth=.5+.5*sin(item.spin+time*.15);
      const v=(item.row*.87+item.lane*(.28-phase*.55))*.94;
      const size=(compact?11:16)+item.depth**3*(compact?22:47);
      const fade=clamp((abs(u*w)-scale*1.62)/(scale*.9));
      if(!fade) continue;
      ctx.save();
      const x=u*w-24*cursor*(depth+.2), y=v*h+6*sin(time*.5+item.spin)-14*pitch*depth;
      const d=Math.hypot(x+cx-px0,y+cy-py0);
      const push=near*clamp(1-d/135)**2;
      ctx.translate(x+push*(x+cx-px0),y+push*(y+cy-py0));
      ctx.rotate(-.34+item.row+sin(item.spin+time*.23)*.55+push*.75);
      ctx.scale(1,.55+depth*.45);
      ctx.globalAlpha=(.09+item.depth*.48)*sin(PI*phase)*fade;
      ctx.drawImage(mini,-size/2,-size*.19,size,size*.38);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(-.52*scale,h*.404-2*sin(time));
    ctx.scale(scale*2.68,scale*.16);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'rgba(13,18,23,.22)');
    shadow.addColorStop(.45,'rgba(13,18,23,.10)');
    shadow.addColorStop(1,'rgba(13,18,23,0)');
    ctx.fillStyle=shadow; ctx.fillRect(-1,-1,2,2); ctx.restore();
    ctx.rotate(tilt);
    const path=model.path;
    // A sparse exploded profile, gathered back into the wire after a press.
    const n=min(points.length, (compact?100:188)+Math.floor(amount*28));
    for(let i=0;i<n;i++) {
      const p=points[i];
      const [x,y,z]=path[p.id];
      const t=(p.seed+time*(.048+p.speed*.046))%1;
      const distance=(.13+p.radius*1.45)*t+pulse*p.radius*.6;
      const offset=sin(p.direction+time*.25);
      const layer=(z+p.radius*2)*near;
      let px=(x+distance*(1.6+cos(p.direction)))*scale+cursor*layer*24;
      let py=(y+distance*offset)*scale+pitch*layer*17;
      const dx=px+cx-px0, dy=py+cy-py0;
      const impulse=near*clamp(1-Math.hypot(dx,dy)/105)**2*2.6;
      px+=dx*impulse; py+=dy*impulse;
      const size=(.65+p.speed**3*2)*min(1,scale/65);
      ctx.fillStyle=i%7?'#383b3e':'#0d0e10';
      ctx.globalAlpha=sin(PI*t)*(.18+p.speed*.59);
      ctx.fillRect(px,py,size,size);
    }
    ctx.globalAlpha=1;
    ctx.drawImage(model.sprite,-scale*2.79,-scale*2.12,scale*5.58,scale*4.24);

    // The travelling highlight follows the length of the bent stock.
    if (!still) {
      const lead=((time*.19+1-pulse*.32+cursor*.2)%1)*path.length;
      for (let i=0;i<18;i++) {
        const p=path[(Math.floor(lead)+path.length-i)%path.length];
        const x=p[0]*scale,y=p[1]*scale;
        ctx.fillStyle='#fff';
        ctx.globalAlpha=(1-i/18)*(.38+pulse*.54);
        ctx.beginPath(); ctx.arc(x,y,scale*.027,0,TAU); ctx.fill();
      }
    }
    ctx.restore();
    if(!still) wake();
  }

  control.addEventListener('click', () => { if (!reduced.matches) { pulse=1; wake(); } });
  anchor.addEventListener('pointerenter', () => { rect=host.getBoundingClientRect(); });
  anchor.addEventListener('pointermove',e=>{
    if(reduced.matches || !rect) return;
    px0=e.clientX-rect.left; py0=e.clientY-rect.top;
    target=clamp(px0/w*2-1,-1,1);
    targetPitch=clamp(py0/h*2-1,-1,1);
  },{passive:true});
  anchor.addEventListener('pointerleave',()=>{ target=targetPitch=0; px0=py0=-2000; });
  reduced.addEventListener('change',repaint);
  document.addEventListener('visibilitychange',visibility);
  new IntersectionObserver(([entry])=>{ active=entry.isIntersecting; visibility(); }).observe(host);
  new ResizeObserver(layout).observe(host);
  // For reduced motion, refresh the static sample only when its size changes.
  Paperclips.game.onSlow(() => {
    if (reduced.matches && min(112,lastCount)!==min(112,Math.ceil(clips))) wake();
  });
})();
