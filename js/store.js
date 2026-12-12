const C = window.ZENORA || {};
const demo = !C.url || !C.key;
const isFile = location.protocol === 'file:';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rp = n => n === null || n === undefined || n === '' ? 'Ask for price' : 'Rp ' + Number(n).toLocaleString('id-ID');
const slug = s => String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const lines = v => Array.isArray(v) ? v : String(v||'').split('\n').map(s=>s.trim()).filter(Boolean);
const read = () => { try { return JSON.parse(localStorage.getItem('zenora-bag')) || []; } catch (e) { return []; } };

let products = [], categories = [], contacts = [], text = {}, bag = read(), path = '/', query = '';

// Gambar otomatis untuk plugin yang belum punya foto
function art(seed, spin) {
  let n = [...String(seed)].reduce((a,c) => (a*31 + c.charCodeAt(0)) >>> 0, 7);
  const r = m => (n = (Math.imul(n,1103515245) + 12345) >>> 0, (n >>> 8) % m);
  const hue = 212 + r(24), tilt = r(180), pick = r(3), kind = spin ? 0 : pick;
  let shape = '';
  for (let i = 0; i < 14; i++) {
    const o = (1 - i/17).toFixed(2), s = `stroke="hsl(${hue},100%,${70 - i}%)" stroke-opacity="${o}"`;
    if (kind === 0) shape += `<ellipse cx="400" cy="300" rx="210" ry="${14 + i*15}" ${s} transform="rotate(${tilt} 400 300)"/>`;
    else if (kind === 1) shape += `<rect x="${250 - i*4}" y="${150 - i*4}" width="${300 + i*8}" height="${300 + i*8}" rx="${40 + i*8}" ${s} transform="rotate(${tilt + i*7} 400 300)"/>`;
    else shape += `<circle cx="${400 + i*9}" cy="${300 - i*5}" r="${60 + i*13}" ${s}/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><radialGradient id="g"><stop offset="0" stop-color="hsl(${hue},100%,55%)" stop-opacity=".75"/><stop offset="1" stop-color="#050506" stop-opacity="0"/></radialGradient></defs><rect width="800" height="600" fill="#08090d"/><circle cx="${260 + r(280)}" cy="${200 + r(200)}" r="330" fill="url(#g)"/>${spin?'<style>.spin{transform-origin:400px 300px;animation:s 40s linear infinite}@keyframes s{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.spin{animation:none}}</style>':''}<g fill="none" stroke-width="1.6"${spin?' class="spin"':''}>${shape}</g><circle cx="400" cy="300" r="34" fill="#fff"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
const img = p => lines(p.images)[0] || p.image || art(p.name);
const pslug = p => { const s = slug(p.name); return !s || products.some(x => x !== p && slug(x.name) === s) ? `${s}-${p.id}` : s; };
const cslug = c => slug(c.name) || 'c' + c.id;
const count = c => products.filter(p => p.category === c.name).length;

// Gambar utama: tiap cincin punya kedalaman berbeda, titik mengejar kursor
function heroArt() {
  const move = n => `style="translate:calc(var(--x,0)*${n}px) calc(var(--y,0)*${n}px)"`;
  let rings = '';
  for (let i = 0; i < 14; i++) rings += `<g ${move((14-i)*7)}><g class="spin"><ellipse cx="400" cy="300" rx="190" ry="${14+i*14}" stroke="hsl(225,100%,${72-i}%)" stroke-opacity="${(1-i/17).toFixed(2)}"/></g></g>`;
  return `<svg viewBox="100 0 600 600" role="img" aria-label="Abstract rings"><defs><radialGradient id="glow"><stop offset="0" stop-color="#2450ff" stop-opacity=".75"/><stop offset="1" stop-color="#050506" stop-opacity="0"/></radialGradient></defs>
    <circle cx="400" cy="300" r="320" fill="url(#glow)" ${move(90)}/><g fill="none" stroke-width="1.6">${rings}</g><circle cx="400" cy="300" r="30" fill="#fff" ${move(170)}/></svg>`;
}

const card = p => `<a class="card" href="/plugin/${esc(pslug(p))}" data-link><div class="pic"><img src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"></div>
  <div class="body"><p class="mono">${esc(p.category || 'Cinema 4D')}</p><h3>${esc(p.name)}</h3><div class="foot"><span>${esc(rp(p.price))}</span><i>View →</i></div></div></a>`;
const cta = () => `<section class="cta"><h2>${esc(text.cta || 'Doing the same task again and again? Let us build a tool for it.')}</h2><a class="btn" href="/contact" data-link>Request a plugin</a></section>`;
const links = () => contacts.filter(c => /^(https?:|mailto:|tel:)/i.test(c.url));
const ext = c => `href="${esc(c.url)}" ${/^http/i.test(c.url)?'target="_blank" rel="noopener"':''}`;

const home = () => `<section class="hero"><div><p class="mono">Cinema 4D plugins</p>
  <h1>${esc(text.tagline || 'Less clicking. More creating.')}</h1>
  <p class="mute">${esc(text.hero_desc || 'Small, focused plugins that remove the busywork from your 3D and motion projects.')}</p>
  <div class="row"><a class="btn blue" href="/plugins" data-link>Browse plugins</a><a class="btn" href="/contact" data-link>Contact us</a></div></div>
  <div class="frame react">${text.hero_image ? `<img src="${esc(text.hero_image)}" alt=""><i class="dot"></i>` : heroArt()}</div></section>
  ${categories.length ? `<div class="head"><h2>Categories</h2></div><div class="cats">${categories.map(c => `<a href="/plugins/${esc(cslug(c))}" data-link><b>${esc(c.name)}</b><span class="mono">${count(c)} plugins</span></a>`).join('')}</div>` : ''}
  <div class="head"><h2>Latest plugins</h2><a class="btn" href="/plugins" data-link>See all</a></div>
  <div class="grid">${products.slice(-3).reverse().map(card).join('') || '<p class="mute">Plugins are coming soon.</p>'}</div>
  ${text.about ? `<div class="head"><h2>About</h2></div><p class="mute" style="max-width:640px">${esc(text.about)}</p>` : ''}${cta()}`;

function grid(cat) {
  const q = query.toLowerCase();
  const list = products.filter(p => (!cat || p.category === cat.name) && `${p.name} ${p.description||''}`.toLowerCase().includes(q))
    .sort((a,b) => categories.findIndex(c=>c.name===a.category) - categories.findIndex(c=>c.name===b.category));
  return list.map(card).join('') || '<p class="mute">No plugins found.</p>';
}
const catalog = cat => `<section class="page"><h1>${esc(cat ? cat.name : 'All plugins')}</h1>
  <p class="mute">${esc(cat ? cat.description || '' : 'Every Cinema 4D tool we make.')}</p>
  <div class="tabs"><a href="/plugins" data-link class="${cat?'':'on'}">All<small>${products.length}</small></a>${categories.map(c => `<a href="/plugins/${esc(cslug(c))}" data-link class="${c===cat?'on':''}">${esc(c.name)}<small>${count(c)}</small></a>`).join('')}</div>
  <input type="search" id="search" placeholder="Search plugins" aria-label="Search plugins" value="${esc(query)}">
  <div class="grid" id="grid">${grid(cat)}</div></section>`;

const photos = p => lines(p.images).length ? lines(p.images) : (p.image ? [p.image] : []);
function video(url) {
  if (!/^(https?:|data:video|blob:)/i.test(url)) return '';
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/);
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  const frame = src => `<div class="video"><iframe src="${src}" title="Video" loading="lazy" allow="fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
  if (yt) return frame('https://www.youtube-nocookie.com/embed/' + yt[1]);
  if (vm) return frame('https://player.vimeo.com/video/' + vm[1]);
  if (/^(data:video|blob:)|\.(mp4|webm|mov)(\?|$)/i.test(url)) return `<div class="video"><video src="${esc(url)}" controls playsinline preload="metadata"></video></div>`;
  return `<a class="video link" href="${esc(url)}" target="_blank" rel="noopener">Watch video ↗</a>`;
}
function videos(title, value) {
  const list = lines(value).map(video).filter(Boolean);
  return list.length ? `<div class="head"><h2>${title}</h2></div><div class="videos">${list.join('')}</div>` : '';
}
function product(p) {
  const cat = categories.find(c => c.name === p.category), inBag = bag.includes(String(p.id));
  const more = products.filter(x => x !== p && x.category === p.category).slice(0,3);
  const pics = photos(p);
  return `<section class="page"><a class="mono" href="/plugins${cat?'/'+esc(cslug(cat)):''}" data-link>← ${esc(cat ? cat.name : 'All plugins')}</a>
  <div class="product"><div class="gallery"><div class="frame"><img id="main" src="${esc(img(p))}" alt="${esc(p.name)}"></div>
  ${pics.length > 1 ? `<div class="thumbs">${pics.map((u,i) => `<button data-photo="${i}" class="${i?'':'on'}" aria-label="Photo ${i+1}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}</div>
  <div><h2>${esc(p.name)}</h2><p class="mono">${esc([p.version && 'v'+p.version, p.compatibility && 'Cinema 4D '+p.compatibility].filter(Boolean).join(' · '))}</p>
  <div class="price">${esc(rp(p.price))}</div><p class="mute" style="white-space:pre-line">${esc(p.description)}</p>
  <ul class="feat" style="margin:18px 0 24px">${lines(p.features).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
  <button class="btn blue" data-add="${esc(p.id)}">${inBag?'View bag':'Add to bag'}</button></div></div>
  ${videos('Demo', p.demo_videos)}${videos('Tutorial', p.tutorial_videos)}
  ${more.length ? `<div class="head"><h2>More like this</h2></div><div class="grid">${more.map(card).join('')}</div>` : ''}</section>`;
}
const faq = () => `<section class="page"><h1>FAQ</h1><div style="margin-top:28px">
  <details open><summary>How do I order?</summary><p class="mute">Add plugins to your bag, then check out through WhatsApp.</p></details>
  <details><summary>How do I receive my plugin?</summary><p class="mute">We share your files and setup notes in the WhatsApp chat.</p></details>
  <details><summary>Which Cinema 4D versions are supported?</summary><p class="mute">Each plugin page lists the versions it works with.</p></details>
  <details><summary>Can you build a custom tool?</summary><p class="mute">Yes, tell us about your workflow.</p></details></div>${cta()}</section>`;
// Teks kecil di bawah nama kontak, diambil dari link
function handle(url) {
  if (/^(mailto|tel):/i.test(url)) return url.replace(/^\w+:/,'').split('?')[0];
  try {
    const u = new URL(url), part = u.pathname.split('/').filter(Boolean).pop();
    if (/wa\.me$/.test(u.hostname) && part) return '+' + part;
    return part ? '@' + part.replace(/^@/,'') : u.hostname.replace(/^www\./,'');
  } catch (e) { return ''; }
}
const contact = () => `<section class="page contact"><div class="intro"><p class="mono">Contact</p><h1>Let's talk.</h1>
  <p class="mute">Questions about a plugin, an order, or an idea for a custom tool. Pick the channel you like.</p></div>
  <div class="cards">${links().map((c,i) => `<a class="contact-card" ${ext(c)} style="animation-delay:${i*70}ms">
    <span class="badge">${esc([...c.label.trim()][0] || '•')}</span><span class="arrow">↗</span>
    <b>${esc(c.label)}</b><span class="mute">${esc(handle(c.url))}</span></a>`).join('') || '<p class="mute">Contact details are coming soon.</p>'}</div></section>`;

function render() {
  const [a,b] = path.split('/').filter(Boolean);
  let html, title = '';
  if (!a) html = home();
  else if (a === 'plugins') {
    const cat = categories.find(c => cslug(c) === b);
    if (!b || cat) { html = catalog(cat); title = cat ? cat.name : 'Plugins'; }
  }
  else if (a === 'plugin') { const p = products.find(p => pslug(p) === b); if (p) { html = product(p); title = p.name; } }
  else if (a === 'faq') { html = faq(); title = 'FAQ'; }
  else if (a === 'contact') { html = contact(); title = 'Contact'; }
  $('#view').innerHTML = html || '<section class="page"><h1>Not found</h1><p class="mute">This page does not exist.</p><a class="btn" href="/plugins" data-link>Browse plugins</a></section>';
  document.title = (title ? title + ' | ' : '') + 'ZenoraProject';
  document.querySelectorAll('#nav a').forEach(l => {
    const h = l.getAttribute('href');
    l.classList.toggle('on', h === '/' ? !a : path.startsWith(h));
  });
  $('#foot').textContent = text.footer || '© 2026 ZenoraProject';
  $('#social').innerHTML = links().map(c => `<a ${ext(c)}>${esc(c.label)}</a>`).join('');
  drawBag();
}

function drawBag() {
  const items = bag.map(id => products.find(p => String(p.id) === id)).filter(Boolean);
  $('#count').textContent = items.length;
  $('#items').innerHTML = items.map(p => `<li><span>${esc(p.name)}<br><span class="mute">${esc(rp(p.price))}</span></span><button data-remove="${esc(p.id)}">Remove</button></li>`).join('') || '<li class="mute">Your bag is empty.</li>';
  $('#total').textContent = rp(items.reduce((t,p) => t + Number(p.price||0), 0));
  $('#checkout').disabled = !items.length;
}
const keepBag = () => { try { localStorage.setItem('zenora-bag', JSON.stringify(bag)); } catch (e) {} };

function go(to) {
  path = to; query = '';
  if (!isFile) history.pushState(null, '', to);
  render(); scrollTo(0,0);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); return go(a.getAttribute('href')); }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.photo) {
    $('#main').src = photos(products.find(p => pslug(p) === path.split('/')[2]))[b.dataset.photo];
    document.querySelectorAll('[data-photo]').forEach(t => t.classList.toggle('on', t === b));
  }
  if (b.id === 'bagBtn') $('#bag').showModal();
  if (b.id === 'close') $('#bag').close();
  if (b.dataset.add) {
    if (bag.includes(b.dataset.add)) $('#bag').showModal();
    else { bag.push(b.dataset.add); keepBag(); b.textContent = 'View bag'; drawBag(); }
  }
  if (b.dataset.remove) { bag = bag.filter(x => x !== b.dataset.remove); keepBag(); render(); }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'search') return;
  query = e.target.value;
  $('#grid').innerHTML = grid(categories.find(c => cslug(c) === path.split('/')[2]));
});
addEventListener('popstate', () => { path = location.pathname; query = ''; render(); });
$('#checkout').onclick = () => {
  const number = String(text.whatsapp || '').replace(/\D/g,'').replace(/^0/,'62');
  if (!number) return alert('Checkout is not available yet. Please use the Contact page.');
  const items = bag.map(id => products.find(p => String(p.id) === id)).filter(Boolean);
  const msg = 'Hello ZenoraProject, I would like to order:\n' + items.map(p => `- ${p.name} (${rp(p.price)})`).join('\n') + '\nTotal: ' + $('#total').textContent;
  window.open(`https://wa.me/${number}?text=${encodeURIComponent(msg)}`, '_blank');
};

