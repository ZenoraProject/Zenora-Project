window.addEventListener('load', () => {
  // ====== ATUR DI SINI ======
  const SIZE   = .11;   // ukuran bola
  const MAXR   = 90;    // batas jari-jari (px)
  const PULL   = 1.5;   // jauh tarikan (kali jari-jari)
  const SOFT   = .06;   // kehalusan mengikuti kursor
  const ECHO   = 4;     // jumlah garis echo
  const LAG    = 5;     // jeda echo (kecil = lebih rapat mengikuti)
  // ==========================
  const HERO  = '#hero, .hero, header.hero, main > section:first-of-type, body > section:first-of-type';
  const OLD   = '.orb, #orb, .hero-orb, [data-orb]';
  const COLOR = '#3d7bff';
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const findHero = () => {
    const h = document.querySelector(HERO);
    if (h && !/loading/i.test(h.textContent.trim().slice(0, 12))) return h;
    const h1 = document.querySelector('h1');
    return h1 ? (h1.closest('section') || h1.parentElement) : null;
  };

  let tries = 0;
  const wait = setInterval(() => {
    const hero = findHero();
    if (hero) { clearInterval(wait); start(hero); }
    else if (++tries > 80) { clearInterval(wait); console.warn('warp: hero tidak muncul'); }
  }, 250);

  function start(hero) {
    try {
      if (getComputedStyle(hero).position === 'static') hero.style.position = 'relative';
      hero.style.isolation = 'isolate';
      const old = document.querySelector(OLD);
      if (old) old.style.visibility = 'hidden';

      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:-1';
      svg.innerHTML =
        '<defs>' +
        '<filter id="zgoo" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">' +
        '<feGaussianBlur in="SourceGraphic" stdDeviation="9"/>' +
        '<feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 28 -12"/></filter>' +
        '<radialGradient id="zgrad" cx="38%" cy="34%" r="78%">' +
        '<stop offset="0" stop-color="#a9c4ff"/><stop offset=".4" stop-color="#3d7bff"/><stop offset="1" stop-color="#1b3fb8"/>' +
        '</radialGradient></defs>' +
        '<g id="zhalo" fill="' + COLOR + '" opacity=".5" style="filter:blur(30px)"></g>' +
        '<g id="zecho" fill="none" stroke="' + COLOR + '"></g>' +
        '<g id="zblob" filter="url(#zgoo)" fill="url(#zgrad)" stroke="' + COLOR + '" stroke-linecap="round"></g>' +
        '<g id="zrings" fill="none" stroke="' + COLOR + '"></g>';
      hero.insertBefore(svg, hero.firstChild);
      const blob = svg.querySelector('#zblob');
      const rings = svg.querySelector('#zrings');
      const echoG = svg.querySelector('#zecho');
      const haloG = svg.querySelector('#zhalo');

      // [radius relatif, posisi sepanjang tarikan, kekakuan]
      const DEF = [[1,0,0],[.55,.25,.09],[.46,.48,.07],[.40,.70,.055],[.50,1,.045]];
      const links = [];
      const B = DEF.map(d => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('stroke', 'none');
        blob.appendChild(c);
        const hc = document.createElementNS(NS, 'circle');
        haloG.appendChild(hc);
        return { c, hc, rk: d[0], at: d[1], k: d[2], x: 0, y: 0, vx: 0, vy: 0, r: 0, init: false };
      });
      for (let i = 0; i < DEF.length - 1; i++) {
        const l = document.createElementNS(NS, 'line');
        blob.insertBefore(l, blob.firstChild);
        links.push(l);
      }

      const echoes = [];
      for (let i = 0; i < ECHO; i++) {
        const e = document.createElementNS(NS, 'circle');
        echoG.appendChild(e);
        echoes.push(e);
      }
      const hist = [];

      const P = { x: 0, y: 0, sx: 0, sy: 0, on: false, init: false };
      let pulse = 0, t = 0, visible = true;
      const waves = [];

      function geom() {
        const h = hero.getBoundingClientRect();
        const o = old && old.isConnected ? old.getBoundingClientRect() : null;
        let cx, cy, R;
        if (o && o.width > 20) { cx = o.left - h.left + o.width / 2; cy = o.top - h.top + o.height / 2; R = o.width / 2 * .5; }
        else { cx = h.width * .70; cy = h.height * .5; R = Math.min(h.width, h.height) * SIZE; }
        R = Math.max(36, Math.min(R, MAXR));
        return { h, cx, cy, R };
      }

      function frame() {
        requestAnimationFrame(frame);
        if (!visible || !hero.isConnected) return;
        t += .016;
        const { h, cx, cy, R } = geom();
        const breathe = 1 + Math.sin(t * 1.1) * .03;

        if (P.on) {
          if (!P.init) { P.sx = P.x; P.sy = P.y; P.init = true; }
          P.sx += (P.x - P.sx) * SOFT * 1.6;
          P.sy += (P.y - P.sy) * SOFT * 1.6;
        }

        let ux = 0, uy = 0, reach = 0;
        if (P.on && !reduce) {
          const dx = P.sx - h.left - cx, dy = P.sy - h.top - cy;
          const dist = Math.hypot(dx, dy) || 1;
          ux = dx / dist; uy = dy / dist;
          const raw = Math.max(dist - R * .8, 0);
          reach = R * PULL * (1 - Math.exp(-raw / (R * 3.5)));
        }
        const nx = -uy, ny = ux;
        pulse *= .94;

        B.forEach((b, i) => {
          const jelly = 1 + pulse * .08 * Math.sin(t * 12 + i * 1.3);
          b.r = R * b.rk * breathe * jelly;
          let tx = cx, ty = cy;
          if (i === 0) { tx += ux * reach * .08; ty += uy * reach * .08; }
          else {
            const w = Math.sin(t * 1.8 + i * 1.5) * R * .03 * (reach / (R * PULL));
            tx += ux * reach * b.at + nx * w;
            ty += uy * reach * b.at + ny * w;
          }
          if (!b.init) { b.x = cx; b.y = cy; b.init = true; }
          if (i === 0) { b.x += (tx - b.x) * .08; b.y += (ty - b.y) * .08; }
          else {
            const p = B[i - 1];
            const gx = tx * .65 + p.x * .35, gy = ty * .65 + p.y * .35;
            b.vx = (b.vx + (gx - b.x) * b.k) * .86;
            b.vy = (b.vy + (gy - b.y) * b.k) * .86;
            b.x += b.vx; b.y += b.vy;
          }
          b.c.setAttribute('cx', b.x.toFixed(1));
          b.c.setAttribute('cy', b.y.toFixed(1));
          b.c.setAttribute('r', b.r.toFixed(1));
          b.hc.setAttribute('cx', b.x.toFixed(1));
          b.hc.setAttribute('cy', b.y.toFixed(1));
          b.hc.setAttribute('r', (b.r * 1.35).toFixed(1));
        });

        links.forEach((l, i) => {
          const a = B[i], c = B[i + 1];
          l.setAttribute('x1', a.x.toFixed(1)); l.setAttribute('y1', a.y.toFixed(1));
          l.setAttribute('x2', c.x.toFixed(1)); l.setAttribute('y2', c.y.toFixed(1));
          l.setAttribute('stroke-width', (Math.min(a.r, c.r) * 1.5).toFixed(1));
        });

        // echo: mengikuti seluruh badan bola (titik tengah semua bola), jeda rapat
        let mx = 0, my = 0;
        B.forEach(b => { mx += b.x; my += b.y; });
        hist.push({ x: mx / B.length, y: my / B.length });
        if (hist.length > 90) hist.shift();
        echoes.forEach((e, i) => {
          const lag = Math.min(hist.length - 1, Math.round((i + 1) * LAG));
          const p = hist[hist.length - 1 - lag];
          const rr = B[0].r * (1.3 + i * .3) + Math.sin(t * 1.3 - i * .8) * 2;
          e.setAttribute('cx', p.x.toFixed(1));
          e.setAttribute('cy', p.y.toFixed(1));
          e.setAttribute('r', rr.toFixed(1));
          e.setAttribute('stroke-width', '1');
          e.setAttribute('stroke-opacity', (.32 - i * (.28 / ECHO)).toFixed(3));
        });

        for (let i = waves.length - 1; i >= 0; i--) {
          const w = waves[i];
          const age = (performance.now() - w.t0 - w.delay) / 1000;
          if (age < 0) continue;
          if (age > 1.4) { w.el.remove(); waves.splice(i, 1); continue; }
          const k = age / 1.4, e = 1 - Math.pow(1 - k, 3);
          w.el.setAttribute('cx', w.x.toFixed(1));
          w.el.setAttribute('cy', w.y.toFixed(1));
          w.el.setAttribute('r', (R * (.8 + e * 1.6)).toFixed(1));
          w.el.setAttribute('stroke-width', (1.6 * (1 - k)).toFixed(2));
          w.el.setAttribute('stroke-opacity', ((1 - k) * .35).toFixed(3));
        }
      }

      function ripple(x, y) {
        for (let i = 0; i < 2; i++) {
          const el = document.createElementNS(NS, 'circle');
          el.setAttribute('stroke-opacity', '0');
          rings.appendChild(el);
          waves.push({ el, x, y, t0: performance.now(), delay: i * 200 });
        }
      }

      const move = e => { P.x = e.clientX; P.y = e.clientY; P.on = true; };
      addEventListener('pointermove', move, { passive: true });
      addEventListener('pointerdown', e => {
        move(e);
        if (reduce) return;
        const { h } = geom();
        const px = e.clientX - h.left, py = e.clientY - h.top;
        if (px < 0 || py < 0 || px > h.width || py > h.height) return;
        if (B.some(b => Math.hypot(px - b.x, py - b.y) < b.r * 1.4)) { pulse = 1; ripple(px, py); }
      }, { passive: true });
      addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') P.on = false; });
      addEventListener('pointercancel', () => { P.on = false; });
      document.addEventListener('mouseleave', () => { P.on = false; });

      new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(hero);
      console.log('warp v7b aktif');
      frame();
    } catch (err) {
      console.warn('warp error:', err);
    }
  }
});
