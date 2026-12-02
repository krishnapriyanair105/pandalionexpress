/* =========================================================
   PANDALION — shared page behaviour (header, popups, magic)
   ========================================================= */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- toast ---------- */
  let toastTimer;
  window.toast = function (msg, ms = 2600) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms);
  };

  /* ---------- header ---------- */
  const header = $(".site-header");
  const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 20);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const menuBtn = $(".menu-toggle");
  const nav = $(".main-nav");
  if (menuBtn && nav) {
    const setOpen = (open) => {
      nav.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.textContent = open ? "✕" : "☰";
    };
    menuBtn.addEventListener("click", () => setOpen(!nav.classList.contains("open")));
    $$("a, button", nav).forEach((a) => a.addEventListener("click", () => setOpen(false)));
  }

  /* highlight the nav link for the section on screen */
  const navLinks = $$('.main-nav a[href^="#"]');
  if (navLinks.length && "IntersectionObserver" in window) {
    const map = new Map();
    navLinks.forEach((a) => { const sec = document.getElementById(a.getAttribute("href").slice(1)); if (sec) map.set(sec, a); });
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { navLinks.forEach((l) => l.classList.remove("active")); map.get(e.target).classList.add("active"); }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((_, sec) => spy.observe(sec));
  }

  /* ---------- reveal on scroll ---------- */
  const reveals = $$(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("in"));
  }

  /* ---------- popups ---------- */
  window.openPopup = function (id) {
    const o = document.getElementById(id);
    if (!o) return;
    o.classList.add("open");
    document.body.style.overflow = "hidden";
    const focusable = o.querySelector("input, textarea, button:not(.popup-close), a");
    setTimeout(() => focusable && focusable.focus(), 250);
  };
  window.closePopup = function (el) {
    const o = typeof el === "string" ? document.getElementById(el) : el.closest(".overlay");
    if (!o) return;
    o.classList.remove("open");
    if (!$(".overlay.open")) document.body.style.overflow = "";
  };
  $$(".overlay").forEach((o) => {
    o.addEventListener("click", (e) => { if (e.target === o) closePopup(o); });
    $$(".popup-close", o).forEach((b) => b.addEventListener("click", () => closePopup(o)));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") $$(".overlay.open").forEach((o) => closePopup(o));
  });
  $$("[data-popup]").forEach((el) => {
    el.addEventListener("click", (e) => { e.preventDefault(); openPopup(el.dataset.popup); });
    if (el.tagName !== "A" && el.tagName !== "BUTTON") {
      el.setAttribute("tabindex", "0");
      el.setAttribute("role", "button");
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPopup(el.dataset.popup); } });
    }
  });
  $$("[data-href]").forEach((el) => {
    el.addEventListener("click", (e) => { if (!e.target.closest("a")) location.href = el.dataset.href; });
    el.setAttribute("tabindex", "0");
    el.setAttribute("role", "link");
    el.addEventListener("keydown", (e) => { if (e.key === "Enter") location.href = el.dataset.href; });
  });

  /* ---------- falling leaves ---------- */
  const sky = $(".sky.with-leaves");
  if (sky && !reduceMotion) {
    const bits = ["🍃", "🌸", "🍃", "✿", "🍂"];
    for (let i = 0; i < 9; i++) {
      const l = document.createElement("span");
      l.className = "leaf";
      l.textContent = bits[i % bits.length];
      l.style.left = Math.random() * 100 + "%";
      l.style.fontSize = 14 + Math.random() * 14 + "px";
      l.style.animationDuration = 12 + Math.random() * 14 + "s";
      l.style.animationDelay = -Math.random() * 20 + "s";
      if (l.textContent === "✿") l.style.color = "#ffb5c8";
      sky.appendChild(l);
    }
  }

  /* ---------- paw prints where you click ---------- */
  if (!reduceMotion) {
    const pops = ["🐾", "✨", "💛", "🌸"];
    document.addEventListener("pointerdown", (e) => {
      if (e.target.closest("input, textarea, select, video")) return;
      const p = document.createElement("span");
      p.className = "paw-pop";
      p.textContent = pops[Math.floor(Math.random() * pops.length)];
      p.style.left = e.clientX + "px";
      p.style.top = e.clientY + "px";
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 900);
    });
  }

  /* ---------- footer year ---------- */
  $$(".year").forEach((y) => (y.textContent = new Date().getFullYear()));
})();
