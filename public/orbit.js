// Procedural combat scenery. Keep the two still depth planes and animate
// only the intervening material. No game globals or simulation RNG.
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

  function horizon({c,near,w,h,s,rand,sign,offset,moving}) {
    const x=w*(.5-sign*(.54+rand()*.19));
    const r=Math.max(w*(.91+rand()*.34),h*.94);
    const y=h*((h>w ? .44 : .26)+rand()*.22)+r;
    const grain=sequence(Math.floor(offset*65536));
    const sx=w*(.5-sign*(.16+rand()*.23));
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
    arc(c,x,y,r+s*.17,'#c1d0e122',1);
    c.setLineDash([2,7]); arc(c,x,y,r+s*.19,'#cbd5e243',1); c.setLineDash([]);
    moon(near,w*(.5+sign*(.17+rand()*.18)),h*(.2+rand()*.2),s*(.04+rand()*.07));
    return time=>{
      const px=sx+sign*w*.117*Math.sin(time*.109);
      const py=y-Math.sqrt(r*r-(px-x)**2);
      glint(moving,px,py,s*(.31+.05*Math.sin(time*1.04)));
    };
  }

  function rings({c,near,w,h,s,rand,sign,offset,moving}) {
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
        arc(c,0,0,r*(1.16+f*1.09),i%7 ? '#a8a7a2' : '#e0e3e6',r*.006,front?0:Math.PI,front?Math.PI:tau);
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
      rgb[k]=light*1.02;rgb[k+1]=light+1;rgb[k+2]=light*(1.03-.1*bands)+3;
    });
    ringHalf(true);
    moon(near,w*(.5+.3*sign),h*(.4+.27*sign),s*(.046+rand()*.055));
    const bands=Array.from({length:30},()=>({
      distance:1.25+rand()*.85, angle:rand()*tau, length:.04+rand()*.24
    }));
    return time=>{
      moving.save();
      moving.translate(x,y);moving.rotate(tilt);moving.scale(1,pitch);
      for (const band of bands) {
        const a=band.angle+sign*time*.24/band.distance**1.5;
        // Rear arcs disappear as they travel behind the planet.
        const visible=1-clamp(-Math.sin(a)*12)*clamp((1.44-Math.abs(Math.cos(a)*band.distance))*6);
        if (visible<=0) continue;
        moving.globalAlpha=.23*visible;
        arc(moving,0,0,r*band.distance,'#c7cbd1',Math.max(.75,r*.019),a,a+band.length);
      }
      moving.restore();
    };
  }
  // Prominences rise from two fixed points on the stellar limb. Overlapping
  // strands brighten, stretch, then drain back along the magnetic loop.
  function prominence(rand,angle,r,scale,delay) {
    const period=3.3+rand()*2.3, peak=r*scale, span=r*(.14+rand()*.12);
    const lean=(rand()-.5)*r*.27;
    const fibres=Array.from({length:16},()=>({
      lift:.5+rand()*.66, drift:(rand()-.5)*r*.145, width:.54+rand(), lag:rand()*.14,
      phase:rand()*tau
    }));
    return (ctx,time)=>{
      const phase=(time/period+delay)%1;
      if (phase>.82) return;
      ctx.save();
      ctx.rotate(angle);
      const heat=Math.sin(Math.PI*phase/.82);
      ctx.globalAlpha=heat*.75;
      glow(ctx,r,0,span*2.1,'#fff5e184');
      glow(ctx,r*.965,-span*.5,span*.56,'#fffdf98c');
      ctx.strokeStyle='#f4ece0';
      for (const f of fibres) {
        const t=clamp((phase-f.lag)/.72), pulse=Math.sin(Math.PI*t);
        if (pulse<.01) continue;
        const lift=peak*f.lift*(.19+.81*Math.sin(Math.PI*Math.sqrt(t)));
        const sweep=lean*t+f.drift+pulse*span*.48;
        const spread=span*(.43+f.lift*.68+t*.47);
        ctx.globalAlpha=pulse*(.083+.135*f.width);
        ctx.lineWidth=Math.max(.58,r*.009*f.width);
        ctx.beginPath();
        // A rising sheet curls and breaks into fine, slowly separating threads.
        for (let j=0;j<=16;j++) {
          const q=j/16, b=1-q, bend=3*q*b;
          const ripple=Math.sin(17*q+t*5+f.phase)*.035+Math.sin(8*q-t*4)*.065;
          const dx=r*.986+bend*lift*(1.34-.28*q+ripple);
          const dy=(q-.5)*span*1.12+bend*(sweep+spread*(2.5*q-1.05+ripple));
          if (!j) ctx.moveTo(dx,dy); else ctx.lineTo(dx,dy);
        }
        ctx.stroke();
      }
      ctx.restore();
    };
  }

  function corona({c,near,w,h,s,rand,sign,offset,moving}) {
    const x=w*(.5-sign*(.155+rand()*.115)), y=h*(.4+rand()*.16);
    const r=s*(.225+rand()*.056), phase=rand()*tau;
    glow(c,x,y,r*2.42,'#bab8b048');
    glow(c,x,y,r*1.46,'#eee9de64');
    c.save(); c.translate(x,y);
    for (let i=0;i<1700;i++) {
      const a=rand()*tau, size=r*(.04+noise(7*Math.cos(a),7*Math.sin(a))*.67)*rand()**2;
      const bend=Math.sin(a*5+phase)*.11;
      c.beginPath();
      c.moveTo(Math.cos(a)*r,Math.sin(a)*r);
      c.quadraticCurveTo(Math.cos(a)*(r+.46*size),Math.sin(a)*(r+.46*size),
        Math.cos(a+bend)*(r+size),Math.sin(a+bend)*(r+size));
      c.strokeStyle='#fbf0db0e'; c.lineWidth=.35+rand()*1.15; c.stroke();
    }
    c.restore();
    sphere(c,x,y,r,(u,v,z,rgb,k)=>{
      const fx=Math.atan2(u,z)*6.8+offset, fy=Math.asin(v)*6.8;
      const curl=noise(fx,fy), t=noise(4*fx+curl,4*fy+curl*2);
      const cell=.42*curl+.3*t+.18*noise(10*fx+t,10*fy+curl)+.1*noise(24*fx,24*fy);
      const spots=clamp((.265-cell)*11);
      const heat=clamp((cell-.23)*1.88)*(.62+.38*z);
      const edge=Math.exp(-z*8);
      const lace=noise(fx*12+curl*3,fy*12+t*3);
      const light=(40+heat*81+edge*86+lace*13)*(1-spots*.54);
      rgb[k]=light*1.065; rgb[k+1]=light; rgb[k+2]=light*.933;
    });
    glow(c,x,y,r*1.3,'#fff7e810');
    arc(c,x,y,r,'#f5edddba',Math.max(1.1,r*.012));
    moon(near,x+r*sign*(.57+rand()*.48),y+r*(rand()-.52),r*(.17+rand()*.16));
    const pole=sign>0 ? Math.PI+.62 : -.62;
    const plumes=[
      prominence(rand,pole+rand()*.16,r,.48,.055),
      prominence(rand,pole-.22,r,.245,.23),
      prominence(rand,pole+2.3,r,.36,.81),
      prominence(rand,pole+4.1,r,.32,.53)
    ];
    return time=>{
      moving.save();
      moving.translate(x,y);
      for (const plume of plumes) plume(moving,time);
      moving.restore();
    };
  }

  // A thin disk around a non-spinning black hole. Use the Schwarzschild ray
  // equation u'' = 3u² - u, with u = M/r. At a distant camera u(0)=0 and
  // u'(0)=M/b. Tabulate this once per worker, not once per pixel or frame.
  const critical=3*Math.sqrt(3), radialSteps=224, angularSteps=160;
  const stride=angularSteps*2+2;
  let orbits;
  function rayTable() {
    if (orbits) return orbits;
    const rays=new Float32Array((radialSteps*8+2)*stride);
    const step=Math.PI/angularSteps;
    for (let row=0;row<rays.length;row+=stride) {
      let prev=0, u=Math.sin(step)*radialSteps/(critical*Math.max(1,row/stride));
      for (let j=1;j<stride;j++) {
        if (u<=0) break;
        if (u>=.5) { rays.fill(.5,row+j,row+stride); break; }
        rays[row+j]=u;
        const next=2*u-prev+step*step*u*(3*u-1);
        prev=u;
        u=next;
      }
    }
    return orbits=rays;
  }
  function inverseRadius(row,angle) {
    const i=Math.floor(row), j=Math.floor(angle), k=i*stride+j;
    const a=row-i,b=angle-j;
    return (orbits[k]*(1-b)+orbits[k+1]*b)*(1-a)+
      (orbits[k+stride]*(1-b)+orbits[k+stride+1]*b)*a;
  }

  // Wrap the gas texture continuously around each orbit. Long streaks have
  // fine radial structure. Adjacent radii shear past one another over time.
  const columns=512, lanes=224;
  function gasTexture(offset) {
    const tex=new Float32Array(columns*lanes);
    for (let j=0;j<columns;j++) {
      const a=tau*j/columns, x=Math.cos(a), y=Math.sin(a);
      for (let i=0;i<lanes;i++) {
        const v=i/lanes;
        const warp=noise(offset+x*1.23,y*1.23+v*8);
        const billow=noise(offset+x*4.3+v*9,y*4.3+v*24+warp*2.1);
        const strand=noise(offset+x*5+v*37,y*5+v*91+warp*3+billow);
        const grain=noise(offset+x*13+v*74,y*13+v*197+billow*2);
        const gas=clamp(.45*strand+.32*billow+.23*grain);
        tex[i*columns+j]=.19+gas*gas*2.95;
      }
    }
    return tex;
  }

  function blackhole({c,w,h,s,rand,sign,offset,moving}) {
    const x=w*(.5-sign*(.105+rand()*.085)), y=h*(.428+rand()*.12);
    const r=s*(.143+rand()*.036), tilt=(.072+rand()*.32)*sign;
    const sin=Math.sin(tilt), cos=Math.cos(tilt), pitch=.078+rand()*.092;
    const inclination=Math.sqrt(1-pitch*pitch), spin=rand()<.5 ? 1 : -1;
    const diskSpeed=.33+rand()*.14;
    const layer=moving.canvas, width=layer.width, height=layer.height;
    const pixels=moving.createImageData(width,height), rgba=pixels.data;
    const tex=gasTexture(offset), shift=new Float32Array(lanes);
    const lookup=new Float32Array(width*height*4);
    const logRange=Math.log(38/6);
    let count=0;
    rayTable();

    function radiance(z,u) {
      if (z<=1/38 || z>1/6) return 0;
      const distance=1/z;
      const doppler=Math.sqrt(1-3*z)/(1-spin*u*critical*inclination*z*Math.sqrt(z));
      const heat=clamp((distance-6)*1.05)*clamp((38-distance)/16)*(7*z)**1.76;
      return heat*doppler**1.55;
    }

    // Trace the first and returning intersections of each ray with the same
    // flat disk, so the far side is visible both above and below the shadow.
    for (let j=0;j<height;j++) {
      const b=((j+.5)*h/height-y)/r;
      for (let i=0;i<width;i++) {
        const a=((i+.5)*w/width-x)/r, u=a*cos+b*sin, v=-a*sin+b*cos;
        const d=Math.sqrt(u*u+v*v);
        if (d>=8 || Math.abs(v)>2.95) continue;
        const angle=Math.atan2(pitch*d,v*inclination)*angularSteps/Math.PI;
        const row=d*radialSteps;
        const main=inverseRadius(row,angle);
        const back=d>.96 && d<1.8 ? inverseRadius(row,angle+angularSteps) : 0;
        const direct=174*radiance(main,u);
        // Thin outer gas gradually reveals the returning image. A hard
        // cut at the outer radius would slice the lower arc in two.
        const transmission=1-clamp((main*29-1)*1.6)*clamp((1/6-main)*47);
        const returned=103*radiance(back,u)*transmission;
        const light=direct+returned;
        if (light<.5) continue;
        const second=returned>direct;
        const z=second ? back : main;
        const line=(lanes-1)*Math.log(1/(6*z))/logRange;
        const k=(j*width+i)*4;
        const cold=clamp(.58+spin*u*.32);
        rgba[k]=241-13*cold;
        rgba[k+1]=229+5*cold;
        rgba[k+2]=217+28*cold;
        lookup[count++]=k+3;
        lookup[count++]=line;
        lookup[count++]=columns*(Math.atan2(v,u*pitch)/tau+(second ? .5 : 0));
        lookup[count++]=light;
      }
    }

    // The shadow and narrow light at the critical curve need no animation.
    // Keep them sharp even when the moving gas runs at a lower resolution.
    const image=c.getImageData(0,0,w,h), bg=image.data;
    for (let j=0;j<h;j++) {
      const b=(j-y)/r;
      for (let i=0;i<w;i++) {
        const a=(i-x)/r,d=Math.sqrt(a*a+b*b);
        if (d>2.55) continue;
        const k=(j*w+i)*4, edge=Math.abs(d-1);
        const outside=clamp((d-1)*r+.5);
        const facing=1+spin*(a*cos+b*sin)*.36;
        const foreground=clamp((-a*sin+b*cos-.03)/(pitch*1.5));
        const rim=(Math.exp(-edge*r*1.15)*75+Math.exp(-edge*18)*22)*
          facing*(1-.75*foreground);
        const atten=.07+.93*outside;
        bg[k]=bg[k]*atten+rim;bg[k+1]=bg[k+1]*atten+rim;
        bg[k+2]=bg[k+2]*atten+rim*1.02;
      }
    }
    c.putImageData(image,0,0);

    const rates=Float32Array.from({length:lanes},(_,i)=>
      spin*diskSpeed*columns/tau*Math.exp(-1.5*i*logRange/(lanes-1)));
    function material(line,angle) {
      const a=angle-shift[line];
      const j=Math.floor(a), t=a-j, row=line*columns;
      return tex[row+(j&511)]*(1-t)+tex[row+((j+1)&511)]*t;
    }
    const exposure=Uint8Array.from({length:1024},(_,i)=>208*(1-Math.exp(-i/164)));
    return time=>{
      for (let i=0;i<lanes;i++) shift[i]=time*rates[i];
      for (let i=0;i<count;i+=4) {
        const line=lookup[i+1], a=lookup[i+2], j=Math.floor(line), f=line-j;
        const value=material(j,a)*(1-f)+material(j+1,a)*f;
        rgba[lookup[i]]=exposure[Math.min(1023,(lookup[i+3]*value)|0)];
      }
      moving.putImageData(pixels,0,0);
    };
  }

  // Build small, closed, irregular meshes. Turn the vertices in 3D and
  // shade the visible faces against one light shared by the whole belt.
  const basalt=Array.from({length:128},(_,v)=>'rgb('+v+','+(v+2)+','+(v+5)+')');
  function rock(rand,detail) {
    const n=detail===2 ? 13 : detail===1 ? 8 : 5;
    const rows=detail===2 ? 6 : detail===1 ? 3 : 2;
    const vertices=[], faces=[];
    const aspect=.54+rand()*.44, thickness=.6+rand()*.35;
    const ax=rand()*tau, ay=rand()*tau;
    const add=(x,y,z)=>{
      const r=.8+rand()*.34;
      vertices.push({x:x*r,y:y*r*aspect,z:z*r*thickness,u:0,v:0,d:0});
    };
    add(0,0,1);
    for (let j=1;j<rows;j++) {
      for (let i=0;i<n;i++) {
        const lon=tau*(i+(j%2)*.46+rand()*.27)/n;
        const lat=Math.PI*(j+.32*(rand()-.5))/rows;
        add(Math.sin(lat)*Math.cos(lon),Math.sin(lat)*Math.sin(lon),Math.cos(lat));
      }
    }
    add(0,0,-1);
    function face(i,j,k) {
      faces.push({a:vertices[i],b:vertices[j],c:vertices[k],albedo:.65+rand()*.35});
    }
    for (let j=0;j<rows-1;j++) {
      for (let i=0;i<n;i++) {
        const a=1+j*n+i,b=1+j*n+(i+1)%n;
        if (j===0) face(0,a,b);
        if (j===rows-2) face(vertices.length-1,b,a);
        else if (j%2===0) {
          face(a,a+n,b); face(b,a+n,b+n);
        } else {
          face(a,a+n,b+n); face(b,a,b+n);
        }
      }
    }
    return (ctx,x,y,r,turn,light)=>{
      const sinY=Math.sin(ay+turn), cosY=Math.cos(ay+turn);
      const sinX=Math.sin(ax+turn*.58),cosX=Math.cos(ax+turn*.58);
      const lx=Math.cos(light), ly=Math.sin(light);
      for (const p of vertices) {
        const z=p.z*cosY-p.x*sinY;
        p.u=x+r*(p.x*cosY+p.z*sinY);
        p.v=y+r*(p.y*cosX-z*sinX);
        p.d=r*(p.y*sinX+z*cosX);
      }
      ctx.lineWidth=Math.min(.87,r*.095);
      for (const {a,b,c,albedo} of faces) {
        const u=b.u-a.u,v=b.v-a.v,z=b.d-a.d;
        const i=c.u-a.u,j=c.v-a.v,k=c.d-a.d;
        const nz=u*j-v*i;
        if (nz<=0) continue;
        const nx=v*k-z*j,ny=z*i-u*k;
        const len=Math.sqrt(nx*nx+ny*ny+nz*nz);
        const lit=clamp((nx*lx+ny*ly+nz*.16)/len);
        const value=Math.round(11+5*(1-nz/len)+(24+lit*82)*lit*albedo);
        ctx.fillStyle=ctx.strokeStyle=basalt[value];
        ctx.beginPath();ctx.moveTo(a.u,a.v);ctx.lineTo(b.u,b.v);ctx.lineTo(c.u,c.v);ctx.closePath();
        ctx.fill();ctx.stroke();
      }
    };
  }

  function asteroids({c,w,h,s,rand,sign,moving}) {
    const sunX=w*(.5+sign*.27), sunY=h*(.15+.14*rand());
    glow(c,sunX,sunY,s*.45,'#b6c2d747');glint(c,sunX,sunY,s*.27);
    moon(c,w*(.5-.29*sign),h*.24,s*(.09+.1*rand()));
    const angle=sign*(.32+rand()*.48), bias=.41+rand()*.19;
    const path=x=>h*(bias-angle*x+.38*x*x);
    c.save();c.globalAlpha=.47;
    for (let i=0;i<365;i++) {
      const u=rand()-.5, y=path(u)+(rand()+rand()-1)*h*.25;
      const r=s*(.001+rand()**4*.006);
      c.fillStyle=rand()>.4?'#676b71':'#05070a';
      c.fillRect((u+.5)*w,y,r,r*.74);
    }
    c.restore();

    const belt=[];
    function add(u,size,depth) {
      const radius=s*size;
      belt.push({
        u, radius, offset:(rand()-.5)*h*.34, phase:(rand()-.5)*.9,
        speed:(.02+depth*.147)*(.74+rand()*.54),
        spin:(.047+depth*.21)*(.77+rand()*.55)*(rand()>.5 ? 1:-1),
        draw:rock(sequence(rand()*4294967296),size>.1 ? 2 : size>.027 ? 1 : 0)
      });
    }
    for (let i=0;i<32;i++) add(rand()-.5,.006+rand()*.015,rand()*.21);
    for (let i=0;i<15;i++) add(rand()-.5,.021+rand()*.036,.26+rand()*.27);
    for (const u of [-.28,.066,.32]) add(u,.045+rand()*.044,.67);
    for (const u of [-.453,.455]) add(u,.155+rand()*.074,1);

    moving.lineJoin='round';
    return time=>{
      for (const item of belt) {
        const orbit=item.phase+time*item.speed;
        const u=item.u+sign*.094*Math.sin(orbit);
        const x=(u+.5)*w,y=path(u)+item.offset;
        const r=item.radius*(1+.06*Math.sin(orbit));
        if (x+r<0 || x-r>w || y+r<0 || y-r>h) continue;
        item.draw(moving,x,y,r,time*item.spin,Math.atan2(sunY-y,sunX-x));
      }
    };
  }

  function paint({width:w,height:h,type,seed,time}) {
    if (!values) values=Float32Array.from({length:65536},sequence(23971));
    const sky=makeCanvas(w,h), close=makeCanvas(w,h);
    const c=sky.getContext('2d',{willReadFrequently:true}), near=close.getContext('2d');
    const ratio=Math.min(1,Math.sqrt((workerScope ? 390000 : 140000)/(w*h)));
    const flow=makeCanvas(Math.round(w*ratio),Math.round(h*ratio));
    // These small CPU-authored frames are handed off as bitmaps. Keep
    // their backing store on the worker to avoid a GPU readback at startup.
    const moving=flow.getContext('2d',{willReadFrequently:true});
    moving.scale(flow.width/w,flow.height/h);
    const rand=sequence(seed), stars=sequence(seed^81763), s=Math.min(w,h);
    const sign=rand()>.5?1:-1, offset=rand()*192;
    const bg=c.createLinearGradient(0,0,w*.45,h);
    bg.addColorStop(0,'#0c0e12'); bg.addColorStop(.56,'#15191e'); bg.addColorStop(1,'#080a0d');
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
    const draw=({horizon,rings,asteroids,corona,blackhole})[type]({c,near,w,h,s,rand,sign,offset,moving});
    function advance(t) {
      if (type!=='blackhole') moving.clearRect(0,0,w,h);
      draw(t);
      return flow;
    }
    if (type==='blackhole') {
      // A fixed low-frequency halo softens the disk without re-blurring
      // the changing gas, ships or text on each animation frame.
      advance(0);
      const veil=makeCanvas(Math.ceil(w/8),Math.ceil(h/8));
      const v=veil.getContext('2d');
      v.filter='blur(1.6px)';
      v.drawImage(flow,0,0,veil.width,veil.height);
      c.globalCompositeOperation='lighter';
      c.globalAlpha=.32;
      c.drawImage(veil,0,0,w,h);
      if (time) advance(time);
      return {layers:[sky,flow,close],advance};
    }
    advance(time);
    // Registration orbits on a separate parallax plane.
    near.strokeStyle='#cbd9e41c'; near.lineWidth=Math.max(.75,s*.0014);
    near.beginPath();near.ellipse(w*.45,h*.54,w*.79,h*.28,-.33*sign,0,tau);near.stroke();
    near.setLineDash([s*.025,s*.017]);
    near.beginPath();near.ellipse(w*.45,h*.54,w*.79,h*.31,-.33*sign,0,tau);near.stroke();
    near.setLineDash([]);
    return {layers:[sky,flow,close],advance};
  }

  // Exactly one outstanding request. A newer battle or size supersedes both
  // a pending build and any animated frame already being drawn.
  if (workerScope) {
    let scene;
    self.onmessage=({data})=>{
      try {
        if (data.type) scene=paint(data);
        const layers=data.type ? scene.layers : [scene.advance(data.time)];
        const images=layers.map(tile=>tile.transferToImageBitmap());
        self.postMessage({id:data.id,images},images);
      } catch {
        self.postMessage({id:data.id,failed:true});
      }
    };
    return;
  }

  const source=document.currentScript.src;
  let worker, local, request, id=0, busy=false, lastUpdate=0;
  function present(images) {
    const {targets,frame}=request;
    const sky=targets[0], fresh=images.length>1;
    for (let i=0;i<images.length;i++) {
      const canvas=targets[fresh ? i : 1], image=images[i];
      if (fresh) {
        canvas.width=image.width;
        canvas.height=image.height;
      }
      const ctx=canvas.getContext('2d');
      if (!ctx || ctx.isContextLost?.()) continue;
      ctx.globalCompositeOperation='copy';
      ctx.drawImage(image,0,0);
    }
    if (!fresh) return;
    const changed=sky.dataset.seed!==String(frame.seed);
    sky.dataset.sector=frame.type;
    sky.dataset.seed=frame.seed;
    if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const layer of targets)
        layer.animate?.([{opacity:.12},{opacity:1}],{duration:340,easing:'ease-out'});
    }
  }
  function fallback() {
    worker?.terminate();
    worker=null;
    busy=false;
    // file:// and browsers without OffscreenCanvas share the same drawing
    // code at a lower pixel budget and cadence.
    const frame=request.frame;
    const ratio=Math.min(1,Math.sqrt(240000/(frame.width*frame.height)));
    local=null;
    try {
      local=paint({...frame,width:Math.round(frame.width*ratio),height:Math.round(frame.height*ratio)});
      present(local.layers);
    } catch (error) {
      // Decorative canvas allocation must never interrupt the battle loop.
      local=null;
      console.warn('战场背景暂不可用',error);
    }
  }
  function build() {
    if (busy) return;
    if (worker===undefined) {
      if (!window.Worker || !window.OffscreenCanvas || location.protocol==='file:') return fallback();
      try { worker=new Worker(source); }
      catch { return fallback(); }
      worker.onerror=fallback;
      worker.onmessageerror=fallback;
      worker.onmessage=({data})=>{
        busy=false;
        if (data.failed) return fallback();
        try {
          if (data.id===id) present(data.images);
        } finally {
          for (const bitmap of data.images) bitmap.close();
        }
        if (data.id!==id) build();
      };
    }
    if (!worker) return fallback();
    busy=true;
    worker.postMessage(request.frame);
  }
  Paperclips.paintOrbit=(sky,flow,near,w,h,density,name,number,time)=>{
    const pixelRatio=Math.min(2.5,density,Math.sqrt(1120000/(w*h)));
    const width=Math.round(w*pixelRatio), height=Math.round(h*pixelRatio);
    const frame={id:++id,width,height,time,...profile(name,number)};
    request={targets:[sky,flow,near],frame};
    lastUpdate=performance.now();
    build();
  };
  Paperclips.advanceOrbit=(now,time)=>{
    if (!request || busy || now-lastUpdate<(worker ? 45 : 90)) return;
    lastUpdate=now;
    if (worker) {
      busy=true;
      worker.postMessage({id,time});
    } else if (local) {
      present([local.advance(time)]);
    }
  };
})();
