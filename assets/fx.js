/* Acceler Atlas: visual effects. Progressive enhancement only.
   Every block is isolated: if one fails, the page keeps working and the rest still run. */
(function () {
  'use strict';
  var D = document, W = window, root = D.documentElement;
  var reduce = root.classList.contains('rm');
  var fine = !!(W.matchMedia && W.matchMedia('(hover: hover) and (pointer: fine)').matches);
  function $(s, r) { return (r || D).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function guard(name, fn) { try { fn(); } catch (e) { if (W.console) console.warn('fx:' + name, e); } }
  function tbH() { var t = $('.topbar'); return t ? t.offsetHeight : 64; }

  /* ---------- motion switch: follows the system setting, one click overrides it ---------- */
  guard('motion', function () {
    var b = $('#motionBtn'); if (!b) return;
    function label() { b.setAttribute('aria-pressed', reduce ? 'false' : 'true'); var sp = $('span', b); if (sp) sp.textContent = reduce ? 'Motion: Off' : 'Motion: On'; }
    label();
    b.addEventListener('click', function () { try { W.localStorage.setItem('atlas_motion_v2', reduce ? 'on' : 'off'); } catch (e) { /* storage blocked: toggle for this visit only */ } root.classList.toggle('rm'); W.location.reload(); });
  });

  /* ---------- skip link: move focus into the open part ---------- */
  guard('skip', function () {
    var a = $('[data-skip]'); if (!a) return;
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var t = $('.pane.on main section h2') || $('.pane.on .hero .lead') || $('.pane.on h1');
      if (!t) return; t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
      try { t.scrollIntoView({ block: 'center' }); } catch (err) { t.scrollIntoView(); }
    });
  });

  /* ---------- scroll progress bar ---------- */
  guard('progress', function () {
    var bar = $('#scrollbar i'); if (!bar) return; var t = 0;
    function u() { t = 0; var h = D.documentElement.scrollHeight - W.innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? clamp(W.pageYOffset / h, 0, 1) : 0) + ')'; }
    W.addEventListener('scroll', function () { if (!t) t = W.requestAnimationFrame(u); }, { passive: true });
    W.addEventListener('resize', u); u();
  });

  /* ---------- staggered reveal order ---------- */
  guard('stagger', function () {
    $$('.pathgrid, .jobgrid, .c3, .c2, .stats, .jumpgrid, .hubbar__chips, .portal__row').forEach(function (g) {
      Array.prototype.slice.call(g.children).forEach(function (el, i) { el.style.setProperty('--i', i % 8); });
    });
  });

  /* ---------- 3D knowledge globe (canvas, no libraries) ---------- */
  guard('globe', function () {
    var cv = $('#atlasGlobe'); if (!cv || !cv.getContext) return;
    var ctx = cv.getContext('2d'); if (!ctx) return;
    var N = 240, pts = [], edges = [], i, j;
    for (i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963229728653;
      pts.push({ x: Math.cos(th) * r, y: y, z: Math.sin(th) * r, c: i % 9 === 0 ? 2 : (i % 3 === 0 ? 1 : 0), s: 0.8 + ((i * 37) % 10) / 10 });
    }
    var deg = new Array(N).fill(0);
    for (i = 0; i < N; i++) {
      for (j = i + 1; j < N; j++) {
        var dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, dz = pts[i].z - pts[j].z;
        if (dx * dx + dy * dy + dz * dz < 0.17 && deg[i] < 3 && deg[j] < 3) { edges.push([i, j]); deg[i]++; deg[j]++; }
      }
    }
    var cols = [[95, 212, 242], [155, 140, 255], [255, 138, 194]];
    var w = 0, h = 0, dpr = 1, rotY = 0.6, rotX = -0.28, tx = 0, ty = 0, cx = 0, cy = 0, running = false, rafId = 0, last = 0;

    function resize() {
      var b = cv.getBoundingClientRect(); dpr = Math.min(1.25, W.devicePixelRatio || 1);
      w = Math.max(10, b.width); h = Math.max(10, b.height);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function project(p, cy1, sy1, cx1, sx1) {
      var x1 = p.x * cy1 + p.z * sy1, z1 = -p.x * sy1 + p.z * cy1;
      var y2 = p.y * cx1 - z1 * sx1, z2 = p.y * sx1 + z1 * cx1;
      var f = 2.8 / (2.8 - z2);
      return { x: x1 * f, y: y2 * f, z: z2, f: f };
    }
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      var R = Math.min(w, h) * 0.34, cX = w / 2, cY = h / 2;
      var cy1 = Math.cos(rotY), sy1 = Math.sin(rotY), cx1 = Math.cos(rotX + ty), sx1 = Math.sin(rotX + ty);
      var g = ctx.createRadialGradient(cX, cY, R * 0.2, cX, cY, R * 1.55);
      g.addColorStop(0, 'rgba(110,130,255,.22)'); g.addColorStop(0.6, 'rgba(124,92,255,.08)'); g.addColorStop(1, 'rgba(124,92,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cX, cY, R * 1.55, 0, 6.2832); ctx.fill();
      var P = new Array(N), k;
      for (k = 0; k < N; k++) P[k] = project(pts[k], cy1, sy1, cx1, sx1);
      ctx.lineWidth = 1;
      for (k = 0; k < edges.length; k++) {
        var a = P[edges[k][0]], b = P[edges[k][1]], z = (a.z + b.z) / 2, al = clamp(0.06 + (z + 1) * 0.16, 0.04, 0.42);
        ctx.strokeStyle = 'rgba(140,190,255,' + al.toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(cX + a.x * R, cY + a.y * R); ctx.lineTo(cX + b.x * R, cY + b.y * R); ctx.stroke();
      }
      /* data pulses travelling along connections */
      for (k = 0; k < 9; k++) {
        var e = edges[(k * 53) % edges.length], pr = ((t || 0) / 1700 + k * 0.23) % 1, A = P[e[0]], B = P[e[1]];
        var px = cX + (A.x + (B.x - A.x) * pr) * R, py = cY + (A.y + (B.y - A.y) * pr) * R, pz = (A.z + B.z) / 2;
        if (pz < -0.25) continue;
        var gg = ctx.createRadialGradient(px, py, 0, px, py, 9); gg.addColorStop(0, 'rgba(255,255,255,.95)'); gg.addColorStop(1, 'rgba(120,200,255,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(px, py, 9, 0, 6.2832); ctx.fill();
      }
      var order = P.map(function (p, idx) { return idx; }).sort(function (m, n) { return P[m].z - P[n].z; });
      for (k = 0; k < N; k++) {
        var id = order[k], p = P[id], pt = pts[id], c = cols[pt.c], depth = clamp((p.z + 1) / 2, 0, 1);
        var rad = (1.1 + pt.s * 1.5) * p.f * (0.7 + depth * 0.7), alp = 0.25 + depth * 0.75;
        ctx.fillStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alp.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(cX + p.x * R, cY + p.y * R, rad, 0, 6.2832); ctx.fill();
        if (pt.c === 2 && depth > 0.45) {
          ctx.strokeStyle = 'rgba(255,138,194,' + (0.5 * depth).toFixed(2) + ')'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(cX + p.x * R, cY + p.y * R, rad + 4 + 2 * Math.sin((t || 0) / 500 + id), 0, 6.2832); ctx.stroke(); ctx.lineWidth = 1;
        }
      }
      /* orbit rings with satellites */
      [[1.32, 0.34, 0.5], [1.5, 0.28, -0.7]].forEach(function (o, n) {
        ctx.strokeStyle = 'rgba(160,200,255,' + (n ? 0.1 : 0.16) + ')'; ctx.lineWidth = 1;
        ctx.save(); ctx.translate(cX, cY); ctx.rotate(o[2] + rotY * 0.15); ctx.scale(1, o[1]);
        ctx.beginPath(); ctx.arc(0, 0, R * o[0], 0, 6.2832); ctx.stroke();
        var ang = (t || 0) / (n ? 2600 : 1900) + n * 2; ctx.fillStyle = n ? 'rgba(255,138,194,.95)' : 'rgba(95,212,242,.95)';
        ctx.beginPath(); ctx.arc(Math.cos(ang) * R * o[0], Math.sin(ang) * R * o[0], 4.5 / o[1] * 0.35 + 2, 0, 6.2832); ctx.fill();
        ctx.restore();
      });
    }
    function loop(ts) {
      if (!running) return;
      var dt = last ? Math.min(60, ts - last) : 16; last = ts;
      rotY += dt * 0.00013 + (tx - 0) * 0.0006; ty += ((-0.18 * (my - 0.5)) - ty) * 0.05;
      draw(ts); rafId = W.requestAnimationFrame(loop);
    }
    var mx = 0.5, my = 0.5;
    var cover = $('.cover');
    resize(); W.addEventListener('resize', function () { resize(); if (!running) draw(0); });
    draw(0); root.classList.add('fx-globe');
    if (reduce) return;
    function start() { if (running) return; running = true; last = 0; rafId = W.requestAnimationFrame(loop); }
    function stop() { running = false; if (rafId) W.cancelAnimationFrame(rafId); }
    if ('IntersectionObserver' in W && cover) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting && !D.hidden) start(); else stop(); }); }, { threshold: 0.05 }).observe(cover);
    } else start();
    D.addEventListener('visibilitychange', function () { if (D.hidden) stop(); else if (cover && cover.getBoundingClientRect().bottom > 0) start(); });
    if (cover && fine) cover.addEventListener('pointermove', function (e) { var r = cover.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; tx = (mx - 0.5) * 2; }, { passive: true });
  });

  /* ---------- hero parallax: floating chips and glow orbs follow the pointer ---------- */
  guard('parallax', function () {
    if (reduce || !fine) return; var cover = $('.cover'); if (!cover) return;
    var els = $$('[data-depth]', cover), raf = 0, ex = 0, ey = 0;
    function apply() { raf = 0; els.forEach(function (el) { var d = parseFloat(el.getAttribute('data-depth')) || 0; el.style.transform = 'translate3d(' + (ex * d).toFixed(1) + 'px,' + (ey * d).toFixed(1) + 'px,0)'; }); var inner = $('.cover__inner', cover); if (inner) inner.style.transform = 'translate3d(' + (ex * -6).toFixed(1) + 'px,' + (ey * -4).toFixed(1) + 'px,0)'; }
    cover.addEventListener('pointermove', function (e) { var r = cover.getBoundingClientRect(); ex = ((e.clientX - r.left) / r.width - 0.5) * 2; ey = ((e.clientY - r.top) / r.height - 0.5) * 2; if (!raf) raf = W.requestAnimationFrame(apply); }, { passive: true });
  });

  /* ---------- count-up numbers ---------- */
  guard('count', function () {
    var els = $$('#home-overview .stat b').filter(function (b) { return /^[\d,]+$/.test(b.textContent.trim()); });
    if (!els.length || reduce || !('IntersectionObserver' in W)) return;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        var el = e.target, to = parseInt(el.textContent.replace(/,/g, ''), 10), t0 = null, final = el.textContent;
        function step(ts) { if (t0 === null) t0 = ts; var p = clamp((ts - t0) / 1100, 0, 1), v = Math.round(to * (1 - Math.pow(1 - p, 3))); el.textContent = v.toLocaleString('en-US'); if (p < 1) W.requestAnimationFrame(step); else el.textContent = final; }
        el.textContent = '0'; W.requestAnimationFrame(step);
        setTimeout(function () { el.textContent = final; }, 2500); /* safety: never leave a wrong number */
      });
    }, { threshold: 0.6 });
    els.forEach(function (b) { io.observe(b); });
  });

  /* ---------- 3D tilt with glare on cards ---------- */
  guard('tilt', function () {
    if (reduce || !fine) return;
    var SEL = '.openbtn, .jumpcard, .job, .stat, .hubbar__chips a, .partcard, .pathcard, .pcard';
    $$(SEL).forEach(function (el) { el.classList.add('tilt-glare'); });
    var cur = null, raf = 0, ev = null;
    function reset(el) { if (!el) return; el.classList.remove('tilting'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); }
    function apply() {
      raf = 0; if (!ev) return;
      var el = ev.target.closest ? ev.target.closest(SEL) : null;
      if (cur && cur !== el) reset(cur);
      if (!el) { cur = null; return; }
      cur = el; var r = el.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width, py = (ev.clientY - r.top) / r.height;
      var max = el.classList.contains('pcard') ? 9 : (el.classList.contains('stat') || el.classList.contains('job') ? 4 : 7);
      el.style.setProperty('--ry', ((px - 0.5) * 2 * max).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((0.5 - py) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%'); el.style.setProperty('--my', (py * 100).toFixed(1) + '%'); el.classList.add('tilting');
    }
    D.addEventListener('pointermove', function (e) { ev = e; if (!raf) raf = W.requestAnimationFrame(apply); }, { passive: true });
    D.addEventListener('pointerleave', function () { reset(cur); cur = null; });
    W.addEventListener('blur', function () { reset(cur); cur = null; });
  });

  /* ---------- pinned scroll story for "How everything works" ---------- */
  guard('story', function () {
    var story = $('#story'), flow = $('#flowdiagram'), cap = $('#storyCap'), fit = $('.story__fit');
    if (!story || !flow || !cap) return;
    var STEPS = [
      { t: 'A client brief arrives', d: 'A call, a set of notes or an RFP. Nothing has to be prepared first.' },
      { t: 'Pre-Sales wins the deal', d: 'Score the brief, find the closest past deals, draft the proposal and deck, price it and shortlist instructors.' },
      { t: 'The deal is signed', d: 'The proposal becomes the delivery plan, so nothing has to be typed in again.' },
      { t: 'Post-Sales delivers the program', d: 'Lesson plan, demos, quizzes, decks and recaps. A second AI reviews each one and a person approves every fix.' },
      { t: 'The Knowledge Hub remembers', d: 'Everything delivered flows back in from Drive, Slack and Gmail, so the next proposal starts from what already worked.' }
    ];
    var mq = W.matchMedia ? W.matchMedia('(min-width: 1000px) and (min-height: 640px)') : { matches: false };
    var preSteps = $$('.lane--pre .lane__steps a', flow), postSteps = $$('.lane--post .lane__steps a', flow);
    cap.innerHTML = '<div class="sc-n">1</div><div><div class="sc-t"></div><div class="sc-d"></div></div><div class="sc-dots"></div>';
    var nEl = $('.sc-n', cap), tEl = $('.sc-t', cap), dEl = $('.sc-d', cap), dots = $('.sc-dots', cap);
    STEPS.forEach(function (s, i) { var b = D.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Go to step ' + (i + 1) + ': ' + s.t); b.addEventListener('click', function () { goto(i); }); dots.appendChild(b); });
    var dotEls = $$('button', dots), lastStep = -1, ticking = false;

    function enabled() { return !reduce && mq.matches; }
    function geometry() { var r = story.getBoundingClientRect(); return { top: r.top + W.pageYOffset, h: story.offsetHeight }; }
    function goto(i) { var g = geometry(), stageH = W.innerHeight - tbH(), span = g.h - stageH; W.scrollTo({ top: g.top - tbH() + span * ((i + 0.5) / STEPS.length), behavior: 'smooth' }); }
    function fitFlow() {
      if (!fit) return; fit.style.transform = ''; fit.style.height = '';
      if (!enabled()) return;
      var stageH = W.innerHeight - tbH() - cap.offsetHeight - 40, natural = flow.scrollHeight;
      var s = clamp(stageH / natural, 0.55, 1); fit.style.transform = 'scale(' + s.toFixed(3) + ')'; fit.style.height = (natural * s) + 'px';
    }
    function setSubs(list, count) { list.forEach(function (a, i) { a.classList.toggle('on', i < count); }); }
    function update() {
      ticking = false;
      if (!enabled()) { flow.removeAttribute('data-step'); setSubs(preSteps, 0); setSubs(postSteps, 0); return; }
      var g = geometry(), stageH = W.innerHeight - tbH(), span = g.h - stageH, p = clamp((tbH() - (g.top - W.pageYOffset)) / span, 0, 0.9999);
      var n = STEPS.length, step = Math.floor(p * n), lp = p * n - step;
      flow.setAttribute('data-step', String(step));
      if (step !== lastStep) {
        lastStep = step; nEl.textContent = String(step + 1); tEl.textContent = STEPS[step].t; dEl.textContent = STEPS[step].d;
        dotEls.forEach(function (d, i) { d.classList.toggle('on', i === step); });
      }
      setSubs(preSteps, step === 0 ? 0 : (step === 1 ? Math.ceil(lp * preSteps.length) : preSteps.length));
      setSubs(postSteps, step < 3 ? 0 : (step === 3 ? Math.ceil(lp * postSteps.length) : postSteps.length));
    }
    function apply() { root.classList.toggle('fx-story', enabled()); fitFlow(); update(); }
    W.addEventListener('scroll', function () { if (!ticking) { ticking = true; W.requestAnimationFrame(update); } }, { passive: true });
    W.addEventListener('resize', apply);
    if (mq.addEventListener) mq.addEventListener('change', apply);
    apply(); W.setTimeout(apply, 600);
  });
})();
