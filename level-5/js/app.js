/* Baraem Al-Aqeeda – interactive reader. Plain JS, no framework.
   Content comes from window.BOOK (data/book-data.js). */
(function () {
  "use strict";
  var BOOK = window.BOOK;
  var CH = BOOK.chapters;
  var KEY = BOOK.storageKey || "baraem-l1-v1";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- storage (this device only) ---------- */
  var S = load();
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  S.ans = S.ans || {}; S.txt = S.txt || {}; S.done = S.done || {};

  /* ---------- helpers ---------- */
  var AR = "٠١٢٣٤٥٦٧٨٩";
  function arNum(n) { return String(n); } // the printed booklet uses 1 2 3 digits
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // a line break in the data (⏎ in content/) = a new speaker: start a new line
  function lines(s) { return esc(s).replace(/\s*\n\s*/g, '<span class="turn"></span>'); }
  function seeded(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  function shuffle(arr, seed) { var r = seeded(seed), a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var LEAD_PUNCT = /^[،؛؟.,:;!?)\]»"”'’\-–]+/;
  var WJ = "⁠"; // word joiner: no line break here

  /* runs → HTML. Punctuation that follows a verse or hadith is glued to it,
     so a line never starts with punctuation alone. */
  function runs(rs) {
    var out = [];
    for (var i = 0; i < rs.length; i++) {
      var r = rs[i], glue = "";
      var nx = rs[i + 1];
      if ((r.t === "q" || r.t === "h") && nx && (nx.t === "x" || nx.t === "b")) {
        var m = nx.x.match(LEAD_PUNCT);
        if (m) { glue = WJ + '<span class="pc">' + esc(m[0]) + "</span>"; nx = rs[i + 1] = { t: nx.t, x: nx.x.slice(m[0].length) }; }
      }
      if (r.t === "x") out.push(lines(r.x));
      else if (r.t === "b") out.push("<strong>" + lines(r.x) + "</strong>");
      else if (r.t === "h") out.push('<span class="hadith">' + lines(r.x) + glue + "</span>");
      else if (r.t === "q") {
        out.push('<span class="quran">﴿' + esc(r.q) + WJ + "﴾" +
          ' <span class="ref">[' + esc(r.ref) + "]</span>" + glue + "</span>" +
          (r.au && BOOK.audio && !PREVIEW ? WJ + ' <button class="listen" aria-pressed="false" data-au="' + r.au.join(",") + '" title="استمع"><span class="ic" aria-hidden="true">🔊</span><span class="sr">استمع للآية ' + esc(r.ref) + "</span></button>" : ""));
      }
    }
    return out.join("");
  }

  /* ---------- block renderers ---------- */
  var exCounter = 0;
  function block(b, id, ctx) {
    var h = "", cls = "blk step", extra = "";
    switch (b.t) {
      case "h1": return wrap('<h2 class="h1">' + esc(b.x) + "</h2>", cls);
      case "sh": return wrap('<h2 class="sh">' + esc(b.x) + "</h2>", cls);
      case "h2": return wrap('<h3 class="h2">' + esc(b.x) + "</h3>", cls);
      case "st": return wrap('<p class="st"><span>' + esc(b.x) + "</span></p>", cls);
      case "ex": case "tfh":
        if (ctx.first) return "";
        return wrap('<h2 class="ex-h"><span>' + esc(b.x) + "</span></h2>", cls + " ex-h");
      case "p": h = "<p>" + runs(b.r) + "</p>"; break;
      case "a": h = '<p class="answer">' + runs(b.r) + "</p>"; break;
      case "q": return wrap('<h3 class="q"><span class="badge" aria-hidden="true">؟</span><span>' + runs(b.r) + "</span></h3>", cls + " isq");
      case "qn": return wrap('<h3 class="q"><span class="badge">' + esc(arQ(b.num)) + "</span><span>" + runs(b.r) + "</span></h3>", cls + " isq");
      case "qa":
        return wrap('<div class="qa"><h3 class="q"><span class="badge">' + esc(arQ(b.num)) + "</span><span>" + runs(b.q) +
          '</span></h3><div class="ans hideable"><span class="badge g">' + esc(arQ(b.num).replace("س", "ج")) + "</span><div>" + runs(b.ans) + "</div></div></div>", cls);
      case "bl":
        h = '<div class="bl"><div class="row">' + runs(b.r) + "</div>" +
          (b.more || []).map(function (m) { return '<div class="row">' + runs(m) + "</div>"; }).join("") + "</div>";
        break;
      case "n": ctx.n = (ctx.n || 0) + 1;
        h = '<div class="n"><span class="num" aria-hidden="true">' + arNum(ctx.n) + "</span><div>" + runs(b.r) + "</div></div>"; break;
      case "hl": h = '<p class="hl">' + runs(b.r) + "</p>"; break;
      case "ay": h = '<div class="ay">' + runs(b.r).replace(/^([^<]+)/, '<span class="intro">$1</span>') + "</div>"; break;
      case "hd": h = '<blockquote class="hd">' + (b.intro ? '<span class="intro">' + lines(b.intro) + "</span>" : "") + '<span class="hadith">' + lines(b.x) + "</span></blockquote>"; break;
      case "story": h = '<div class="story">' + (b.title === "-" ? "" : '<span class="tag">' + esc(b.title) + "</span>") + "<p>" + runs(b.r) + "</p></div>"; break;
      case "rs":
        return wrap('<details class="rs"><summary>سؤال بحثي: ' + runs(b.r) + '</summary><label class="small" for="t-' + id + '">إجابتي:</label><textarea id="t-' + id + '" data-txt="' + id + '">' + esc(S.txt[id] || "") + "</textarea></details>", cls);
      case "hw":
        return wrap('<details class="rs"><summary>واجب بحثي: ' + runs(b.r) + '</summary><label class="small" for="t-' + id + '">ملاحظاتي:</label><textarea id="t-' + id + '" data-txt="' + id + '">' + esc(S.txt[id] || "") + "</textarea></details>", cls);
      case "tk":
        return wrap('<details class="rs"><summary>' + (b.label === "-" ? "" : esc(b.label) + " ") + runs(b.r) + '</summary><label class="small" for="t-' + id + '">إجابتي:</label><textarea id="t-' + id + '" data-txt="' + id + '">' + esc(S.txt[id] || "") + "</textarea></details>", cls);
      case "tb":
        return wrap('<table class="grid">' + (b.head[0] === "-" ? "" : "<thead><tr>" + b.head.map(function (x) { return '<th scope="col">' + esc(x) + "</th>"; }).join("") + "</tr></thead>") + "<tbody>" +
          b.rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + c.map(function (x) { return "<div>" + runs(x) + "</div>"; }).join("") + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>", cls);
      case "act":
        return wrap('<div class="act">' + runs(b.r) + '<label class="small" for="t-' + id + '"> (اكتب أو صِف رسمتك هنا)</label><textarea id="t-' + id + '" data-txt="' + id + '">' + esc(S.txt[id] || "") + "</textarea></div>", cls);
      case "dots": return "";
      case "row": ctx.row = (ctx.row || 0) + 1;
        h = '<div class="rowi"><span class="num">' + arNum(ctx.row) + "</span><b>" + esc(b.k) + "</b><span>" + esc(b.v) + "</span></div>"; break;
      case "pills": h = '<div class="pills">' + b.items.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</div>"; break;
      case "diag":
        h = '<div class="maratib" role="img" aria-label="مراتب الدين: الإسلام، ثم الإيمان، ثم الإحسان">الإسلام<div>الإيمان<div>الإحسان</div></div></div>'; break;
      case "vid": h = video(b); break;
      case "img": h = '<figure class="fig"><img src="img/' + esc(b.src) + '" alt="' + esc(b.alt) + '" loading="lazy"></figure>'; break;
      case "tf": case "mc": case "fill": case "open":
        exCounter++; return exercise(b, id, exCounter);
      default: h = "";
    }
    if (ctx.afterQ && /^(a|p|n|bl|hd|ay)$/.test(b.t)) extra = " hideable";
    return wrap(h, cls + extra);
  }
  function arQ(num) { return num.replace(/\d+/, function (d) { return arNum(d); }) + ":"; }
  function wrap(inner, cls) { return '<div class="' + cls + '">' + inner + "</div>"; }

  var PREVIEW = !!window.BOOK_PREVIEW;
  function video(b) {
    var vid = BOOK.videos[b.key];
    if (!vid) return '<div class="video soon"><div class="vbtn"><span class="thumb" aria-hidden="true"><span class="play">▶</span></span>' +
      "<span><b>فيديو: " + esc(b.title) + "</b><small>سيُضاف الفيديو قريبًا</small></span></div></div>";
    if (PREVIEW) return '<div class="video"><a class="vbtn" href="https://www.youtube.com/watch?v=' + vid + '" target="_blank" rel="noopener">' +
      '<span class="thumb" aria-hidden="true"><span class="play">▶</span></span><span><b>فيديو: ' + esc(b.title) + '</b><small>يفتح في يوتيوب</small></span></a></div>';
    return '<div class="video" data-vid="' + vid + '"><button class="vbtn" aria-label="تشغيل فيديو: ' + esc(b.title) + '">' +
      '<span class="thumb" aria-hidden="true"><span class="play">▶</span></span>' +
      "<span><b>فيديو: " + esc(b.title) + "</b><small>اضغط للتشغيل داخل الكتاب (يحتاج اتصالاً بالإنترنت)</small></span></button></div>";
  }
  function playVideo(box) {
    var id = box.getAttribute("data-vid");
    if (!navigator.onLine) {
      if (!$(".offline-note", box)) box.insertAdjacentHTML("beforeend", '<p class="offline-note">لا يوجد اتصال بالإنترنت الآن. شغّل الفيديو عند الاتصال.</p>');
      return;
    }
    box.innerHTML = '<div class="vframe"><iframe title="فيديو تعليمي" src="https://www.youtube-nocookie.com/embed/' + id +
      '?rel=0&modestbranding=1&autoplay=1&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
  }

  /* ---------- verse audio (streams one ayah at a time) ---------- */
  var player = null, playBtn = null;
  function stopAudio() {
    if (player) { player.pause(); player = null; }
    if (playBtn) { playBtn.classList.remove("playing"); playBtn.firstChild.textContent = "🔊"; playBtn.setAttribute("aria-pressed", "false"); playBtn = null; }
  }
  function listen(btn) {
    if (btn === playBtn) { stopAudio(); return; }
    stopAudio();
    if (!navigator.onLine) { btn.title = "التلاوة تحتاج اتصالاً بالإنترنت"; btn.classList.add("off"); return; }
    var list = btn.getAttribute("data-au").split(","), k = 0;
    playBtn = btn; btn.classList.add("playing"); btn.firstChild.textContent = "⏸"; btn.setAttribute("aria-pressed", "true");
    function next() {
      if (k >= list.length) { stopAudio(); return; }
      player = new Audio(BOOK.audio.url.replace("{n}", list[k++]));
      player.onended = next;
      player.onerror = function () { var b = playBtn; stopAudio(); if (b) { b.title = "تعذّر تشغيل التلاوة الآن"; b.classList.add("off"); } };
      player.play().catch(function () {});
    }
    next();
  }

  /* ---------- exercises ---------- */
  function exercise(b, id, n) {
    var st = S.ans[id], stem = runs(b.r), opts = "", fb = "";
    if (b.t === "fill") stem = stem.replace("____", '<span class="blank" data-blank>' + (st && st.ok ? esc(b.ans) : "&nbsp;") + "</span>");
    if (b.t === "tf") {
      opts = ['<button class="opt tfbtn" data-v="t" aria-label="صح">√</button>', '<button class="opt tfbtn" data-v="f" aria-label="خطأ">×</button>'].join("");
    } else if (b.t === "mc" || b.t === "fill") {
      var o = b.t === "fill" ? shuffle(b.o, id) : b.o;
      opts = o.map(function (x) { return '<button class="opt" data-v="' + esc(x) + '">' + esc(x) + "</button>"; }).join("");
    } else {
      opts = '<label class="small" for="t-' + id + '">إجابتي:</label><textarea id="t-' + id + '" data-txt="' + id + '">' + esc(S.txt[id] || "") + "</textarea>";
    }
    var auto = b.t !== "open";
    return '<div class="blk step exq" data-ex="' + id + '"><div class="ex" role="group" aria-labelledby="s-' + id + '">' +
      '<div class="stem" id="s-' + id + '"><span class="num">' + arNum(n) + "</span><div>" + stem + "</div></div>" +
      (auto ? '<div class="opts">' + opts + "</div>" : opts) +
      '<div class="fb" aria-live="polite"></div></div></div>';
  }
  function exData(id) { var p = id.split("|"); return CH[+p[0]].blocks[+p[1]]; }
  function answer(btn) {
    var box = btn.closest("[data-ex]"), id = box.getAttribute("data-ex"), b = exData(id), v = btn.getAttribute("data-v");
    var prev = S.ans[id];
    if (b.t === "tf" && b.ans === "?") {
      S.ans[id] = { v: v, ok: null }; save(); paintEx(box, b, S.ans[id]); return;
    }
    var ok = v === b.ans;
    S.ans[id] = { v: v, ok: ok, first: prev ? prev.first : ok };
    save(); paintEx(box, b, S.ans[id]); updateScore();
  }
  function paintEx(box, b, st) {
    var fb = $(".fb", box);
    $$(".opt", box).forEach(function (o) {
      var on = st && o.getAttribute("data-v") === st.v;
      o.setAttribute("aria-pressed", on ? "true" : "false");
      o.classList.toggle("right", !!(on && st.ok));
      o.classList.toggle("wrong", !!(on && st.ok === false));
    });
    var bl = $("[data-blank]", box);
    if (bl) bl.innerHTML = st && st.ok ? esc(b.ans) : "&nbsp;";
    if (!st) { fb.textContent = ""; fb.className = "fb"; return; }
    if (st.ok === null) { fb.textContent = "سؤال للنقاش: ناقش الإجابة مع معلّمك 💬"; fb.className = "fb talk"; }
    else if (st.ok) { fb.textContent = ["أحسنت! ⭐", "إجابة صحيحة، بارك الله فيك! 🌟", "ممتاز! ✔"][Math.floor(Math.random() * 3)]; fb.className = "fb ok"; }
    else { fb.textContent = "حاول مرة أخرى 🙂"; fb.className = "fb no"; }
  }
  function revealEx(box) {
    var b = exData(box.getAttribute("data-ex"));
    if (b.t === "tf" && b.ans === "?") { $(".fb", box).textContent = "سؤال للنقاش مع المعلّم"; return; }
    if (b.t === "open") return;
    $$(".opt", box).forEach(function (o) { o.classList.toggle("reveal", o.getAttribute("data-v") === b.ans); });
  }

  /* ---------- scoring & stars ---------- */
  function chapterScore(ci) {
    var tot = 0, good = 0;
    CH[ci].blocks.forEach(function (b, bi) {
      if ((b.t === "tf" && b.ans !== "?") || b.t === "mc" || b.t === "fill") {
        tot++; var st = S.ans[ci + "|" + bi]; if (st && st.first) good++;
      }
    });
    return { tot: tot, good: good };
  }
  function answeredAll(ci) {
    return CH[ci].blocks.every(function (b, bi) {
      if (!((b.t === "tf" && b.ans !== "?") || b.t === "mc" || b.t === "fill")) return true;
      var st = S.ans[ci + "|" + bi]; return st && st.ok;
    });
  }
  function stars(ci) {
    var sc = chapterScore(ci);
    if (sc.tot) {
      if (!answeredAll(ci)) return 0;
      var p = sc.good / sc.tot; return p >= 0.9 ? 3 : p >= 0.7 ? 2 : 1;
    }
    return S.done[CH[ci].id] ? 1 : 0;
  }
  function totalStars() { var t = 0; for (var i = 0; i < CH.length; i++) t += stars(i); return t; }
  function starStr(n, max) { var s = ""; for (var i = 0; i < max; i++) s += i < n ? "★" : "☆"; return s; }
  function updateScore() {
    $("#starsTotal").textContent = "⭐ " + arNum(totalStars());
    var box = $("#scorebox"); if (!box || cur < 0) return;
    var sc = chapterScore(cur);
    if (sc.tot) {
      var st = stars(cur);
      box.innerHTML = "<span>أجبت إجابة صحيحة من أول محاولة عن " + arNum(sc.good) + " من " + arNum(sc.tot) + "</span>" +
        '<span class="stars" aria-label="' + st + ' نجوم">' + starStr(st, 3) + "</span>";
    } else {
      var d = S.done[CH[cur].id];
      box.innerHTML = d ? '<span>أنهيت هذا الدرس، بارك الله فيك!</span><span class="stars">★</span>'
        : '<span>هل قرأت الدرس كاملاً؟</span><button class="navbtn primary" id="btnDone">أنهيت الدرس ⭐</button>';
    }
    buildToc();
  }

  /* ---------- screens ---------- */
  var cur = -1;
  function renderCover() {
    cur = -1; exCounter = 0;
    var last = S.last != null ? S.last : null;
    $("#main").innerHTML = '<section class="page"><div class="cover"><img src="img/cover.jpg" alt="غلاف كتاب ' + esc(BOOK.title) + " – " + esc(BOOK.level) + '"><div>' +
      "<h1>" + esc(BOOK.title) + "</h1><p><strong>" + esc(BOOK.level) + "</strong> · أكاديمية زادي</p>" +
      "<p>كتاب تفاعلي: اقرأ الدروس، شاهد الفيديو، وأجب عن التدريبات لتجمع النجوم.</p>" +
      '<div class="actions"><button class="navbtn primary" id="btnStart">ابدأ الرحلة</button>' +
      (last != null && last > 0 ? '<button class="navbtn" id="btnResume">أكمل من حيث توقفت: ' + esc(CH[last].title) + "</button>" : "") +
      '<button class="navbtn" id="btnTocCover">الفهرس</button></div></div></div></section>';
    $("#btnStart").onclick = function () { go(0); };
    if ($("#btnResume")) $("#btnResume").onclick = function () { go(last); };
    $("#btnTocCover").onclick = toggleToc;
    pager(); progress(); buildToc();
  }

  function render(ci) {
    stopAudio();
    cur = ci; exCounter = 0;
    var c = CH[ci], ctx = {}, html = [];
    c.blocks.forEach(function (b, bi) {
      ctx.first = bi === 0;
      if (/^(h1|h2|sh|ex|tfh|q|qn|qa|st|story|vid)$/.test(b.t)) { ctx.afterQ = false; }
      if (/^(h1|h2|sh|ex)$/.test(b.t)) { ctx.n = 0; ctx.row = ctx.row && b.t !== "h1" && b.t !== "sh" ? ctx.row : 0; }
      if (b.t === "q" || b.t === "qn") { ctx.n = 0; }
      var bh = block(b, ci + "|" + bi, ctx);
      if (b.stk && bh) bh = '<div class="has-stk"><img class="stk" src="img/stickers/' + b.stk + '.png" alt="" aria-hidden="true">' + bh + "</div>";
      html.push(bh);
      if (b.t === "q" || b.t === "qn") ctx.afterQ = true;
    });
    var hasEx = c.blocks.some(function (b) { return /^(tf|mc|fill|open)$/.test(b.t); });
    $("#main").innerHTML = '<article class="page" aria-labelledby="chT"><div class="blk ws-head"><span>الاسم: ....................</span><span>' + esc(c.title) + "</span><span>التاريخ: ..........</span></div>" +
      '<h1 class="chtitle' + (/^(h1|sh)$/.test(c.blocks[0].t) ? " sr" : "") + '" id="chT">' + esc(c.title) + "</h1>" + html.join("") +
      '<div class="scorebox" id="scorebox"></div>' +
      '<p class="pnum">' + (c.page ? "من صفحة " + arNum(c.page) + " في الكتاب المطبوع" : "") +
      (/class="listen"/.test(html.join("")) ? (c.page ? "<br>" : "") + "التلاوة: " + esc(BOOK.audio.reciter) + " · الصوت من " + esc(BOOK.audio.credit) : "") + "</p></article>";
    $$("[data-ex]").forEach(function (box) { var st = S.ans[box.getAttribute("data-ex")]; if (st) paintEx(box, exData(box.getAttribute("data-ex")), st); });
    $("#btnWorksheet").disabled = !hasEx;
    S.last = ci; save();
    updateScore(); pager(); progress();
    teacherSetup();
    $("#main").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function go(ci) {
    if (ci < -1 || ci >= CH.length) return;
    location.hash = ci < 0 ? "#cover" : "#" + CH[ci].id;
  }
  function route() {
    var id = location.hash.replace(/^#\/?/, "");
    var ci = -1;
    for (var i = 0; i < CH.length; i++) if (CH[i].id === id) ci = i;
    closeDrawers();
    if (ci < 0) renderCover(); else render(ci);
  }
  function pager() {
    $("#btnPrev").disabled = cur < 0;
    $("#btnNext").disabled = cur >= CH.length - 1;
    $("#where").textContent = cur < 0 ? "الغلاف" : "الدرس " + arNum(cur + 1) + " من " + arNum(CH.length);
  }
  function progress() {
    var p = cur < 0 ? 0 : Math.round(((cur + 1) / CH.length) * 100);
    $("#progressFill").style.width = p + "%";
    $(".progress").setAttribute("aria-valuenow", p);
  }

  /* ---------- table of contents ---------- */
  function buildToc() {
    $("#tocList").innerHTML = CH.map(function (c, i) {
      var st = stars(i), isEx = chapterScore(i).tot > 0;
      return '<li><a href="#' + c.id + '"' + (i === cur ? ' aria-current="page"' : "") + "><span>" + arNum(i + 1) + ". " + esc(c.title) +
        '</span><span class="st" aria-label="' + st + ' نجوم">' + (st ? starStr(st, isEx ? 3 : 1) : "") + "</span></a></li>";
    }).join("");
  }
  function toggleToc() { toggle("#toc", "#btnToc"); }
  function toggle(sel, btnSel) {
    var d = $(sel), open = d.hidden;
    closeDrawers();
    d.hidden = !open; $(btnSel).setAttribute("aria-expanded", open ? "true" : "false");
    if (open) { var f = $("a,button", d); if (f) f.focus(); }
  }
  function closeDrawers() {
    ["#toc", "#menu"].forEach(function (s) { $(s).hidden = true; });
    $("#btnToc").setAttribute("aria-expanded", "false"); $("#btnMenu").setAttribute("aria-expanded", "false");
  }

  /* ---------- teacher mode ---------- */
  var T = { on: false, i: 0 };
  function steps() { return $$("#main .step"); }
  function teacherSetup() {
    document.body.classList.toggle("teacher", T.on);
    $("#teacherBar").hidden = !T.on || cur < 0;
    $("#btnTeacher").setAttribute("aria-pressed", T.on ? "true" : "false");
    $$("#main .hideable").forEach(function (el) { el.classList.toggle("covered", T.on); if (T.on) { el.setAttribute("tabindex", "0"); el.setAttribute("role", "button"); el.setAttribute("aria-label", "إظهار الإجابة"); } else { el.removeAttribute("tabindex"); el.removeAttribute("role"); el.removeAttribute("aria-label"); } });
    T.i = 0; paintSteps();
  }
  function paintSteps() {
    var st = steps();
    st.forEach(function (el, k) { el.classList.toggle("later", T.on && k > T.i); el.classList.toggle("now", T.on && k === T.i); });
    if (T.on && st.length) {
      $("#tCount").textContent = arNum(Math.min(T.i + 1, st.length)) + " / " + arNum(st.length);
      var el = st[Math.min(T.i, st.length - 1)];
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }
  function tNext() {
    var st = steps();
    if (T.i < st.length - 1) { T.i++; paintSteps(); } else if (cur < CH.length - 1) go(cur + 1);
  }
  function tPrev() { if (T.i > 0) { T.i--; paintSteps(); } }
  function uncover(el) { el.classList.remove("covered"); el.removeAttribute("role"); el.removeAttribute("aria-label"); }
  function revealNext() {
    var visible = $$("#main .step:not(.later)");
    for (var k = 0; k < visible.length; k++) {
      var c = visible[k].classList.contains("covered") ? visible[k] : $(".covered", visible[k]);
      if (c) { uncover(c); return; }
    }
    $$("#main .step:not(.later) [data-ex]").concat($$("#main .step:not(.later)[data-ex]")).forEach(revealEx);
  }
  function showAll() { var st = steps(); T.i = st.length - 1; paintSteps(); }

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target;
    var opt = t.closest(".opt"); if (opt) { answer(opt); return; }
    var au = t.closest(".listen"); if (au) { e.preventDefault(); listen(au); return; }
    var v = t.closest(".vbtn"); if (v && !PREVIEW) { playVideo(v.parentNode); return; }
    var cov = t.closest(".covered"); if (cov) { uncover(cov); return; }
    if (t.closest("#btnDone")) { S.done[CH[cur].id] = true; save(); updateScore(); return; }
    if (!t.closest(".drawer") && !t.closest("#btnToc") && !t.closest("#btnMenu") && !t.closest("#btnTocCover")) closeDrawers();
  });
  document.addEventListener("keydown", function (e) {
    var c = e.target.closest && e.target.closest(".covered");
    if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); uncover(c); }
  });
  document.addEventListener("input", function (e) {
    var id = e.target.getAttribute && e.target.getAttribute("data-txt");
    if (id) { S.txt[id] = e.target.value; save(); }
  });
  $("#btnPrev").onclick = function () { go(cur - 1); };
  $("#btnNext").onclick = function () { go(cur + 1); };
  $("#btnToc").onclick = toggleToc;
  $("#btnMenu").onclick = function () { toggle("#menu", "#btnMenu"); };
  $("#btnTeacher").onclick = function () { T.on = !T.on; teacherSetup(); };
  $("#tNext").onclick = tNext; $("#tPrev").onclick = tPrev; $("#tAll").onclick = showAll;
  $("#btnText").onclick = function () {
    S.size = ((S.size || 0) + 1) % 3; save(); applySize();
  };
  function applySize() {
    document.body.classList.toggle("big", S.size === 1);
    document.body.classList.toggle("bigger", S.size === 2);
    $("#btnText .sr").textContent = ["تكبير الخط", "تكبير الخط أكثر", "إعادة الخط للحجم العادي"][S.size || 0];
  }
  $("#resetYes").onclick = function () { S = { ans: {}, txt: {}, done: {}, size: S.size }; save(); route(); };
  $("#btnHelp").onclick = function () { closeDrawers(); $("#helpDlg").showModal(); };
  $("#btnWorksheet").onclick = function () {
    closeDrawers();
    var was = T.on; if (was) { T.on = false; teacherSetup(); }
    document.body.classList.add("worksheet");
    setTimeout(function () { window.print(); document.body.classList.remove("worksheet"); if (was) { T.on = true; teacherSetup(); } }, 50);
  };
  $("#btnReset").onclick = function () {
    closeDrawers();
    $("#resetDlg").showModal();
  };

  window.addEventListener("keydown", function (e) {
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "textarea" || tag === "input" || e.metaKey || e.ctrlKey || e.altKey) return;
    if ($("#helpDlg").open) return;
    var k = e.key;
    if (k === "t" || k === "T" || k === "ت") { T.on = !T.on; teacherSetup(); return; }
    if (k === "PageDown") { e.preventDefault(); go(cur + 1); return; }
    if (k === "PageUp") { e.preventDefault(); go(cur - 1); return; }
    if (T.on && cur >= 0) {
      if (k === " " || k === "ArrowLeft") { e.preventDefault(); tNext(); }
      else if (k === "ArrowRight") { e.preventDefault(); tPrev(); }
      else if (k === "r" || k === "R" || k === "ق") { revealNext(); }
      else if (k === "a" || k === "A" || k === "ش") { showAll(); }
    } else {
      if (k === "ArrowLeft") go(cur + 1);       // RTL book: left = next page
      else if (k === "ArrowRight") go(cur - 1);
    }
    if (k === "Escape") closeDrawers();
  });

  /* swipe: finger moves right → next page (RTL book) */
  var sx = null, sy = null;
  document.addEventListener("touchstart", function (e) {
    if (e.target.closest("textarea,iframe,.drawer")) { sx = null; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (sx == null) return;
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 80 && Math.abs(dy) < 50) { if (T.on) { dx > 0 ? tNext() : tPrev(); } else go(cur + (dx > 0 ? 1 : -1)); }
  }, { passive: true });

  if (!BOOK.printPdf) { var pl = $('a[href^="print/"]'); if (pl) pl.parentNode.hidden = true; }
  else { var pa = $('a[href^="print/"]'); if (pa) pa.href = BOOK.printPdf; }
  if (PREVIEW) { $$(".print-only-host").forEach(function (el) { el.hidden = true; }); }
  window.addEventListener("hashchange", route);
  applySize();
  route();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }
})();
