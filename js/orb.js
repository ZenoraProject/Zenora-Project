// Bola hero: globe titik cahaya. Dipakai bersama oleh toko dan admin.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const N = 800, pts = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  let items = [], running = false;

  function draw(o, t) {
    const cv = o.cv, w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = o.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const R = Math.min(w, h) * .34, cx = w / 2, cy = h / 2;
    const fx = parseFloat(o.orb.closest('.react')?.style.getPropertyValue('--x')) || 0;
    const spin = t * .00022 + fx * .6, tilt = .45;
    const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
    o.pulses = o.pulses.filter(p => t - p < 2200);
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 1.1);
    g.addColorStop(0, 'rgba(40,80,255,.22)'); g.addColorStop(1, 'rgba(40,80,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R * 1.1, 0, 7); c.fill();
    for (const [x, y, z] of pts) {
      let d = 1 + .08 * Math.sin(x * 3.1 + t * .0011) * Math.sin(y * 3.3 - t * .0008) + .05 * Math.sin(z * 4 + t * .0013);
      for (const p of o.pulses) { const a = t - p; d += .12 * Math.exp(-a / 700) * Math.sin(a * .011 - y * 6); }
      const X = x * cs + z * sn, Z = -x * sn + z * cs;
      const Y = y * ct - Z * st, Z2 = y * st + Z * ct;
      const k = (Z2 + 1) / 2, s = R * d * (.9 + .12 * k);
      c.fillStyle = `hsla(${212 + (y + 1) * 28},100%,${52 + k * 30}%,${.14 + .86 * k * k})`;
      c.beginPath(); c.arc(cx + X * s, cy + Y * s, .5 + 1.7 * k, 0, 6.2832); c.fill();
    }
  }

  function frame(t) {
    items = items.filter(o => o.orb.isConnected);
    if (!items.length) { running = false; return; }
    for (const o of items) draw(o, t);
    requestAnimationFrame(frame);
  }

  function start(orb) {
    if (orb.dataset.live) return;
    orb.dataset.live = '1';
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    (orb.querySelector('.pop') || orb).appendChild(cv);
    const o = { orb, cv, ctx: cv.getContext('2d'), pulses: [] };
    items.push(o);
    if (calm.matches) { requestAnimationFrame(() => draw(o, 3000)); return; }
    if (!running) { running = true; requestAnimationFrame(frame); }
  }

  // Klik: gelombang merambat di permukaan globe
  addEventListener('pointerdown', e => {
    const orb = e.target.closest && e.target.closest('.orb');
    const o = orb && items.find(i => i.orb === orb);
    if (o && !calm.matches) o.pulses.push(performance.now());
  });

  const scan = () => document.querySelectorAll('.orb:not([data-live])').forEach(start);
  new MutationObserver(scan).observe(document.documentElement, {childList: true, subtree: true});
  scan();
})();
