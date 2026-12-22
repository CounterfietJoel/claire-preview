(function () {
  "use strict";

  var cfg = window.SITE_CONFIG || { SHEET_ID: "", TABS: [], SHOW_SAMPLE_BADGES: true };
  // blog.html only needs the blog tab (plus team, for author name cards); the home page loads them all.
  var PAGE = document.body.getAttribute("data-page") || "home";
  var TABS = PAGE === "blog" ? ["blog", "team"] : cfg.TABS;

  // ---------- helpers ----------
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  // Only allow http(s) and relative links from the sheet.
  function safeUrl(u) {
    u = String(u || "").trim();
    if (!u) return "";
    if (/^https?:\/\//i.test(u) || /^[\w./-]+$/.test(u)) return u;
    return "";
  }
  function isSample(r) { return cfg.SHOW_SAMPLE_BADGES && /^(yes|true|1)$/i.test((r.sample || "").trim()); }
  function sampleBadge(r, inline) { return isSample(r) ? '<span class="sample' + (inline ? " inline" : "") + '">Sample</span>' : ""; }
  function $(id) { return document.getElementById(id); }
  function fmtDate(s) {
    var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(s).trim());
    if (!m) return esc(s);
    var months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    return (m[3] ? +m[3] + " " : "") + months[+m[2] - 1] + " " + m[1];
  }
  // Minimal Markdown for blog posts: ## / ### headings, paragraphs, - and 1. lists, > quotes,
  // **bold**, *italic* and [links](url). Text is escaped first, so a post can't inject HTML.
  function inline(t) {
    return esc(t)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, txt, url) {
        var u = safeUrl(url.replace(/&amp;/g, "&"));
        return u ? '<a href="' + esc(u) + '"' + (/^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : "") + ">" + txt + "</a>" : txt;
      });
  }
  function md(src) {
    var out = [], list = null, para = [];
    function flushPara() { if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } }
    function flushList() { if (list) { out.push("<" + list.tag + ">" + list.items.map(function (i) { return "<li>" + inline(i) + "</li>"; }).join("") + "</" + list.tag + ">"); list = null; } }
    String(src || "").replace(/\r\n?/g, "\n").split("\n").forEach(function (line) {
      var l = line.trim(), m;
      if (!l) { flushPara(); flushList(); return; }
      if ((m = /^(#{2,3})\s+(.*)$/.exec(l))) { flushPara(); flushList(); out.push("<h" + m[1].length + ">" + inline(m[2]) + "</h" + m[1].length + ">"); return; }
      if ((m = /^>\s?(.*)$/.exec(l))) { flushPara(); flushList(); out.push("<blockquote>" + inline(m[1]) + "</blockquote>"); return; }
      if ((m = /^([-*]|\d+\.)\s+(.*)$/.exec(l))) {
        flushPara();
        var tag = /\d/.test(m[1]) ? "ol" : "ul";
        if (list && list.tag !== tag) flushList();
        (list = list || { tag: tag, items: [] }).items.push(m[2]);
        return;
      }
      flushList(); para.push(l);
    });
    flushPara(); flushList();
    return out.join("\n");
  }

  function num(v) { var n = parseFloat(String(v).replace(/,/g, "")); return isNaN(n) ? 0 : n; }

  // RFC 4180 CSV parser (handles quotes, commas and newlines inside quotes).
  function parseCSV(text) {
    var rows = [], row = [], f = "", q = false, i, c;
    text = text.replace(/^﻿/, "");
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(f); rows.push(row); row = []; f = "";
      } else f += c;
    }
    if (f !== "" || row.length) { row.push(f); rows.push(row); }
    rows = rows.filter(function (r) { return r.some(function (x) { return x.trim() !== ""; }); });
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, j) { o[h] = (r[j] || "").trim(); });
      return o;
    });
  }

  function sheetUrl(tab) {
    return "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(cfg.SHEET_ID) +
      "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(tab);
  }

  function fetchText(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status + " " + url);
      return r.text();
    });
  }

  // Live sheet first, local CSV as fallback, so the page never renders empty.
  function load(tab) {
    // data/data.js bundles the CSVs so the page also works when opened straight from disk (file://),
    // where browsers block fetch() of local files.
    var local = function () {
      var bundled = window.LOCAL_DATA && window.LOCAL_DATA[tab];
      var p = bundled != null ? Promise.resolve(bundled) : fetchText("data/" + tab + ".csv");
      return p.then(parseCSV).then(function (d) { return { rows: d, live: false }; });
    };
    if (!cfg.SHEET_ID) return local();
    return fetchText(sheetUrl(tab)).then(function (t) {
      if (/^\s*<!doctype html|<html/i.test(t)) throw new Error("Sheet not public");
      return { rows: parseCSV(t), live: true };
    }).catch(function (e) {
      console.warn("Live data unavailable for '" + tab + "', using local copy.", e);
      return local();
    });
  }

  // ---------- renderers ----------
  var R = {};

  R.meta = function (rows) {
    var m = {};
    rows.forEach(function (r) { m[r.key] = r.value; });
    if (m.last_updated) $("last-updated").textContent = fmtDate(m.last_updated).replace(/&amp;/g, "&");
    if (m.policy_name) $("policy-name").textContent = m.policy_name;
    $("policy-version").textContent = m.policy_version || "";
    $("policy-status").textContent = m.policy_status || "";
    // Policy documents are internal only; the page points staff to CAP instead of hosting the files.
    if (m.contact_email && /^[^@\s]+@[^@\s]+$/.test(m.contact_email)) {
      $("contact").innerHTML = ' at <a href="mailto:' + esc(m.contact_email) + '">' + esc(m.contact_email) + "</a>";
    }
  };

  R.stats = function (rows) {
    $("stats").innerHTML = rows.map(function (r) {
      return '<div class="stat">' + sampleBadge(r) +
        '<div class="num" data-to="' + num(r.value) + '" data-suffix="' + esc(r.suffix) + '">0' + esc(r.suffix) + "</div>" +
        '<div class="lbl">' + esc(r.label) + "</div>" +
        (r.note ? '<div class="note">' + esc(r.note) + "</div>" : "") + "</div>";
    }).join("");
    animateCounters();
  };

  R.events = function (rows) {
    rows.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    $("events").innerHTML = rows.length ? rows.map(function (r) {
      var planned = /plan/i.test(r.status);
      var meta = [r.audience, r.level, r.beneficiaries ? r.beneficiaries + " participants" : ""].filter(Boolean).map(esc).join(" · ");
      var link = safeUrl(r.link);
      return '<li class="' + (planned ? "planned" : "completed") + '" data-status="' + (planned ? "planned" : "completed") + '">' +
        '<div class="date">' + fmtDate(r.date) + (planned ? '<span class="tag planned">Planned</span>' : "") + sampleBadge(r, true) + "</div>" +
        '<div class="title">' + (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(r.title) + "</a>" : esc(r.title)) + "</div>" +
        (meta ? '<div class="meta">' + meta + "</div>" : "") +
        (r.outcome ? '<div class="meta">Outcome: ' + esc(r.outcome) + "</div>" : "") + "</li>";
    }).join("") : '<li class="empty-note">Sessions will appear here.</li>';
  };

  R.practice = function (rows) {
    var areas = [], by = {};
    rows.forEach(function (r) {
      if (!by[r.area]) { by[r.area] = { r: r, items: [] }; areas.push(r.area); }
      by[r.area].items.push(r);
    });
    $("practice-areas").innerHTML = areas.map(function (k) {
      var g = by[k];
      return '<article class="pa reveal in"><div class="pa-head"><span class="pa-ico" aria-hidden="true">' + esc(g.r.icon) + "</span><div><h4>" + esc(k) +
        '</h4><span class="pa-who">' + esc(g.r.group) + "</span></div></div>" +
        g.items.map(function (it) {
          var v = num(it.pct);
          return '<div class="pa-row"><div class="pa-lbl"><span>' + esc(it.item) + "</span><b>" + v + '%</b></div><div class="pa-bar"><i style="width:' + v + '%"></i></div></div>';
        }).join("") + "</article>";
    }).join("");
  };

  R.research = function (rows) {
    $("research").innerHTML = rows.map(function (r) {
      var link = safeUrl(r.link);
      return '<article class="card">' + sampleBadge(r) + '<span class="pill">' + esc(r.type) + "</span><h4>" +
        (link ? '<a class="stretched" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(r.title) + "</a>" : esc(r.title)) +
        '</h4><p class="muted small" style="margin:0">' + esc([r.people, r.year].filter(Boolean).join(" · ")) + "</p></article>";
    }).join("");
  };

  // Survey rows either carry one share (`pct`, drawn as a single bar) or an agree/neutral/disagree split.
  R.survey = function (rows) {
    var groups = {}, split = false;
    rows.forEach(function (r) {
      var k = r.survey + "|" + r.group + "|" + r.n + "|" + r.date;
      (groups[k] = groups[k] || { r: r, items: [] }).items.push(r);
    });
    var html = Object.keys(groups).map(function (k) {
      var g = groups[k], r = g.r, n = num(r.n);
      var method = "Respondents: " + esc(r.group) + " · N = " + (n ? n.toLocaleString("en-IN") : "pending") +
        (r.coverage ? " (" + esc(r.coverage) + ")" : "") + " · " + fmtDate(r.date);
      return '<div class="survey-block"><div class="survey-head"><h4>' + esc(r.survey) + sampleBadge(r, true) +
        '</h4><span class="method">' + method + "</span></div>" +
        g.items.map(function (it) {
          var bar;
          if (it.pct != null && it.pct !== "") {
            var v = num(it.pct);
            bar = '<div class="bar single" role="img" aria-label="' + v + '%"><span class="a" data-w="' + v + '">' + v + "%</span></div>";
          } else {
            split = true;
            var a = num(it.agree_pct), ne = num(it.neutral_pct), d = num(it.disagree_pct), tot = a + ne + d;
            bar = tot ? '<div class="bar" role="img" aria-label="' + a + "% agree, " + ne + "% neutral, " + d + '% disagree">' +
                seg("a", a) + seg("n", ne) + seg("d", d) + "</div>"
              : '<div class="bar empty"></div>';
          }
          return '<div class="bar-row"><div class="q">' + esc(it.question) + "</div>" + bar + "</div>";
        }).join("") + "</div>";
    }).join("");
    $("survey").innerHTML = (html || '<p class="empty-note">Survey results will appear here.</p>') +
      (split ? '<div class="legend"><span><i style="background:var(--green)"></i>Agree</span><span><i style="background:#9aa7b0"></i>Neutral</span><span><i style="background:#c0392b"></i>Disagree</span></div>' : "");
    function seg(c, v) { return v > 0 ? '<span class="' + c + '" data-w="' + v + '">' + (v >= 8 ? v + "%" : "") + "</span>" : ""; }
    var box = $("survey");
    var grow = function () { box.querySelectorAll(".bar span[data-w]").forEach(function (s) { s.style.width = s.dataset.w + "%"; }); };
    if (!("IntersectionObserver" in window)) return grow();
    var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); grow(); } }, { threshold: .2 });
    io.observe(box);
  };

  R.highlights = function (rows) {
    var box = $("highlights");
    if (!box) return;
    box.innerHTML = rows.map(function (r) {
      return '<article class="hl reveal in"><div class="hl-top"><span class="hl-ico" aria-hidden="true">' + esc(r.icon) + '</span><span class="hl-stat">' + esc(r.stat) + "</span></div>" +
        "<h3>" + esc(r.title) + "</h3><p>" + esc(r.text) + "</p></article>";
    }).join("");
  };

  // ---------- people (team tab) ----------
  // The team tab is the single list of people. Other sections (blog authors) look names up here,
  // so a photo or profile link added once shows everywhere.
  var TEAM = [];
  function bareName(n) { return String(n || "").replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, "").toLowerCase().replace(/[^a-z]/g, ""); }
  function initialsOf(n) {
    return String(n || "").replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, "").split(/[\s.]+/).filter(Boolean)
      .map(function (w) { return w[0]; }).slice(-2).join("").toUpperCase();
  }
  function nameLink(r) {
    var link = safeUrl(r.profile_url);
    return link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(r.name) + "</a>" : esc(r.name);
  }
  // Name card in the style of the kpriet.ac.in/coe "Core Members" cards: square photo on top, name,
  // role badge, then designation and department under a dashed rule. Initials sit behind the photo
  // and show if there is no photo or it fails to load (e.g. kpriet.ac.in/staff_photos/... offline).
  function nameCard(r) {
    var photo = safeUrl(r.photo), link = safeUrl(r.profile_url), lead = /convener|chair/i.test(r.role);
    return '<article class="nc' + (lead ? " nc-lead" : "") + '"><div class="nc-photo"><span aria-hidden="true">' + esc(initialsOf(r.name)) + "</span>" +
      (photo ? '<img src="' + esc(photo) + '" alt="' + esc(r.name) + '" loading="lazy" decoding="async" onerror="this.remove()">' : "") + "</div>" +
      '<div class="nc-info"><h3>' + nameLink(r) + "</h3>" +
      (r.role ? '<div class="nc-role">' + esc(r.role) + "</div>" : "") +
      '<div class="nc-sub">' + esc(r.designation) + (r.department ? "<br>" + esc(r.department) : "") + "</div>" +
      ((link || r.email) ? '<div class="nc-links">' + (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">View profile →</a>' : "") +
        (r.email ? '<a href="mailto:' + esc(r.email) + '">Email</a>' : "") + "</div>" : "") +
      "</div></article>";
  }
  // Resolve a post's `author` field to team members. Names can be listed with ; or & or "and";
  // a group label such as "Institute AI Champions" or "AI Integration Council" expands to its members.
  function authorsOf(author) {
    var found = [], parts = [];
    String(author || "").split(/\s*(?:;|&|\band\b)\s*/i).filter(Boolean).forEach(function (part) {
      var key = bareName(part), hit = TEAM.filter(function (t) { return bareName(t.name) === key; });
      if (!hit.length && /champion/i.test(part)) hit = TEAM.filter(function (t) { return /champion/i.test(t.role); });
      else if (!hit.length && /council|team/i.test(part)) hit = TEAM.slice();
      parts.push({ text: part, person: hit.length === 1 && bareName(hit[0].name) === key ? hit[0] : null });
      hit.forEach(function (t) { if (found.indexOf(t) < 0) found.push(t); });
    });
    return { people: found, parts: parts };
  }

  R.team = function (rows) {
    rows.sort(function (a, b) { return num(a.order) - num(b.order); });
    TEAM = rows.filter(function (r) { return r.name; });
    var box = $("team-list");
    if (!box) return;
    box.innerHTML = TEAM.map(nameCard).join("");
  };

  var RES_ICON = { policy: "📘", research: "🔬", "models & datasets": "🤗", "datasets & software": "🗂️" };
  R.resources = function (rows) {
    $("resources-list").innerHTML = rows.map(function (r) {
      var link = safeUrl(r.link), ico = RES_ICON[(r.category || "").toLowerCase()] || "✨";
      return '<article class="res"><div class="res-ico" aria-hidden="true">' + ico + '</div><div class="res-cat">' + esc(r.category) + "</div><h4>" +
        (link ? '<a class="stretched" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(r.title) + " ↗</a>" : esc(r.title)) +
        "</h4><p>" + esc(r.description) + "</p></article>";
    }).join("");
  };

  R.roadmap = function (rows) {
    $("roadmap").innerHTML = rows.map(function (r) {
      var s = /done|complete/i.test(r.status) ? "done" : /progress/i.test(r.status) ? "progress" : "planned";
      var label = { done: "Done", progress: "In progress", planned: "Planned" }[s];
      return '<li class="' + s + '"><div class="period">' + esc(r.period) + '<span class="tag ' + s + '">' + label + "</span></div>" + esc(r.milestone) + "</li>";
    }).join("");
  };

  R.blog = function (rows) {
    var posts = rows.filter(function (r) { return /^publish/i.test(r.status) && r.slug && r.title; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    function href(p) { return "blog.html?post=" + encodeURIComponent(p.slug); }
    function card(p) {
      var img = safeUrl(p.image);
      return '<article class="post-card">' + sampleBadge(p) +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<div class="post-noimg" aria-hidden="true"></div>') +
        '<div class="post-body"><div class="post-meta">' + esc(p.category) + " · " + fmtDate(p.date) + "</div>" +
        '<h3><a class="stretched" href="' + href(p) + '">' + esc(p.title) + "</a></h3><p>" + esc(p.summary) + "</p></div></article>";
    }
    var latest = $("blog-latest");
    if (latest) latest.innerHTML = posts.length ? posts.slice(0, 3).map(card).join("") : '<p class="empty-note">Posts will appear here.</p>';

    var page = $("blog-page");
    if (!page) return;
    var slug = new URLSearchParams(location.search).get("post");
    var post = slug && posts.filter(function (p) { return p.slug === slug; })[0];
    if (post) {
      var img = safeUrl(post.image), au = authorsOf(post.author || "Institute AI Champions");
      // Byline: a named author links to their faculty page; a group label is followed by its members' linked names.
      var byline = au.parts.map(function (p) { return p.person ? nameLink(p.person) : esc(p.text); }).join(" &amp; ");
      var named = au.parts.every(function (p) { return p.person; });
      if (!named && au.people.length) byline += ": " + au.people.map(nameLink).join(", ");
      document.title = post.title + " | CLAIRE Blog | KPRIET";
      page.innerHTML = '<article class="post">' +
        '<p class="kicker"><a href="blog.html">CLAIRE Blog</a> · ' + esc(post.category) + "</p>" +
        "<h1>" + esc(post.title) + sampleBadge(post, true) + "</h1>" +
        '<p class="post-meta post-byline">By ' + byline + " · " + fmtDate(post.date) + "</p>" +
        (img ? '<img class="post-hero" src="' + esc(img) + '" alt="">' : "") +
        '<div class="post-content">' + md(post.body) + "</div>" +
        (au.people.length ? '<section class="post-authors" aria-label="About the authors"><h3>About the ' + (au.people.length > 1 ? "authors" : "author") + "</h3>" +
          '<div class="nc-grid">' + au.people.map(nameCard).join("") + "</div></section>" : "") +
        '<p class="post-back"><a href="blog.html">← All posts</a></p></article>';
      return;
    }
    var cats = posts.map(function (p) { return p.category; }).filter(function (c, i, a) { return c && a.indexOf(c) === i; });
    page.innerHTML = (slug ? '<p class="empty-note">That post was not found. Here are all posts.</p>' : "") +
      '<div class="filter blog-filter" role="group" aria-label="Filter posts"><button class="on" data-cat="">All</button>' +
      cats.map(function (c) { return '<button data-cat="' + esc(c) + '">' + esc(c) + "</button>"; }).join("") + "</div>" +
      '<div class="post-grid">' + (posts.length ? posts.map(function (p) { return card(p).replace("<article", '<article data-cat="' + esc(p.category) + '"'); }).join("") : '<p class="empty-note">Posts will appear here.</p>') + "</div>";
    // Everyone who has written a published post, as name cards linking to their faculty pages.
    var writers = [];
    posts.forEach(function (p) { authorsOf(p.author || "Institute AI Champions").people.forEach(function (t) { if (writers.indexOf(t) < 0) writers.push(t); }); });
    if (writers.length) page.innerHTML += '<section class="blog-writers" aria-label="Who writes the CLAIRE Blog"><h3>Who writes the CLAIRE Blog</h3>' +
      '<div class="nc-grid">' + writers.map(nameCard).join("") + "</div></section>";
    page.querySelectorAll(".blog-filter button").forEach(function (b) {
      b.addEventListener("click", function () {
        page.querySelectorAll(".blog-filter button").forEach(function (x) { x.classList.toggle("on", x === b); });
        page.querySelectorAll(".post-card").forEach(function (c) { c.style.display = !b.dataset.cat || c.dataset.cat === b.dataset.cat ? "" : "none"; });
      });
    });
  };

  // ---------- behaviour ----------
  function animateCounters() {
    var els = document.querySelectorAll(".stat .num");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    els.forEach(function (el) {
      var to = +el.dataset.to, suf = el.dataset.suffix || "";
      var done = function () { el.textContent = to.toLocaleString("en-IN") + suf; };
      if (reduce || !to || !("IntersectionObserver" in window)) { done(); return; }
      var io = new IntersectionObserver(function (es) {
        if (!es[0].isIntersecting) return;
        io.disconnect();
        var t0 = null;
        (function step(t) {
          if (!t0) t0 = t;
          var p = Math.min((t - t0) / 1200, 1);
          el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))).toLocaleString("en-IN") + suf;
          if (p < 1) requestAnimationFrame(step);
        })(performance.now());
      }, { threshold: .4 });
      io.observe(el);
    });
  }

  document.querySelectorAll("#practice .filter button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("#practice .filter button").forEach(function (x) { x.classList.toggle("on", x === b); });
      var f = b.dataset.filter;
      document.querySelectorAll("#events li[data-status]").forEach(function (li) {
        li.style.display = f === "all" || li.dataset.status === f ? "" : "none";
      });
    });
  });

  // ---------- go ----------
  var anyLive = false, blogRows = null;
  function render(tab, rows) { try { if (R[tab]) R[tab](rows); } catch (e) { console.error("Render failed for " + tab, e); } }
  Promise.all(TABS.map(function (tab) {
    return load(tab).then(function (res) {
      if (res.live) anyLive = true;
      // The blog needs the team list for author name cards, so it renders once every tab is in.
      if (tab === "blog") blogRows = res.rows; else render(tab, res.rows);
    }).catch(function (e) { console.error("No data for " + tab, e); });
  })).then(function () {
    if (blogRows) render("blog", blogRows);
    if ($("data-source")) $("data-source").textContent = anyLive ? "Live data from the AI Integration Council tracker" : "Data snapshot";
    document.dispatchEvent(new Event("data:rendered"));
  });
})();
