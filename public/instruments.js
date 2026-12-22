// Two small instruments for the price controls and the physical production line.
// Both stop drawing when the section is folded, off screen or in a hidden tab.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const {max,min,sin,cos,PI} = Math;
  const clamp = n => max(0,min(1,n));
  const instruments = [];
  function instrument(name,anchor,draw) {
    const el = document.createElement('canvas');
    el.className = 'instrument '+name;
    el.setAttribute('aria-hidden','true');
    anchor.after(el);
    const ctx = el.getContext('2d');
    const view = {el,ctx,draw,width:0,height:0,active:false,dirty:true,pointer:null};
    instruments.push(view);
    new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;
      if (!width || !height) return;
      const dpr=min(2,devicePixelRatio);
      el.width=Math.round(width*dpr);
      el.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      view.width=width;view.height=height;
      if (ctx && !view.active) view.draw(view,0);
      wake(view);
    }).observe(el);
    new IntersectionObserver(entries=>{
      view.active=entries[entries.length-1].isIntersecting;
      if (view.active) wake(view);
    }).observe(el);
    el.addEventListener('pointermove',e=>{
      view.pointer=clamp((e.clientX-el.getBoundingClientRect().left)/view.width);
      wake(view);
    },{passive:true});
    el.addEventListener('pointerleave',()=>{view.pointer=null;wake(view);});
    return view;
  }
  let frame=0, previous=0;
  function wake(view) {
    view.dirty=true;
    if (view.ctx && view.active && !frame && !document.hidden) frame=requestAnimationFrame(render);
  }
  function paint(view,dt=0) {
    if (!view.ctx || !view.width) return;
    view.dirty=false;
    view.ctx.clearRect(0,0,view.width,view.height);
    if (view.draw(view,dt) && !reduced.matches) wake(view);
  }
  function render(t) {
    frame=0;
    if (document.hidden) return;
    const dt=min(.06,(t-previous)/1000);
    previous=t;
    for (const view of instruments) {
      if (view.active && view.dirty) paint(view,dt);
    }
  }
  const refresh = () => instruments.forEach(wake);
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  function line(c,x,y,u,v,color,width=1) {
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
    c.strokeStyle=color; c.lineWidth=width;c.stroke();
  }
  function disc(c,x,y,r,fill,border) {
    c.beginPath(); c.arc(x,y,r,0,2*PI);
    c.fillStyle=fill; c.fill();
    if(border){ c.lineWidth=1;c.strokeStyle=border;c.stroke(); }
  }
  const dark='#222427', mid='#858a8f', light='#d5d8da', paper='#fafafa', signal='#e5d891';

  // Keep the visible cent scale fixed under a held pointer. Outside a drag,
  // ease to the next scale when the price reaches the edge of the chart.
  function priceRange(price) {
    const ref = max(1,25 * 2**Math.round(Math.log2(price/.25)));
    const low = max(1,Math.floor(ref*.38));
    // Low-price saves still need enough cent steps for a short drag.
    return {low,high:max(low+24,Math.ceil(ref*2.38))};
  }
  let shownPrice=margin, lastPrice, lastFactor, drag=null, overKnob=false;
  const edge=9, cents=()=>Math.round(margin*100);
  let range=priceRange(margin);
  let {low,high}=range;
  const knob=document.createElement('span');
  knob.className='price-knob';
  knob.tabIndex=0;
  knob.setAttribute('role','slider');
  knob.setAttribute('aria-label','单价');
  knob.setAttribute('aria-valuemin','0.01');
  const curve=instrument('price-curve',get('demand').closest('.row'),(view,dt)=>{
    const {ctx:c,width:w,height:h,pointer}=view;
    if (!drag && (cents()>=range.high || (range.low>1 && cents()<=range.low))) {
      range=priceRange(margin);
    }
    const ease=reduced.matches ? 1 : 1-Math.exp(-dt*16);
    const approach=(a,b)=>Math.abs(a-b)<.0001 ? b : a+(b-a)*ease;
    // The handle follows sub-cent motion. The price itself stays in whole cents.
    shownPrice=drag ? drag.position/100 : approach(shownPrice,margin);
    if (!drag) {
      low=approach(low,range.low);
      high=approach(high,range.high);
    }
    const left=edge, right=w-edge, top=9, bottom=h-10;
    const minimum=low/100, maximum=high/100;
    const px=price=>left+(right-left)*clamp((price-minimum)/(maximum-minimum));
    const py=price=>bottom-(bottom-top)*minimum/max(minimum,price);
    const x=px(shownPrice), y=py(shownPrice);
    knob.style.left=x+'px';
    knob.style.top=y+'px';
    const priceText=margin.toFixed(2);
    const valueText='$'+priceText+'，市场需求 '+formatWithCommas(demand*10,0)+'%';
    const limit=max(margin,(drag ? drag.high:range.high)/100).toFixed(2);
    if (knob.getAttribute('aria-valuemax')!==limit) knob.setAttribute('aria-valuemax',limit);
    if (knob.getAttribute('aria-valuetext')!==valueText) {
      knob.setAttribute('aria-valuenow',priceText);
      knob.setAttribute('aria-valuetext',valueText);
    }
    c.setLineDash([2,5]);
    for (const v of [.25,.5,.75]) line(c,left,bottom-(bottom-top)*v,right,bottom-(bottom-top)*v,light);
    c.setLineDash([]);
    line(c,left,bottom,right,bottom,'#a7abaf');
    for(let i=0;i<=20;i++) {
      const u=Math.round(left+(right-left)*i/20)+.5;
      line(c,u,bottom,u,bottom+(i%5?3:6),'#9ca1a5');
    }
    c.beginPath();
    for(let i=0;i<=100;i++) {
      const price=minimum+(maximum-minimum)*i/100;
      c.lineTo(px(price),py(price));
    }
    c.strokeStyle=dark; c.lineWidth=1.7; c.stroke();
    c.lineTo(right,bottom);c.lineTo(left,bottom);c.closePath();
    const fill=c.createLinearGradient(0,top,0,bottom);
    fill.addColorStop(0,'#1a1d2125');fill.addColorStop(1,'#1a1d2102');
    c.fillStyle=fill;c.fill();
    line(c,x,y,x,bottom,dark);
    const contact=(drag && !drag.pending) || overKnob || knob.matches(':focus-visible');
    if (contact || pointer!==null) {
      const price=contact ? margin :
        Math.round(low+(high-low)*clamp((w*pointer-left)/(right-left)))/100;
      const u=contact ? x : px(price), v=contact ? y : py(price);
      if (!contact) {
        line(c,u,top,u,bottom,'#63676a');line(c,u-4,v,u+4,v,dark,1.5);
      }
      const percent=(contact ? demand : demandAtPrice(price))*10;
      const value='$'+price.toFixed(2)+'  /  '+formatWithCommas(percent,0)+'%';
      c.font='600 12px Consolas,monospace';c.textBaseline='middle';
      const gap=drag?.touch ? 28 : contact ? 19 : 9;
      const width=min(c.measureText(value).width+16,max(u,w-u)-gap-2);
      const tx=u>w/2 ? u-width-gap : u+gap;
      const ty=max(0,min(v-(drag ? 30:12),bottom-23));
      c.fillStyle=dark;c.fillRect(tx,ty,width,23);
      c.fillStyle=paper;c.fillText(value,tx+8,ty+12,width-16);
    }
    return !drag && (shownPrice!==margin || low!==range.low || high!==range.high);
  });
  const control=document.createElement('div');
  control.className='price-control';
  curve.el.after(control);
  control.append(curve.el,knob);
  function announceChange(start) {
    if (cents()!==start) {
      document.dispatchEvent(new CustomEvent('paperclips:price',{detail:(cents()-start)/100}));
    }
  }
  // The stable chart owns capture. Update the actual handle in this input
  // event, even when an observer or an animation frame has not fired yet.
  function movePrice(e) {
    if (drag?.id!==e.pointerId) return;
    const dx=e.clientX-drag.x;
    if (drag.pending) {
      // Leave vertical swipes on the chart to the browser.
      const dy=Math.abs(e.clientY-drag.y);
      if (drag.touch && dy>=6 && dy>Math.abs(dx)) return releasePrice();
      if (Math.abs(dx)<(drag.touch ? 7:3)) return;
      drag.pending=false;
      knob.focus({preventScroll:true});
      knob.setAttribute('data-dragging','');
    }
    const position=max(drag.low,min(drag.high,drag.origin+dx*drag.step));
    if (position===drag.position) return;
    drag.position=position;
    const next=Math.round(position);
    if (next!==cents()) setUnitPrice(next);
    paint(curve);
  }
  function releasePrice() {
    if (!drag) return;
    const {id,start}=drag;
    drag=null;
    curve.pointer=null;
    knob.removeAttribute('data-dragging');
    if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
    shownPrice=margin;
    paint(curve);
    announceChange(start);
  }
  control.addEventListener('pointerdown',e=>{
    if (drag || !e.isPrimary || e.button!==0 || curve.width<=2*edge) return;
    const onKnob=knob.contains(e.target);
    const rect=curve.el.getBoundingClientRect();
    const scale=curve.width/rect.width;
    const step=(high-low)/(curve.width-2*edge);
    const start=cents();
    const origin=onKnob ? start : low+((e.clientX-rect.left)*scale-edge)*step;
    if (onKnob || e.pointerType!=='touch') e.preventDefault();
    if (onKnob) knob.focus({preventScroll:true});
    control.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start,touch:e.pointerType==='touch',
      low:min(start,low),high:max(start,high),origin,position:start,
      step:step*scale,pending:!onKnob};
    curve.pointer=null;
    if (onKnob) knob.setAttribute('data-dragging','');
    paint(curve);
  });
  control.addEventListener('pointermove',movePrice);
  control.addEventListener('pointerup',e=>{
    if (drag?.id!==e.pointerId) return;
    movePrice(e);
    releasePrice();
  });
  for (const name of ['pointercancel','lostpointercapture']) {
    control.addEventListener(name,e=>{if (drag?.id===e.pointerId) releasePrice();});
  }
  window.addEventListener('blur',releasePrice);
  window.addEventListener('pagehide',releasePrice);
  window.addEventListener('resize',releasePrice);
  document.addEventListener('visibilitychange',releasePrice);
  knob.addEventListener('pointerenter',e=>{overKnob=e.pointerType!=='touch';wake(curve);});
  knob.addEventListener('pointerleave',()=>{overKnob=false;wake(curve);});
  knob.addEventListener('focus',()=>wake(curve));
  knob.addEventListener('blur',()=>{releasePrice();wake(curve);});
  control.addEventListener('contextmenu',e=>{if (drag || e.target===knob) e.preventDefault();});
  knob.addEventListener('keydown',e=>{
    if (e.key==='Escape') return releasePrice();
    if (drag || e.altKey || e.metaKey || e.ctrlKey) return;
    const start=cents();
    const next={ArrowLeft:start-1,ArrowDown:start-1,ArrowRight:start+1,ArrowUp:start+1,
      PageDown:start-10,PageUp:start+10,Home:1,End:Math.round(high)}[e.key];
    if (next===undefined) return;
    e.preventDefault();
    setUnitPrice(next);
    showCurrentPrice();
    announceChange(start);
  });
  function showCurrentPrice() {
    shownPrice=margin;
    paint(curve);
  }
  get('btnLowerPrice').addEventListener('click',showCurrentPrice);
  get('btnRaisePrice').addEventListener('click',showCurrentPrice);

  // Form one continuous piece of wire. A single click advances one step.
  // At factory speeds the conveyor shows a bounded sample of the flow.
  const outline=new Path2D();
  outline.moveTo(-13,-8);outline.lineTo(19,-8);
  outline.arc(19,0,8,-PI/2,PI/2);
  outline.lineTo(-19,8);outline.arc(-19,1.3,6.7,PI/2,1.5*PI);
  outline.lineTo(13,-5.4);outline.arc(13,0,5.4,-PI/2,PI/2);
  outline.lineTo(-14,5.4);
  function drawClip(c,x,y,scale,angle,fraction,alpha=1) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
    c.lineWidth=2;c.lineCap='round';c.strokeStyle=dark;c.globalAlpha=alpha;
    if (fraction<1) c.setLineDash([max(.01,fraction*184),240]);
    c.stroke(outline);c.restore();
  }
  function gear(c,x,y,r,a,large=false) {
    c.save();c.translate(x,y);c.rotate(a);
    disc(c,0,0,r,paper,dark);
    disc(c,0,0,r-2.8,large?'#404448':dark);
    if(large){
      for(let i=0;i<3;i++){
        c.rotate(2*PI/3);
        c.beginPath(); c.arc(0,0,r*.71,.14,1.52);
        c.arc(0,0,r*.36,1.52,.14,true);
        c.closePath();c.fillStyle=paper;c.fill();
      }
    } else {
      line(c,-r*.62,0,r*.62,0,paper,1.5);
    }
    disc(c,0,0,r*.195,paper);
    c.restore();
  }
  let spool=0,phase=0,queue=0,lastCount=Math.floor(clips);
  const lineView=instrument('wire-line',get('clipmakerRate').closest('.row'),(view,dt)=>{
    const {ctx:c,width:w,height:h,pointer}=view;
    const unit=min(1,w/390,h/88);
    const length=w/unit;
    if (reduced.matches) {phase=0;queue=0;}
    if (queue>0) {
      const step=min(queue,dt*(1.36+min(3.15,Math.log2(1+queue)*.59)));
      phase=(phase+step)%1;
      spool=(spool+step*.79)%(PI*2);
      queue-=step;
      if (queue<.00001){queue=0;phase=0;}
    }
    c.save(); c.translate(0,h/2); c.scale(unit,unit);
    const reel=36,roll=length*.265,die=length*.49,end=length-7;
    const press=phase?Math.pow(sin(phase*PI),6):0;
    const x=pointer===null?-100:pointer*length;
    const feed=wire>0;
    // Machinery axis, moving stock, feed spool and opposed drive rolls.
    c.setLineDash([5,5]);line(c,0,0,end,0,light);c.setLineDash([]);
    if(feed) {
      line(c,reel,-16,roll-33,-16,dark,1.5);
      line(c,roll-33,-16,roll-16,0,dark,1.5);
      line(c,roll-16,0,die-28,0,dark,1.5);
      if (queue>0) {
        c.fillStyle=dark;c.fillRect(reel+28+(roll-reel-62)*phase,-18,5,4);
      }
    }
    gear(c,reel,8,25,spool,true);
    disc(c,reel,8,3,Math.abs(x-reel)<32?signal:mid,dark);
    gear(c,roll,-12,11,-spool*2.25);
    gear(c,roll,12,11,spool*2.25);
    // Two sliding jaws close while a new clip forms in the die.
    const gap=17-press*7;
    c.fillStyle=dark;
    c.fillRect(die-27,-gap-6,54,6);c.fillRect(die-27,gap,54,6);
    c.fillStyle=mid;
    c.fillRect(die-13,-gap-11,26,4);c.fillRect(die-13,gap+1,26,4);
    c.fillStyle=queue>0 || Math.abs(x-die)<38?signal:'#c9cbcc';
    c.fillRect(die-7,-gap-5,14,3);
    if (phase) drawClip(c,die,0,.81,0,min(1,phase*1.55));
    else if (clips>=1) drawClip(c,die,0,.81,0,1);
    else {
      c.setLineDash([3,4]);line(c,die-22,0,die+22,0,mid);c.setLineDash([]);
    }
    // A short conveyor carries the output out of frame.
    const start=die+42;
    line(c,start,13,end,13,dark,1.2);
    line(c,start,20,end,20,light);
    for (const pos of [start,start+(end-start)*.5,end]) {
      disc(c,pos,16.5,3.6,paper,mid);
      const dx=cos(spool*5)*2,dy=sin(spool*5)*2;
      line(c,pos-dx,16.5-dy,pos+dx,16.5+dy,mid);
    }
    const step=(end-die)/3.9;
    const count=min(4,max(0,Math.floor(clips)-1));
    for(let i=0;i<count;i++) {
      const u=i+1+phase;
      const offset=clamp(1-Math.abs(x-(die+step*u))/64);
      const lift=reduced.matches ? 0 : offset*5;
      drawClip(c,die+step*u,3-lift,min(.76,step*.014),-lift*.036,1,clamp(4-u));
    }
    c.restore();
    return queue>0;
  });
  get('btnMakePaperclip').addEventListener('click',()=>{
    if (!reduced.matches && clips>lastCount) {
      queue=min(5,queue+1);
      lastCount=Math.floor(clips);
    }
    wake(lineView);
  });
  Paperclips.game.onSlow(()=>{
    const factor=demand*margin;
    if(lastPrice!==margin || Math.abs(lastFactor-factor)>.00001 || lastFactor===undefined) {
      lastPrice=margin;lastFactor=factor;wake(curve);
    }
    const count=Math.floor(clips);
    if (lastCount!==count) {
      if (lineView.active && !reduced.matches && !document.hidden) {
        queue=min(5,queue+max(0,count-lastCount));
      }
      lastCount=count;
      wake(lineView);
    }
  });
})();

