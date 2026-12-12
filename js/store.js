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

// Gambar utama: blob biru dengan cincin tipis, mengikuti kursor dengan lembut
const heroArt = () => '<div class="orb" role="img" aria-label="Soft blue orb"><i class="glow"></i><div class="warp"><div class="pop"><i class="ring"></i><i class="ring"></i><i class="ring"></i><i class="ring"></i><i class="ring"></i><i class="blob"></i></div></div></div>';

const card = p => `<a class="card" href="/plugin/${esc(pslug(p))}" data-link><div class="pic"><img src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"></div>
  <div class="body"><p class="mono">${esc(p.category || 'Cinema 4D')}</p><h3>${esc(p.name)}</h3><div class="foot"><span>${esc(rp(p.price))}</span><i>View →</i></div></div></a>`;
const T = (k, d) => text[k] || d;
// Gaya per elemen dari admin: rata teks dan ukuran
const styles = () => { try { return JSON.parse(text.styles || '{}') || {}; } catch (e) { return {}; } };
const cl = id => { const o = styles()[id] || {}; return (['left','center','right'].includes(o.align) ? ' al-' + o.align : '') + (['s','l'].includes(o.size) ? ' sz-' + o.size : ''); };
const cta = () => `<section class="cta"><h2 class="${cl('cta').trim()}">${esc(T('cta','Doing the same task again and again? Let us build a tool for it.'))}</h2><a class="btn" href="/contact" data-link>${esc(T('btn_cta','Request a plugin'))}</a></section>`;
const links = () => contacts.filter(c => /^(https?:|mailto:|tel:)/i.test(c.url));
const ext = c => `href="${esc(c.url)}" ${/^http/i.test(c.url)?'target="_blank" rel="noopener"':''}`;

// Ikon kontak: garis tipis, satu gaya
const ICONS = {
  instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  tiktok:'<path d="M9 12a4 4 0 1 0 4 4V3a5 5 0 0 0 5 5"/>',
  whatsapp:'<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 9.5c.3 2.5 2.4 4.6 5 5l1.2-1.4-2-1-.8.8a3.6 3.6 0 0 1-1.8-1.8l.8-.8-1-2z"/>',
  youtube:'<path d="M2.5 17a24 24 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24 24 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.6 49.6 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="M10 15l5-3-5-3z"/>',
  facebook:'<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
  x:'<path d="M4 4l11.7 16H20L8.3 4z"/><path d="M4 20l6.8-6.8M13.2 10.8L20 4"/>',
  linkedin:'<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
  github:'<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.1-1.3-.3-2.5-1-3.5.3-1.1.3-2.3 0-3.5 0 0-1 0-3 1.5a13.4 13.4 0 0 0-8 0C6 2 5 2 5 2c-.3 1.2-.3 2.4 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.4.5-.7 1-.9 1.7-.2.6-.2 1.2-.1 1.8v4"/><path d="M9 18c-4.5 2-5-2-7-2"/>',
  telegram:'<path d="M22 2L2 9.5l7 3L12 20l3-5 5 4z"/><path d="M22 2L9 12.5"/>',
  chat:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-8.97 5.7a2 2 0 0 1-2.06 0L2 7"/>',
  phone:'<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'
};
function iconOf(c) {
  const u = String(c.url).toLowerCase(), l = String(c.label || '').toLowerCase();
  const rules = [['mail',/^mailto:|e-?mail/],['phone',/^tel:/],['whatsapp',/wa\.me|whatsapp/],['instagram',/instagram|instagr\.am/],['tiktok',/tiktok/],['youtube',/youtu/],
    ['facebook',/facebook|fb\.com|fb\.me/],['x',/(^|[/.])x\.com|twitter/],['linkedin',/linkedin/],['github',/github/],['telegram',/t\.me|telegram/],['chat',/discord|threads/]];
  for (const [k, re] of rules) if (re.test(u) || re.test(l)) return k;
  return 'link';
}
const icon = c => `<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[iconOf(c)]}</svg></span>`;

