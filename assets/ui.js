(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- header: mobile menu and dropdowns ----------
  var burger = document.querySelector(".burger"), nav = document.getElementById("mainnav");
  burger.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  // Click/tap toggles dropdowns (hover still works on desktop).
  document.querySelectorAll(".mn > button, .dd > button").forEach(function (btn) {
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var item = btn.parentElement, wasOpen = item.classList.contains("open");
      document.querySelectorAll(".mn.open, .dd.open").forEach(function (x) { x.classList.remove("open"); x.firstElementChild.setAttribute("aria-expanded", "false"); });
      if (!wasOpen) { item.classList.add("open"); btn.setAttribute("aria-expanded", "true"); }
    });
  });
  document.addEventListener("click", function () {
    document.querySelectorAll(".dd.open").forEach(function (x) { x.classList.remove("open"); });
    if (window.innerWidth > 1080) document.querySelectorAll(".mn.open").forEach(function (x) { x.classList.remove("open"); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") document.querySelectorAll(".mn.open, .dd.open").forEach(function (x) { x.classList.remove("open"); });
  });

  // ---------- text size (as on kpriet.ac.in) ----------
  var scale = 1;
  try { scale = parseFloat(localStorage.getItem("fontScale")) || 1; } catch (e) {}
  function applyScale() { document.documentElement.style.setProperty("--font-scale", scale); try { localStorage.setItem("fontScale", scale); } catch (e) {} }
  applyScale();
  document.querySelectorAll("[data-font]").forEach(function (b) {
    b.addEventListener("click", function () {
      var d = +b.dataset.font;
      scale = d === 0 ? 1 : Math.min(1.3, Math.max(0.85, scale + d * 0.075));
      applyScale();
    });
  });

  // ---------- scroll reveal ----------
  var revealIO = "IntersectionObserver" in window && !reduce ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } });
  }, { threshold: .12, rootMargin: "0px 0px -40px 0px" }) : null;
  function watchReveals() {
    document.querySelectorAll(".reveal:not(.in)").forEach(function (el, i) {
      if (!revealIO) { el.classList.add("in"); return; }
      el.style.transitionDelay = (i % 4) * 70 + "ms";
      revealIO.observe(el);
    });
  }
  watchReveals();
  document.addEventListener("data:rendered", watchReveals);

  // ---------- sub-navigation highlight ----------
  var links = [].slice.call(document.querySelectorAll(".subnav a"));
  if ("IntersectionObserver" in window) {
    var secIO = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    links.forEach(function (a) { var s = document.querySelector(a.getAttribute("href")); if (s) secIO.observe(s); });
  }

  // ---------- hero word rotator ----------
  var words = ["Teaching", "Learning", "Assessment", "Research", "Administration", "Placements"], wi = 0;
  var rot = document.getElementById("rot-word");
  if (rot && !reduce) setInterval(function () {
    rot.classList.add("out");
    setTimeout(function () { wi = (wi + 1) % words.length; rot.textContent = words[wi]; rot.classList.remove("out"); }, 300);
  }, 2200);

  // ---------- hero neural-network canvas ----------
  var cv = document.getElementById("neural");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d"), pts = [], W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), mouse = { x: -999, y: -999 };
  function size() {
    var r = cv.getBoundingClientRect();
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(90, W * H / 14000));
    pts = [];
    for (var i = 0; i < n; i++) pts.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: Math.random() * 1.8 + .8 });
  }
  function frame() {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
      for (var j = i + 1; j < pts.length; j++) {
        var q = pts[j], dx = p.x - q.x, dy = p.y - q.y, d = dx * dx + dy * dy;
        if (d < 15000) { ctx.strokeStyle = "rgba(122,225,171," + (1 - d / 15000) * .35 + ")"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke(); }
      }
      var mx = p.x - mouse.x, my = p.y - mouse.y, md = mx * mx + my * my;
      if (md < 26000) { ctx.strokeStyle = "rgba(59,181,221," + (1 - md / 26000) * .6 + ")"; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
      ctx.fillStyle = "rgba(200,240,255,.85)"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    if (running) requestAnimationFrame(frame);
  }
  var running = !reduce;
  size();
  window.addEventListener("resize", size);
  cv.parentElement.addEventListener("mousemove", function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  cv.parentElement.addEventListener("mouseleave", function () { mouse.x = mouse.y = -999; });
  // Pause animation when the hero is off-screen to save battery.
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
    var vis = es[0].isIntersecting;
    if (vis && !running && !reduce) { running = true; requestAnimationFrame(frame); } else if (!vis) running = false;
  }).observe(cv);
  if (running) requestAnimationFrame(frame); else frame();
})();
