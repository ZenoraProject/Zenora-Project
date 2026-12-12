// URL dan key diisi di js/config.js
const CONFIG = window.ZENORA || {};
const $ = id => document.getElementById(id);
const demo = !CONFIG.url || !CONFIG.key;
const db = !demo && window.supabase ? supabase.createClient(CONFIG.url, CONFIG.key) : null;

const LABEL = {images:'Foto plugin (yang pertama jadi sampul)',demo_videos:'Video demo',tutorial_videos:'Video tutorial',name:'Nama',category:'Kategori',price:'Harga (Rp)',description:'Deskripsi',features:'Fitur (satu per baris)',version:'Versi',compatibility:'Kompatibel dengan C4D',active:'Tampilkan di toko',label:'Nama',url:'Link'};
const FIELDS = {
  products:['images','name','category','price','description','features','version','compatibility','demo_videos','tutorial_videos','active'],
  categories:['name','description'],
  contacts:['label','url']
};
const WHAT = {products:'plugin',categories:'kategori',contacts:'kontak'};

let data = {products:[],categories:[],contacts:[],settings:{}};
let filter = 'Semua', editing = null, table = 'products', busy = false;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rupiah = n => n === null || n === undefined || n === '' ? '-' : 'Rp ' + Number(n).toLocaleString('id-ID');
const byOrder = a => a.sort((x,y) => (x.sort_order||0) - (y.sort_order||0));
const catNames = () => data.categories.map(c => c.name);
const catOf = p => catNames().includes(p.category) ? p.category : 'Tanpa kategori';

let timer;
function toast(msg){
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(timer); timer = setTimeout(() => $('toast').hidden = true, 4000);
}
// Lempar error kalau Supabase gagal ATAU tidak ada baris yang berubah (ditolak RLS)
async function run(query){
  const {data:rows,error} = await query.select();
  if (error) throw error;
  if (!rows.length) throw new Error('ditolak, cek policy RLS / email admin di setup.sql');
}

async function load(){
  if (demo) {
    if (!data.categories.length) data = {
      categories:['Rigging','Animation','Utility'].map((name,i) => ({id:i+1,name,description:'',sort_order:(i+1)*10})),
      products:[['AutoRig4D','Rigging',350000],['Face_CTRL','Rigging',200000],['Chaser4D','Animation',250000],['Measurements 4D','Utility',150000]]
        .map(([name,category,price],i) => ({id:i+1,name,category,price,description:'Contoh plugin',images:'',demo_videos:'',tutorial_videos:'',features:'',version:'1.0',compatibility:'2024+',active:true})),
      contacts:[{id:1,label:'Instagram',url:'https://instagram.com/zenoraproject',sort_order:10}],
      settings:{tagline:'Plugin untuk workflow.'}
    };
  } else {
    const names = ['products','categories','contacts','settings'];
    const res = await Promise.all(names.map(n => db.from(n).select('*')));
    const bad = res.map((r,i) => r.error && `${names[i]}: ${r.error.message}`).filter(Boolean);
    $('warn').hidden = !bad.length;
    $('warn').textContent = bad.length ? 'Gagal memuat. Sudah jalankan setup.sql? ' + bad.join(' | ') : '';
    res.forEach((r,i) => { if (!r.error) data[names[i]] = names[i]==='settings' ? Object.fromEntries(r.data.map(x => [x.key,x.value])) : r.data; });
  }
  byOrder(data.categories); byOrder(data.contacts);
  render(); renderTexts();
}

function render(){
  const {products,categories,contacts} = data;
  const all = [...catNames(), ...(products.some(p => catOf(p)==='Tanpa kategori') ? ['Tanpa kategori'] : [])];
  if (filter !== 'Semua' && !all.includes(filter)) filter = 'Semua';
  $('stats').textContent = `${products.length} plugin · ${categories.length} kategori`;
  $('chips').innerHTML = ['Semua',...all].map(c =>
    `<button class="${c===filter?'on':''}" data-c="${esc(c)}">${esc(c)}<small>${c==='Semua'?products.length:products.filter(p=>catOf(p)===c).length}</small></button>`).join('');

  const q = $('search').value.toLowerCase();
  const shown = products.filter(p => (filter==='Semua' || catOf(p)===filter) && String(p.name||'').toLowerCase().includes(q));
  $('list').innerHTML = all.map(c => {
    const list = shown.filter(p => catOf(p)===c);
    if (!list.length && (q || (filter!=='Semua' && filter!==c))) return '';
    return `<section><div class="head"><h2>${esc(c)}</h2><span>${list.length}</span>${c==='Tanpa kategori'?'':`<button data-new="${esc(c)}">+ Tambah</button>`}</div>
      <div class="grid">${list.map(p => `<button class="card" data-id="${esc(p.id)}">
        <h3>${esc(p.name)}</h3><p>${esc(p.description)}</p>
        <footer><span>${esc(rupiah(p.price))}</span><span class="badge">${p.active===false?'○ Draft':'● Tampil'}</span></footer>
      </button>`).join('')}</div></section>`;
  }).join('') || '<p class="sub">Belum ada plugin. Buat kategori dulu di tab Kategori.</p>';

  const row = (t,x,i,n,title,sub,arrows) => `<div class="item" data-table="${t}" data-id="${esc(x.id)}">
    <div><b>${esc(title)}</b><small>${esc(sub)}</small></div>
    ${arrows?`<button data-a="up" aria-label="Naik" ${i?'':'disabled'}>↑</button><button data-a="down" aria-label="Turun" ${i<n-1?'':'disabled'}>↓</button>`:''}
    <button data-a="edit">Edit</button><button data-a="del" class="danger">Hapus</button></div>`;
  $('catRows').innerHTML = categories.map((c,i) => row('categories',c,i,categories.length,c.name,
    `${products.filter(p=>p.category===c.name).length} plugin${c.description?' · '+c.description:''}`,true)).join('') || '<p class="sub">Belum ada kategori.</p>';
  $('conRows').innerHTML = contacts.map((c,i) => row('contacts',c,i,contacts.length,c.label,c.url,true)).join('') || '<p class="sub">Belum ada kontak.</p>';
}