async function get(table, q) {
  const res = await fetch(`${C.url.replace(/\/$/,'')}/rest/v1/${table}?select=*${q}`, {headers:{apikey:C.key}});
  if (!res.ok) throw new Error(table + ' ' + res.status);
  return res.json();
}
async function start() {
  path = isFile || location.pathname.endsWith('.html') ? '/' : location.pathname;
  if (demo) {
    $('#demo').hidden = false;
    categories = ['Rigging','Animation','Utility'].map((name,i) => ({id:i+1,name,description:`Plugins for ${name.toLowerCase()} work.`}));
    products = [['AutoRig4D','Rigging',350000],['Face_CTRL','Rigging',200000],['Chaser4D','Animation',250000],['Measurements 4D','Utility',150000]]
      .map(([name,category,price],i) => ({id:i+1,name,category,price,description:'Sample description. Edit it from the admin page.',features:'One click setup\nWorks with your existing scene',version:'1.0',compatibility:'2024+'}));
  } else {
    try {
      const [p,c,k,s] = await Promise.all([get('products','&order=id'), get('categories','&order=sort_order'), get('contacts','&order=sort_order'), get('settings','')]);
      products = p.filter(x => x.active !== false); categories = c; contacts = k;
      text = Object.fromEntries(s.map(x => [x.key,x.value]));
    } catch (e) {
      console.error(e);
      $('#view').innerHTML = '<section class="page"><h2>The store could not load.</h2><p class="mute">Please check your connection and reload.</p><button class="btn" onclick="location.reload()">Reload</button></section>';
      return;
    }
  }
  render();
}
// Reaksi kursor di gambar utama
const aim = {x:0,y:0}, now = {x:0,y:0};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let running = false;
function follow() {
  const frame = $('.react');
  now.x += (aim.x - now.x) * .08; now.y += (aim.y - now.y) * .08;
  if (frame) { frame.style.setProperty('--x', now.x.toFixed(3)); frame.style.setProperty('--y', now.y.toFixed(3)); }
  running = !!frame && Math.abs(aim.x-now.x) + Math.abs(aim.y-now.y) > .002;
  if (running) requestAnimationFrame(follow);
}
function track(x, y) {
  const frame = $('.react');
  if (!frame || calm.matches) return;
  const r = frame.getBoundingClientRect(), clamp = v => Math.max(-1, Math.min(1, v));
  aim.x = x === null ? 0 : clamp((x - r.left - r.width/2) / (r.width*.8));
  aim.y = y === null ? 0 : clamp((y - r.top - r.height/2) / (r.height*.8));
  if (!running) { running = true; requestAnimationFrame(follow); }
}
addEventListener('pointermove', e => track(e.clientX, e.clientY));
document.documentElement.addEventListener('pointerleave', () => track(null, null));

start();
