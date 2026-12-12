const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const title = document.querySelector("h1");
const words = title.textContent.trim().split(/\s+/);
title.innerHTML = words.map((w, i) =>
  `<span class="w"><span style="--i:${i}">${i === words.length - 1 ? `<em>${w}</em>` : w}</span></span>`
).join(" ");

const nav = document.querySelector(".nav");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 8), { passive: true });

const products = document.querySelector("#produk");
products.classList.add("reveal");
new IntersectionObserver((entries, obs) => {
  if (entries[0].isIntersecting) { products.classList.add("show"); obs.disconnect(); }
}).observe(products);

const hero = document.querySelector(".hero");
const phone = document.querySelector(".phone");
if (!calm) {
  hero.addEventListener("pointermove", (e) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    phone.style.transform = `perspective(900px) rotateY(${x * 14}deg) rotateX(${y * -10}deg)`;
  });
  hero.addEventListener("pointerleave", () => { phone.style.transform = ""; });
}