// Menu: urutan dari admin (settings.nav_order); yang belum disebut ditambahkan di belakang
const NAV = {
  home:    ['/',        'Home',    'nav_home'],
  plugins: ['/plugins', 'Plugins', 'nav_plugins'],
  faq:     ['/faq',     'FAQ',     'nav_faq'],
  contact: ['/contact', 'Contact', 'nav_contact']
};
function navKeys() {
  const out = [], seen = new Set();
  for (const raw of String(text.nav_order || '').split(',')) {
    const k = raw.trim();
    if (NAV[k] && !seen.has(k)) { seen.add(k); out.push(k); }
  }
  for (const k in NAV) if (!seen.has(k)) out.push(k);
  return out;
}

// Bagian halaman utama: urutan, tampil/sembunyi, dan layout diatur dari admin
const SECTIONS = ['hero','cats','latest','about','cta'];
function sections() {
  const out = [], seen = new Set();
  for (const raw of String(text.sections || '').split(',')) {
    const id = raw.trim().replace(/^-/, '');
    if (SECTIONS.includes(id) && !seen.has(id)) { seen.add(id); out.push({id, on: !raw.trim().startsWith('-')}); }
  }
  for (const id of SECTIONS) if (!seen.has(id)) out.push({id, on: true});
  return out;
}
const heroBlock = () => {
  const lay = ['left','center'].includes(text.layout_hero) ? text.layout_hero : 'right';
  return `<section class="hero ${lay}"><div><p class="mono${cl('eyebrow')}">${esc(T('eyebrow','Cinema 4D plugins'))}</p>
  <h1 class="${cl('tagline').trim()}">${esc(T('tagline','Less clicking. More creating.'))}</h1>
  <p class="mute${cl('hero_desc')}">${esc(T('hero_desc','Small, focused plugins that remove the busywork from your 3D and motion projects.'))}</p>
  <div class="row"><a class="btn blue" href="/plugins" data-link>${esc(T('btn_browse','Browse plugins'))}</a><a class="btn" href="/contact" data-link>${esc(T('btn_contact','Contact us'))}</a></div></div>
  <div class="react${text.hero_image ? ' frame' : ''}">${text.hero_image ? `<img src="${esc(text.hero_image)}" alt="">` : heroArt()}</div></section>`;
};
const catsBlock = () => {
  if (!categories.length) return '';
  const n = i => String(i + 1).padStart(2, '0');
  const list = text.layout_cats === 'list';
  return `<div class="head tight"><h2 class="h-sm${cl('h_cats')}">${esc(T('h_cats','Categories'))}</h2></div>` + (list
    ? `<div class="catlist">${categories.map((c,i) => `<a class="catrow" href="/plugins/${esc(cslug(c))}" data-link><span class="mono">${n(i)}</span><b>${esc(c.name)}</b><span class="mono">${count(c)}</span><i>→</i></a>`).join('')}</div>`
    : `<div class="cats">${categories.map(c => `<a href="/plugins/${esc(cslug(c))}" data-link><b>${esc(c.name)}</b><span class="mono">${count(c)}</span></a>`).join('')}</div>`);
};
const latestBlock = () => `<div class="head"><h2 class="${cl('h_latest').trim()}">${esc(T('h_latest','Latest plugins'))}</h2><a class="btn" href="/plugins" data-link>See all</a></div>
  <div class="grid">${products.slice(-3).reverse().map(card).join('') || '<p class="mute">Plugins are coming soon.</p>'}</div>`;
