/* Acceler Atlas: single-page router, search, first-visit tour. No external libraries. */
(function () {
  'use strict';
  var D = document, W = window;
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function safe(fn) { return function () { try { return fn.apply(this, arguments); } catch (e) { if (W.console) console.warn('atlas:', e); } }; }

  D.documentElement.classList.remove('no-js');

  var PANES = ['home', 'pre', 'post', 'hub'];
  var LABEL = { home: 'Start Here', pre: 'Pre-Sales', post: 'Post-Sales', hub: 'Knowledge Hub' };
  var LEGACY = {
    overview: ['pre', 'overview'], architecture: ['pre', 'architecture'], samples: ['pre', 'samples'], setup: ['pre', 'setup'],
    contribute: ['pre', 'contribute'], 'build-kg': ['hub', 'build'], 'build-team': ['pre', 'build-team'], faq: ['pre', 'faq'],
    resources: ['pre', 'resources'], 'whats-next': ['pre', 'whats-next']
  };
  var reduce = D.documentElement.classList.contains('rm');

  /* ---------- storage with fallbacks (blocked storage, private mode) ---------- */
  var mem = {};
  var store = (function () {
    try { var s = W.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; }
    catch (e) { try { var s2 = W.sessionStorage; s2.setItem('__t', '1'); s2.removeItem('__t'); return s2; } catch (e2) { return null; } }
  })();
  function sget(k) { try { return store ? store.getItem(k) : mem[k]; } catch (e) { return mem[k]; } }
  function sset(k, v) { mem[k] = v; try { if (store) store.setItem(k, v); } catch (e) { /* ignore */ } }

  /* ---------- layout measurement ---------- */
  var topbar = $('.topbar');
  function tbH() { return topbar ? topbar.offsetHeight : 64; }
  function measure() { D.documentElement.style.setProperty('--tb', tbH() + 'px'); }

  /* ---------- router ---------- */
  function parse() {
    var h = (W.location.hash || '').replace(/^#\/?/, '');
    if (!h) return { p: 'home', s: null };
    var parts = h.split('/');
    if (PANES.indexOf(parts[0]) > -1) return { p: parts[0], s: parts[1] || null };
    if (LEGACY[h]) return { p: LEGACY[h][0], s: LEGACY[h][1] };
    return { p: 'home', s: null };
  }
  function secId(r) { return r.s ? r.p + '-' + r.s : null; }
  function firstSec(p) { var a = $('.side[data-pane="' + p + '"] a'); return a ? a.getAttribute('data-sec') : null; }

  function setActive(p, s) {
    $$('.side').forEach(function (side) {
      var on = side.getAttribute('data-pane') === p;
      $$('a', side).forEach(function (a) { a.classList.toggle('active', on && a.getAttribute('data-sec') === s); });
    });
  }
  function syncJump(r) {
    $$('.mjump').forEach(function (sel) {
      if (sel.getAttribute('data-pane') === r.p) sel.value = r.s || firstSec(r.p) || '';
    });
  }

  var current = { p: 'home', s: null };
  function show(noScroll) {
    var r = parse(); current = r; hydrate(r.p);
    $$('.pane').forEach(function (el) { el.classList.toggle('on', el.getAttribute('data-pane') === r.p); });
    if (r.p !== 'home') { var openPane = $('.pane.on'); if (openPane) $$('.reveal', openPane).forEach(function (el) { el.classList.add('in'); }); } /* docs panes show instantly, no empty flash */
    $$('[data-tab]').forEach(function (a) {
      var on = a.getAttribute('data-tab') === r.p;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    D.title = r.p === 'home' ? 'Acceler Atlas: Documentation Hub' : LABEL[r.p] + ' | Acceler Atlas';
    measure();
    if (!noScroll) {
      var id = r.p === 'home' ? (r.s ? 'home-' + r.s : null) : secId(r);
      var t = id ? D.getElementById(id) : null;
      var y = 0;
      if (t) y = t.getBoundingClientRect().top + W.pageYOffset - (tbH() + (r.p === 'home' ? 16 : 64));
      try { W.scrollTo({ top: Math.max(0, y), left: 0, behavior: 'instant' }); } catch (err) { W.scrollTo(0, Math.max(0, y)); }
    }
    setActive(r.p, r.s || firstSec(r.p));
    syncJump(r);
    var wel = $('#nuxWelcome'); if (wel && r.p !== 'home') wel.hidden = true;
  }
  W.addEventListener('hashchange', safe(function () {
    var r = parse();
    if (tour.on) { if (r.p === current.p && r.s === current.s) return; endTour(); }
    show(false);
  }));
  W.addEventListener('resize', safe(measure));
  D.addEventListener('click', safe(function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (href === W.location.hash || (href === '#home' && !W.location.hash)) { e.preventDefault(); show(false); }
  }));

  /* ---------- per-pane wiring (runs once for Start Here, and once when each other tab is first opened) ---------- */
  var spyObs = null, revealObs = null, hydrated = { home: true };
  var NEXT = {
    pre: { h: '#post/overview', k: 'Finished with Pre-Sales?', t: 'Next: Post-Sales, delivering a signed deal' },
    post: { h: '#hub/overview', k: 'Finished with Post-Sales?', t: 'Next: the Knowledge Hub, where you look things up' },
    hub: { h: '#home/start', k: 'Finished with the Knowledge Hub?', t: 'Back to Start Here, to pick your next job' }
  };
  function setVer(k, v) { $$('[data-ver="' + k + '"]').forEach(function (e) { e.textContent = (e.textContent.charAt(0) === 'v' ? 'v' : '') + v; }); }
  var liveVer = { pre: '0.6.9', post: '0.4.9' };
  function bindScope(scope, p) {
    /* section picker for phones */
    $$('.mjump', scope).forEach(function (sel) {
      $$('.side[data-pane="' + p + '"] a', scope).forEach(function (a) {
        var o = D.createElement('option'); o.value = a.getAttribute('data-sec');
        o.textContent = a.textContent.replace(/^\s*\d+\s*/, '').trim(); sel.appendChild(o);
      });
      sel.addEventListener('change', function () { W.location.hash = '#' + p + '/' + sel.value; });
    });
    /* one "what next" card at the very end of each tab */
    if (NEXT[p]) {
      var secs = $$('main section[id]', scope), last = secs[secs.length - 1];
      if (last) { var n = NEXT[p], nav = D.createElement('div'); nav.className = 'nextnav'; nav.innerHTML = '<span class="nn-ph"></span><a class="nn-next" href="' + n.h + '"><small>' + n.k + '</small><b>' + n.t + '</b></a>'; last.appendChild(nav); }
    }
    /* scroll spy */
    if ('IntersectionObserver' in W) {
      if (!spyObs) spyObs = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var pane = en.target.closest('.pane');
          if (!pane || pane.getAttribute('data-pane') !== current.p) return;
          var id = en.target.id, pp = current.p;
          setActive(pp, id.slice(pp.length + 1));
          $$('.mjump').forEach(function (sel) { if (sel.getAttribute('data-pane') === pp) sel.value = id.slice(pp.length + 1); });
        });
      }, { rootMargin: '-20% 0px -70% 0px' });
      $$('main section[id]', scope).forEach(function (s) { spyObs.observe(s); });
    }
    /* tabs inside the Knowledge Hub screenshots */
    $$('.kgtab', scope).forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.kgtab').forEach(function (b) { b.classList.remove('active'); });
        $$('.kgpane').forEach(function (q) { q.classList.remove('active'); });
        btn.classList.add('active');
        var t = D.getElementById(btn.getAttribute('data-target')); if (t) t.classList.add('active');
      });
    });
    /* reveal on scroll (docs tabs show instantly) */
    var els = $$('.reveal', scope);
    if (p !== 'home') els.forEach(function (el) { el.classList.add('in'); });
    else if ('IntersectionObserver' in W) {
      if (!revealObs) revealObs = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); revealObs.unobserve(e.target); } });
      }, { threshold: 0.08, rootMargin: '0px 0px -60px 0px' });
      els.forEach(function (el) { revealObs.observe(el); });
      setTimeout(function () { els.forEach(function (el) { el.classList.add('in'); }); }, 1500);
    } else els.forEach(function (el) { el.classList.add('in'); });
    /* plugin versions */
    Object.keys(liveVer).forEach(function (k) { setVer(k, liveVer[k]); });
  }
  function hydrate(p) {
    if (hydrated[p]) return;
    var tpl = D.getElementById('tpl-' + p), pane = $('.pane[data-pane="' + p + '"]');
    if (!tpl || !pane) return;
    pane.appendChild(tpl.content.cloneNode(true)); hydrated[p] = true; bindScope(pane, p);
  }
  function hydrateAll() { ['pre', 'post', 'hub'].forEach(hydrate); }
  var versionsInit = safe(function () {
    var base = 'https://raw.githubusercontent.com/voldemortuk/acceler-presales-plugin/master/';
    function live(path, key) {
      if (!W.fetch) return;
      fetch(base + path).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && j.version) { liveVer[key] = j.version; setVer(key, j.version); } }).catch(function () { });
    }
    live('.claude-plugin/plugin.json', 'pre'); live('post-sales/.claude-plugin/plugin.json', 'post');
  });

  /* ---------- search ---------- */
  var index = null;
  function buildIndex() {
    hydrateAll(); index = [];
    $$('.pane').forEach(function (pane) {
      var p = pane.getAttribute('data-pane');
      $$('section[id]', pane).forEach(function (sec) {
        var id = sec.id; var s = p === 'home' ? id.replace(/^home-/, '') : id.slice(p.length + 1);
        var h2 = $('h2', sec); var eb = $('.eyebrow', sec);
        var title = (h2 ? h2.textContent : (eb ? eb.textContent : s)).replace(/\s+/g, ' ').trim();
        var text = sec.textContent.replace(/\s+/g, ' ').trim();
        index.push({ p: p, s: s, title: title, sub: false, text: text, low: (title + ' ' + text).toLowerCase(), ltitle: title.toLowerCase() });
        $$('h3', sec).forEach(function (h) {
          var ht = h.textContent.replace(/\s+/g, ' ').trim(); if (ht.length < 3) return;
          var around = ''; var n = h.nextElementSibling; if (n) around = n.textContent.replace(/\s+/g, ' ').trim().slice(0, 260);
          index.push({ p: p, s: s, title: ht, sub: true, parent: title, text: around, low: (ht + ' ' + around).toLowerCase(), ltitle: ht.toLowerCase() });
        });
      });
    });
  }
  function runSearch(q) {
    if (!index) buildIndex();
    var toks = q.toLowerCase().split(/\s+/).filter(Boolean); if (!toks.length) return [];
    var out = [];
    index.forEach(function (it) {
      var ok = toks.every(function (t) { return it.low.indexOf(t) > -1; }); if (!ok) return;
      var score = 0; toks.forEach(function (t) { if (it.ltitle.indexOf(t) > -1) score += 10; if (it.low.indexOf(t) > -1) score += 1; });
      if (it.sub) score += 2;
      out.push({ it: it, score: score });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out.slice(0, 10).map(function (o) { return o.it; });
  }
  function snippet(it, q) {
    var t = it.text; var low = t.toLowerCase(); var tok = q.toLowerCase().split(/\s+/)[0]; var i = low.indexOf(tok);
    if (i < 0) return t.slice(0, 140);
    var a = Math.max(0, i - 50); return (a ? '…' : '') + t.slice(a, a + 150) + '…';
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var srch = $('#srch'), input = $('#srchInput'), resBox = $('#srchRes'), sel = -1, lastFocus = null;
  function renderResults() {
    var q = input.value.trim();
    if (!q) {
      resBox.innerHTML = '<div class="srch__empty">Try a word like <b>pricing</b>, <b>quiz</b>, <b>instructor</b>, <b>setup</b> or <b>recap</b>. Or open <a href="#home/start">Start Here</a> and pick what you want to do.</div>';
      sel = -1; return;
    }
    var rs = runSearch(q);
    if (!rs.length) { resBox.innerHTML = '<div class="srch__empty">Nothing found for <b>' + esc(q) + '</b>. Try a simpler word, or open <a href="#home/start">Start Here</a> and pick what you want to do.</div>'; sel = -1; return; }
    resBox.innerHTML = rs.map(function (it) {
      var href = it.p === 'home' ? '#home/' + it.s : '#' + it.p + '/' + it.s;
      return '<a href="' + href + '" role="option"><div class="sr-p">' + LABEL[it.p] + (it.sub ? ' · ' + esc(it.parent) : '') + '</div><div class="sr-t">' + esc(it.title) + '</div><div class="sr-s">' + esc(snippet(it, q)) + '</div></a>';
    }).join('');
    sel = 0; mark();
  }
  function mark() { $$('a', resBox).forEach(function (a, i) { a.classList.toggle('sel', i === sel); if (i === sel && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' }); }); }
  function openSearch() {
    if (!srch) return; lastFocus = D.activeElement; srch.hidden = false; input.value = ''; renderResults();
    setTimeout(function () { input.focus(); }, 30);
  }
  function closeSearch() { if (!srch || srch.hidden) return; srch.hidden = true; if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { } }
  var searchInit = safe(function () {
    if (!srch) return;
    $('#searchBtn').addEventListener('click', openSearch);
    $('#srchClose').addEventListener('click', closeSearch);
    srch.addEventListener('click', function (e) { if (e.target === srch) closeSearch(); });
    resBox.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) closeSearch(); });
    input.addEventListener('input', renderResults);
    input.addEventListener('keydown', function (e) {
      var n = $$('a', resBox).length;
      if (e.key === 'ArrowDown') { e.preventDefault(); if (n) { sel = (sel + 1) % n; mark(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) { sel = (sel - 1 + n) % n; mark(); } }
      else if (e.key === 'Enter') { var a = $$('a', resBox)[sel]; if (a) { e.preventDefault(); var h = a.getAttribute('href'); closeSearch(); if (W.location.hash === h) show(false); else W.location.hash = h; } }
    });
  });

  /* ---------- guided tour ---------- */
  var KEY = 'atlas_nux_v1';
  var STEPS = [
    { t: 'Welcome to Acceler Atlas', d: 'Atlas is how Acceler\'s B2B team wins deals, delivers programs and remembers everything it has done. This tour takes about a minute and you can leave it at any time.', targets: [] },
    { t: 'Three parts, one menu', d: 'Start Here is where you are now. Pre-Sales is for a new client brief. Post-Sales is for delivering a signed deal. The Knowledge Hub is where you look things up yourself.', targets: ['#topnav', '#mtabs'] },
    { t: 'Lost? Search', d: 'Type a word like pricing, quiz or instructor and jump straight to the right place. You can press the / key from anywhere to search.', targets: ['#searchBtn'] },
    { t: 'The whole system in one picture', d: 'A client brief goes through Pre-Sales. When the deal is signed, Post-Sales delivers it. The Knowledge Hub underneath remembers everything and feeds both. Every box is clickable.', targets: ['#flowdiagram'] },
    { t: 'Know what you need to do?', d: 'Pick the job that sounds like yours and we take you straight to the right place, so you never have to guess which part you need.', targets: ['#pathgrid'] },
    { t: 'Three steps for a first time', d: 'Set it up once, pick your job, and ask a person if you get stuck. Setup takes about 10 minutes.', targets: ['#quickstart'] },
    { t: 'New words, explained', d: 'Plugin, slash command, Knowledge Graph and a few more are explained here in plain words. Nobody needs to be technical to use Atlas.', targets: ['#homeglossary'] },
    { t: 'That is the tour', d: 'You can replay it any time from the Tour button. Inside each part, use the menu on the left, or the section picker on a phone.', targets: ['#tourBtn'] }
  ];
  var tour = { i: 0, on: false, spot: null, pop: null, dim: null, prevFocus: null, raf: 0 };

  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function findTarget(step) {
    for (var k = 0; k < step.targets.length; k++) { var el = $(step.targets[k]); if (el && visible(el)) return el; }
    return null;
  }
  function endTour(markSeen) {
    if (!tour.on) return; tour.on = false;
    [tour.spot, tour.pop, tour.dim].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
    tour.spot = tour.pop = tour.dim = null;
    W.removeEventListener('scroll', schedule, true); W.removeEventListener('resize', schedule);
    if (markSeen !== false) sset(KEY, 'done');
    if (tour.prevFocus && tour.prevFocus.focus) try { tour.prevFocus.focus(); } catch (e) { }
  }
  function schedule() { if (tour.raf) return; tour.raf = W.requestAnimationFrame(function () { tour.raf = 0; if (tour.on) place(); }); }
  function render() {
    var s = STEPS[tour.i]; if (!s) return endTour();
    var last = tour.i === STEPS.length - 1;
    var dots = STEPS.map(function (_, i) { return '<span class="' + (i === tour.i ? 'on' : '') + '"></span>'; }).join('');
    tour.pop.innerHTML = '<div class="np-k">Step ' + (tour.i + 1) + ' of ' + STEPS.length + '</div><div class="np-t">' + s.t + '</div><div class="np-d">' + s.d + '</div>' +
      '<div class="np-f"><div class="np-dots" aria-hidden="true">' + dots + '</div><div class="np-b">' +
      (tour.i > 0 ? '<button type="button" class="nbtn" data-act="back">Back</button>' : '') +
      '<button type="button" class="nbtn nbtn--p" data-act="next">' + (last ? 'Finish' : 'Next') + '</button></div></div>' +
      (last ? '' : '<div style="margin-top:10px;"><button type="button" class="np-skip" data-act="skip">Skip the tour</button></div>');
    var tgt = findTarget(s);
    if (tgt && tgt.scrollIntoView) { try { tgt.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { tgt.scrollIntoView(); } }
    place();
    setTimeout(function () { if (tour.on) place(); }, 420);
    var nb = $('[data-act="next"]', tour.pop); if (nb) nb.focus();
  }
  function place() {
    var s = STEPS[tour.i]; if (!s || !tour.pop) return;
    var tgt = findTarget(s);
    var pop = tour.pop, vw = W.innerWidth, vh = W.innerHeight;
    if (!tgt) {
      tour.spot.style.display = 'none'; tour.dim.style.display = 'block';
      pop.style.left = Math.max(12, (vw - pop.offsetWidth) / 2) + 'px'; pop.style.top = Math.max(12, (vh - pop.offsetHeight) / 2) + 'px'; return;
    }
    tour.dim.style.display = 'none'; tour.spot.style.display = 'block';
    var r = tgt.getBoundingClientRect(), pad = 8;
    var top = Math.max(4, r.top - pad), left = Math.max(4, r.left - pad);
    var w = Math.min(vw - left - 4, r.width + pad * 2), h = Math.min(r.height + pad * 2, vh - 8);
    tour.spot.style.top = top + 'px'; tour.spot.style.left = left + 'px'; tour.spot.style.width = w + 'px'; tour.spot.style.height = h + 'px';
    if (vw <= 640) return; /* bottom sheet via CSS */
    var ph = pop.offsetHeight, pw = pop.offsetWidth, below = vh - (top + h);
    var py = below >= ph + 20 ? top + h + 14 : (top >= ph + 20 ? top - ph - 14 : Math.max(12, vh - ph - 16));
    var px = Math.min(Math.max(12, left), vw - pw - 12);
    pop.style.top = py + 'px'; pop.style.left = px + 'px';
  }
  function startTour() {
    if (tour.on) return;
    var wel = $('#nuxWelcome'); if (wel) wel.hidden = true; closeSearch();
    tour.on = true; tour.i = 0; tour.prevFocus = D.activeElement;
    if (current.p !== 'home' || (W.location.hash && W.location.hash !== '#home')) { W.location.hash = '#home'; show(false); }
    tour.dim = D.createElement('div'); tour.dim.className = 'nux-dim';
    tour.spot = D.createElement('div'); tour.spot.className = 'nux-spot'; tour.spot.style.display = 'none';
    tour.pop = D.createElement('div'); tour.pop.className = 'nux-pop'; tour.pop.setAttribute('role', 'dialog'); tour.pop.setAttribute('aria-live', 'polite'); tour.pop.setAttribute('aria-label', 'Guided tour');
    D.body.appendChild(tour.dim); D.body.appendChild(tour.spot); D.body.appendChild(tour.pop);
    tour.pop.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'next') { if (tour.i >= STEPS.length - 1) { endTour(); } else { tour.i++; render(); } }
      else if (a === 'back') { tour.i = Math.max(0, tour.i - 1); render(); }
      else if (a === 'skip') { endTour(); }
    });
    W.addEventListener('scroll', schedule, true); W.addEventListener('resize', schedule);
    render();
  }
  var tourInit = safe(function () {
    $$('[data-start-tour]').forEach(function (b) { b.addEventListener('click', startTour); });
    var tb = $('#tourBtn'); if (tb) tb.addEventListener('click', startTour);
    var ws = $('#nwStart'), wk = $('#nwSkip'), wel = $('#nuxWelcome');
    if (ws) ws.addEventListener('click', startTour);
    if (wk) wk.addEventListener('click', function () { sset(KEY, 'skipped'); if (wel) wel.hidden = true; });
    /* first-visit offer: a gentle card, never a forced overlay; deep links and ?tour=0 are respected */
    var force = null; try { force = new URLSearchParams(W.location.search).get('tour'); } catch (e) { }
    if (force === '0') return;
    if (force === '1') { setTimeout(startTour, 500); return; }
    if (sget(KEY)) return;
    var h = W.location.hash; if (h && h !== '#home' && h !== '#') return;
    function offer() {
      if (sget(KEY) || tour.on) return;
      var h2 = W.location.hash; if (h2 && h2 !== '#home' && h2 !== '#') return;
      if (D.hidden) { /* opened in a background tab: wait until the person actually looks at it */
        var once = function () { if (D.hidden) return; D.removeEventListener('visibilitychange', once); setTimeout(offer, 900); };
        D.addEventListener('visibilitychange', once); return;
      }
      if (wel) wel.hidden = false;
    }
    setTimeout(offer, 1600);
  });

  /* ---------- keyboard ---------- */
  D.addEventListener('keydown', safe(function (e) {
    if (e.key === 'Escape') { if (tour.on) { endTour(); } else closeSearch(); return; }
    if (tour.on) {
      if (e.key === 'ArrowRight') { var n = $('[data-act="next"]', tour.pop); if (n) n.click(); }
      else if (e.key === 'ArrowLeft') { var b = $('[data-act="back"]', tour.pop); if (b) b.click(); }
      else if (e.key === 'Tab') { var f = $$('button', tour.pop); if (f.length) { var i = f.indexOf(D.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } }
      return;
    }
    var tag = (e.target && e.target.tagName) || '';
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable);
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === '/') { e.preventDefault(); openSearch(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openSearch(); }
  }));

  /* ---------- go ---------- */
  safe(function () { measure(); show(false); })();
  bindScope($('.pane[data-pane="home"]'), 'home'); versionsInit(); searchInit(); tourInit();
  W.addEventListener('load', safe(function () { measure(); show(false); }));
})();
