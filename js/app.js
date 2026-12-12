const $ = (s) => document.querySelector(s);
const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");
const find = (id) => PRODUCTS.find((p) => p.id === id);

let cart = [];
try { cart = JSON.parse(localStorage.getItem("zenora-cart")) || []; } catch (e) {}
cart = cart.filter(find);

function renderGrid(filter) {
  $("#grid").innerHTML = PRODUCTS
    .filter((p) => filter === "Semua" || p.software === filter)
    .map((p) => `<button class="card" data-id="${p.id}">
      <p class="label">${p.software}</p><h3>${p.name}</h3>
      <p class="muted">${p.desc}</p><p>${rupiah(p.price)}</p></button>`)
    .join("");
}

function renderFilters(active) {
  const list = ["Semua", ...new Set(PRODUCTS.map((p) => p.software))];
  $("#filters").innerHTML = list
    .map((s) => `<button data-filter="${s}" class="${s === active ? "active" : ""}">${s}</button>`)
    .join("");
  renderGrid(active);
}

function renderCart() {
  localStorage.setItem("zenora-cart", JSON.stringify(cart));
  $("#count").textContent = cart.length;
  $("#items").innerHTML = cart.length
    ? cart.map(find).map((p) => `<li><span>${p.name}<br><small class="muted">${rupiah(p.price)}</small></span>
        <button class="link" data-remove="${p.id}">Hapus</button></li>`).join("")
    : `<li class="muted">Keranjang masih kosong.</li>`;
  $("#total").textContent = rupiah(cart.reduce((sum, id) => sum + find(id).price, 0));
  $("#checkout").disabled = !cart.length;
}

function openDetail(p) {
  $("#detail").innerHTML = `<button class="link close">Tutup</button>
    <p class="label">${p.software}</p><h2>${p.name}</h2>
    <p class="muted">${p.desc}</p>
    <ul>${p.features.map((f) => `<li>${f}</li>`).join("")}</ul>
    <strong>${rupiah(p.price)}</strong><br>
    <button class="btn" data-add="${p.id}">${cart.includes(p.id) ? "Sudah di keranjang" : "Tambah ke keranjang"}</button>`;
  $("#detail").showModal();
}

document.addEventListener("click", (e) => {
  const t = e.target.closest("button, dialog");
  if (!t) return;
  const { id, filter, add, remove } = t.dataset;
  if (filter) renderFilters(filter);
  if (id) openDetail(find(id));
  if (add) {
    if (!cart.includes(add)) cart.push(add);
    t.textContent = "Sudah di keranjang";
    renderCart();
  }
  if (remove) { cart = cart.filter((x) => x !== remove); renderCart(); }
  if (t.classList.contains("close")) t.closest("dialog").close();
  if (t.id === "openCart") $("#cart").showModal();
});

$("#checkout").addEventListener("click", () => {
  const names = cart.map((id) => "- " + find(id).name).join("\n");
  const text = `Halo ZenoraProject, saya mau beli:\n${names}\nTotal: ${$("#total").textContent}`;
  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`, "_blank");
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) en.target.classList.add("show"); });
});
document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

renderFilters("Semua");
renderCart();