const aboutBlock = () => text.about ? `<div class="head"><h2 class="${cl('h_about').trim()}">${esc(T('h_about','About'))}</h2></div><p class="mute${cl('about')}" style="max-width:640px">${esc(text.about)}</p>` : '';
const footer = () => `<div class="wrap"><div class="f-grid">
  <div class="f-brand"><a class="logo" href="/" data-link>${esc(T('brand','ZENORA'))}<b>.</b></a><p>${esc(T('footer_about','Cinema 4D plugins that take the busywork out of your projects.'))}</p></div>
  <div class="f-col"><h4>${esc(T('f_explore','Explore'))}</h4><a href="/plugins" data-link>All plugins</a>${categories.slice(0,4).map(c => `<a href="/plugins/${esc(cslug(c))}" data-link>${esc(c.name)}</a>`).join('')}</div>
  <div class="f-col"><h4>${esc(T('f_help','Help'))}</h4><a href="/faq" data-link>FAQ</a><a href="/contact" data-link>Contact</a><button data-bag>Your bag</button></div>
  <div class="f-col"><h4>${esc(T('f_social','Find us online'))}</h4>${links().map(c => `<a ${ext(c)}>${esc(c.label)} ↗</a>`).join('') || '<span>Coming soon</span>'}</div></div>
  <div class="f-bot"><span>${esc(T('footer','© 2026 ZenoraProject'))}</span><span>${esc(T('footer_note','Made for 3D artists'))}</span></div></div>`;
const home = () => sections().filter(s => s.on).map(s => ({hero:heroBlock, cats:catsBlock, latest:latestBlock, about:aboutBlock, cta}[s.id])()).join('');

