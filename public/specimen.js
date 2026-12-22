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

  let metal=null;
  try { metal=Paperclips.createMetal?.(wire,canvas); }
  catch { metal=null; }
  canvas.addEventListener('fallback',()=>{metal=null;repaint();});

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
        const t=clamp(along+front*r*dz/len3/l);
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
        const grain=(random()-.5)*1.6;
        const lum=clamp(27+soft*119+highlight*145+edge*114+strip*(21+35*soft)
          +35*band(ry-.46,.27)-34*band(across,.31)+grain, 14, 255);
        const j=i*4;
        data[j]=lum*.984; data[j+1]=lum; data[j+2]=lum*1.016;
        data[j+3]=clamp(r+.5-sqrt(dd))*255;
      }
    }
    c.putImageData(pixels,0,0);
    const curve = new Path2D();
    path.forEach(([x,y])=>curve.lineTo(x,y));
    return {sprite,path,curve};
  }

  // Two cached sizes keep the wire silhouette legible even in the far field.
  function makeMiniature(detail) {
    const item = sheet(128,52);
    const c = item.getContext('2d');
    c.translate(64,26);
    c.lineCap='round';
    c.beginPath();
    wire.forEach(([x,y])=>c.lineTo(x*22,y*22));
    c.lineWidth=detail?4.5:6;
    c.strokeStyle='#282c30'; c.stroke();
    if (detail) {
      const polish=c.createLinearGradient(-51,-18,41,17);
      for (const [t,color] of [[0,'#656a70'],[.18,'#fff'],[.4,'#62666b'],[.7,'#d6d9dc'],[1,'#676a6e']]) {
        polish.addColorStop(t,color);
      }
      c.translate(0,-.45);
      c.strokeStyle=polish; c.lineWidth=2.35; c.stroke();
    }
    return item;
  }
  const bright = makeMiniature(true);
  function defocus(source, amount) {
    const blur = sheet(154,78);
    const c = blur.getContext('2d');
    c.filter = 'blur('+amount+'px)';
    c.drawImage(source,13,13);
    return blur;
  }
  const foreground = defocus(bright,2.3);
  const background = defocus(makeMiniature(false),3.8);

  // Two loose diagonals frame the specimen. The third coordinate selects
  // back focus, the intermediate focal plane or the soft foreground.
  const stations = [
    [.144,.32,1],[.84,.69,1],[.087,.66,2],[.934,.38,2],
    [.211,.14,0],[.737,.864,0],[.274,.385,1],[.779,.558,1],
    [.062,.22,0],[.927,.811,0],[.182,.79,1],[.882,.209,1],
    [.247,.244,0],[.817,.81,0],[.065,.49,0],[.945,.58,0],
    [.313,.158,0],[.688,.76,0],[.214,.53,0],[.862,.478,0],
    [.119,.125,0],[.86,.914,0],[.152,.536,0],[.889,.627,0],
    [.36,.236,0],[.637,.872,0],[.108,.858,0],[.949,.133,0],
    [.057,.373,0],[.945,.68,0],[.263,.692,0],[.762,.305,0]
  ];
  const fleet = stations.map(([u,v,plane],i)=>({
    u,v,plane,phase:i*2.39996323+.07, depth:random(), spin:random()*TAU,
    speed:(.75+random()*.5)*(i%3===1 ? -1:1), offset:random()-.5
  }));
  const points = Array.from({length:136},()=>({
    id:Math.floor(random()*(wire.length-1)), seed:random(), speed:random(),
    radius:random()**2, direction:random()*TAU
  }));
  // Each point retains velocity and angular response. The cursor displaces
  // neighbours along its path and the orbit pulls them back with damping.
  let mouseX=-2000, mouseY=-2000, windX=0, windY=0;
  for (const p of [...fleet,...points]) {
    p.x=p.y=p.vx=p.vy=p.spinOffset=p.torque=0;
    p.born=-10;
  }
  function physics(p,x,y,dt,radius,weight) {
    const dx=x+p.x-px0,dy=y+p.y-py0;
    let ax=-24*p.x,ay=-24*p.y,twist=-32*p.spinOffset;
    const square=dx*dx+dy*dy;
    if (square<radius*radius) {
      const d=Math.sqrt(square)+.01;
      const proximity=(1-d/radius)**2*weight;
      const force=proximity*radius*76;
      ax += dx/d*force + windX*proximity*3.2;
      ay += dy/d*force + windY*proximity*3.2;
      twist += (dx*windY-dy*windX)/d*proximity*.175 + dy/d*proximity*26;
    }
    const drag=Math.exp(-6.4*dt);
    p.vx=(p.vx+ax*dt)*drag; p.vy=(p.vy+ay*dt)*drag;
    p.torque=(p.torque+twist*dt)*drag;
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.spinOffset+=p.torque*dt;
  }
  let w,h,ratio,baseScale,model,compact,active=true,frame=0,elapsed=0,prev=0;
  let lastCount=-1, previousTotal=-1, pulse=0, target=0, cursor=0, movingUntil=0;
  const host=canvas.parentElement;
  let pitch=0, targetPitch=0, px0=-2000, py0=-2000, near=0;
  let rect;
  const anchor = document.querySelector('.hero');
  const control = document.getElementById('btnMakePaperclip');

  function layout() {
    const box=host.getBoundingClientRect();
    rect=box;
    if (!box.width || !box.height) return;
    w=box.width; h=box.height; ratio=min(2,max(1.5,devicePixelRatio),Math.sqrt(1600000/(w*h)));
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.imageSmoothingQuality='high';
    const narrow=w/h<1.85;
    baseScale=min(w/(narrow?5.75:6.35),h/(narrow?4.58:3.54));
    if (!model || compact!==narrow) {
      compact=narrow;
      const roll=compact ? -.48 : -.22;
      model=metal ? {path:wire.map(p=>project(...p,roll))} : renderMetal(roll,compact?132:224);
    }
    lastCount=previousTotal=-1;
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
    if (prev && now-prev < (pulse>.2 || now<movingUntil ? 1000/60 : 1000/24)-1) { wake(); return; }
    const dt=prev?min(.066,(now-prev)/1000):0;
    prev=now;
    elapsed+=dt;
    const time=still?0:elapsed;
    const amount=Math.log10(count+1);
    const fullness=clamp(amount/5);
    const scale=baseScale*(1-fullness*(compact ? .10:.035));
    if (count!==lastCount && dt && count>lastCount && lastCount>=0 && !still) {
      pulse=max(pulse, Math.min(.15, .045*Math.log2(1+count-lastCount)));
    }
    lastCount=count;
    if(dt>0 && mouseX>-1000 && px0>-1000) {
      windX=clamp((px0-mouseX)/dt,-1260,1260);
      windY=clamp((py0-mouseY)/dt,-1260,1260);
    } else windX=windY=0;
    mouseX=px0;mouseY=py0;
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
    const budget=compact ? 10 : fleet.length;
    const density=compact ? 1+2*amount : 2+Math.min(amount,5)*3.2+Math.max(0,amount-5)*1.6;
    const total=min(budget,max(0,count-1),Math.ceil(density));
    if(total!==previousTotal) {
      if (previousTotal>=0 && total>previousTotal && !still) {
        for(let i=previousTotal;i<total;i++) {
          fleet[i].born=time+min(.55,(i-previousTotal)*.012);
        }
      }
      previousTotal=total;
    }
    // Preserve clear space around the metal, including when the pointer
    // crosses the image. Most distant clips sit behind the focal plane.
    ctx.imageSmoothingQuality='medium';
    for(let i=total-1;i>=0;i--) {
      const item=fleet[i], plane=item.plane;
      const age=still?2:time-item.born;
      if (age<0) continue;
      const flight=clamp(1-age/.96)**3;
      const t=time*item.speed;
      const depth=plane===2 ? 1 : plane ? .48 : .13;
      const z=.5+.5*sin(item.spin+t*.35);
      const size=(compact ? .52:1)*(plane===2 ? 99 : plane ? 44+item.depth*22 : 36+item.depth*30);
      const side=item.u<.5?-1:1;
      const x=(item.u-.5)*w+cos(item.phase+t*.31)*w*.022
        -cursor*(depth-.36)*w*.064+side*pulse*9;
      const y=(item.v-.48)*h+sin(item.spin+t*.32)*h*.04
        -pitch*(depth-.36)*h*.1+side*pulse*6;
      if (!still) physics(item,x+cx,y+cy,dt,compact?56:115,.57+depth*.55);
      const u=x+(still?0:item.x)+flight*(scale*.27-x);
      const v=y+(still?0:item.y)-flight*(scale*.32+y)-sin(PI*flight)*h*.17;
      const angle=-.5+item.offset*1.05+sin(t*.31+item.spin)*.27+
        (still?0:item.spinOffset)+flight*item.speed*1.65;
      const theta=cos(angle), phi=sin(angle);
      const edge=min(w/2-abs(u)-size*(.16+.28*abs(theta)), h/2-abs(v-.02*h)-size*(.14+.27*abs(phi)));
      const fade=clamp(edge/(compact?9:22));
      if(!fade) continue;
      const slope=compact ? .61 : .34;
      const boundary=Math.hypot(u/(2.85*scale),(v+u*slope)/(1.20*scale));
      const clear=clamp((boundary-.91)*3.6);
      const thick=.65+.33*z;
      const opacity=plane===2 ? .31 : plane ? .34+.26*item.depth : .097+item.depth*.112;
      ctx.setTransform(ratio*theta,ratio*phi,-ratio*phi*thick,ratio*theta*thick,ratio*(cx+u),ratio*(cy+v));
      ctx.globalAlpha=opacity*fade*max(clear,flight)*(1-flight**6);
      if (plane===1) ctx.drawImage(bright,-size*.5,-size*.203,size,size*.406);
      else ctx.drawImage(plane===2 ? foreground : background,-size*.602,-size*.305,size*1.204,size*.61);
    }
    ctx.setTransform(ratio,0,0,ratio,cx*ratio,cy*ratio);
    ctx.globalAlpha=1;
    ctx.imageSmoothingQuality='high';
    ctx.save();
    ctx.translate(-.52*scale,h*.404-2*sin(time));
    ctx.scale(scale*2.68,scale*.16);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'rgba(13,18,23,.22)');
    shadow.addColorStop(.45,'rgba(13,18,23,.10)');
    shadow.addColorStop(1,'rgba(13,18,23,0)');
    ctx.fillStyle=shadow; ctx.fillRect(-1,-1,2,2); ctx.restore();
    ctx.rotate(tilt);
    const roll=(compact ? -.48 : -.22)+tilt;
    const rendered=metal && metal({
      w,h,cx,cy,scale,roll,pitch:still?0:pitch,cursor:still?0:cursor,pulse,time
    });
    if (!rendered && !model.sprite) {
      metal=null;
      model=renderMetal(compact ? -.48 : -.22,compact?132:224);
    }
    const path=model.path;
    // A sparse exploded profile, gathered back into the wire after a press.
    const n=min(points.length, (compact?20:42)+Math.floor(amount*5));
    for(let i=0;i<n;i++) {
      const p=points[i];
      const [x,y,z]=path[p.id];
      const t=(p.seed+time*(.048+p.speed*.046))%1;
      const distance=.09+(.13+p.radius*1.8)*t+pulse*p.radius*.7;
      const offset=sin(p.direction+time*.25);
      const layer=(z+p.radius*2)*near;
      let px=(x+distance*(1.6+cos(p.direction)))*scale+cursor*layer*24;
      let py=(y+distance*offset)*scale+pitch*layer*17;
      if (!still) {
        physics(p,px+cx,py+cy,dt,105,1.4);
        px+=p.x; py+=p.y;
      }
      const size=(.65+p.speed**3*2)*min(1,scale/65);
      ctx.fillStyle=i%7?'#383b3e':'#0d0e10';
      ctx.globalAlpha=sin(PI*t)*(.11+p.speed*.54);
      ctx.fillRect(px,py,size,size);
    }
    ctx.globalAlpha=1;
    if (!rendered) ctx.drawImage(model.sprite,-scale*2.79,-scale*2.12,scale*5.58,scale*4.24);

    // A studio strip light travels continuously along the polished tube.
    if (!still && !rendered) {
      ctx.scale(scale,scale);
      ctx.translate(0,-.019);
      const lightAt=3.4*sin(time*.47)+cursor*.88-pulse*.64;
      const shine=ctx.createLinearGradient(lightAt-.53,0,lightAt+.47,.24);
      shine.addColorStop(0,'#ffffff00');
      shine.addColorStop(.42,'#ffffff30');
      shine.addColorStop(.55,'#ffffffcc');
      shine.addColorStop(.69,'#ffffff40');
      shine.addColorStop(1,'#ffffff00');
      ctx.strokeStyle=shine;
      ctx.lineWidth=.069;
      ctx.stroke(model.curve);
      if(near>.02) {
        const a=(px0-cx)/scale, b=(py0-cy)/scale;
        const accent=ctx.createRadialGradient(a,b,0,a,b,1.05);
        accent.addColorStop(0,'#fff');
        accent.addColorStop(1,'#ffffff00');
        ctx.globalAlpha=near*.8;
        ctx.strokeStyle=accent;
        ctx.stroke(model.curve);
      }
    }
    ctx.restore();
    if(!still) wake();
  }

  control.addEventListener('click', () => { if (!reduced.matches) { pulse=1; wake(); } });
  window.addEventListener('scroll',()=>{ if(active)rect=host.getBoundingClientRect(); },{passive:true});
  anchor.addEventListener('pointerenter', () => { rect=host.getBoundingClientRect(); });
  anchor.addEventListener('pointermove',e=>{
    if(reduced.matches || !rect) return;
    movingUntil=performance.now()+490;
    px0=e.clientX-rect.left; py0=e.clientY-rect.top;
    target=clamp(px0/w*2-1,-1,1);
    targetPitch=clamp(py0/h*2-1,-1,1);
  },{passive:true});
  anchor.addEventListener('pointerleave',()=>{ target=targetPitch=0; px0=py0=-2000; });
  reduced.addEventListener('change',repaint);
  document.addEventListener('visibilitychange',visibility);
  new IntersectionObserver(([entry])=>{ active=entry.isIntersecting; visibility(); }).observe(host);
  new ResizeObserver(layout).observe(host);
  // Keep the still illustration in step with orders of magnitude.
  Paperclips.game.onSlow(() => {
    if (reduced.matches && lastCount !== Math.ceil(clips) && (lastCount < 32 || Math.floor(Math.log2(lastCount+1))!==Math.floor(Math.log2(clips+1)))) wake();
  });
})();
