// Bola hero: garis kontur topografi. Dipakai bersama oleh toko dan admin.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const G = 56, S = G + 1, LV = 15;
  const field = new Float32Array(S * S);
  const mouse = {x: 0, y: 0, tx: 0, ty: 0, s: 0, on: false};
  let items = [], running = false;

  // Pasangan sisi sel untuk tiap kasus marching squares (0 atas, 1 kanan, 2 bawah, 3 kiri)
  const SEG = [null,[3,2],[2,1],[3,1],[0,1],null,[0,2],[0,3],[0,3],[0,2],null,[0,1],[3,1],[2,1],[3,2],null];
  const SAD = {5: [[0,1,3,2],[0,3,2,1]], 10: [[0,3,2,1],[0,1,3,2]]};
  const P = [0, 0];
  function pt(e, x0, y0, a, b, c, d, L, sx, sy) {
    if (e === 0) { P[0] = x0 + (L - a) / (b - a) * sx; P[1] = y0; }
    else if (e === 1) { P[0] = x0 + sx; P[1] = y0 + (L - b) / (c - b) * sy; }
    else if (e === 2) { P[0] = x0 + (L - d) / (c - d) * sx; P[1] = y0 + sy; }
    else { P[0] = x0; P[1] = y0 + (L - a) / (d - a) * sy; }
  }

  // Area persegi di tengah kanvas (supaya bola selalu bulat, tidak melar)
  function square(cv) {
    const w = cv.clientWidth, h = cv.clientHeight, m = Math.min(w, h), r = cv.getBoundingClientRect();
    return {w, h, m, ox: (w - m) / 2, oy: (h - m) / 2, left: r.left + (w - m) / 2, top: r.top + (h - m) / 2};
  }

  function draw(o, t) {
    const cv = o.cv, q = square(cv), w = q.w, h = q.h, m = q.m;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = o.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.lineCap = 'round';

    // Posisi kursor dalam koordinat bola (-1..1)
    const mu = (mouse.x - q.left) / m * 2 - 1, mv = (mouse.y - q.top) / m * 2 - 1;
    o.pulses = o.pulses.filter(p => t - p.t0 < 2600);

    // Hitung ketinggian di tiap titik grid
    for (let j = 0; j <= G; j++) {
      const v = j / G * 2 - 1;
      for (let i = 0; i <= G; i++) {
        const u = i / G * 2 - 1;
        let f = 1 - 1.15 * Math.hypot(u, v)
          + .1 * Math.sin(2.3 * u + t * .00021 + 1.4 * Math.sin(1.9 * v - t * .00017))
          + .09 * Math.sin(2.7 * v - t * .00019 + 1.2 * Math.sin(2.1 * u + t * .00023))
          + .04 * Math.sin(2.9 * (u + v) + t * .00026);
        const dx = u - mu, dy = v - mv;
        f += .38 * mouse.s * Math.exp(-(dx * dx + dy * dy) / .07);
        for (const p of o.pulses) {
          const a = t - p.t0, e = Math.hypot(u - p.u, v - p.v) - a * .0009;
          f += .2 * Math.exp(-a / 1100) * Math.cos(e * 15) * Math.exp(-e * e / .05);
        }
        field[j * S + i] = f;
      }
    }

    // Gambar tiap level kontur di area persegi
    const sx = m / G, sy = m / G;
    for (let l = 0; l < LV; l++) {
      const L = .06 + l * .065, k = l / (LV - 1), major = l % 4 === 0;
      c.beginPath();
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        const a = field[j * S + i], b = field[j * S + i + 1], cc = field[(j + 1) * S + i + 1], d = field[(j + 1) * S + i];
        const idx = (a > L ? 8 : 0) + (b > L ? 4 : 0) + (cc > L ? 2 : 0) + (d > L ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const s = idx === 5 || idx === 10 ? SAD[idx][(a + b + cc + d) / 4 > L ? 0 : 1] : SEG[idx];
        const x0 = q.ox + i * sx, y0 = q.oy + j * sy;
        for (let n = 0; n < s.length; n += 2) {
          pt(s[n], x0, y0, a, b, cc, d, L, sx, sy); c.moveTo(P[0], P[1]);
          pt(s[n + 1], x0, y0, a, b, cc, d, L, sx, sy); c.lineTo(P[0], P[1]);
        }
      }
      c.strokeStyle = `hsla(${208 + k * 42},100%,${60 + k * 22}%,${major ? .95 : .32 + k * .4})`;
      c.lineWidth = major ? 1.7 : 1;
      c.stroke();
    }
  }

  function frame(t) {
    items = items.filter(o => o.orb.isConnected);
    if (!items.length) { running = false; return; }
    mouse.x += (mouse.tx - mouse.x) * .1; mouse.y += (mouse.ty - mouse.y) * .1;
    mouse.s += ((mouse.on ? 1 : 0) - mouse.s) * .06;
    for (const o of items) draw(o, t);
    requestAnimationFrame(frame);
  }

  function start(orb) {
    if (orb.dataset.live) return;
    orb.dataset.live = '1';
    // Kunci posisi: bola tidak boleh bergeser, berputar, atau gepeng mengikuti kursor
    const warp = orb.querySelector('.warp');
    if (warp) ['translate', 'rotate', 'scale'].forEach(p => warp.style.setProperty(p, 'none', 'important'));
    const glow = orb.querySelector('.glow');
    if (glow) glow.style.setProperty('translate', 'none', 'important');
    const cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    (orb.querySelector('.pop') || orb).appendChild(cv);
    const o = {orb, cv, ctx: cv.getContext('2d'), pulses: []};
    items.push(o);
    if (calm.matches) { requestAnimationFrame(() => draw(o, 3000)); return; }
    if (!running) { running = true; requestAnimationFrame(frame); }
  }

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!mouse.on) { mouse.x = mouse.tx = e.clientX; mouse.y = mouse.ty = e.clientY; }
    mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.on = true;
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse.on = false; });

  // Klik: gelombang air melebar dari titik klik
  addEventListener('pointerdown', e => {
    const orb = e.target.closest && e.target.closest('.orb');
    const o = orb && items.find(i => i.orb === orb);
    if (!o || calm.matches) return;
    const q = square(o.cv);
    o.pulses.push({u: (e.clientX - q.left) / q.m * 2 - 1, v: (e.clientY - q.top) / q.m * 2 - 1, t0: performance.now()});
  });

  const scan = () => document.querySelectorAll('.orb:not([data-live])').forEach(start);
  new MutationObserver(scan).observe(document.documentElement, {childList: true, subtree: true});
  scan();
})();
