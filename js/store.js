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
const img = p => p.image || art(p.name);
const pslug = p => { const s = slug(p.name); return !s || products.some(x => x !== p && slug(x.name) === s) ? `${s}-${p.id}` : s; };
const cslug = c => slug(c.name) || 'c' + c.id;
const count = c => products.filter(p => p.category === c.name).length;

const card = p => `<a class="card" href="/plugin/${esc(pslug(p))}" data-link><div class="pic"><img src="${esc(img(p))}" alt="${esc(p.name)}" loading="lazy"></div>
  <div class="body"><p class="mono">${esc(p.category || 'Cinema 4D')}</p><h3>${esc(p.name)}</h3><div class="foot"><span>${esc(rp(p.price))}</span><i>View →</i></div></div></a>`;
const cta = () => `<section class="cta"><h2>${esc(text.cta || 'Doing the same task again and again? Let us build a tool for it.')}</h2><a class="btn" href="/contact" data-link>Request a plugin</a></section>`;
const links = () => contacts.filter(c => /^(https?:|mailto:|tel:)/i.test(c.url));
const ext = c => `href="${esc(c.url)}" ${/^http/i.test(c.url)?'target="_blank" rel="noopener"':''}`;

const home = () => `<section class="hero"><div><p class="mono">Cinema 4D plugins</p>
  <h1>${esc(text.tagline || 'Less clicking. More creating.')}</h1>
  <p class="mute">${esc(text.hero_desc || 'Small, focused plugins that remove the busywork from your 3D and motion projects.')}</p>
  <div class="row"><a class="btn blue" href="/plugins" data-link>Browse plugins</a><a class="btn" href="/contact" data-link>Contact us</a></div></div>
  <div class="frame"><img src="${esc(text.hero_image || art('Zenora', true))}" alt=""></div></section>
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

function product(p) {
  const cat = categories.find(c => c.name === p.category), inBag = bag.includes(String(p.id));
  const more = products.filter(x => x !== p && x.category === p.category).slice(0,3);
  return `<section class="page"><a class="mono" href="/plugins${cat?'/'+esc(cslug(cat)):''}" data-link>← ${esc(cat ? cat.name : 'All plugins')}</a>
  <div class="product"><div class="frame"><img src="${esc(img(p))}" alt="${esc(p.name)}"></div>
  <div><h2>${esc(p.name)}</h2><p class="mono">${esc([p.version && 'v'+p.version, p.compatibility && 'Cinema 4D '+p.compatibility].filter(Boolean).join(' · '))}</p>
  <div class="price">${esc(rp(p.price))}</div><p class="mute" style="white-space:pre-line">${esc(p.description)}</p>
  <ul class="feat" style="margin:18px 0 24px">${lines(p.features).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
  <button class="btn blue" data-add="${esc(p.id)}">${inBag?'View bag':'Add to bag'}</button></div></div>
  ${more.length ? `<div class="head"><h2>More like this</h2></div><div class="grid">${more.map(card).join('')}</div>` : ''}</section>`;
}
const faq = () => `<section class="page"><h1>FAQ</h1><div style="margin-top:28px">
  <details open><summary>How do I order?</summary><p class="mute">Add plugins to your bag, then check out through WhatsApp.</p></details>
  <details><summary>How do I receive my plugin?</summary><p class="mute">We share your files and setup notes in the WhatsApp chat.</p></details>
  <details><summary>Which Cinema 4D versions are supported?</summary><p class="mute">Each plugin page lists the versions it works with.</p></details>
  <details><summary>Can you build a custom tool?</summary><p class="mute">Yes, tell us about your workflow.</p></details></div>${cta()}</section>`;
const contact = () => `<section class="page"><h1>Say hello.</h1><p class="mute">Questions, orders, or custom work.</p>
  <div class="links">${links().map(c => `<a ${ext(c)}><span>${esc(c.label)}</span><span>↗</span></a>`).join('') || '<p class="mute">Contact details are coming soon.</p>'}</div></section>`;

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
start();
