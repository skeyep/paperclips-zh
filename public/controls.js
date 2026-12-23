// Only actions marked in the markup can repeat. A tap stays a native click.
(() => {
  'use strict';
  const delay = 340;
  const maxClicksPerSecond = 60;
  let hold = null, suppress = null;

  function start(button, source) {
    const now = performance.now();
    hold = {button, ...source, start: now, next: now + delay, repeated: false};
  }
  function stop(cancelled = false) {
    if (!hold) return;
    const {button, id, repeated} = hold;
    hold = null;
    button.removeAttribute('data-repeating');
    if (id !== undefined) {
      // Pointer capture can still produce a compatibility click on release.
      if (repeated || cancelled) suppress = button;
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
    }
  }
  function inside({button, x, y}) {
    return button.contains(document.elementFromPoint(x, y));
  }
  const cancel = () => stop(true);

  window.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    cancel();
    suppress = null;
    const button = e.target.closest('button[data-repeat]:enabled');
    if (!button) return;
    button.setPointerCapture(e.pointerId);
    start(button, {id:e.pointerId, x:e.clientX, y:e.clientY});
  }, true);
  window.addEventListener('pointermove', e => {
    if (hold?.id !== e.pointerId) return;
    hold.x = e.clientX;
    hold.y = e.clientY;
    if (!(e.buttons & 1) || !inside(hold)) cancel();
  }, true);
  // Leave data-repeating in place through capture for trusted release listeners.
  window.addEventListener('pointerup', e => {
    if (hold?.id === e.pointerId) stop(!inside(hold));
  });
  for (const name of ['pointercancel','lostpointercapture']) {
    window.addEventListener(name, e => {
      if (hold?.id === e.pointerId) cancel();
    }, true);
  }
  window.addEventListener('click', e => {
    if (suppress && e.isTrusted && e.detail && suppress.contains(e.target)) {
      suppress = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('contextmenu', e => {
    if (hold?.id !== undefined && hold.button.contains(e.target)) e.preventDefault();
  });

  // Keep Enter's initial click and Space's short key-up click native.
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') return cancel();
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey ||
        (e.key !== ' ' && e.key !== 'Enter') || !e.target.matches('button[data-repeat]:enabled')) return;
    if (e.repeat || hold) return e.preventDefault();
    start(e.target, {key:e.key});
  });
  document.addEventListener('keyup', e => {
    if (hold?.key !== e.key) return;
    if (hold.repeated) e.preventDefault();
    stop();
  });
  document.addEventListener('focusout', e => {
    if (hold?.key && hold.button === e.target) cancel();
  });
  window.addEventListener('blur', cancel);
  window.addEventListener('pagehide', cancel);
  document.addEventListener('visibilitychange', cancel);
  document.addEventListener('scroll', e => {
    if (hold?.id !== undefined && e.target.contains(hold.button)) cancel();
  }, true);

  // Run after buttonUpdate. Never catch up missed clicks after a slow frame.
  Paperclips.game.onRender(() => {
    if (!hold) return;
    const {button, id, next, start} = hold;
    if (button.disabled || !button.isConnected || document.hidden) return cancel();
    const now = performance.now();
    if (now < next) return;
    if (id === undefined ? !button.getClientRects().length : !inside(hold)) return cancel();
    if (!hold.repeated) {
      hold.repeated = true;
      button.setAttribute('data-repeating', '');
    }
    // Keep the first second of repeats precise, then ramp to the faster rate.
    const elapsed = now - start - delay;
    const initial = 45 + 180 * Math.exp(-elapsed / 850);
    const ramp = Math.min(1, Math.max(0, (elapsed - 1000) / 2500));
    const interval = initial * (1 - ramp) + (1000 / maxClicksPerSecond) * ramp;
    // Carry fractional frame time without queuing missed clicks or running
    // multiple actions against the same resource and button state.
    hold.next = ramp ? Math.max(now, next + interval) : now + interval;
    button.click();
  });
})();
