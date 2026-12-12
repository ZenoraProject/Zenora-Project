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

const KEYS = ['brand','nav_home','nav_plugins','nav_faq','nav_contact','eyebrow','tagline','hero_desc','btn_browse','btn_contact','hero_image','h_cats','h_latest','h_about','about','cta','btn_cta','footer','whatsapp','layout_hero','layout_cats','sections'];
const SECTIONS = {hero:'Hero',cats:'Kategori',latest:'Plugin terbaru',about:'About',cta:'Ajakan (CTA)'};
const SEG = {
  layout_hero:[['right','Gambar kanan'],['left','Gambar kiri'],['center','Tengah']],
  layout_cats:[['cards','Kartu'],['list','Daftar']]
};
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
const formVals = () => Object.fromEntries(KEYS.map(k => { const el = $('textForm').elements.namedItem(k); return [k, el ? el.value : '']; }));

function renderTexts(vals = data.settings){
  const t = k => esc(vals[k] || '');
  const area = (k, cls, ph, label) => `<textarea class="edit ${cls}" name="${k}" rows="1" placeholder="${esc(ph)}" aria-label="${label}">${t(k)}</textarea>`;
  const line = (k, cls, ph, label) => `<input class="edit ${cls}" name="${k}" value="${t(k)}" placeholder="${esc(ph)}" aria-label="${label}">`;
  const hero = vals.hero_image || '';
  const heroLay = ['left','center'].includes(vals.layout_hero) ? vals.layout_hero : 'right';
  const catLay = vals.layout_cats === 'list' ? 'list' : 'cards';
  const lays = {layout_hero:heroLay, layout_cats:catLay};
  const seg = k => `<div class="seg" data-key="${k}">${SEG[k].map(([v,l]) => `<button type="button" data-val="${v}" class="${lays[k]===v?'on':''}">${l}</button>`).join('')}</div>`;
  const list = parseSections(vals.sections);
  const catNames = data.categories.length ? data.categories.map(c => c.name) : ['Rigging','Animation','Utility'];
  const latest = data.products.slice(-3).reverse().map(p => p.name);
  while (latest.length < 3) latest.push('Nama plugin');

  const body = {
    hero:`<div class="s-hero ${heroLay}"><div>${line('eyebrow','tiny','Cinema 4D plugins','Label kecil di atas tagline')}
        ${area('tagline','big','Less clicking. More creating.','Tagline utama')}
        ${area('hero_desc','dim','Small, focused plugins that remove the busywork from your 3D and motion projects.','Deskripsi di bawah tagline')}
        <div class="s-btns">${line('btn_browse','pill blue','Browse plugins','Tombol utama')}${line('btn_contact','pill','Contact us','Tombol kedua')}</div></div>
      <div class="pick s-img"><input type="hidden" name="hero_image" value="${esc(hero)}"><div class="auto">Bola cahaya otomatis</div><img src="${esc(hero)}" alt="" ${hero?'':'hidden'}>
        <div class="s-tools"><label class="filebtn">Ganti gambar<input type="file" accept="image/*" hidden></label><button type="button" data-clear ${hero?'':'hidden'}>Hapus</button></div></div></div>`,
    cats:`<div class="s-pad">${line('h_cats','h3','Categories','Judul bagian kategori')}
      ${catLay==='list'
        ? `<div class="m-list">${catNames.map((n,i) => `<div><span>${String(i+1).padStart(2,'0')}</span><b>${esc(n)}</b><em>→</em></div>`).join('')}</div>`
        : `<div class="m-cards">${catNames.map((n,i) => `<div><span>${String(i+1).padStart(2,'0')}</span><b>${esc(n)}</b><em>0 plugins →</em></div>`).join('')}</div>`}</div>`,
    latest:`<div class="s-pad">${line('h_latest','h3','Latest plugins','Judul bagian plugin terbaru')}
      <div class="m-cards">${latest.map(n => `<div class="pl"><i></i><b>${esc(n)}</b></div>`).join('')}</div></div>`,
    about:`<div class="s-pad">${line('h_about','h3','About','Judul bagian about')}${area('about','dim','Tulis tentang ZenoraProject (kosong = bagian ini tidak tampil)','Tentang')}</div>`,
    cta:`<div class="s-cta">${area('cta','mid','Doing the same task again and again? Let us build a tool for it.','Ajakan plugin custom')}${line('btn_cta','pill white','Request a plugin','Tombol ajakan')}</div>`
  };
  const extra = {hero:seg('layout_hero'), cats:seg('layout_cats')};

  $('textForm').innerHTML = `<div class="site">
    <div class="s-nav"><span class="logo">${line('brand','brand','ZENORA','Nama brand')}<b>.</b></span>
      <span class="s-links">${line('nav_home','nl','Home','Menu 1')}${line('nav_plugins','nl','Plugins','Menu 2')}${line('nav_faq','nl','FAQ','Menu 3')}${line('nav_contact','nl','Contact','Menu 4')}</span></div>
    ${list.map((x,i) => `<section class="s-sec ${x.on?'':'off'}" data-sec="${x.id}">
      <div class="s-bar"><em>${SECTIONS[x.id]}${x.on?'':' · disembunyikan'}</em>${extra[x.id]||''}
        <span class="s-move"><button type="button" data-move="-1" aria-label="Naik" ${i?'':'disabled'}>↑</button><button type="button" data-move="1" aria-label="Turun" ${i<list.length-1?'':'disabled'}>↓</button><button type="button" data-eye>${x.on?'Sembunyikan':'Tampilkan'}</button></span></div>
      ${body[x.id]}</section>`).join('')}
    <div class="s-foot">${line('footer','','© 2026 ZenoraProject','Teks footer')}</div></div>
    <input type="hidden" name="layout_hero" value="${heroLay}"><input type="hidden" name="layout_cats" value="${catLay}"><input type="hidden" name="sections" value="${esc(joinSections(list))}">
    <div class="s-wa"><label for="wa">Nomor WhatsApp untuk checkout</label><input id="wa" name="whatsapp" value="${t('whatsapp')}" placeholder="6281234567890" inputmode="numeric"></div>
    <div class="savebar"><span>Klik tulisan untuk mengubah nama. Tombol di tiap bagian untuk layout dan urutan.</span><button class="primary">Simpan perubahan</button></div>`;
  grow();
}
$('textForm').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.hasAttribute('data-clear')) return;
  const v = formVals();
  if (b.dataset.val) { v[b.parentNode.dataset.key] = b.dataset.val; return renderTexts(v); }
  const sec = b.closest('[data-sec]');
  if (!sec) return;
  const list = parseSections(v.sections), i = list.findIndex(x => x.id === sec.dataset.sec);
  if (b.dataset.move) { const j = i + +b.dataset.move; if (list[j]) [list[i],list[j]] = [list[j],list[i]]; }
  else if (b.hasAttribute('data-eye')) list[i].on = !list[i].on;
  else return;
  v.sections = joinSections(list); renderTexts(v);
});
// tinggi kotak teks mengikuti isinya
function grow(){
  for (const a of $('textForm').querySelectorAll('textarea')) { a.style.height = 'auto'; if (a.scrollHeight) a.style.height = a.scrollHeight + 2 + 'px'; }
}
$('textForm').oninput = grow;
addEventListener('resize', grow);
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
