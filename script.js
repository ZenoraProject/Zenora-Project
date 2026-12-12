/* ============ KONFIGURASI ============ */
const CONFIG = {
  whatsapp: "62XXXXXXXXXX",   // ganti nomor WA kamu (format 62...)
  storeName: "ZenoraProject"
};

/* ============ DATA PRODUK (contoh, edit sesukamu) ============ */
const PRODUCTS = [
  {
    id: "chaser4d", name: "Chaser4D", software: "Cinema 4D", price: 149000, hue: 220,
    short: "Lampu chasing dan flicker dengan pola dan sinkron BPM.",
    desc: "Buat efek lampu berjalan dan berkedip langsung dari satu object. Atur pola, kecepatan, dan sinkronkan dengan BPM musik.",
    features: ["Pola chasing siap pakai", "Sinkron BPM", "Satu object, mudah diatur"],
    version: "1.0", compat: "C4D R2023+"
  },
  {
    id: "face-ctrl", name: "Face_CTRL", software: "Cinema 4D", price: 249000, hue: 235,
    short: "Panel kontrol wajah: alis, mata, mulut, dan pose morph.",
    desc: "Kontrol ekspresi karakter lewat panel pad yang intuitif, lengkap dengan Pose Morph dan pergantian tekstur mulut 2D.",
    features: ["Pad alis, mata, mulut", "Pose Morph", "Ganti tekstur mulut 2D"],
    version: "1.0", compat: "C4D R2023+"
  },
  {
    id: "autorig4d", name: "AutoRig4D", software: "Cinema 4D", price: 299000, hue: 210,
    short: "Auto IK rigging satu klik, tinggal geser titiknya.",
    desc: "Pasang rig IK otomatis ke karakter. Sesuaikan titik joint, lalu jadi. Simpel dan hasilnya rapi.",
    features: ["Rig IK satu klik", "Titik bisa disesuaikan", "Cocok untuk pemula"],
    version: "0.9 beta", compat: "C4D R2023+"
  },
  {
    id: "measurements4d", name: "Measurements 4D", software: "Cinema 4D", price: 99000, hue: 225,
    short: "Dimensi ala SketchUp / SolidWorks, berbasis tag.",
    desc: "Tambahkan garis ukuran yang akurat dan enak dilihat langsung di viewport. Berbasis tag, tidak ikut ter-export.",
    features: ["Berbasis tag", "Tidak ikut export", "Tampilan bersih"],
    version: "0.9 beta", compat: "C4D R2023+"
  }
];

/* ============ HELPER ============ */
const $ = (s) => document.querySelector(s);
const rupiah = (n) => "Rp " + n.toLocaleString("id-ID");
const thumbBg = (h) =>
  `background:radial-gradient(circle at 30% 20%, hsl(${h} 90% 45%) 0%, hsl(${h} 80% 18%) 55%, #05070f 100%)`;
const initials = (name) => name.replace(/[^A-Za-z0-9]/g, "").slice(0, 2);

/* ============ STATE ============ */
let cart = JSON.parse(localStorage.getItem("zp_cart") || "[]"); // array id produk
let filter = "Semua";

const save = () => localStorage.setItem("zp_cart", JSON.stringify(cart));

/* ============ RENDER ============ */
function renderFilters() {
  const list = ["Semua", ...new Set(PRODUCTS.map((p) => p.software))];
  $("#filters").innerHTML = list
    .map((f) => `<button class="chip ${f === filter ? "active" : ""}" data-f="${f}">${f}</button>`)
    .join("");
}

