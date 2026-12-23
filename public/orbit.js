// Procedural scenery for the combat display. Generate two depth planes once
// per encounter/size, on a worker when possible. No game globals or game RNG.
(() => {
  'use strict';
  const workerScope = typeof document === 'undefined';
  const tau = Math.PI*2;
  const clamp = x => Math.min(1,Math.max(0,x));
  const types = ['horizon','rings','asteroids','corona','blackhole'];
  const makeCanvas = (width,height) => {
    if (workerScope) return new OffscreenCanvas(width,height);
    const tile=document.createElement('canvas');
    tile.width=width; tile.height=height;
    return tile;
  };
  function hash(text) {
    let n=2166136261;
    for (let i=0;i<text.length;i++) n=Math.imul(n^text.charCodeAt(i),16777619);
    return (n ^ (n>>>16)) >>> 0;
  }
  function sequence(seed) {
    return () => {
      seed=Math.imul(seed,1664525)+1013904223|0;
      return (seed>>>0)/4294967296;
    };
  }
  function profile(name,id) {
    // The game appends a running number to the battle's proper name.
    const stem = String(name).replace(/\s+\d+$/, '');
    const index = !stem || stem==='漂移者袭击' ? Math.max(0,id-1) : hash(stem);
    return {type:types[index%types.length], seed:hash(name+'|'+id)};
  }

  let values;
  function noise(x,y) {
    const ix=Math.floor(x), iy=Math.floor(y);
    const a=(iy*256+ix)&65535;
    let u=x-ix, v=y-iy;
    u*=u*(3-2*u);
    v*=v*(3-2*v);
    return (values[a]*(1-u)+values[(a+1)&65535]*u)*(1-v)+
           (values[(a+256)&65535]*(1-u)+values[(a+257)&65535]*u)*v;
  }

  function glow(c,x,y,size,color) {
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,color); g.addColorStop(1,'rgba(60,68,83,0)');
    c.fillStyle=g; c.fillRect(x-size,y-size,size*2,size*2);
  }
  function arc(c,x,y,r,color,line=1,start=0,end=tau) {
    c.strokeStyle=color; c.lineWidth=line;
    c.beginPath(); c.arc(x,y,r,start,end); c.stroke();
  }
  function glint(c,x,y,r) {
    glow(c,x,y,r*.72,'#f3f6fe4a');
    glow(c,x,y,r*.13,'#fffef9c2');
    const g=c.createLinearGradient(x-r,y,x+r,y);
    g.addColorStop(0,'#d9e4f000');g.addColorStop(.5,'#f6fbffd6');g.addColorStop(1,'#d9e4f000');
    c.fillStyle=g; c.fillRect(x-r,y,r*2,Math.max(1,r*.01));
  }
  function moon(c,x,y,r) {
    glow(c,x,y,r*2,'#9aaabd27');
    const g=c.createRadialGradient(x+r*.4,y-r*.55,0,x+r*.4,y-r*.55,r*1.76);
    g.addColorStop(0,'#0c0f13');g.addColorStop(.77,'#191e24');
    g.addColorStop(.94,'#414750');g.addColorStop(1,'#77818a');
    c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
    arc(c,x,y,r,'#b8c4d122',.85);
  }

  // Shade a portion of the sky directly in pixel space. The third argument
  // is distance out of the screen, measured on the visible hemisphere.
  function sphere(c,x,y,r,shade) {
    const left=Math.max(0,Math.floor(x-r)), top=Math.max(0,Math.floor(y-r));
    const width=Math.min(c.canvas.width,Math.ceil(x+r))-left;
    const height=Math.min(c.canvas.height,Math.ceil(y+r))-top;
    if (width<=0 || height<=0) return;
    const pixels=c.getImageData(left,top,width,height);
    const rgb=pixels.data;
    for (let j=0;j<height;j++) {
      const v=(j+top-y)/r, span=Math.sqrt(Math.max(0,1-v*v))*r;
      const from=Math.max(0,Math.ceil(x-left-span)),to=Math.min(width,x-left+span);
      for (let i=from;i<to;i++) {
        const u=(i+left-x)/r, z=Math.sqrt(Math.max(0,1-u*u-v*v));
        shade(u,v,z,rgb,4*(j*width+i));
      }
    }
    c.putImageData(pixels,left,top);
  }

  function horizon({c,near,w,h,s,rand,sign,offset}) {
    const x=w*(.5-sign*(.54+rand()*.19));
    const r=Math.max(w*(.91+rand()*.34),h*.94);
    const y=h*((h>w ? .44 : .26)+rand()*.22)+r;
    const grain=sequence(Math.floor(offset*65536));
    const sx=w*(.5-sign*(.16+rand()*.23));
    const sy=y-Math.sqrt(r*r-(sx-x)**2);
    const outer=c.createRadialGradient(x,y,r,x,y,r+s*.27);
    outer.addColorStop(0,'#a6c0db62'); outer.addColorStop(.21,'#6381a32b'); outer.addColorStop(1,'#46648300');
    c.fillStyle=outer; c.fillRect(0,0,w,h);
    sphere(c,x,y,r,(nx,ny,z,rgb,k)=>{
      const u=offset+nx*11+z*3, v=10+z*12+ny*4;
      const swirl=noise(u,v), flow=noise(2*u+swirl,3*v+swirl*2);
      const cloud=flow*.5+noise(5*u+flow,7*v+swirl)*.29+noise(12*u,16*v+flow)*.15+noise(30*u,35*v)*.06;
      const facing=clamp(1-Math.abs(nx-(sx-x)/r)*1.66);
      const day=clamp(1.24-z*1.75)*(.32+.68*facing);
      const texture=Math.max(0,cloud-.43)*132+Math.abs(flow-swirl)*15+(grain()-.5)*7;
      const light=8+(7+texture)*day+Math.exp(-z*6)*(31+51*facing);
      const city=z>.34 && cloud>.59 && grain()>.966 ? grain()*56 : 0;
      rgb[k]=light*.93+city; rgb[k+1]=light*1.03+1+city*.85; rgb[k+2]=light*1.13+3+city*.47;
    });
    const edge=c.createLinearGradient(sx-sign*w*.25,0,sx+sign*w*.57,0);
    edge.addColorStop(0,'#aebfcd96');edge.addColorStop(.3,'#eaf2f9d7');edge.addColorStop(1,'#89a3bb10');
    arc(c,x,y,r,edge,Math.max(1,s*.0024));
    glint(c,sx,sy,s*.35);
    arc(c,x,y,r+s*.17,'#c1d0e122',1);
    c.setLineDash([2,7]); arc(c,x,y,r+s*.19,'#cbd5e243',1); c.setLineDash([]);
    moon(near,w*(.5+sign*(.17+rand()*.18)),h*(.2+rand()*.2),s*(.04+rand()*.07));
  }

  function rings({c,near,w,h,s,rand,sign,offset}) {
    const x=w*(.5-sign*((h>w ? .04 : .13)+rand()*.11)), y=h*(.34+rand()*.25);
    const r=s*(.235+rand()*.078), pitch=.17+rand()*.23, tilt=sign*(.16+rand()*.45);
    const sin=Math.sin(tilt), cos=Math.cos(tilt);
    const sun=sign*(.56+.3*rand());
    glow(c,x,y,r*1.54,'#58677f8c');
    // The back half disappears behind the planet; the near half casts a
    // thin banded shadow before passing in front of the visible hemisphere.
    function ringHalf(front) {
      c.save(); c.translate(x,y); c.rotate(tilt); c.scale(1,pitch);
      for (let i=0;i<210;i++) {
        const f=i/210;
        if (f>.59 && f<.645 || f>.86 && f<.89) continue;
        c.globalAlpha=(.05+.26*noise(offset+f*16,.2)+rand()*.23)*(f<.1||f>.89 ? .3 : 1);
        arc(c,0,0,r*(1.16+f*1.09),i%7 ? '#afa790' : '#e0e3e6',r*.006,front?0:Math.PI,front?Math.PI:tau);
      }
      c.restore();
    }
    ringHalf(false);
    sphere(c,x,y,r,(u,v,z,rgb,k)=>{
      const a=u*cos+v*sin, b=-u*sin+v*cos;
      const latitude=b*Math.sqrt(1-pitch*pitch)+z*pitch;
      const f=latitude*13+offset+.38*noise(a*5,latitude*11)+.1*noise(a*20,latitude*32);
      const bands=noise(f,.1)*.55+noise(f*4,offset)*.29+noise(f*16,offset)*.16;
      const lit=clamp(.21+sun*u-.5*v+.3*z);
      const shadow=clamp((b-z*pitch+.21)*26)*clamp((z*pitch-b+.022)*42);
      const light=12+(30+bands*85)*(lit*lit)*(1-shadow*.6)+Math.exp(-z*7)*46*lit;
      rgb[k]=light*1.04;rgb[k+1]=light+1;rgb[k+2]=light*(1.03-.16*bands)+4;
    });
    ringHalf(true);
    moon(near,w*(.5+.3*sign),h*(.4+.27*sign),s*(.046+rand()*.055));
  }
  function corona({c,near,w,h,s,rand,sign,offset}) {
    const x=w*(.5-sign*((h>w ? .05 : .155)+rand()*.115)), y=h*(.36+rand()*.23);
    const r=s*(.21+rand()*.115), phase=rand()*tau;
    glow(c,x,y,r*2.35,'#bb884864');
    glow(c,x,y,r*1.42,'#ffc97184');
    // Fine radial streamers and asymmetric loops anchored on the stellar limb.
    c.save(); c.translate(x,y);
    for (let i=0;i<1800;i++) {
      const a=rand()*tau, size=r*(.05+noise(7*Math.cos(a),7*Math.sin(a))*.67)*rand()**2;
      const bend=Math.sin(a*5+phase)*.11;
      c.beginPath();
      c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
      c.quadraticCurveTo(Math.cos(a)*(r+.46*size),Math.sin(a)*(r+.46*size),
        Math.cos(a+bend)*(r+size), Math.sin(a+bend)*(r+size));
      c.strokeStyle='#ffdf9110'; c.lineWidth=.35+rand()*1.15; c.stroke();
    }
    const loops=5+Math.floor(rand()*5);
    for (let i=0;i<loops;i++) {
      const a=phase+tau*(i+rand()*.83)/loops;
      c.save();c.rotate(a);
      const length=(.06+rand()**2*.34)*r;
      for (let j=0;j<22;j++) {
        c.beginPath();
        c.moveTo(r*.985,-r*.13);
        c.bezierCurveTo(r+length*(.65+rand()*.34),-r*(.05+rand()*.18),
          r+length*(.6+rand()*.33),r*rand()*.28,r*.98,r*.03);
        c.lineWidth=.55+rand();c.strokeStyle='#ffcd7426';c.stroke();
      }
      c.restore();
    }
    c.restore();
    sphere(c,x,y,r,(u,v,z,rgb,k)=>{
      const fx=u*7+offset, fy=v*7+z*3;
      const curl=noise(fx,fy),t=noise(4*fx+curl,4*fy+curl*2);
      const cell=.46*curl+.31*t+.15*noise(10*fx+t,10*fy+curl)+.08*noise(24*fx,24*fy);
      const spots=clamp((.24-cell)*10);
      const heat=clamp((cell-.23)*1.9)*(.62+.38*z);
      const edge=Math.exp(-z*8);
      const light=(38+heat*93+edge*84)*(1-spots*.72);
      rgb[k]=light*1.15; rgb[k+1]=light*.94; rgb[k+2]=light*.56+4;
    });
    arc(c,x,y,r,'#ffdf8dcb',Math.max(1.2,r*.012));
    const a=phase+1.1;
    glint(c,x+Math.cos(a)*r,y+Math.sin(a)*r,r*.82);
    // A transit on a closer depth plane.
    const mx=x+r*sign*(.57+rand()*.48), my=y+r*(rand()-.52);
    moon(near,mx,my,r*(.17+rand()*.16));
  }

  function blackhole({c,w,h,s,rand,sign,offset}) {
    const x=w*(.5-sign*((h>w ? .025 : .09)+rand()*.115)), y=h*(.37+rand()*.23);
    const r=s*(.148+rand()*.064), tilt=(.075+rand()*.36)*sign;
    const sin=Math.sin(tilt), cos=Math.cos(tilt), pitch=.115+rand()*.108;
    const pixels=c.getImageData(0,0,w,h), rgb=pixels.data;
    // In disk-space the near edge crosses the lower shadow. The far side
    // bends above and below it. The bright limb is offset toward the observer.
    for (let j=0;j<h;j++) {
      const b=(j-y)/r;
      for (let i=0;i<w;i++) {
        const a=(i-x)/r, u=a*cos+b*sin, v=-a*sin+b*cos;
        const d=Math.sqrt(u*u+v*v);
        if (d>6 || Math.abs(v)>2.6) continue;
        const k=(j*w+i)*4, outside=clamp((d-.98)*40);
        const bend=.25/(1+.58*u*u);
        const height=(v-bend)/pitch;
        const disk=Math.sqrt(u*u+height*height);
        const facing=1+.31*sign*clamp(Math.abs(u))*(u<0?-1:1);
        const peak=Math.exp(-Math.abs(d-1)*83);
        const halo=Math.exp(-Math.abs(d-1)*6);
        const lens=(d-1)*(.93+.36*Math.abs(u));
        const rim=outside*Math.exp(-lens*4.4)*(.33+.72*clamp(.5-v*3));
        const filaments=.44+.4*noise(offset+lens*44,u*1.8)+.16*Math.cos(lens*147+u*4);
        const flow=noise(disk*16+offset,u*.67)*.57+noise(disk*47,u*2)*.28+noise(disk*5,u)*.15;
        const front=clamp(.5+height*2);
        const diskLight=clamp((disk-1.03)*13)*clamp((5.8-disk)/4.8)**2*
          (.12+flow*flow*2.8)*(front+(1-front)*outside*.45);
        const streak=Math.exp(-Math.abs(v-bend)*58)*clamp((5-Math.abs(u))*.35)*outside;
        const light=(110*peak+26*halo+97*rim*filaments+118*diskLight+43*streak)*facing;
        const shade=.09+.91*outside;
        rgb[k]=rgb[k]*shade+light*1.03;
        rgb[k+1]=rgb[k+1]*shade+light*.97;
        rgb[k+2]=rgb[k+2]*shade+light*(.8+peak*.13);
      }
    }
    c.putImageData(pixels,0,0);
  }
  // A deformed rocky ellipsoid. Shade a small triangulated mesh, with a
  // shared light direction across all depth planes in the belt.
  function rock(c,x,y,r,rand,light) {
    const n=r>26?16:9;
    const levels=r>26?5:2;
    const squash=.55+rand()*.42, rotation=rand()*tau;
    const lx=Math.cos(light-rotation), ly=Math.sin(light-rotation);
    c.save();c.translate(x,y);c.rotate(rotation);c.scale(1,squash);
    c.lineWidth=.72; c.lineJoin='round';
    function facet(a,b,d) {
      const u=b.x-a.x,v=b.y-a.y,z=b.z-a.z;
      const i=d.x-a.x,j=d.y-a.y,k=d.z-a.z;
      const nx=v*k-z*j,ny=z*i-u*k,nz=u*j-v*i;
      const len=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      const diffuse=clamp((nx*lx+ny*ly+nz*.13)*Math.sign(nz)/len);
      const value=Math.round(10+rand()*6+diffuse*(41+rand()*61));
      c.fillStyle=c.strokeStyle='rgb('+value+','+(value+2)+','+(value+5)+')';
      c.beginPath(); c.moveTo(a.x,a.y); c.lineTo(b.x,b.y); c.lineTo(d.x,d.y); c.closePath();
      c.fill();c.stroke();
    }
    let prev=[{x:0,y:0,z:r*.85}];
    for (let layer=1;layer<=levels;layer++) {
      const ring=[], t=layer/levels;
      for (let i=0;i<n;i++) {
        const a=tau*(i+.23*rand())/n;
        const l=r*(.81+rand()*.23);
        ring.push({x:Math.cos(a)*t*l,y:Math.sin(a)*t*l,z:l*Math.sqrt(1-t*t)*(.72+rand()*.23)});
      }
      for (let i=0;i<n;i++) {
        const j=(i+1)%n, a=prev[i]||prev[0];
        facet(a,ring[i],ring[j]);
        if (layer>1) facet(prev[j],a,ring[j]);
      }
      prev=ring;
    }
    c.restore();
  }

  function asteroids({c,near,w,h,s,rand,sign}) {
    const sunX=w*(.5+sign*.27), sunY=h*(.15+.14*rand());
    glow(c,sunX,sunY,s*.45,'#b6c2d74f');glint(c,sunX,sunY,s*.27);
    moon(c,w*(.5-.29*sign),h*.24,s*(.09+.1*rand()));
    const angle=sign*(.32+rand()*.48), bias=.41+rand()*.19;
    const path=x=>h*(bias-angle*x+.38*x*x);
    c.save();c.globalAlpha=.52;
    for(let i=0;i<430;i++) {
      const u=rand()-.5;
      const y=path(u)+(rand()+rand()-1)*h*.25;
      const r=s*(.001+rand()**4*.006);
      c.fillStyle=rand()>.4?'#676b71':'#05070a';
      c.fillRect((u+.5)*w,y,r,r*.74);
    }
    c.restore();
    for(let i=0;i<54;i++) {
      const u=rand()-.5,x=(u+.5)*w,y=path(u)+(rand()-.5)*h*.38;
      const r=s*(.006+rand()**3*.052);
      rock(c,x,y,r,sequence(rand()*4294967296),Math.atan2(sunY-y,sunX-x));
    }
    // Largest shapes stay at the edges; small near-field rocks drift faster.
    for(const u of [-.458,-.305,.083,.312,.471]) {
      const x=(u+.5)*w, y=path(u)+(rand()-.5)*s*.29;
      const r=s*(Math.abs(u)>.4 ? .14+rand()*.11 : .041+rand()*.045);
      rock(near,x,y,r,sequence(rand()*4294967296),Math.atan2(sunY-y,sunX-x));
    }
  }

  function paint({width:w,height:h,type,seed}) {
    if (!values) values=Float32Array.from({length:65536},sequence(23971));
    const sky=makeCanvas(w,h), close=makeCanvas(w,h);
    const c=sky.getContext('2d',{willReadFrequently:true}), near=close.getContext('2d');
    const rand=sequence(seed), stars=sequence(seed^81763), s=Math.min(w,h);
    const sign=rand()>.5?1:-1, offset=rand()*192;
    const bg=c.createLinearGradient(0,0,w*.45,h);
    bg.addColorStop(0,'#0d1014'); bg.addColorStop(.56,'#151a21'); bg.addColorStop(1,'#080b10');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    for (let i=0;i<760;i++) {
      const x=stars()*w,y=stars()*h,r=Math.max(.65,(.001+stars()*.0019)*s);
      c.globalAlpha=.09+stars()*.37;
      c.fillStyle='#ccd9e4';
      c.fillRect(x,y,r,r);
      if (i%59===0) {
        c.fillRect(x-3*r,y,r*7,r*.45); c.fillRect(x,y-3*r,r*.45,r*7);
      }
    }
    c.globalAlpha=1;
    ({horizon, rings, asteroids, corona, blackhole})[type]({c,near,w,h,s,rand,sign,offset});
    // Registration orbits on a separate parallax plane.
    near.strokeStyle='#cbd9e423'; near.lineWidth=Math.max(.75,s*.0014);
    near.beginPath();near.ellipse(w*.45,h*.54,w*.79,h*.28,-.33*sign,0,tau);near.stroke();
    near.setLineDash([s*.025,s*.017]);
    near.beginPath();near.ellipse(w*.45,h*.54,w*.79,h*.31,-.33*sign,0,tau);near.stroke();
    near.setLineDash([]);
    return [sky,close];
  }

  if (workerScope) {
    self.onmessage = ({data}) => {
      try {
        const layers=paint(data).map(tile=>tile.transferToImageBitmap());
        self.postMessage({layers},layers);
      } catch {
        self.postMessage({failed:true});
      }
    };
    return;
  }

  // Only the most recent dimensions matter during a resize or orientation
  // change. Never queue an entire series of obsolete, full-size frames.
  const source=document.currentScript.src;
  let worker, active=null, pending=null;
  function present(job,layers) {
    const {targets,frame}=job;
    for (let i=0;i<layers.length;i++) {
      const layer=targets[i];
      layer.width=frame.width; layer.height=frame.height;
      layer.getContext('2d').drawImage(layers[i],0,0);
    }
    const changed=targets[0].dataset.seed!==String(frame.seed);
    targets[0].dataset.sector=frame.type;
    targets[0].dataset.seed=frame.seed;
    if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const layer of targets)
        layer.animate?.([{opacity:.12},{opacity:1}],{duration:360,easing:'ease-out'});
    }
  }
  function fallback() {
    const job=pending || active;
    worker?.terminate();
    worker=null;
    pending=active=null;
    if (!job) return;
    // Limit one-off work on browsers that need to paint on the main thread.
    const frame=job.frame;
    const ratio=Math.min(1,Math.sqrt(320000/(frame.width*frame.height)));
    frame.width=Math.round(frame.width*ratio);
    frame.height=Math.round(frame.height*ratio);
    present(job,paint(frame));
  }
  function dispatch() {
    if (active) return;
    if (worker===undefined) {
      if (!window.Worker || !window.OffscreenCanvas || location.protocol==='file:') return fallback();
      try { worker=new Worker(source); }
      catch { return fallback(); }
      worker.onerror=fallback;
      worker.onmessage=({data})=>{
        if (data.failed) return fallback();
        if (!pending) present(active,data.layers);
        for (const bitmap of data.layers) bitmap.close();
        active=null;
        if (pending) dispatch();
      };
    }
    if (!worker) return fallback();
    active=pending;
    pending=null;
    worker.postMessage(active.frame);
  }
  Paperclips.paintOrbit=(sky,near,w,h,density,name,id)=>{
    const pixelRatio=Math.min(2,density,Math.sqrt(1250000/(w*h)));
    const width=Math.round(w*pixelRatio), height=Math.round(h*pixelRatio);
    const frame={width,height,...profile(name,id)};
    pending={targets:[sky,near],frame};
    dispatch();
  };
})();