// Resource indicators are driven by the same quantities as their numeric labels.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const limit = value => Math.max(0,Math.min(1,value || 0));
  const gauges=[];
  function meter(id,read,style='') {
    const target=get(id).closest('.row');
    const el=document.createElement('div');
    el.className='indicator '+style;
    el.setAttribute('aria-hidden','true');
    el.innerHTML='<i></i><b></b>';
    target.appendChild(el);
    target.classList.add('measured');
    gauges.push({el,read,last:null});
  }
  meter('operations',()=>operations/(memory*1000),'capacity');
  meter('storedPower',()=>storedPower / (batteryLevel*batterySize),'storage');
  meter('colonizedDisplay',()=>foundMatter/totalMatter,'explored');
  for (const role of ['Speed','Nav','Rep','Haz','Fac','Harv','Wire','Combat']) {
    meter('probe'+role+'Display',()=>window['probe'+role]/Math.max(1,probeTrust),'trait');
  }
  Paperclips.game.onSlow(()=>{
    for(const g of gauges) {
      const value=Math.round(limit(g.read())*1000)/10;
      if (g.last===value) continue;
      g.el.style.setProperty('--value',value+'%');
      g.el.classList.toggle('spent',g.last!==null && g.last>value);
      g.el.classList.toggle('full',value===100);
      g.last=value;
    }
  });
  const slider=get('slider');
  function sliderState() {
    const think=Number(slider.value)/Number(slider.max);
    const work=Math.round(100*(1-think));
    slider.setAttribute('aria-valuetext','工作 '+work+'%，思考 '+(100-work)+'%');
    get('swarmSliderDiv').style.setProperty('--work',work+'%');
  }
  slider.addEventListener('input',sliderState);
  sliderState();

  // Keep focus and click targets in the document when a section changes height.
  // Only the rows that actually move participate in the transition.
  const layoutSelector='.workspace section, #projectListTop > button';
  const moving=new WeakMap();
  document.addEventListener('click',e=>{
    const trigger=e.target.closest('.fold,.projectButton');
    if(!trigger || reduced.matches) return;
    const positions = new Map();
    for(const el of document.querySelectorAll(layoutSelector)) {
      if(el.closest('section')?.contains(trigger) || el===trigger) continue;
      if(el.matches('section section') || (el.matches('.projectButton') && trigger.classList.contains('fold'))) continue;
      const rect=el.getBoundingClientRect();
      if(rect.width && rect.top<innerHeight+50 && rect.bottom>0) positions.set(el,rect.top);
    }
    requestAnimationFrame(()=>{
      for (const [el,y] of positions) {
        if(!el.isConnected) continue;
        const box=el.getBoundingClientRect();
        const diff=y-box.top;
        if(box.width && Math.abs(diff)>2 && Math.abs(diff)<innerHeight) {
          moving.get(el)?.cancel();
          moving.set(el,el.animate([{transform:'translateY('+diff+'px)',opacity:.76},{transform:'none',opacity:1}],
            {duration:246,easing:'cubic-bezier(.18,.72,.2,1)'}));
        }
      }
      if(trigger.classList.contains('fold')) {
        const section=trigger.closest('section,.panel');
        const elements=section.hasAttribute('data-folded') ? [section.querySelector('.summary')] :
          Array.from(section.querySelector(':scope > .fold-body').children);
        let delay=0;
        for(const item of elements) {
          if(!item || !item.getClientRects().length) continue;
          item.animate([{opacity:.15,transform:'translateY(-4px)'},{opacity:1,transform:'none'}],
            {duration:210,delay,easing:'ease-out',fill:'backwards'});
          delay=Math.min(108,delay+18);
        }
      }
    });
  },true);

  const projectList=get('projectListTop');
  new MutationObserver(records=>{
    if(reduced.matches || document.hidden) return;
    for(const {target} of records) {
      if(target.disabled || !target.classList.contains('projectButton'))continue;
      target.animate([{borderLeftColor:'#e5d891',backgroundColor:'#f1eedc'},
        {borderLeftColor:'#17181a',backgroundColor:'#fff'}],{duration:640,easing:'ease-out'});
    }
  }).observe(projectList,{attributes:true,attributeFilter:['disabled'],subtree:true});

  // Track the point of contact on the enamel surface and sweep the active edge.
  const work=document.querySelector('.workspace');
  work.addEventListener('pointermove',e=>{
    if (!fine.matches || reduced.matches) return;
    const el=e.target.closest('button:enabled:not(.fold),h2');
    if(!el) return;
    const rect=el.getBoundingClientRect();
    el.style.setProperty('--contact',Math.round(e.clientX-rect.left)+'px');
  },{passive:true});
})();