function renderGrid() {
  const items = PRODUCTS.filter((p) => filter === "Semua" || p.software === filter);
  $("#grid").innerHTML = items
    .map((p) => {
      const inCart = cart.includes(p.id);
      return `
      <article class="card" data-id="${p.id}">
        <div class="thumb" style="${thumbBg(p.hue)}"><small>${p.software.toUpperCase()}</small>${initials(p.name)}</div>
        <div class="card-body">
          <h3>${p.name}</h3>
          <p>${p.short}</p>
          <div class="card-foot">
            <span class="price">${rupiah(p.price)}</span>
            <button class="btn ${inCart ? "added" : ""}" data-add="${p.id}">${inCart ? "Di keranjang ✓" : "Tambah"}</button>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

function renderCart() {
  const items = cart.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  $("#cartCount").textContent = items.length;
  $("#cartTotal").textContent = rupiah(items.reduce((s, p) => s + p.price, 0));
  $("#cartItems").innerHTML = items.length
    ? items
        .map(
          (p) => `
      <div class="item">
        <div class="mini" style="${thumbBg(p.hue)}">${initials(p.name)}</div>
        <div class="info"><b>${p.name}</b><span>${p.software} · ${rupiah(p.price)}</span></div>
        <button data-remove="${p.id}">Hapus</button>
      </div>`
        )
        .join("")
    : `<p class="empty">Keranjang masih kosong.</p>`;
  $("#checkoutBtn").disabled = !items.length;
}

function refresh() {
  save();
  renderGrid();
  renderCart();
}

/* ============ AKSI ============ */
function addToCart(id) {
  if (!cart.includes(id)) cart.push(id);
  refresh();
}
function removeFromCart(id) {
  cart = cart.filter((x) => x !== id);
  refresh();
}

function openModal(id) {
  const p = PRODUCTS.find((x) => x.id === id);
  const inCart = cart.includes(id);
  $("#modalBody").innerHTML = `
    <div class="thumb" style="${thumbBg(p.hue)}">${initials(p.name)}</div>
    <div class="modal-info">
      <span class="tag">${p.software.toUpperCase()}</span>
      <h3>${p.name}</h3>
      <p>${p.desc}</p>
      <ul>${p.features.map((f) => `<li>${f}</li>`).join("")}</ul>
      <div class="meta"><span>VERSI ${p.version}</span><span>${p.compat}</span></div>
      <div class="modal-foot">
        <span class="price">${rupiah(p.price)}</span>
        <button class="btn btn-primary" data-add="${p.id}" data-close="1">${inCart ? "Sudah di keranjang" : "Tambah ke keranjang"}</button>
      </div>
    </div>`;
  $("#modal").classList.add("show");
  $("#overlay").classList.add("show");
}

function closeAll() {
  $("#modal").classList.remove("show");
  $("#drawer").classList.remove("show");
  $("#overlay").classList.remove("show");
}

function openCart() {
  $("#drawer").classList.add("show");
  $("#overlay").classList.add("show");
}

function checkout() {
  const items = cart.map((id) => PRODUCTS.find((p) => p.id === id)).filter(Boolean);
  if (!items.length) return;
  const total = items.reduce((s, p) => s + p.price, 0);
  const lines = items.map((p) => `• ${p.name} (${p.software}) - ${rupiah(p.price)}`).join("\n");
  const msg = `Halo ${CONFIG.storeName}, saya ingin order:\n\n${lines}\n\nTotal: ${rupiah(total)}`;
  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank");
}

/* ============ EVENT ============ */
document.addEventListener("click", (e) => {
  const t = e.target;

  const chip = t.closest("[data-f]");
  if (chip) { filter = chip.dataset.f; renderFilters(); renderGrid(); return; }

  const add = t.closest("[data-add]");
  if (add) {
    addToCart(add.dataset.add);
    if (add.dataset.close) { closeAll(); openCart(); }
    return;
  }

  const rem = t.closest("[data-remove]");
  if (rem) { removeFromCart(rem.dataset.remove); return; }

  const card = t.closest(".card");
  if (card) { openModal(card.dataset.id); return; }
});

$("#openCart").addEventListener("click", openCart);
$("#closeCart").addEventListener("click", closeAll);
$("#closeModal").addEventListener("click", closeAll);
$("#overlay").addEventListener("click", closeAll);
$("#checkoutBtn").addEventListener("click", checkout);
document.addEventListener("keydown", (e) => e.key === "Escape" && closeAll());

/* ============ INIT ============ */
renderFilters();
renderGrid();
renderCart();
