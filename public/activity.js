// Numeric feedback lives outside game state. A second change of the same sign
// updates the original tag instead of spawning a stack of overlapping tags.
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const meter = document.querySelector('.meter');
  const tags = new Map();
  const active = new WeakMap();

  function target(id) {
    if (id === 'clips') return meter;
    const el = get(id);
    if (el?.getClientRects().length) return el;
    return document.querySelector('[data-folded] > h2 .summary[data-source="'+id+'"]');
  }
  function remove(key) {
    const tag = tags.get(key);
    if (!tag) return;
    clearTimeout(tag.timer);
    tag.motion?.cancel();
    tag.el.remove();
    tags.delete(key);
  }
  function place(tag) {
    let anchor = target(tag.id);
    if (!anchor && tag.tournament) anchor=get('newTourneyCost');
    if (!anchor) return false;
    let b = anchor.getBoundingClientRect();
    if (tag.id === 'operations' && tag.tournament && (b.bottom < 30 || b.top > innerHeight)) {
      anchor = get('newTourneyCost');
      b = anchor.getBoundingClientRect();
    }
    if (!b.width || b.bottom<0 || b.top>innerHeight || !anchor.getClientRects().length) return false;
    const el = tag.el;
    const width=el.offsetWidth, height=el.offsetHeight;
    const row=anchor.closest('.row');
    const label = row?.firstElementChild;
    const limit=label && label!==anchor ? label.getBoundingClientRect().right+5 : 7;
    let x=b.left-width-10, y=b.top+(b.height-height)/2;
    if (tag.id==='clips') {
      x=b.right+12; y=b.top+Math.max(2,b.height*.14);
    } else if (x<limit || anchor.closest('h2,.hardware,.trade,.probe,.cash') || !row) {
      x=b.right-width; y=b.top-height-1;
      if (anchor.closest('h2')) y=b.bottom+2;
    }
    if (tag.id==='funds' && tag.amount>0 && tags.has('funds-')) x-=tags.get('funds-').el.offsetWidth+5;
    el.style.left = Math.max(5,Math.min(innerWidth-width-6,Math.round(x)))+'px';
    el.style.top = Math.max(4,Math.min(innerHeight-height-4,Math.round(y)))+'px';
    return true;
  }
  function show(id,delta,{currency=false, tournament=false, precision=0}={}) {
    if (!delta || !Number.isFinite(delta) || document.hidden) return;
    const now=performance.now();
    const key=id+(delta>0?'+':'-');
    if (id==='margin') remove(id+(delta>0?'-':'+'));
    let tag=tags.get(key);
    const burst=tag && now-tag.time<570;
    if (!burst) {
      remove(key);
      const el = document.createElement('span');
      el.className='delta '+(delta<0?'minus':'plus')+(id==='clips'?' count':'');
      el.setAttribute('aria-hidden','true');
      el.dataset.field=id;
      if(id==='funds' && delta<0) el.id='debit';
      document.body.appendChild(el);
      tag={el,id,amount:0,tournament};
      tags.set(key,tag);
    }
    tag.amount+=delta;
    tag.time=now;
    const n=Math.round(Math.abs(tag.amount)*10**precision)/10**precision;
    if (!n) {remove(key);return;}
    const number=n>=1e6 ? spellf(n) : formatWithCommas(n,precision);
    tag.el.textContent=(tag.amount>0?'+':'−')+(currency?'$':'')+number;
    if (!place(tag)) {remove(key);return;}
    if (id==='funds' && delta<0 && tags.has('funds+')) place(tags.get('funds+'));
    clearTimeout(tag.timer);
    tag.motion?.cancel();
    if (!reduced.matches) {
      const dy=delta>0 ? 1:-1;
      tag.motion=tag.el.animate([
        {opacity:burst ? .88 : 0,transform:'translateY('+dy*(burst?3:11)+'px) scale(.9)'},
        {opacity:1,transform:'translateY('+(-dy*2)+'px) scale(1.04)',offset:.65},
        {opacity:1,transform:'translateY(0) scale(1)'}
      ],{duration:burst?130:245,easing:'cubic-bezier(.24,.65,.28,1)'});
    }
    tag.timer=setTimeout(()=>{
      if (reduced.matches) return remove(key);
      tag.motion=tag.el.animate([{opacity:1},{opacity:0,transform:'translateY('+(delta>0?-12:8)+'px)'}],
        {duration:245,easing:'ease-in'});
      tag.motion.onfinish=()=>remove(key);
    },id==='yomiDisplay'?1250:730);
  }
  function syncPositions() {
    for (const [key,tag] of tags) if (!place(tag)) remove(key);
  }
  window.addEventListener('resize',syncPositions);
  document.addEventListener('scroll',syncPositions,{passive:true,capture:true});
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) for(const key of tags.keys()) remove(key); });
  document.addEventListener('paperclips:price',e=>show('margin',e.detail,{currency:true,precision:2}));
  document.addEventListener('paperclips:debit',e=>show('funds',-e.detail,{currency:true,precision:2}));
  document.addEventListener('paperclips:tournament',e=>show('operations',e.detail,{tournament:true}));

  // Capture explicit user transactions on either side of their existing handlers.
  // Passive production and tick-based consumption never enter the click totals.
  document.addEventListener('click',event=>{
    const button=event.target.closest('button:enabled');
    if(!button) return;
    active.set(event,{button,wire,margin,clips,finalClips,standardOps,tempOps,creativity,
      funds,bankroll,unusedClips,storedPower});
  },true);
  document.addEventListener('click',event=>{
    const before=active.get(event);
    active.delete(event);
    if (!before) return;
    const id=before.button.id;
    if (before.button.classList.contains('fold')) { requestAnimationFrame(syncPositions); return; }
    if (id==='btnMakePaperclip') {
      const made = finalClips-before.finalClips || clips-before.clips || before.wire-wire;
      if (made>0) show('clips',made);
      if (before.wire>wire && !clipmakerLevel) show('wire',wire-before.wire);
    }
    if (id==='btnBuyWire') show('wire',wire-before.wire);
    if (id==='btnWithdraw') show('funds',funds-before.funds,{currency:true,precision:2});
    if (id==='btnInvest'||id==='btnWithdraw') show('investmentBankroll',bankroll-before.bankroll,{currency:true});
    if (id==='btnLowerPrice'||id==='btnRaisePrice') show('margin',margin-before.margin,{currency:true,precision:2});
    if (id!=='btnNewTournament') show('operations',standardOps+tempOps-before.standardOps-before.tempOps);
    show('creativity',creativity-before.creativity);
    if (id!=='btnMakePaperclip') show('unusedClipsDisplay',unusedClips-before.unusedClips);
    show('storedPower',storedPower-before.storedPower);
  });

  // These are discrete resources. Rapid automatic changes switch to the live
  // readout; the first change after a quiet period animates again.
  const fields = {
    yomiDisplay:'yomi', trust:'trust', honorDisplay:'honor', processors:'processors',
    memory:'memory', swarmGifts:'swarmGifts', clipmakerLevel2:'clipmakerLevel',
    megaClipperLevel:'megaClipperLevel', marketingLvl:'marketingLvl', investmentLevel:'investLevel',
    factoryLevelDisplay:'factoryLevel', harvesterLevelDisplay:'harvesterLevel',
    wireDroneLevelDisplay:'wireDroneLevel', farmLevel:'farmLevel', batteryLevel:'batteryLevel',
    probeTrustDisplay:'probeTrust', maxTrustDisplay:'maxTrust', probesLaunchedDisplay:'probeLaunchLevel',
    probeSpeedDisplay:'probeSpeed', probeNavDisplay:'probeNav', probeRepDisplay:'probeRep',
    probeHazDisplay:'probeHaz', probeWireDisplay:'probeWire', probeFacDisplay:'probeFac',
    probeHarvDisplay:'probeHarv', probeCombatDisplay:'probeCombat', funds:'income'
  };
  const counters=Object.entries(fields).map(([id,field])=>({id,field,value:window[field],time:0,run:0}));
  Paperclips.game.onSlow(()=>{
    const now=performance.now();
    for(const counter of counters) {
      const {id,field,value}=counter, next=window[field];
      if (next===value) continue;
      counter.value=next;
      counter.run = now-counter.time < (id==='funds'?850:460) ? counter.run+1 : 1;
      counter.time=now;
      if (counter.run>3 && (id==='funds' || id==='honorDisplay' || id==='swarmGifts' || spaceFlag)) continue;
      if (id==='funds') {
        if (next>value) show(id,next-value,{currency:true,precision:2});
      } else show(id,next-value);
    }
  });
})();
