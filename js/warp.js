window.addEventListener('load', () => {
  try {
    const HERO  = '#hero, .hero, header.hero, main > section:first-of-type, body > section:first-of-type';
    const OLD   = '.orb, #orb, .hero-orb, [data-orb]';
    const COLOR = '#3d7bff';

    const NS = 'http://www.w3.org/2000/svg';
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let hero = document.querySelector(HERO);
    let host = hero;
    let fixed = false;
    if (!hero) { host = document.body; fixed = true; console.warn('warp: hero tidak ketemu, pakai lapisan penuh'); }
    else if (getComputedStyle(hero).position === 'static') hero.style.position = 'relative';

    const old = document.querySelector(OLD);
    if (old) old.style.visibility = 'hidden';

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText =
      'position:' + (fixed ? 'fixed' : 'absolute') + ';inset:0;width:100%;height:100%;' +
      'overflow:visible;pointer-events:none;z-index:0;' +
      'filter:drop-shadow(0 0 48px rgba(61,123,255,.35))';
    svg.innerHTML =
      '<defs><filter id="zgoo" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceGraphic" stdDeviation="13"/>' +
      '<feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 30 -13"/></filter></defs>' +
      '<g filter="url(#zgoo)" fill="' + COLOR + '"></g>';
    host.insertBefore(svg, host.firstChild);
    const g = svg.querySelector('g');

    // [radius, posisi sepanjang tarikan, kekakuan pegas]
    const DEF = [[1, 0, 0], [.5, .34, .10], [.38, .66, .075], [.66, 1, .055]];
    const B = DEF.map(d => {
      const c = document.createElementNS(NS, 'circle');
      g.appendChild(c);
      return { c, rk: d[0], at: d[1], k: d[2], x: 0, y: 0, vx: 0, vy: 0, init: false };
    });

    const P = { x: 0, y: 0, on: false };
    let pulse = 0, t = 0, visible = true;

    function geom() {
      const h = host.getBoundingClientRect();
      let cx, cy, R;
      const o = old && old.isConnected ? old.getBoundingClientRect() : null;
      if (o && o.width > 20) {
        cx = o.left - h.left + o.width / 2;
        cy = o.top - h.top + o.height / 2;
        R = o.width / 2;
      } else {
        cx = h.width * .68;
        cy = (fixed ? innerHeight : h.height) * .5;
        R = Math.min(h.width, fixed ? innerHeight : h.height) * .2;
      }
      R = Math.max(60, Math.min(R, 220));
      return { h, cx, cy, R };
    }

    function frame() {
      requestAnimationFrame(frame);
      if (!visible) return;
      t += .016;
      const { h, cx, cy, R } = geom();
      const breathe = 1 + Math.sin(t * 1.3) * .03;

      let dx = 0, dy = 0, dist = 1, reach = 0;
      if (P.on && !reduce) {
        dx = P.x - h.left - cx;
        dy = P.y - h.top - cy;
        dist = Math.hypot(dx, dy) || 1;
        reach = Math.min(Math.max(dist - R * .6, 0), R * 3.4);
      }
      const ux = dx / dist, uy = dy / dist;
      const nx = -uy, ny = ux;
      pulse *= .92;

      B.forEach((b, i) => {
        const r = R * b.rk * breathe * (1 + pulse * .22 * (i === B.length - 1 ? 1 : .4));
        let tx = cx, ty = cy;
        if (i === 0) {
          tx += ux * Math.min(reach, R) * .12;
          ty += uy * Math.min(reach, R) * .12;
        } else {
          const wob = Math.sin(t * 3 + i * 1.7) * R * .06 * (reach / (R * 3.4));
          tx += ux * reach * b.at + nx * wob;
          ty += uy * reach * b.at + ny * wob;
        }
        if (!b.init) { b.x = cx; b.y = cy; b.init = true; }
        if (i === 0) {
          b.x += (tx - b.x) * .12;
          b.y += (ty - b.y) * .12;
        } else {
          b.vx = (b.vx + (tx - b.x) * b.k) * .80;
          b.vy = (b.vy + (ty - b.y) * b.k) * .80;
          b.x += b.vx;
          b.y += b.vy;
        }
        b.c.setAttribute('cx', b.x.toFixed(1));
        b.c.setAttribute('cy', b.y.toFixed(1));
        b.c.setAttribute('r', r.toFixed(1));
      });
    }

    const move = e => { P.x = e.clientX; P.y = e.clientY; P.on = true; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', e => {
      move(e);
      const h = host.getBoundingClientRect();
      if (e.clientY >= h.top && e.clientY <= h.bottom) pulse = 1;
    }, { passive: true });
    addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') P.on = false; });
    addEventListener('pointercancel', () => { P.on = false; });
    document.addEventListener('mouseleave', () => { P.on = false; });

    if (!fixed) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(host);
    console.log('warp v4 aktif');
    frame();
  } catch (err) {
    console.warn('warp error:', err);
  }
});
