(() => {
  // Ganti selector ini kalau class bola di store.js berbeda
  const SEL = '.orb, #orb, .hero-orb, [data-orb]';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const K = .08, D = .82, MAX = .45, MOVE = 24;   // kekenyalan, redam, tarikan, geser
  const S = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, pull: false, run: false };
  let el = null;
  const get = () => {
    if (!el || !el.isConnected) {
      el = document.querySelector(SEL);
      if (el) el.style.touchAction = 'none';
    }
    return el;
  };
  const clamp = v => Math.max(-1, Math.min(1, v));

  function aim(e) {
    const o = get(); if (!o) return;
    const r = o.getBoundingClientRect();
    const cx = r.left + r.width / 2 - S.x * MOVE;
    const cy = r.top + r.height / 2 - S.y * MOVE;
    const k = S.pull ? 1.8 : 1;
    S.tx = clamp((e.clientX - cx) / (innerWidth * .5) * k);
    S.ty = clamp((e.clientY - cy) / (innerHeight * .5) * k);
    start();
  }
  function rest() { S.tx = 0; S.ty = 0; start(); }

  function tick() {
    const o = get(); if (!o) { S.run = false; return; }
    S.vx += (S.tx - S.x) * K;  S.vy += (S.ty - S.y) * K;
    S.vx *= D;  S.vy *= D;
    S.x += S.vx;  S.y += S.vy;

    const m = Math.min(1.4, Math.hypot(S.x, S.y));
    const a = Math.atan2(S.y, S.x);
    o.style.translate = `${S.x * MOVE}px ${S.y * MOVE}px`;
    o.style.rotate = `${a}rad`;
    o.style.scale = `${1 + m * MAX} ${1 - m * MAX * .4}`;

    const idle = Math.abs(S.vx) + Math.abs(S.vy) + Math.abs(S.tx - S.x) + Math.abs(S.ty - S.y) < .002;
    if (idle && !S.tx && !S.ty) { S.run = false; return; }
    requestAnimationFrame(tick);
  }
  function start() { if (!S.run) { S.run = true; requestAnimationFrame(tick); } }

  addEventListener('pointermove', aim, { passive: true });
  addEventListener('pointerdown', e => {
    const o = get();
    if (o && e.target.closest && e.target.closest(SEL)) {
      S.pull = true;
      try { o.setPointerCapture(e.pointerId); } catch (_) {}
      aim(e);
    }
  });
  addEventListener('pointerup', () => { S.pull = false; rest(); });
  addEventListener('pointercancel', () => { S.pull = false; rest(); });
  document.addEventListener('mouseleave', rest);
})();