function grid(cat) {
  const q = query.toLowerCase();
  const list = products.filter(p => (!cat || p.category === cat.name) && `${p.name} ${p.description||''}`.toLowerCase().includes(q))
    .sort((a,b) => categories.findIndex(c=>c.name===a.category) - categories.findIndex(c=>c.name===b.category));
  return list.map(card).join('') || '<p class="mute">No plugins found.</p>';
}
const catalog = cat => `<section class="page catalog"><h1>${esc(cat ? cat.name : 'All plugins')}</h1>
  <p class="mute">${esc(cat ? cat.description || '' : 'Every Cinema 4D tool we make.')}</p>
  <div class="bar"><div class="tabs"><a href="/plugins" data-link class="${cat?'':'on'}">All<small>${products.length}</small></a>${categories.map(c => `<a href="/plugins/${esc(cslug(c))}" data-link class="${c===cat?'on':''}">${esc(c.name)}<small>${count(c)}</small></a>`).join('')}</div>
  <input type="search" id="search" placeholder="Search plugins" aria-label="Search plugins" value="${esc(query)}"></div>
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
  const list = lines(value).map(line => {
    const i = line.lastIndexOf(' | '), name = i < 0 ? '' : line.slice(0,i), player = video(i < 0 ? line : line.slice(i+3));
    return player && `<figure>${player}${name ? `<figcaption>${esc(name)}</figcaption>` : ''}</figure>`;
  }).filter(Boolean);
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

// FAQ: dari admin (settings.faq, JSON [{q,a}]); kosong atau rusak = FAQ bawaan
const DEF_FAQ = [
  {q:'How do I order?', a:'Add plugins to your bag, then check out through WhatsApp.'},
  {q:'How do I receive my plugin?', a:'We share your files and setup notes in the WhatsApp chat.'},
  {q:'Which Cinema 4D versions are supported?', a:'Each plugin page lists the versions it works with.'},
  {q:'Can you build a custom tool?', a:'Yes, tell us about your workflow.'}
];
function faqList() {
  try {
    const v = JSON.parse(text.faq || '[]');
    const l = Array.isArray(v) ? v.filter(x => x && x.q) : [];
    if (l.length) return l;
  } catch (e) {}
  return DEF_FAQ;
}
const faq = () => `<section class="page"><h1>FAQ</h1><div style="margin-top:28px">
  ${faqList().map((f,i) => `<details${i ? '' : ' open'}><summary>${esc(f.q)}</summary><p class="mute" style="white-space:pre-line">${esc(f.a)}</p></details>`).join('')}</div>${cta()}</section>`;

// Teks kecil di bawah nama kontak, diambil dari link
function handle(url) {
  if (/^(mailto|tel):/i.test(url)) return url.replace(/^\w+:/,'').split('?')[0];
  try {
    const u = new URL(url), part = u.pathname.split('/').filter(Boolean).pop();
    if (/wa\.me$/.test(u.hostname) && part) return '+' + part;
    return part ? '@' + part.replace(/^@/,'') : u.hostname.replace(/^www\./,'');
  } catch (e) { return ''; }
}
const contact = () => `<section class="page contact"><h1>Contact</h1>
  <p class="mute">Orders, questions, or custom work.</p>
  <ul>${links().map(c => `<li><a ${ext(c)}>${icon(c)}<span class="who"><b>${esc(c.label)}</b><small class="mute">${esc(handle(c.url))}</small></span><i>↗</i></a></li>`).join('') || '<li class="mute">Contact details are coming soon.</li>'}</ul></section>`;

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
  $('.logo').innerHTML = esc(T('brand','ZENORA')) + '<b>.</b>';
  $('#nav').innerHTML = navKeys().map(k => {
    const [h, d, t] = NAV[k], on = h === '/' ? !a : path.startsWith(h);
    return `<a href="${h}" data-link${on ? ' class="on"' : ''}>${esc(T(t, d))}</a>`;
  }).join('');
  // Footer dibuat otomatis kalau elemen #footer tidak ada di index.html
  let ft = $('#footer');
  if (!ft) {
    ft = document.createElement('footer'); ft.id = 'footer';
    ($('#view').closest('main') || $('#view')).after(ft);
  }
  ft.innerHTML = footer();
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
  if (b.id === 'bagBtn' || b.dataset.bag !== undefined) $('#bag').showModal();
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
    contacts = [{label:'Instagram',url:'https://instagram.com/zenoraproject'},{label:'WhatsApp',url:'https://wa.me/6281234567890'},{label:'Email',url:'mailto:hello@zenoraproject.com'}];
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
// Reaksi kursor di gambar utama (hanya untuk bola, bukan foto)
const aim = {x:0,y:0}, now = {x:0,y:0};
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let running = false;
function follow() {
  const frame = $('.react');
  now.x += (aim.x - now.x) * .04; now.y += (aim.y - now.y) * .04;
  if (frame) {
    const d = Math.min(1.4, Math.hypot(now.x, now.y));
    frame.style.setProperty('--x', now.x.toFixed(3)); frame.style.setProperty('--y', now.y.toFixed(3));
    frame.style.setProperty('--ang', Math.atan2(now.y, now.x).toFixed(3) + 'rad');
    frame.style.setProperty('--sx', (1 + .3 * d).toFixed(3)); frame.style.setProperty('--sy', (1 - .13 * d).toFixed(3));
  }
  running = !!frame && Math.abs(aim.x-now.x) + Math.abs(aim.y-now.y) > .002;
  if (running) requestAnimationFrame(follow);
}
function track(x, y) {
  const frame = $('.react');
  if (!frame || frame.classList.contains('frame') || calm.matches) return;
  const r = frame.closest('.hero').getBoundingClientRect(), inside = x !== null && y >= r.top && y <= r.bottom;
  aim.x = inside ? (x - r.left) / r.width * 2 - 1 : 0;
  aim.y = inside ? (y - r.top) / r.height * 2 - 1 : 0;
  if (!running) { running = true; requestAnimationFrame(follow); }
}
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') track(e.clientX, e.clientY); });
// Klik di bola: riak seperti air + sedikit goyang
addEventListener('pointerdown', e => {
  const orb = e.target.closest && e.target.closest('.orb');
  if (!orb || calm.matches) return;
  const r = orb.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  for (let i = 0; i < 3; i++) {
    const d = document.createElement('i');
    d.className = 'drop'; d.style.cssText = `left:${x}px;top:${y}px;animation-delay:${i * .17}s`;
    orb.appendChild(d); setTimeout(() => d.remove(), 2200);
  }
  const pop = orb.querySelector('.pop');
  pop.classList.remove('jelly'); void pop.offsetWidth; pop.classList.add('jelly');
});
document.documentElement.addEventListener('pointerleave', () => track(null, null));

start();