// Daftar foto / video, disimpan sebagai satu link per baris
const toList = v => String(v || '').split('\n').map(s => s.trim()).filter(Boolean);
function mediaItems(kind, list){
  return list.map((u,i) => `<figure><img src="${esc(u)}" alt=""><div>${i ? `<button type="button" data-left="${i}" aria-label="Geser ke depan">←</button>` : '<span>Sampul</span>'}<button type="button" data-drop="${i}" aria-label="Hapus">✕</button></div></figure>`).join('');
}
// Format satu video per baris: "Judul | link" atau cukup "link"
const parseVideo = line => { const i = line.lastIndexOf(' | '); return i < 0 ? ['', line] : [line.slice(0,i), line.slice(i+3)]; };
const videoRow = ([title, url] = ['','']) => `<div class="vrow"><div class="vtop"><b></b><button type="button" data-vdel aria-label="Hapus video">✕</button></div>
  <input data-vtitle value="${esc(title)}" placeholder="Judul (boleh kosong)" aria-label="Judul video">
  <div class="vlink"><input data-vurl value="${esc(url)}" placeholder="Tempel link YouTube / video" aria-label="Link video">
  <label class="filebtn">Unggah MP4<input type="file" data-media accept="video/mp4,video/webm,video/quicktime" hidden></label></div></div>`;
