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

// Kecilkan foto lalu unggah; di mode demo disimpan sementara
// Daftar foto / video, disimpan sebagai satu link per baris
const toList = v => String(v || '').split('\n').map(s => s.trim()).filter(Boolean);
const videoName = u => /youtu/i.test(u) ? 'YouTube' : /vimeo/i.test(u) ? 'Vimeo' : /^data:video|\.(mp4|webm|mov)(\?|$)/i.test(u) ? 'File video' : 'Link';
function mediaItems(kind, list){
  return list.map((u,i) => kind === 'images'
    ? `<figure><img src="${esc(u)}" alt=""><div>${i ? `<button type="button" data-left="${i}" aria-label="Geser ke depan">←</button>` : '<span>Sampul</span>'}<button type="button" data-drop="${i}" aria-label="Hapus">✕</button></div></figure>`
    : `<div class="vid"><b>${videoName(u)}</b><span>${esc(u.startsWith('data:') ? 'file uji coba' : u)}</span><button type="button" data-drop="${i}" aria-label="Hapus">✕</button></div>`).join('');
}
function media(name, value){
  const photo = name === 'images', list = toList(value);
  return `<label>${LABEL[name]}</label><div class="media ${photo?'photos':''}" data-kind="${name}">
    <textarea name="${name}" hidden>${esc(list.join('\n'))}</textarea><div class="items">${mediaItems(name, list)}</div>
    <div class="add">${photo ? '' : '<input type="url" data-link-input placeholder="Tempel link YouTube / video"><button type="button" data-addlink>Tambah</button>'}
    <label class="filebtn">${photo ? '+ Tambah foto' : 'Unggah MP4'}<input type="file" data-media ${photo?'accept="image/*" multiple':'accept="video/mp4,video/webm,video/quicktime" multiple'} hidden></label></div></div>`;
}
const mediaList = box => toList(box.querySelector('textarea').value);
function setMedia(box, list){
  box.querySelector('textarea').value = list.join('\n');
  box.querySelector('.items').innerHTML = mediaItems(box.dataset.kind, list);
}
function addLink(box){
  const input = box.querySelector('[data-link-input]');
  let url = input?.value.trim();
  if (!url) return;
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  setMedia(box, [...mediaList(box), url]); input.value = '';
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
  const box = input.closest('.media'), button = box.closest('form').querySelector('.primary');
  const files = [...input.files]; input.value = '';
  button.disabled = true;
  for (const [n,file] of files.entries()) {
    toast(`Mengunggah ${n+1} dari ${files.length}...`);
    try {
      const url = box.dataset.kind === 'images' ? await upload(file) : await uploadVideo(file);
      setMedia(box, [...mediaList(box), url]); toast('Sudah diunggah, tekan Simpan');
    } catch (x) { toast('Gagal unggah: ' + x.message); }
  }
  button.disabled = false;
}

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
  if (box.closest('#textForm')) preview();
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

// [judul kartu, [kunci, label, baris (0 = satu baris), contoh/default di web]]
const GROUPS = [
  ['Bagian atas', [['tagline','Tagline utama',2,'Less clicking. More creating.'],['hero_desc','Deskripsi singkat',3,'Small, focused plugins that remove the busywork.']]],
  ['Gambar utama', [['hero_image']]],
  ['Tentang & ajakan', [['about','Tentang ZenoraProject',4,'Kosong = bagian ini disembunyikan'],['cta','Ajakan plugin custom',2,'Doing the same task again and again?']]],
  ['Checkout & footer', [['whatsapp','Nomor WhatsApp',0,'6281234567890'],['footer','Teks footer',0,'© 2026 ZenoraProject']]]
];
const KEYS = GROUPS.flatMap(g => g[1].map(f => f[0]));
function renderTexts(){
  const field = ([k,l,rows,ph]) => {
    const v = data.settings[k] || '';
    if (k==='hero_image') return picker(k, v, 'Kosongkan untuk gambar otomatis');
    return `<label for="t_${k}">${l}</label>` + (rows ? `<textarea id="t_${k}" name="${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(v)}</textarea>`
      : `<input id="t_${k}" name="${k}" value="${esc(v)}" placeholder="${esc(ph)}" ${k==='whatsapp'?'inputmode="numeric"':''}>`);
  };
  $('textForm').innerHTML = `<div class="preview"><small>Pratinjau halaman utama</small><div class="pv"><div><h3 id="pvTitle"></h3><p id="pvDesc"></p></div><img id="pvImg" alt=""></div></div>
    <div class="cards">${GROUPS.map(([title,fields]) => `<fieldset><h2>${title}</h2>${fields.map(field).join('')}</fieldset>`).join('')}</div>
    <div class="savebar"><span>Kolom kosong memakai teks bawaan.</span><button class="primary">Simpan perubahan</button></div>`;
  preview();
}
function preview(){
  const form = $('textForm').elements;
  for (const [id,key] of [['pvTitle','tagline'],['pvDesc','hero_desc']]) {
    const el = form.namedItem(key);
    $(id).textContent = el.value.trim() || el.placeholder;
  }
  const url = form.namedItem('hero_image').value;
  $('pvImg').src = url; $('pvImg').hidden = !url;
}
$('textForm').oninput = preview;
$('textForm').onsubmit = async e => {
  e.preventDefault();
  const rows = KEYS.map(key => ({key, value:e.target.elements.namedItem(key).value.trim()}));
  const wa = rows.find(r => r.key==='whatsapp');
  wa.value = wa.value.replace(/\D/g,'').replace(/^0/,'62');
  try {
    if (!demo) await run(db.from('settings').upsert(rows));
    rows.forEach(r => data.settings[r.key] = r.value);
    renderTexts(); toast('Teks tersimpan');
  } catch (x) { toast('Gagal simpan: ' + x.message); }
};

function openPanel(t, item, category){
  table = t; editing = item;
  const fields = FIELDS[t].filter(f => !item || f in item);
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
  document.querySelectorAll('#panel .media').forEach(addLink);
  for (const f of FIELDS[table]) {
    const el = form.namedItem(f);
    if (!el) continue;
    let v = f==='active' ? el.checked : el.value.trim();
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
  } catch (x) { toast('Gagal simpan: ' + x.message); $('save').disabled = false; }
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
  if (e.key === 'Enter' && e.target.matches('[data-link-input]')) { e.preventDefault(); addLink(e.target.closest('.media')); }
};
document.onclick = e => {
  const el = s => e.target.closest(s);
  let b;
  if (b = el('[data-tab]')) tab(b.dataset.tab);
  else if (b = el('[data-c]')) { filter = b.dataset.c; render(); }
  else if (b = el('[data-new]')) openPanel('products', null, b.dataset.new);
  else if (b = el('[data-addlink]')) addLink(b.closest('.media'));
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