function readVideos(box){
  return [...box.querySelectorAll('.vrow')].map(r => {
    let url = r.querySelector('[data-vurl]').value.trim();
    if (!url) return '';
    if (!/^(https?|blob|data):/i.test(url)) url = 'https://' + url;
    const title = r.querySelector('[data-vtitle]').value.trim().replace(/\|/g,'-');
    return title ? `${title} | ${url}` : url;
  }).filter(Boolean).join('\n');
}
function media(name, value){
  const list = toList(value);
  if (name !== 'images') return `<label>${LABEL[name]}</label><div class="media videos" data-kind="${name}">
    <div class="items">${(list.length ? list.map(parseVideo) : [undefined]).map(videoRow).join('')}</div>
    <button type="button" class="addrow" data-vadd>+ Tambah video ${name==='demo_videos'?'demo':'tutorial'}</button></div>`;
  return `<label>${LABEL[name]}</label><div class="media photos" data-kind="${name}">
    <textarea name="${name}" hidden>${esc(list.join('\n'))}</textarea><div class="items">${mediaItems(name, list)}</div>
    <div class="add"><label class="filebtn">+ Tambah foto<input type="file" data-media accept="image/*" multiple hidden></label></div></div>`;
}
const mediaList = box => toList(box.querySelector('textarea').value);
function setMedia(box, list){
  box.querySelector('textarea').value = list.join('\n');
  box.querySelector('.items').innerHTML = mediaItems(box.dataset.kind, list);
}
async function uploadVideo(file){
  if (file.size > 50 * 1024 * 1024) throw new Error(`${file.name} lebih dari 50 MB, pakai link YouTube saja`);
  if (demo) return URL.createObjectURL(file) + '#.mp4';
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase();
  const path = `${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
  const {error} = await db.storage.from('images').upload(path, file, {contentType:file.type});
  if (error) throw error;
  return db.storage.from('images').getPublicUrl(path).data.publicUrl;
}
async function addFiles(input){
  const box = input.closest('.media'), row = input.closest('.vrow'), button = box.closest('form').querySelector('.primary');
  const files = [...input.files]; input.value = '';
  button.disabled = true;
  for (const [n,file] of files.entries()) {
    toast(`Mengunggah ${n+1} dari ${files.length}...`);
    try {
      if (row) row.querySelector('[data-vurl]').value = await uploadVideo(file);
      else setMedia(box, [...mediaList(box), await upload(file)]);
      toast('Sudah diunggah, tekan Simpan');
    } catch (x) { toast('Gagal unggah: ' + x.message); }
  }
  button.disabled = false;
}

// Kecilkan foto lalu unggah; di mode demo disimpan sementara
async function upload(file){
  const bmp = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(bmp.width,bmp.height));
  const c = document.createElement('canvas'); c.width = bmp.width*k; c.height = bmp.height*k;
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  if (demo) return c.toDataURL('image/webp',.85);
  const blob = await new Promise(r => c.toBlob(r,'image/webp',.85));
  const path = `${Date.now()}-${Math.random().toString(36).slice(2,8)}.webp`;
  const {error} = await db.storage.from('images').upload(path, blob, {contentType:blob.type});
  if (error) throw error;
  return db.storage.from('images').getPublicUrl(path).data.publicUrl;
}
const picker = (name, url, label) => `<label>${label}</label><div class="pick"><input type="hidden" name="${name}" value="${esc(url)}">
  <img src="${esc(url)}" alt="" ${url?'':'hidden'}><label class="filebtn">Pilih foto<input type="file" accept="image/*" hidden></label>
  <button type="button" data-clear ${url?'':'hidden'}>Hapus foto</button></div>`;
function setPic(box, url){
  box.querySelector('[type=hidden]').value = url;
  const i = box.querySelector('img'); i.src = url; i.hidden = !url;
  box.querySelector('[data-clear]').hidden = !url;
}
document.onchange = async e => {
  if (e.target.type !== 'file' || !e.target.files[0]) return;
  if ('media' in e.target.dataset) return addFiles(e.target);
  const box = e.target.closest('.pick'), button = box.closest('form').querySelector('.primary');
  button.disabled = true; toast('Mengunggah foto...');
  try { setPic(box, await upload(e.target.files[0])); toast('Foto siap, tekan Simpan'); }
  catch (x) { toast('Gagal unggah: ' + x.message); }
  button.disabled = false;
};

const KEYS = ['brand','nav_home','nav_plugins','nav_faq','nav_contact','eyebrow','tagline','hero_desc','btn_browse','btn_contact','hero_image','h_cats','h_latest','h_about','about','cta','btn_cta','footer_about','f_explore','f_help','f_social','footer','footer_note','whatsapp','layout_hero','layout_cats','sections','styles','nav_order','faq'];
const SECTIONS = {hero:'Hero',cats:'Kategori',latest:'Plugin terbaru',about:'About',cta:'Ajakan (CTA)'};
const SEG = {
  layout_hero:[['right','Gambar kanan'],['left','Gambar kiri'],['center','Tengah']],
  layout_cats:[['cards','Chip'],['list','Daftar']]
};
// id: [nama, jenis, bawaan, a = bisa rata teks, s = bisa ukuran]
const EL = {
  brand:['Nama brand','line','ZENORA'],
  nav_home:['Menu 1','line','Home'], nav_plugins:['Menu 2','line','Plugins'], nav_faq:['Menu 3','line','FAQ'], nav_contact:['Menu 4','line','Contact'],
  eyebrow:['Label kecil','line','Cinema 4D plugins','a'],
  tagline:['Tagline utama','area','Less clicking. More creating.','as'],
  hero_desc:['Deskripsi hero','area','Small, focused plugins that remove the busywork from your 3D and motion projects.','as'],
  btn_browse:['Tombol utama','line','Browse plugins'], btn_contact:['Tombol kedua','line','Contact us'],
  h_cats:['Judul kategori','line','Categories','s'], h_latest:['Judul plugin terbaru','line','Latest plugins','s'], h_about:['Judul about','line','About','s'],
  about:['Isi about','area','','as'],
  cta:['Teks ajakan','area','Doing the same task again and again? Let us build a tool for it.','as'], btn_cta:['Tombol ajakan','line','Request a plugin'],
  footer_about:['Deskripsi footer','area','Cinema 4D plugins that take the busywork out of your projects.'],
  f_explore:['Judul kolom 1','line','Explore'], f_help:['Judul kolom 2','line','Help'], f_social:['Judul kolom 3','line','Find us online'],
  footer:['Hak cipta','line','© 2026 ZenoraProject'], footer_note:['Teks kanan bawah','line','Made for 3D artists']
};
const NOTE_ABOUT = 'Tulis tentang ZenoraProject (kosong = bagian ini tidak tampil)';
let draft = {}, sel = null, dragId = null;

function parseSections(v){
  const out = [], seen = new Set();
  for (const raw of String(v||'').split(',')) {
    const id = raw.trim().replace(/^-/,'');
    if (SECTIONS[id] && !seen.has(id)) { seen.add(id); out.push({id, on:!raw.trim().startsWith('-')}); }
  }
  for (const id in SECTIONS) if (!seen.has(id)) out.push({id, on:true});
  return out;
}
const joinSections = list => list.map(x => (x.on ? '' : '-') + x.id).join(',');
function parseStyles(v){ try { const o = JSON.parse(v || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
const is = (t, id) => sel && sel.t === t && sel.id === id;
// hero_image dan whatsapp hidup di input biasa, salin ke draft sebelum menggambar ulang
function syncExtra(){
  const f = $('textForm').elements, h = f.namedItem('hero_image'), w = f.namedItem('whatsapp');
  if (h) draft.hero_image = h.value;
  if (w) draft.whatsapp = w.value;
}

function renderTexts(){
  draft = Object.fromEntries(KEYS.map(k => [k, data.settings[k] || '']));
  draft.styles = parseStyles(data.settings.styles); sel = null;
  draft.faq = parseFaq(data.settings.faq);
  $('textForm').innerHTML = `<div class="ed"><div class="site" id="mini"></div><aside class="insp" id="insp"></aside></div>
    <div class="s-wa"><label for="wa">Nomor WhatsApp untuk checkout</label><input id="wa" name="whatsapp" value="${esc(draft.whatsapp)}" placeholder="6281234567890" inputmode="numeric"></div>
    <div class="savebar"><span>Klik teks atau bagian di preview, lalu ubah di panel. Seret bar bagian, menu, atau pertanyaan FAQ untuk mengubah urutan.</span><button class="primary">Simpan perubahan</button></div>`;
  paint();
}
const paint = () => { paintMini(); paintInsp(); };

// ===== halaman preview, urutan menu, FAQ, footer bersama =====
let page = 'home';
const NAVS = {home:'nav_home', plugins:'nav_plugins', faq:'nav_faq', contact:'nav_contact'};
const NAVP = {nav_home:'home', nav_plugins:'plugins', nav_faq:'faq', nav_contact:'contact'};
const PAGE_L = {home:'Home', plugins:'Plugins', faq:'FAQ', contact:'Contact'};
function parseNav(v){
  const out = [];
  for (const k of String(v || '').split(',').map(s => s.trim())) if (NAVS[k] && !out.includes(k)) out.push(k);
  for (const k in NAVS) if (!out.includes(k)) out.push(k);
  return out;
}
function parseFaq(v){
  try { const a = JSON.parse(v || '[]'); return Array.isArray(a) ? a.map(x => ({q:String(x.q || ''), a:String(x.a || '')})) : []; }
  catch (e) { return []; }
}
const pagebar = () => `<div class="pagebar">${parseNav(draft.nav_order).map(k =>
  `<button type="button" data-page="${k}" class="${page===k?'on':''}">${PAGE_L[k]}</button>`).join('')}</div>`;
const elx = (id, tag, extra = '') => {
  const st = draft.styles[id] || {};
  return `<${tag} class="el ${extra}${st.align ? ' al-'+st.align : ''}${st.size ? ' sz-'+st.size : ''}${is('el',id) ? ' sel' : ''}${draft[id] ? '' : ' ph'}" data-el="${id}" tabindex="0">${esc(draft[id] || EL[id][2] || NOTE_ABOUT)}</${tag}>`;
};
function navHtml(){
  const items = parseNav(draft.nav_order).map(k => `<span class="nlw" draggable="true" data-nav="${k}">${elx(NAVS[k],'span','nl')}</span>`).join('');
  return `<div class="s-nav"><span class="logo">${elx('brand','span','brand')}<b>.</b></span><span class="s-links">${items}</span></div>`;
}
function footerHtml(){
  return `<div class="s-footer"><div class="sf-grid"><div class="sf-brand"><div class="flogo">${esc(draft.brand || 'ZENORA')}<b>.</b></div>${elx('footer_about','div','dim')}</div>
    <div>${elx('f_explore','div','fh')}<span>All plugins</span><span>Plugins</span></div>
    <div>${elx('f_help','div','fh')}<span>FAQ</span><span>Contact</span><span>Your bag</span></div>
    <div>${elx('f_social','div','fh')}<span>Instagram ↗</span></div></div>
    <div class="sf-bot">${elx('footer','span')}${elx('footer_note','span')}</div></div>`;
}
function faqBody(){
  const f = draft.faq;
  const items = f.length
    ? f.map((x,i) => `<div class="fq${sel && sel.t==='faq' && sel.i===i ? ' sel' : ''}" data-faq="${i}" draggable="true" tabindex="0"><span>${String(i+1).padStart(2,'0')}</span><b>${esc(x.q || 'Pertanyaan kosong')}</b><em>+</em></div>`).join('')
    : '<p class="pg-note">Belum ada FAQ. Toko memakai FAQ bawaan sampai kamu menambah di sini.</p>';
  return `<div class="s-pad"><div class="m-list">${items}</div><button type="button" class="addq" data-addfaq>+ Tambah pertanyaan</button></div>`;
}
function paintPage(){
  const cats = data.categories.length ? data.categories.map(c => c.name) : ['Rigging','Animation','Utility'];
  const prods = data.products.length ? data.products.map(p => p.name) : ['Nama plugin','Nama plugin','Nama plugin'];
  let body = '';
  if (page === 'plugins') {
    body = `<div class="s-pad"><div class="m-chips"><div><b>All</b><em>${data.products.length}</em></div>${cats.map(n => `<div><b>${esc(n)}</b><em>${data.products.filter(p => p.category === n).length}</em></div>`).join('')}</div>
      <div class="m-cards">${prods.slice(0,6).map(n => `<div><i></i><b>${esc(n)}</b></div>`).join('')}</div>
      <p class="pg-note">Daftar ini otomatis dari tab Produk dan Kategori.</p></div>`;
  } else if (page === 'contact') {
    const cs = data.contacts.length ? data.contacts : [{label:'Instagram',url:'https://instagram.com/...'}];
    body = `<div class="s-pad"><div class="m-list">${cs.map(c => `<div><span>↗</span><b>${esc(c.label)}</b><em>${esc(c.url)}</em></div>`).join('')}</div>
      <p class="pg-note">Isi halaman ini diatur di tab Kontak.</p></div>`;
  } else body = faqBody();
  $('mini').innerHTML = pagebar() + navHtml() + body + footerHtml();
}
function go(p){
  page = p; sel = null; paintMini(); paintInsp();
  const m = $('mini'); m.classList.remove('fade'); void m.offsetWidth; m.classList.add('fade');
}
function markSel(){
  $('mini').querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
  if (!sel) return;
  const q = sel.t === 'el' ? `[data-el="${sel.id}"]` : sel.t === 'faq' ? `[data-faq="${sel.i}"]` : `[data-sec="${sel.id}"]`;
  const n = $('mini').querySelector(q);
  if (n) n.classList.add('sel');
}
function patchEl(id){
  const v = draft[id];
  $('mini').querySelectorAll(`[data-el="${id}"]`).forEach(n => { n.textContent = v || EL[id][2] || NOTE_ABOUT; n.classList.toggle('ph', !v); });
  if (id === 'brand') { const f = $('mini').querySelector('.flogo'); if (f) f.innerHTML = esc(v || 'ZENORA') + '<b>.</b>'; }
}
function applyStyle(id){
  const s = draft.styles[id] || {};
  $('mini').querySelectorAll(`[data-el="${id}"]`).forEach(n => {
    n.className = n.className.replace(/\b(al|sz)-\S+/g, '').replace(/\s+/g, ' ').trim();
    if (s.align) n.classList.add('al-' + s.align);
    if (s.size) n.classList.add('sz-' + s.size);
  });
}

function paintMini(){
  syncExtra();
  if (page !== 'home') return paintPage();
  const d = draft, st = id => d.styles[id] || {};
  const lay = ['left','center'].includes(d.layout_hero) ? d.layout_hero : 'right', catLay = d.layout_cats === 'list' ? 'list' : 'cards';
  const list = parseSections(d.sections);
  const cats = data.categories.length ? data.categories.map(c => c.name) : ['Rigging','Animation','Utility'];
  const latest = data.products.slice(-3).reverse().map(p => p.name); while (latest.length < 3) latest.push('Nama plugin');
  const e = (id, tag, extra = '') => `<${tag} class="el ${extra}${st(id).align ? ' al-'+st(id).align : ''}${st(id).size ? ' sz-'+st(id).size : ''}${is('el',id) ? ' sel' : ''}${d[id] ? '' : ' ph'}" data-el="${id}" tabindex="0">${esc(d[id] || EL[id][2] || NOTE_ABOUT)}</${tag}>`;
  const hero = d.hero_image || '';
  const body = {
    hero:`<div class="s-hero ${lay}"><div>${e('eyebrow','div','tiny')}${e('tagline','div','big')}${e('hero_desc','div','dim')}<div class="s-btns">${e('btn_browse','span','pill blue')}${e('btn_contact','span','pill')}</div></div>
      <div class="pick s-img"><input type="hidden" name="hero_image" value="${esc(hero)}"><i class="mini-orb"></i><img src="${esc(hero)}" alt="" ${hero?'':'hidden'}>
        <div class="s-tools"><label class="filebtn">Ganti gambar<input type="file" accept="image/*" hidden></label><button type="button" data-clear ${hero?'':'hidden'}>Hapus</button></div></div></div>`,
    cats:`<div class="s-pad">${e('h_cats','div','h3')}${catLay === 'list'
      ? `<div class="m-list">${cats.map((n,i) => `<div><span>${String(i+1).padStart(2,'0')}</span><b>${esc(n)}</b><em>→</em></div>`).join('')}</div>`
      : `<div class="m-chips">${cats.map(n => `<div><b>${esc(n)}</b><em>0</em></div>`).join('')}</div>`}</div>`,
    latest:`<div class="s-pad">${e('h_latest','div','h3')}<div class="m-cards">${latest.map(n => `<div><i></i><b>${esc(n)}</b></div>`).join('')}</div></div>`,
    about:`<div class="s-pad">${e('h_about','div','h3')}${e('about','div','dim')}</div>`,
    cta:`<div class="s-cta">${e('cta','div','mid')}${e('btn_cta','span','pill white')}</div>`
  };
  $('mini').innerHTML = pagebar() + navHtml() +
    list.map(x => `<section class="s-sec${x.on?'':' off'}${is('sec',x.id)?' sel':''}" data-sec="${x.id}"><div class="s-bar" draggable="true"><span class="grip">⋮⋮</span><em>${SECTIONS[x.id]}${x.on?'':' · disembunyikan'}</em></div><div class="s-body">${body[x.id]}</div></section>`).join('') +
    footerHtml();
  grow();
}

const seg = (name, opts, cur) => `<div class="seg" data-seg="${name}">${opts.map(([v,l]) => `<button type="button" data-v="${v}" class="${cur===v?'on':''}">${l}</button>`).join('')}</div>`;
function paintInsp(){
  const box = $('insp');
  if (!sel) { box.innerHTML = '<h3>Editor</h3><p class="hint">Klik teks atau tombol di preview untuk mengubahnya.</p><p class="hint">Klik bar bagian (Hero, Kategori, dst.) untuk ganti layout, urutan, atau menyembunyikannya. Bar, menu, dan pertanyaan FAQ juga bisa diseret.</p>'; return; }
  if (sel.t === 'faq') {
    const x = draft.faq[sel.i];
    if (!x) { sel = null; return paintInsp(); }
    box.innerHTML = `<h3>Pertanyaan ${sel.i + 1}</h3>
      <div class="ctl"><label for="faqQ">Pertanyaan</label><input id="faqQ" type="text" value="${esc(x.q)}"></div>
      <div class="ctl"><label for="faqA">Jawaban</label><textarea id="faqA" rows="5">${esc(x.a)}</textarea></div>
      <div class="ctl"><label>Posisi</label><div class="two"><button type="button" data-faqmove="-1" ${sel.i ? '' : 'disabled'}>↑ Naik</button><button type="button" data-faqmove="1" ${sel.i < draft.faq.length - 1 ? '' : 'disabled'}>↓ Turun</button></div></div>
      <button type="button" data-faqdel>Hapus pertanyaan</button>`;
    return;
  }
  if (sel.t === 'el') {
    const [label, kind, def, flags = ''] = EL[sel.id], s = draft.styles[sel.id] || {};
    box.innerHTML = `<h3>${label}</h3><div class="ctl"><label for="insText">Teks</label>${kind === 'area'
        ? `<textarea id="insText" rows="3" placeholder="${esc(def)}">${esc(draft[sel.id])}</textarea>`
        : `<input id="insText" type="text" value="${esc(draft[sel.id])}" placeholder="${esc(def)}">`}</div>
      ${flags.includes('a') ? `<div class="ctl"><label>Rata teks</label>${seg('align',[['left','Kiri'],['center','Tengah'],['right','Kanan']], s.align || '')}</div>` : ''}
      ${flags.includes('s') ? `<div class="ctl"><label>Ukuran</label>${seg('size',[['s','Kecil'],['','Normal'],['l','Besar']], s.size || '')}</div>` : ''}
      ${NAVP[sel.id] ? `<div class="ctl"><label>Urutan menu</label><div class="two"><button type="button" data-navmove="-1">← Geser kiri</button><button type="button" data-navmove="1">Geser kanan →</button></div></div>` : ''}
      <button type="button" data-reset>Kembalikan bawaan</button>`;
    return;
  }
  const list = parseSections(draft.sections), i = list.findIndex(x => x.id === sel.id), x = list[i];
  const key = {hero:'layout_hero', cats:'layout_cats'}[sel.id];
  const cur = key === 'layout_hero' ? (['left','center'].includes(draft.layout_hero) ? draft.layout_hero : 'right') : (draft.layout_cats === 'list' ? 'list' : 'cards');
  box.innerHTML = `<h3>${SECTIONS[sel.id]}</h3>${key ? `<div class="ctl"><label>Layout</label>${seg(key, SEG[key], cur)}</div>` : ''}
    <div class="ctl"><label>Posisi</label><div class="two"><button type="button" data-move="-1" ${i?'':'disabled'}>↑ Naik</button><button type="button" data-move="1" ${i<list.length-1?'':'disabled'}>↓ Turun</button></div></div>
    <button type="button" data-eye>${x.on ? 'Sembunyikan bagian' : 'Tampilkan bagian'}</button>`;
}
function choose(next, full){
  sel = next;
  if (full) paintMini(); else markSel();
  paintInsp();
  const t = $('insText') || $('faqQ'); if (t) t.focus({preventScroll:true});
  if (matchMedia('(max-width:900px)').matches) $('insp').scrollIntoView({behavior:'smooth', block:'nearest'});
}
const F = $('textForm');
F.addEventListener('click', e => {
  const t = e.target, el = t.closest('.el');
  const pg = t.closest('[data-page]');
  if (pg) return go(pg.dataset.page);
  if (t.closest('[data-addfaq]')) { draft.faq.push({q:'', a:''}); return choose({t:'faq', i:draft.faq.length - 1}, true); }
  const fq = t.closest('[data-faq]');
  if (fq && fq.closest('#mini')) return choose({t:'faq', i:+fq.dataset.faq});
  if (el && el.closest('#mini')) {
    const id = el.dataset.el, np = NAVP[id];
    if (np && np !== page) { go(np); return choose({t:'el', id}); }
    return choose({t:'el', id});
  }
  const bar = t.closest('.s-bar');
  if (bar) return choose({t:'sec', id:bar.closest('[data-sec]').dataset.sec});
  const b = t.closest('button');
  if (!b || !sel || !b.closest('#insp')) return;
  if (b.dataset.navmove) {
    const key = NAVP[sel.id], list = parseNav(draft.nav_order), i = list.indexOf(key), j = i + +b.dataset.navmove;
    if (key && list[j]) { [list[i], list[j]] = [list[j], list[i]]; draft.nav_order = list.join(','); paintMini(); }
    return;
  }
  if (b.dataset.faqmove || b.hasAttribute('data-faqdel')) {
    const f = draft.faq, i = sel.i;
    if (b.hasAttribute('data-faqdel')) { f.splice(i, 1); sel = null; paintMini(); return paintInsp(); }
    const j = i + +b.dataset.faqmove;
    if (f[j]) { [f[i], f[j]] = [f[j], f[i]]; sel = {t:'faq', i:j}; paintMini(); paintInsp(); }
    return;
  }
  if (b.hasAttribute('data-reset')) { delete draft.styles[sel.id]; draft[sel.id] = ''; patchEl(sel.id); applyStyle(sel.id); return paintInsp(); }
  if (b.dataset.v !== undefined) {
    const name = b.closest('[data-seg]').dataset.seg;
    if (name === 'align' || name === 'size') {
      const o = draft.styles[sel.id] = draft.styles[sel.id] || {};
      o[name] = name === 'align' && o.align === b.dataset.v ? '' : b.dataset.v;
      applyStyle(sel.id); return paintInsp();
    }
    draft[name] = b.dataset.v;
    return paint();
  }
  const list = parseSections(draft.sections), i = list.findIndex(x => x.id === sel.id);
  if (b.dataset.move) { const j = i + +b.dataset.move; if (list[j]) [list[i],list[j]] = [list[j],list[i]]; }
  else if (b.hasAttribute('data-eye')) list[i].on = !list[i].on;
  else return;
  draft.sections = joinSections(list); paint();
});
F.addEventListener('input', e => {
  if (!sel) return;
  if (sel.t === 'faq') {
    const x = draft.faq[sel.i]; if (!x) return;
    if (e.target.id === 'faqQ') { x.q = e.target.value; const n = $('mini').querySelector(`[data-faq="${sel.i}"] b`); if (n) n.textContent = x.q || 'Pertanyaan kosong'; }
    else if (e.target.id === 'faqA') x.a = e.target.value;
    return;
  }
  if (e.target.id !== 'insText') return;
  draft[sel.id] = e.target.value; patchEl(sel.id);
});
F.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.matches('.el, .fq')) { e.preventDefault(); e.target.click(); }
  else if ((e.target.id === 'insText' || e.target.id === 'faqQ') && e.target.tagName === 'INPUT') e.preventDefault();
});
// seret bar bagian untuk mengubah urutan
F.addEventListener('dragstart', e => {
  const bar = e.target.closest && e.target.closest('.s-bar');
  if (!bar) return;
  dragId = bar.closest('[data-sec]').dataset.sec; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId);
});
F.addEventListener('dragover', e => { if (dragId && e.target.closest('[data-sec]')) e.preventDefault(); });
F.addEventListener('drop', e => {
  const to = e.target.closest('[data-sec]');
  if (!dragId || !to) return;
  e.preventDefault();
  const list = parseSections(draft.sections), from = list.findIndex(x => x.id === dragId), at = list.findIndex(x => x.id === to.dataset.sec);
  if (from >= 0 && at >= 0 && from !== at) { list.splice(at, 0, list.splice(from, 1)[0]); draft.sections = joinSections(list); }
  dragId = null; paint();
});
F.addEventListener('dragend', () => dragId = null);

// seret menu navigasi dan pertanyaan FAQ
let dnd = null;
F.addEventListener('dragstart', e => {
  const n = e.target.closest && (e.target.closest('[data-nav]') || e.target.closest('[data-faq]'));
  if (!n) return;
  dnd = n.dataset.nav ? {k:'nav', v:n.dataset.nav} : {k:'faq', v:+n.dataset.faq};
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dnd.v));
});
F.addEventListener('dragover', e => { if (dnd && e.target.closest(dnd.k === 'nav' ? '[data-nav]' : '[data-faq]')) e.preventDefault(); });
F.addEventListener('drop', e => {
  if (!dnd) return;
  const to = e.target.closest(dnd.k === 'nav' ? '[data-nav]' : '[data-faq]');
  if (!to) return;
  e.preventDefault();
  if (dnd.k === 'nav') {
    const list = parseNav(draft.nav_order), from = list.indexOf(dnd.v), at = list.indexOf(to.dataset.nav);
    if (from >= 0 && at >= 0 && from !== at) { list.splice(at, 0, list.splice(from, 1)[0]); draft.nav_order = list.join(','); }
  } else {
    const from = dnd.v, at = +to.dataset.faq;
    if (from !== at) { draft.faq.splice(at, 0, draft.faq.splice(from, 1)[0]); if (sel && sel.t === 'faq') sel = {t:'faq', i:at}; }
  }
  dnd = null; paintMini(); paintInsp();
});
F.addEventListener('dragend', () => dnd = null);

// tinggi kotak teks mengikuti isinya
function grow(){
  for (const a of $('textForm').querySelectorAll('textarea')) { a.style.height = 'auto'; if (a.scrollHeight) a.style.height = a.scrollHeight + 2 + 'px'; }
}
addEventListener('resize', grow);
F.onsubmit = async e => {
  e.preventDefault(); syncExtra();
  draft.whatsapp = String(draft.whatsapp || '').replace(/\D/g,'').replace(/^0/,'62');
  const clean = {};
  for (const [id, o] of Object.entries(draft.styles)) { const v = {}; if (o.align) v.align = o.align; if (o.size) v.size = o.size; if (Object.keys(v).length) clean[id] = v; }
  const faqClean = draft.faq.map(x => ({q:String(x.q||'').trim(), a:String(x.a||'').trim()})).filter(x => x.q || x.a);
  const rows = KEYS.map(key => ({key, value: key === 'styles' ? JSON.stringify(clean) : key === 'faq' ? JSON.stringify(faqClean) : String(draft[key] || '').trim()}));
  try {
    if (!demo) await run(db.from('settings').upsert(rows));
    rows.forEach(r => data.settings[r.key] = r.value);
    renderTexts(); toast('Teks tersimpan');
  } catch (x) { toast('Gagal simpan: ' + x.message); }
};

function openPanel(t, item, category){
  table = t; editing = item;
  const fields = FIELDS[t].filter(f => !item || f in item || ['images','demo_videos','tutorial_videos'].includes(f));
  if (t==='products' && item && !('images' in item)) toast('Jalankan update.sql dulu supaya foto & video muncul');
  $('panel').innerHTML = `<h2>${item?'Edit':'Tambah'} ${WHAT[t]}</h2><div class="fields">` + fields.map(f => {
    const box = html => `<div class="f${['category','price','version','compatibility'].includes(f)?' half':''}">${html}</div>`;
    let v = item ? item[f] : (f==='category' ? category : f==='active' ? true : '');
    if (Array.isArray(v)) v = v.join('\n');
    if (f==='active') return box(`<label class="check"><input type="checkbox" name="${f}" ${v!==false?'checked':''}> ${LABEL[f]}</label>`);
    if (f==='images') return box(media(f, v || item?.image || ''));
    if (f==='demo_videos' || f==='tutorial_videos') return box(media(f, v));
    const head = `<label for="f_${f}">${LABEL[f]}</label>`;
    if (f==='category') return box(head + `<select id="f_${f}" name="${f}" required><option value="">Pilih...</option>${catNames().map(c => `<option value="${esc(c)}" ${c===v?'selected':''}>${esc(c)}</option>`).join('')}</select>`);
    if (f==='description' || f==='features') return box(head + `<textarea id="f_${f}" name="${f}" rows="3">${esc(v)}</textarea>`);
    return box(head + `<input id="f_${f}" name="${f}" value="${esc(v)}" ${f==='price'?'type="number" min="0"':''} ${f==='name'||f==='label'||f==='url'?'required':''} ${f==='url'?'placeholder="https://instagram.com/..."':''}>`);
  }).join('') + '</div><div class="row"><button type="button" id="cancel">Batal</button><button class="primary" id="save">Simpan</button></div>';
  $('panel').hidden = $('shade').hidden = false;
  $('cancel').onclick = closePanel;
}
function closePanel(){ $('panel').hidden = $('shade').hidden = true; }

$('panel').onsubmit = async e => {
  e.preventDefault();
  const form = e.target.elements, row = {}, list = data[table];
  for (const f of FIELDS[table]) {
    const el = form.namedItem(f), videos = $('panel').querySelector(`.videos[data-kind="${f}"]`);
    if (!el && !videos) continue;
    let v = videos ? readVideos(videos) : f==='active' ? el.checked : el.value.trim();
    // kolom media belum ada di database dan tidak diisi: lewati
    if (['images','demo_videos','tutorial_videos'].includes(f) && !v && editing && !(f in editing)) continue;
    if (f==='price') v = v==='' ? null : Number(v);
    if (f==='features' && list.some(p => Array.isArray(p.features))) v = v.split('\n').map(s=>s.trim()).filter(Boolean);
    row[f] = v;
    if (f==='images') row.image = toList(v)[0] || null;
  }
  if (table==='categories') {
    const n = row.name.toLowerCase();
    if (n==='semua' || n==='tanpa kategori' || list.some(c => c!==editing && c.name.toLowerCase()===n)) return toast('Nama kategori itu sudah dipakai');
  }
  if (table==='contacts') {
    if (/^[^\s\/:]+@[^\s\/]+$/.test(row.url)) row.url = 'mailto:' + row.url;
    else if (!/^(https?:|mailto:|tel:)/i.test(row.url)) row.url = 'https://' + row.url;
  }
  if (!editing && table!=='products') row.sort_order = Math.max(0, ...list.map(x => x.sort_order||0)) + 10;
  const old = table==='categories' && editing ? editing.name : null;
  $('save').disabled = true;
  try {
    if (demo) {
      if (editing) Object.assign(editing,row); else list.push({id:Date.now(),...row});
    } else {
      await run(editing ? db.from(table).update(row).eq('id',editing.id) : db.from(table).insert(row));
    }
    // ganti nama kategori: pindahkan juga plugin di dalamnya
    if (old && old !== row.name) {
      if (demo) data.products.filter(p => p.category===old).forEach(p => p.category = row.name);
      else if (data.products.some(p => p.category===old)) await run(db.from('products').update({category:row.name}).eq('category',old));
    }
    closePanel(); toast('Tersimpan');
  } catch (x) { toast('Gagal simpan: ' + x.message + (/images|_videos/.test(x.message) ? ' (jalankan update.sql)' : '')); $('save').disabled = false; return; }
  demo ? render() : load();
};

async function remove(t, item){
  if (t==='categories' && data.products.some(p => p.category===item.name)) return toast('Pindahkan atau hapus dulu plugin di kategori ini');
  if (!confirm(`Hapus "${item.name || item.label}"?`)) return;
  try {
    if (demo) data[t] = data[t].filter(x => x !== item);
    else await run(db.from(t).delete().eq('id',item.id));
    toast('Dihapus');
  } catch (x) { toast('Gagal hapus: ' + x.message); }
  demo ? render() : load();
}

async function move(t, item, step){
  if (busy) return;
  const list = data[t], i = list.indexOf(item), j = i + step;
  if (j < 0 || j >= list.length) return;
  busy = true;
  [list[i],list[j]] = [list[j],list[i]];
  list.forEach((x,n) => x.sort_order = (n+1)*10);
  render();
  try {
    if (!demo) for (const x of list) await run(db.from(t).update({sort_order:x.sort_order}).eq('id',x.id));
  } catch (x) { toast('Gagal ubah urutan: ' + x.message); await load(); }
  busy = false;
}

function tab(name){
  requestAnimationFrame(() => grow());
  for (const b of document.querySelectorAll('[data-tab]')) {
    const on = b.dataset.tab === name;
    b.classList.toggle('on',on); $('view-'+b.dataset.tab).hidden = !on;
  }
}
function showApp(){
  $('login').hidden = true; $('app').hidden = false;
  if (demo) { $('warn').hidden = false; $('warn').textContent = 'Mode demo: perubahan tidak disimpan. Isi url dan key di js/config.js untuk menyambung ke Supabase.'; }
  tab('produk'); load();
}

$('loginForm').onsubmit = async e => {
  e.preventDefault();
  if (demo) return showApp();
  if (!db) return toast('Library Supabase gagal dimuat, cek koneksi internet');
  $('loginBtn').disabled = true;
  const {error} = await db.auth.signInWithPassword({email:$('email').value, password:$('pass').value});
  $('loginBtn').disabled = false;
  error ? toast('Login gagal: ' + error.message) : showApp();
};
$('logout').onclick = async () => { if (db) await db.auth.signOut(); location.reload(); };
$('add').onclick = () => openPanel('products', null, filter==='Semua' ? '' : filter);
$('search').oninput = render;
$('shade').onclick = closePanel;
document.onkeydown = e => {
  if (e.key === 'Escape') closePanel();
  if (e.key === 'Enter' && e.target.matches('[data-vtitle],[data-vurl]')) e.preventDefault();
};
document.onclick = e => {
  const el = s => e.target.closest(s);
  let b;
  if (b = el('[data-tab]')) tab(b.dataset.tab);
  else if (b = el('[data-c]')) { filter = b.dataset.c; render(); }
  else if (b = el('[data-new]')) openPanel('products', null, b.dataset.new);
  else if (b = el('[data-vadd]')) { const items = b.closest('.media').querySelector('.items'); items.insertAdjacentHTML('beforeend', videoRow()); items.lastElementChild.querySelector('[data-vurl]').focus(); }
  else if (b = el('[data-vdel]')) b.closest('.vrow').remove();
  else if (b = el('[data-drop]')) { const m = b.closest('.media'); setMedia(m, mediaList(m).filter((_,i) => i !== +b.dataset.drop)); }
  else if (b = el('[data-left]')) { const m = b.closest('.media'), l = mediaList(m), i = +b.dataset.left; [l[i-1],l[i]] = [l[i],l[i-1]]; setMedia(m, l); }
  else if (b = el('[data-clear]')) setPic(b.closest('.pick'), '');
  else if (b = el('[data-new-row]')) openPanel(b.dataset.newRow, null);
  else if (b = el('.card[data-id]')) {
    const p = data.products.find(p => String(p.id) === b.dataset.id);
    openPanel('products', p);
    $('panel').querySelector('.row').insertAdjacentHTML('afterbegin','<button type="button" class="danger" id="del">Hapus</button>');
    $('del').onclick = () => { closePanel(); remove('products', p); };
  }
  else if (b = el('[data-a]')) {
    const r = b.closest('[data-table]'), t = r.dataset.table, item = data[t].find(x => String(x.id) === r.dataset.id), a = b.dataset.a;
    if (a==='edit') openPanel(t,item); else if (a==='del') remove(t,item); else move(t,item,a==='up'?-1:1);
  }
};
if (db) db.auth.getSession().then(({data:d}) => { if (d.session) showApp(); });
