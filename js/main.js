/* ==========================================================================
   ANIL RATHOD — NEXUS PORTFOLIO ENGINE
   Vanilla JS · no dependencies · static-host friendly
   ========================================================================== */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };

  /* ---------------------------------------------------------------- toast */
  let toastT;
  function toast(msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ---------------------------------------------------------------- state */
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, px: 0, py: 0, seen: false };
  let W = 0, H = 0, DPR = 1;
  const rgb = { a: '0,240,255', b: '124,92,255', c: '255,46,151' };
  function readColors() {
    const cs = getComputedStyle(root);
    ['a', 'b', 'c'].forEach(k => { const v = cs.getPropertyValue('--' + k + '-rgb').trim(); if (v) rgb[k] = v.replace(/\s/g, ''); });
  }

  /* ------------------------------------------------------------- text fx */
  const GLYPHS = '!<>-_\\/[]{}—=+*^?#01ABCDEFXYZ';
  function scramble(el, dur = 700) {
    if (reduce || el.dataset.scrambling) return;
    const final = el.textContent; if (!final.trim()) return;
    el.dataset.scrambling = '1';
    const start = performance.now();
    (function tick(now) {
      const p = clamp((now - start) / dur, 0, 1);
      const fixed = Math.floor(final.length * p);
      let out = '';
      for (let i = 0; i < final.length; i++) {
        const ch = final[i];
        out += (i < fixed || ch === ' ' || ch === '\n') ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(tick); else { el.textContent = final; delete el.dataset.scrambling; }
    })(start);
  }

  /* --------------------------------------------------------------- canvas */
  const bg = $('#bg'), fx = $('#fx');
  const bctx = bg.getContext('2d'), fctx = fx.getContext('2d');
  let nodes = [];
  const rings = [], sparks = [], trail = [];

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    [bg, fx].forEach(c => { c.width = W * DPR; c.height = H * DPR; });
    bctx.setTransform(DPR, 0, 0, DPR, 0, 0); fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = clamp(Math.round((W * H) / 17000), 28, 95);
    nodes = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: Math.random() * 1.6 + .6
    }));
    initMatrix();
  }

  /* globe geometry */
  const globe = { rot: 0, tilt: 0.38, pts: [], R: 0, alpha: 0 };
  (function buildGlobe() {
    const N = 360, phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = phi * i;
      globe.pts.push([Math.cos(t) * r, y, Math.sin(t) * r]);
    }
  })();
  const ll = (lat, lon) => { const la = lat * Math.PI / 180, lo = lon * Math.PI / 180; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };
  const CITIES = [[51.5, -0.12], [25.2, 55.27], [40.7, -74], [1.35, 103.8], [35.7, 139.7], [37.77, -122.4], [-33.9, 151.2], [48.85, 2.35]];
  const PUNE = ll(18.52, 73.85);
  const arcs = CITIES.map((c, i) => ({ a: PUNE, b: ll(c[0], c[1]), off: i * 0.37 }));

  function proj(p, cx, cy, R) {
    const cr = Math.cos(globe.rot), sr = Math.sin(globe.rot);
    let x = p[0] * cr + p[2] * sr, z = -p[0] * sr + p[2] * cr, y = p[1];
    const ct = Math.cos(globe.tilt), st = Math.sin(globe.tilt);
    const y2 = y * ct - z * st, z2 = y * st + z * ct;
    return [cx + x * R, cy - y2 * R, z2];
  }

  function drawGlobe(t) {
    const hv = $('#portrait'); if (!hv) return;
    const r = hv.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const R = r.width * 0.86;
    if (cy < -R * 1.2 || cy > H + R * 1.2) return;
    const fade = clamp(1 - Math.abs(cy - H / 2) / (H * 0.95), 0.0, 1);
    const A = rgb.a, B = rgb.b, C = rgb.c;
    const ctx = bctx;
    ctx.save();
    ctx.globalAlpha = 0.35 + fade * 0.65;

    // glow
    const g = ctx.createRadialGradient(cx, cy, R * .2, cx, cy, R * 1.25);
    g.addColorStop(0, `rgba(${B},.20)`); g.addColorStop(.7, `rgba(${A},.07)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();

    // graticule
    ctx.lineWidth = 1;
    const line = (pts) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const p = proj(pts[i], cx, cy, R), q = proj(pts[i + 1], cx, cy, R);
        const z = (p[2] + q[2]) / 2;
        ctx.strokeStyle = `rgba(${A},${0.04 + 0.22 * (z + 1) / 2})`;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }
    };
    for (let lon = 0; lon < 360; lon += 30) { const pts = []; for (let la = -90; la <= 90; la += 10) pts.push(ll(la, lon)); line(pts); }
    for (let la = -60; la <= 60; la += 30) { const pts = []; for (let lo = 0; lo <= 360; lo += 10) pts.push(ll(la, lo)); line(pts); }

    // point cloud
    for (const p of globe.pts) {
      const q = proj(p, cx, cy, R);
      const d = (q[2] + 1) / 2;
      ctx.fillStyle = `rgba(${A},${0.1 + d * 0.8})`;
      const s = 0.6 + d * 1.5;
      ctx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
    }

    // data arcs
    arcs.forEach(a => {
      const SEG = 28, pts = [];
      for (let i = 0; i <= SEG; i++) {
        const k = i / SEG;
        let v = [lerp(a.a[0], a.b[0], k), lerp(a.a[1], a.b[1], k), lerp(a.a[2], a.b[2], k)];
        const m = Math.hypot(v[0], v[1], v[2]) || 1;
        const lift = 1 + 0.28 * Math.sin(Math.PI * k);
        pts.push([v[0] / m * lift, v[1] / m * lift, v[2] / m * lift]);
      }
      let prev = null;
      pts.forEach((p, i) => {
        const q = proj(p, cx, cy, R);
        if (prev) {
          const z = (q[2] + prev[2]) / 2;
          ctx.strokeStyle = `rgba(${C},${0.08 + 0.5 * clamp((z + 0.4) / 1.4, 0, 1)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        }
        prev = q;
      });
      const k = ((t * 0.00035 + a.off) % 1), idx = Math.floor(k * SEG);
      const pp = proj(pts[idx], cx, cy, R);
      if (pp[2] > -0.2) { ctx.fillStyle = `rgba(${C},1)`; ctx.shadowColor = `rgba(${C},1)`; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(pp[0], pp[1], 2.4, 0, 7); ctx.fill(); ctx.shadowBlur = 0; }
    });

    // Pune marker
    const pm = proj(PUNE, cx, cy, R);
    if (pm[2] > 0) {
      const pulse = (t * 0.002) % 1;
      ctx.strokeStyle = `rgba(${A},${1 - pulse})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(pm[0], pm[1], 4 + pulse * 22, 0, 7); ctx.stroke();
      ctx.fillStyle = `rgb(${A})`; ctx.shadowColor = `rgb(${A})`; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(pm[0], pm[1], 4, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
      ctx.font = '600 11px "JetBrains Mono", monospace'; ctx.fillStyle = `rgba(${A},.95)`;
      const left = pm[0] > W - 190; ctx.textAlign = left ? 'right' : 'left';
      ctx.fillText('PUNE · 18.52°N', pm[0] + (left ? -12 : 12), pm[1] - 8); ctx.textAlign = 'left';
    }

    // satellite ring
    ctx.lineWidth = 1;
    const sat = [];
    for (let i = 0; i <= 80; i++) {
      const a = i / 80 * Math.PI * 2;
      const p = [Math.cos(a) * 1.38, Math.sin(a) * 0.35, Math.sin(a) * 1.38 * 0.0 + Math.sin(a) * 0.9];
      sat.push(p);
    }
    for (let i = 0; i < sat.length - 1; i++) {
      const p = proj(sat[i], cx, cy, R), q = proj(sat[i + 1], cx, cy, R);
      ctx.strokeStyle = `rgba(${B},${0.1 + 0.25 * (p[2] + 1) / 2})`;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    const sa = (t * 0.0005) % (Math.PI * 2);
    const sp = proj([Math.cos(sa) * 1.38, Math.sin(sa) * 0.35, Math.sin(sa) * 0.9], cx, cy, R);
    ctx.fillStyle = `rgb(${B})`; ctx.shadowColor = `rgb(${B})`; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(sp[0], sp[1], 3.2, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawNetwork(dt) {
    const ctx = bctx, A = rgb.a;
    const maxD = W < 700 ? 100 : 135, mD = 190;
    for (const n of nodes) {
      n.x += n.vx * dt * 0.06; n.y += n.vy * dt * 0.06;
      n.vx *= 0.995; n.vy *= 0.995;
      if (Math.abs(n.vx) < .08) n.vx += (Math.random() - .5) * .01;
      if (Math.abs(n.vy) < .08) n.vy += (Math.random() - .5) * .01;
      if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
      if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
      if (mouse.seen) {
        const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
        if (d < 220 && d > 1) { n.vx += dx / d * 0.004 * dt * 0.06; n.vy += dy / d * 0.004 * dt * 0.06; }
      }
    }
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < maxD * maxD) {
          ctx.strokeStyle = `rgba(${A},${(1 - Math.sqrt(d2) / maxD) * 0.2})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      if (mouse.seen) {
        const dx = a.x - mouse.x, dy = a.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < mD) { ctx.strokeStyle = `rgba(${rgb.c},${(1 - d / mD) * 0.55})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
      }
      ctx.fillStyle = `rgba(${A},.75)`;
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, 7); ctx.fill();
    }
  }

  function drawFx(dt) {
    fctx.clearRect(0, 0, W, H);
    // cursor trail
    if (fine && !reduce) {
      const now = performance.now();
      while (trail.length && now - trail[0].t > 380) trail.shift();
      for (let i = 1; i < trail.length; i++) {
        const age = (now - trail[i].t) / 380;
        fctx.strokeStyle = `rgba(${rgb.a},${(1 - age) * 0.7})`;
        fctx.lineWidth = (1 - age) * 3;
        fctx.lineCap = 'round';
        fctx.beginPath(); fctx.moveTo(trail[i - 1].x, trail[i - 1].y); fctx.lineTo(trail[i].x, trail[i].y); fctx.stroke();
      }
    }
    // shockwaves
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life -= dt * 0.0013; r.r += dt * 0.55;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      fctx.strokeStyle = `rgba(${r.col},${r.life * .8})`; fctx.lineWidth = 2 + r.life * 2;
      fctx.beginPath(); fctx.arc(r.x, r.y, r.r, 0, 7); fctx.stroke();
      fctx.strokeStyle = `rgba(${r.col},${r.life * .3})`; fctx.lineWidth = 1;
      fctx.beginPath(); fctx.arc(r.x, r.y, r.r * .72, 0, 7); fctx.stroke();
    }
    // sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt * 0.0016;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.vx *= 0.965; s.vy *= 0.965; s.vy += 0.02;
      s.x += s.vx * dt * 0.06; s.y += s.vy * dt * 0.06;
      fctx.strokeStyle = `rgba(${s.col},${s.life})`; fctx.lineWidth = 2;
      fctx.beginPath(); fctx.moveTo(s.x, s.y); fctx.lineTo(s.x - s.vx * 3.2, s.y - s.vy * 3.2); fctx.stroke();
    }
  }

  function burst(x, y) {
    if (reduce) return;
    rings.push({ x, y, r: 6, life: 1, col: rgb.a });
    setTimeout(() => rings.push({ x, y, r: 4, life: .8, col: rgb.c }), 90);
    const cols = [rgb.a, rgb.b, rgb.c];
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: .7 + Math.random() * .6, col: cols[i % 3] });
    }
    for (const n of nodes) {
      const dx = n.x - x, dy = n.y - y, d = Math.hypot(dx, dy);
      if (d < 320 && d > 1) { const f = (1 - d / 320) * 7; n.vx += dx / d * f; n.vy += dy / d * f; }
    }
  }

  let last = performance.now(), running = true;
  function frame(now) {
    const dt = Math.min(now - last, 50); last = now;
    if (!document.hidden && running) {
      bctx.clearRect(0, 0, W, H);
      globe.rot += dt * 0.00018 + (mouse.seen ? (mouse.x / W - .5) * dt * 0.00008 : 0);
      globe.tilt = 0.38 + (mouse.seen ? (mouse.y / H - .5) * 0.18 : 0);
      drawNetwork(dt);
      drawGlobe(now);
      drawFx(dt);
      cursorFrame();
      if (matrixOn) matrixFrame(now);
    }
    requestAnimationFrame(frame);
  }

  /* --------------------------------------------------------------- cursor */
  const dot = $('.cursor-dot'), ring = $('.cursor-ring');
  const cur = { x: mouse.x, y: mouse.y, rx: mouse.x, ry: mouse.y };
  function cursorFrame() {
    if (!root.classList.contains('has-cursor')) return;
    cur.rx = lerp(cur.rx, mouse.x, .2); cur.ry = lerp(cur.ry, mouse.y, .2);
    dot.style.transform = `translate3d(${mouse.x}px,${mouse.y}px,0)`;
    ring.style.transform = `translate3d(${cur.rx}px,${cur.ry}px,0)`;
  }
  if (fine && !reduce) root.classList.add('has-cursor');

  const HOVER_SEL = 'a,button,input,textarea,[data-magnetic],.tech-item,.gal-thumb,.menu-link,.gal-slide .fg,.exp-item,.tag';
  addEventListener('pointermove', e => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true;
    if (fine) { trail.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (trail.length > 40) trail.shift(); }
    telPos();
    const t = e.target;
    root.classList.toggle('cursor-hover', !!(t.closest && t.closest(HOVER_SEL)));
  }, { passive: true });
  addEventListener('pointerdown', e => {
    root.classList.add('cursor-down');
    if (!e.target.closest('input,textarea')) burst(e.clientX, e.clientY);
  });
  addEventListener('pointerup', () => root.classList.remove('cursor-down'));

  /* ---------------------------------------------- tilt / spotlight / magnet */
  const TILT = '.expertise-card,.featured-project-card,.test-card,.cert-card,.beyond-card,.about-stat';
  const SPOT = TILT + ',.exp-card,.architecture-case,.repo-card,.tech-item';
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest(SPOT);
    if (c) {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
      if (fine && c.classList.contains('tilt') && !reduce) {
        c.style.setProperty('--ry', ((x / r.width - .5) * 9).toFixed(2) + 'deg');
        c.style.setProperty('--rx', ((.5 - y / r.height) * 9).toFixed(2) + 'deg');
      }
    }
    const m = e.target.closest && e.target.closest('[data-magnetic]');
    if (m && fine && !reduce) {
      const r = m.getBoundingClientRect();
      m.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * .25).toFixed(1)}px,${((e.clientY - r.top - r.height / 2) * .35).toFixed(1)}px)`;
    }
  }, { passive: true });
  document.addEventListener('pointerout', e => {
    const c = e.target.closest && e.target.closest('.tilt');
    if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }
    const m = e.target.closest && e.target.closest('[data-magnetic]');
    if (m && !m.contains(e.relatedTarget)) m.style.transform = '';
  });

  /* hero portrait parallax */
  const portrait = $('#portrait');
  addEventListener('pointermove', e => {
    if (!portrait || !fine || reduce) return;
    const nx = e.clientX / W - .5, ny = e.clientY / H - .5;
    portrait.style.transform = `perspective(900px) rotateY(${nx * 10}deg) rotateX(${-ny * 8}deg)`;
  }, { passive: true });
  if (portrait) portrait.style.transition = 'transform .25s ease-out';

  /* ----------------------------------------------------------------- HUD */
  const topbar = $('#topbar'), progress = $('#progress'), toTop = $('#toTop');
  const sections = $$('main section[id]');
  const dotLinks = $$('#sideDots a'), menuLinks = $$('.menu-link');
  const telScroll = $('#telScroll'), telSec = $('#telSec'), telPosEl = $('#telPos');
  let activeId = '';
  function telPos() { if (telPosEl) telPosEl.textContent = String(Math.round(mouse.x)).padStart(4, '0') + ' : ' + String(Math.round(mouse.y)).padStart(4, '0'); }

  function onScroll() {
    const sy = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const pct = clamp(sy / max, 0, 1);
    progress.style.transform = `scaleX(${pct})`;
    topbar.classList.toggle('scrolled', sy > 30);
    toTop.classList.toggle('show', sy > innerHeight * .8);
    if (telScroll) telScroll.textContent = String(Math.round(pct * 100)).padStart(3, '0');
    let id = sections[0] ? sections[0].id : '';
    for (const s of sections) { if (s.getBoundingClientRect().top <= innerHeight * .4) id = s.id; }
    if (id !== activeId) {
      activeId = id;
      dotLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
      menuLinks.forEach(a => a.classList.toggle('current', a.getAttribute('href') === '#' + id));
      const s = document.getElementById(id);
      if (telSec && s) telSec.textContent = (s.dataset.label || id).toUpperCase();
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));

  // clock (IST)
  const clock = $('#clock');
  function tick() { if (clock) clock.textContent = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false }); }
  tick(); setInterval(tick, 1000);

  /* ----------------------------------------------------------------- menu */
  const menuBtn = $('#menuBtn');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open); menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  menuBtn.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  $$('.menu-link').forEach(a => {
    a.addEventListener('click', () => setMenu(false));
    const span = $('span', a);
    a.addEventListener('mouseenter', () => scramble(span, 450));
  });

  /* --------------------------------------------------------- accent theme */
  function setAccent(name, silent) {
    root.setAttribute('data-accent', name); store.set('anil-accent', name);
    $$('.accent-picker button').forEach(b => b.classList.toggle('on', b.dataset.a === name));
    readColors();
    if (!silent) toast('accent → ' + name);
  }
  $$('.accent-picker button').forEach(b => b.addEventListener('click', () => setAccent(b.dataset.a)));

  /* ---------------------------------------------------- smooth anchors / fx */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1); if (!id) return;
    const t = document.getElementById(id); if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + id);
    if (t.classList.contains('architecture-case')) { t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }
  });

  /* --------------------------------------------------------------- reveal */
  function prepReveal() {
    const groups = ['.expertise-grid', '.featured-project-grid', '.about-stats', '.test-grid', '.cert-grid', '.beyond-grid', '.edu-timeline', '.contact-links', '.hero-metrics'];
    groups.forEach(sel => {
      const c = $(sel); if (!c) return;
      c.classList.remove('reveal');
      Array.from(c.children).forEach((ch, i) => { ch.classList.add('reveal'); ch.style.setProperty('--d', Math.min(i, 9) * 70 + 'ms'); });
    });
    $$('.architecture-case, .github-grid, .tech-categories, .gallery, .section-subtitle, .travel-intro').forEach(el => el.classList.add('reveal'));
    $$(TILT).forEach(el => el.classList.add('tilt'));
    $$('.section-title').forEach(t => { t.classList.add('reveal'); if (!t.children.length && t.textContent.length < 44) t.classList.add('scr'); });
    $$('.section-eyebrow').forEach(t => t.classList.add('scr'));
    if (!('IntersectionObserver' in window)) { $$('.reveal').forEach(el => el.classList.add('in', 'done')); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        const el = en.target; el.classList.add('in'); io.unobserve(el);
        setTimeout(() => el.classList.add('done'), 1500);
        if (el.classList.contains('scr')) scramble(el, 650);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -8% 0px' });
    $$('.reveal, .section-eyebrow.scr').forEach(el => io.observe(el));
  }

  /* ------------------------------------------------------------- counters */
  function counters() {
    $$('.metric-num[data-target]').forEach(el => {
      const target = +el.dataset.target, out = $('.counter', el); if (!out) return;
      if (reduce) { out.textContent = target; return; }
      const t0 = performance.now(), dur = 1600;
      (function step(now) {
        const p = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 4);
        out.textContent = Math.round(target * e);
        if (p < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  /* --------------------------------------------------------------- typing */
  function typing() {
    const el = $('#heroType'); if (!el) return;
    const words = ['Senior Software Engineer', '.NET Full Stack Engineer · C# · ASP.NET Core', 'Python · FastAPI · Pandas · Pydantic', 'Generative AI · LLMs · RAG · Claude Code', 'Banking · Insurance · FinTech Systems'];
    if (reduce) { el.textContent = words[0]; return; }
    let w = 0, i = 0, del = false;
    (function loop() {
      const word = words[w];
      i += del ? -1 : 1; el.textContent = '> ' + word.slice(0, i);
      let d = del ? 28 : 62;
      if (!del && i === word.length) { del = true; d = 1700; }
      else if (del && i === 0) { del = false; w = (w + 1) % words.length; d = 350; }
      setTimeout(loop, d);
    })();
  }

  /* ---------------------------------------------------------- tech filter */
  function techFilter() {
    const btns = $$('.tech-cat-btn'), items = $$('.tech-item'), count = $('#techCount');
    function apply(cat) {
      let n = 0;
      items.forEach(it => {
        const show = cat === 'all' || it.dataset.cat === cat;
        it.classList.toggle('hide', !show);
        it.classList.remove('pop');
        if (show) { it.style.setProperty('--d', Math.min(n, 24) * 18 + 'ms'); void it.offsetWidth; it.classList.add('pop'); n++; }
      });
      if (count) count.textContent = n;
    }
    btns.forEach(b => b.addEventListener('click', () => { btns.forEach(x => x.classList.toggle('active', x === b)); apply(b.dataset.cat); }));
    if (count) count.textContent = items.length;
  }

  /* ------------------------------------------------- experience collapsing */
  function expLogs() {
    $$('.exp-card-resp').forEach(list => {
      const n = $$('li', list).length;
      if (n <= 4) { list.classList.add('open'); list.style.maxHeight = 'none'; return; }
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'log-toggle';
      btn.innerHTML = '<i>▸</i><span>Expand execution log</span><span>· ' + n + ' entries</span>';
      btn.setAttribute('aria-expanded', 'false');
      list.after(btn);
      btn.addEventListener('click', () => {
        const open = !list.classList.contains('open');
        if (open) {
          list.style.maxHeight = list.scrollHeight + 'px'; list.classList.add('open');
          setTimeout(() => { list.style.maxHeight = 'none'; }, 950);
        } else {
          list.style.maxHeight = list.scrollHeight + 'px'; void list.offsetHeight;
          list.classList.remove('open'); list.style.maxHeight = '';
        }
        btn.classList.toggle('open', open); btn.setAttribute('aria-expanded', open);
        $('span', btn).textContent = open ? 'Collapse execution log' : 'Expand execution log';
      });
    });
  }

  /* ----------------------------------------------------------- cert filter */
  function certFilter() {
    const wrap = $('#certFilter'); if (!wrap) return;
    const cards = $$('.cert-card'), map = {};
    cards.forEach(c => {
      const b = $('.cert-issuer-badge', c); if (!b) return;
      let name = b.textContent.replace(/^[^A-Za-z]+/, '').trim().replace(/^in\s+/, '');
      c.dataset.issuer = name; map[name] = (map[name] || 0) + 1;
    });
    const mk = (label, key, n, on) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label + ' · ' + n; b.dataset.k = key; if (on) b.className = 'on';
      b.addEventListener('click', () => {
        $$('button', wrap).forEach(x => x.classList.toggle('on', x === b));
        cards.forEach(c => c.classList.toggle('hide', key !== 'all' && c.dataset.issuer !== key));
      });
      wrap.appendChild(b);
    };
    mk('All', 'all', cards.length, true);
    Object.keys(map).forEach(k => mk(k, k, map[k]));
  }

  /* --------------------------------------------------------------- GitHub */
  function github() {
    const user = 'AnilARR', size = 6; let repos = [], page = 0;
    const box = $('#githubRepos'), prev = $('#githubPrev'), next = $('#githubNext');
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
    function controls() {
      const pages = Math.max(1, Math.ceil(repos.length / size));
      prev.disabled = page <= 0; next.disabled = page >= pages - 1;
    }
    function message(title, msg, link = true) {
      box.replaceChildren();
      const c = el('article', 'repo-card github-status-card'); c.setAttribute('role', 'status');
      c.append(el('div', 'repo-type', 'GitHub'), el('h3', 'repo-name', title), el('p', 'repo-desc', msg));
      if (link) { const a = el('a', 'repo-link', 'Open GitHub profile →'); a.href = 'https://github.com/' + user; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.append(a); }
      box.append(c); controls();
    }
    function render() {
      box.replaceChildren();
      repos.slice(page * size, (page + 1) * size).forEach((r, i) => {
        const c = el('article', 'repo-card tilt'); c.style.animationDelay = i * 70 + 'ms';
        c.append(el('div', 'repo-type', r.language || 'Repository'), el('h3', 'repo-name', r.name || 'Untitled repository'), el('p', 'repo-desc', r.description || 'Explore this project on GitHub.'));
        const meta = el('div', 'repo-meta');
        meta.append(el('span', '', '★ ' + (r.stargazers_count ?? 0) + ' stars'), el('span', '', '⑂ ' + (r.forks_count ?? 0) + ' forks'));
        const u = r.updated_at ? new Date(r.updated_at) : null;
        meta.append(el('span', '', u && !isNaN(u) ? 'Updated ' + u.toLocaleDateString(undefined, { year: 'numeric', month: 'short' }) : 'Update date unavailable'));
        c.append(meta);
        if (r.topics && r.topics.length) { const s = el('div', 'repo-stack'); r.topics.slice(0, 4).forEach(t => s.append(el('span', 'stack-pill', t))); c.append(s); }
        const a = el('a', 'repo-link', 'View Repository →'); a.href = r.html_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.append(a);
        box.append(c);
      });
      controls();
    }
    async function load() {
      message('Loading repositories…', 'Connecting to AnilARR’s public GitHub profile.', false);
      try {
        const res = await fetch('https://api.github.com/users/' + user + '/repos?sort=updated&per_page=100&type=owner', { headers: { Accept: 'application/vnd.github+json' } });
        if (!res.ok) {
          if (res.status === 403 || res.status === 429) throw new Error('GitHub’s API rate limit has been reached. Please open the profile directly to browse the projects.');
          if (res.status === 404) throw new Error('The GitHub username could not be found.');
          throw new Error('GitHub returned an error (' + res.status + ').');
        }
        const data = await res.json();
        if (!Array.isArray(data)) throw new Error('GitHub returned an unexpected response.');
        repos = data.filter(r => !r.fork && !r.archived && r.html_url).sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0) || new Date(b.updated_at) - new Date(a.updated_at));
        page = 0;
        if (!repos.length) return message('No public projects found', 'There are currently no public, non-fork repositories to display.');
        render();
      } catch (err) {
        message('Projects could not be loaded', err.message + ' This can happen when the portfolio is opened offline or the GitHub API is temporarily unavailable.');
      }
    }
    prev.addEventListener('click', () => { if (page > 0) { page--; render(); } });
    next.addEventListener('click', () => { if ((page + 1) * size < repos.length) { page++; render(); } });
    controls();
    // fetch lazily when the section nears the viewport
    const sec = $('#github');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '600px' });
      io.observe(sec);
    } else load();
  }

  /* -------------------------------------------------------------- gallery */
  function gallery() {
    const slides = $$('.gal-slide'), thumbs = $$('.gal-thumb'), N = slides.length; if (!N) return;
    const strip = $('#galStrip'), cnt = $('#travelCurrent'), prog = $('#galProgress'), playBtn = $('#galPlay'), stage = $('#galStage');
    const lb = $('#lightbox'), lbImg = $('img', lb);
    let i = 0, auto = !reduce, visible = false, timer = null;
    const load = k => { const s = slides[(k + N) % N]; if (s.dataset.loaded) return; s.dataset.loaded = '1'; $$('img', s).forEach(im => { im.src = s.dataset.src; }); };
    function restartProgress() {
      clearTimeout(timer);
      prog.style.transition = 'none'; prog.style.transform = 'scaleX(0)'; void prog.offsetWidth;
      if (auto && visible) { prog.style.transition = 'transform 5s linear'; prog.style.transform = 'scaleX(1)'; timer = setTimeout(() => go(i + 1), 5000); }
    }
    function go(k) {
      i = (k + N) % N;
      slides.forEach((s, n) => { s.classList.toggle('active', n === i); s.setAttribute('aria-hidden', n !== i); });
      thumbs.forEach((t, n) => t.classList.toggle('on', n === i));
      load(i); load(i + 1); load(i - 1);
      cnt.textContent = String(i + 1).padStart(2, '0');
      const t = thumbs[i]; strip.scrollTo({ left: t.offsetLeft - strip.clientWidth / 2 + t.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
      restartProgress();
    }
    $('#travelPrev').addEventListener('click', () => go(i - 1));
    $('#travelNext').addEventListener('click', () => go(i + 1));
    thumbs.forEach(t => t.addEventListener('click', () => go(+t.dataset.i)));
    playBtn.addEventListener('click', () => {
      auto = !auto; playBtn.setAttribute('aria-pressed', auto); playBtn.textContent = auto ? '❚❚ Auto' : '▶ Auto'; restartProgress();
    });
    playBtn.textContent = auto ? '❚❚ Auto' : '▶ Auto'; playBtn.setAttribute('aria-pressed', auto);
    stage.tabIndex = 0;
    stage.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
    let sx = null;
    stage.addEventListener('pointerdown', e => { sx = e.clientX; });
    stage.addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); });
    stage.addEventListener('click', e => {
      if (!e.target.classList.contains('fg')) return;
      lbImg.src = slides[i].dataset.src; lb.classList.add('open');
    });
    const closeLb = () => lb.classList.remove('open');
    lb.addEventListener('click', closeLb); $('#lbClose').addEventListener('click', closeLb);
    addEventListener('keydown', e => { if (e.key === 'Escape') closeLb(); });
    load(0); load(1);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => { visible = es[0].isIntersecting; restartProgress(); }, { threshold: 0.25 }).observe($('#gallery'));
    } else visible = true;
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else restartProgress(); });
  }

  /* -------------------------------------------------------------- contact */
  function contact() {
    const btn = $('#sendBtn'), status = $('#formStatus'); if (!btn) return;
    const val = id => $('#' + id).value.trim();
    ['c_name', 'c_email'].forEach(id => $('#' + id).addEventListener('input', e => e.target.closest('.form-group').classList.remove('err')));
    btn.addEventListener('click', () => {
      const name = val('c_name'), email = val('c_email'), phone = val('c_phone'), company = val('c_company'), message = val('c_message');
      let bad = false;
      [['c_name', name], ['c_email', /^\S+@\S+\.\S+$/.test(email) ? email : '']].forEach(([id, v]) => {
        const g = $('#' + id).closest('.form-group'); g.classList.toggle('err', !v); if (!v) bad = true;
      });
      if (bad) { status.className = 'form-status bad'; status.textContent = '! error: please enter your name and a valid email.'; return; }
      const subject = encodeURIComponent('Portfolio Inquiry from ' + name);
      const body = encodeURIComponent('Name: ' + name + '\nEmail: ' + email + '\n' + (phone ? 'Phone: ' + phone + '\n' : '') + (company ? 'Company: ' + company + '\n' : '') + '\nMessage:\n' + message);
      const label = $('span', btn);
      const steps = ['encrypting payload…', 'opening secure channel…', 'transmitting…'];
      status.className = 'form-status'; label.textContent = 'Transmitting';
      let k = 0;
      const iv = setInterval(() => {
        if (k < steps.length) { status.textContent = '> ' + steps[k++]; return; }
        clearInterval(iv);
        status.className = 'form-status ok'; status.textContent = '✓ done — your email client should open now.';
        label.textContent = 'Opening Email Client ✓';
        burst(btn.getBoundingClientRect().left + btn.offsetWidth / 2, btn.getBoundingClientRect().top);
        window.location.href = 'mailto:anilrathod.ar716@gmail.com?subject=' + subject + '&body=' + body;
        setTimeout(() => { label.textContent = 'Send Message'; }, 3000);
      }, 520);
    });
  }

  /* ---------------------------------------------------------- matrix rain */
  const mc = $('#matrix'), mctx = mc.getContext('2d');
  let matrixOn = false, drops = [];
  const MCH = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF{}<>/=;';
  function initMatrix() {
    mc.width = W; mc.height = H;
    drops = Array.from({ length: Math.ceil(W / 18) }, () => Math.random() * -50);
  }
  function matrixFrame() {
    mctx.fillStyle = 'rgba(0,8,0,.12)'; mctx.fillRect(0, 0, W, H);
    mctx.font = '16px "JetBrains Mono", monospace';
    drops.forEach((y, i) => {
      const ch = MCH[(Math.random() * MCH.length) | 0];
      mctx.fillStyle = Math.random() > .96 ? '#eaffea' : '#18ff6d';
      mctx.fillText(ch, i * 18, y * 18);
      drops[i] = (y * 18 > H && Math.random() > .975) ? 0 : y + 1;
    });
  }
  function setMatrix(on) {
    matrixOn = on; root.classList.toggle('matrix-on', on);
    if (on) { initMatrix(); mctx.fillStyle = '#000'; mctx.fillRect(0, 0, W, H); toast('wake up, anil… (click or Esc to exit)'); }
  }
  mc.addEventListener('click', () => setMatrix(false));

  /* ------------------------------------------------------------- terminal */
  const term = $('#term'), tout = $('#termOut'), tin = $('#termIn'), tsug = $('#termSugg');
  const hist = []; let hi = 0;
  const SEC = { about: 'about', expertise: 'expertise', projects: 'featured-projects', experience: 'experience', skills: 'technology', github: 'github', awards: 'testimonials', education: 'education', certs: 'certifications', certifications: 'certifications', hobbies: 'beyond', travel: 'travel', contact: 'contact', home: 'hero' };
  const LINKS = { resume: 'https://drive.google.com/file/d/1MWuKUV-iUnVL9RCOoygH-LE2pmSTW9-d/view?usp=drive_link', linkedin: 'https://www.linkedin.com/in/anil-rathod-981bb612a/', github: 'https://github.com/AnilARR', email: 'mailto:anilrathod.ar716@gmail.com' };
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  function print(html, cls) { const d = document.createElement('div'); if (cls) d.className = cls; d.innerHTML = html; tout.append(d); tout.scrollTop = tout.scrollHeight; }
  const CMDS = {
    help() { print('<span class="hl">available commands</span>\n  help              show this list\n  whoami            who is Anil?\n  ls                list sections\n  goto &lt;section&gt;    jump to a section (about, projects, experience, skills…)\n  stack             core tech stack\n  exp               experience summary\n  certs             credentials count\n  contact           how to reach me\n  open &lt;target&gt;     resume | linkedin | github | email\n  theme &lt;name&gt;      cyan | magenta | lime | amber\n  matrix            enter the matrix\n  sudo hire anil    …try it\n  clear / exit'); },
    whoami() { print('<span class="ok">anil.rathod</span> — Senior Software Engineer · .NET · Python · AI\n6 years across banking, insurance &amp; financial services. Based in Pune, India. Open to remote, hybrid &amp; on-site roles worldwide.'); },
    ls() { print(Object.keys(SEC).filter(k => k !== 'certifications').map(k => '<span class="pr">▸</span> ' + k).join('\n')); },
    stack() { print('<span class="hl">.NET</span>    C# · .NET 8/10 · ASP.NET Core · EF Core · Dapper\n<span class="hl">Python</span>  FastAPI · Pandas · Pydantic · SQLAlchemy · Pytest\n<span class="hl">AI</span>      OpenAI API · RAG · LangChain · LangGraph · pgvector · Claude Code · MCP\n<span class="hl">Data</span>    SQL Server · PostgreSQL · Oracle · Sybase · SSIS · SSRS · Databricks\n<span class="hl">Cloud</span>   Azure · AWS · Docker · Kafka · Jenkins · GitHub Actions · GitLab CI/CD'); },
    exp() { print('<span class="ok">●</span> Intellias India — .NET Engineer · Sep 2025 – Present (BLME, ReconDesk)\n  Pinnacle Technology — .NET Core Developer · Apr 2024 – Aug 2025 (ICICI Lombard BANCA)\n  Paramatrix Technologies — Software Engineer · Jan 2021 – Apr 2024 (Kotak, ICRA)'); },
    certs() { print('<span class="ok">' + $$('.cert-card').length + '</span> credentials — Anthropic, OpenAI, Databricks, Microsoft, Udemy, HackerRank &amp; more.'); setTimeout(() => go('certifications'), 400); },
    contact() { print('email    <a href="mailto:anilrathod.ar716@gmail.com">anilrathod.ar716@gmail.com</a>\nlinkedin <a href="' + LINKS.linkedin + '" target="_blank" rel="noopener">anil-rathod-981bb612a</a>\ngithub   <a href="' + LINKS.github + '" target="_blank" rel="noopener">AnilARR</a>'); },
    clear() { tout.innerHTML = ''; },
    exit() { setTerm(false); },
    matrix() { setTerm(false); setMatrix(true); },
    goto(arg) {
      const id = SEC[(arg || '').toLowerCase()];
      if (!id) return print('<span class="er">unknown section: ' + esc(arg || '') + '</span> — try <span class="hl">ls</span>');
      print('<span class="ok">navigating → ' + id + '</span>'); setTimeout(() => { setTerm(false); go(id); }, 350);
    },
    open(arg) {
      const u = LINKS[(arg || '').toLowerCase()];
      if (!u) return print('<span class="er">usage: open resume|linkedin|github|email</span>');
      print('<span class="ok">opening ' + arg + '…</span>');
      if (u.startsWith('mailto')) location.href = u; else window.open(u, '_blank', 'noopener');
    },
    theme(arg) {
      const a = (arg || '').toLowerCase();
      if (!['cyan', 'magenta', 'lime', 'amber'].includes(a)) return print('<span class="er">usage: theme cyan|magenta|lime|amber</span>');
      setAccent(a, true); print('<span class="ok">accent set to ' + a + '</span>');
    },
    sudo(arg) {
      if ((arg || '').toLowerCase().replace(/\s+/g, ' ') === 'hire anil') { print('<span class="ok">[sudo] permission granted ✓</span>\nOffer letter pending… opening contact channel.'); burst(innerWidth / 2, innerHeight / 2); setTimeout(() => { setTerm(false); go('contact'); }, 1200); }
      else print('<span class="er">sudo: try "sudo hire anil"</span>');
    }
  };
  function go(id) { const t = document.getElementById(id); if (t) t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
  function run(line) {
    const raw = line.trim(); if (!raw) return;
    print('<span class="pr">anil@nexus:~$</span> <span class="cmd">' + esc(raw) + '</span>');
    hist.push(raw); hi = hist.length;
    const [cmd, ...rest] = raw.split(/\s+/); const fn = CMDS[cmd.toLowerCase()];
    if (fn) fn(rest.join(' ')); else print('<span class="er">command not found: ' + esc(cmd) + '</span> — type <span class="hl">help</span>');
  }
  function setTerm(open) {
    term.classList.toggle('open', open);
    if (open) { setTimeout(() => tin.focus(), 60); if (!tout.children.length) { print('<span class="hl">NEXUS TERMINAL v1.0</span> — type <span class="ok">help</span> to begin. Press Esc to close.'); } }
    else tin.blur();
  }
  ['help', 'whoami', 'ls', 'stack', 'exp', 'contact', 'matrix'].forEach(c => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = c; b.addEventListener('click', () => { run(c); tin.focus(); }); tsug.append(b);
  });
  tin.addEventListener('keydown', e => {
    if (e.key === 'Enter') { run(tin.value); tin.value = ''; }
    else if (e.key === 'ArrowUp') { if (hi > 0) tin.value = hist[--hi]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { hi = Math.min(hi + 1, hist.length); tin.value = hist[hi] || ''; e.preventDefault(); }
    else if (e.key === 'Tab') {
      e.preventDefault(); const v = tin.value.toLowerCase(); if (!v) return;
      const m = Object.keys(CMDS).filter(c => c.startsWith(v)); if (m.length === 1) tin.value = m[0] + ' ';
    }
  });
  term.addEventListener('click', e => { if (e.target === term) setTerm(false); });
  $('#termBtn').addEventListener('click', () => setTerm(!term.classList.contains('open')));

  /* keyboard shortcuts + konami */
  const KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let kp = 0;
  addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA)$/.test((e.target.tagName || ''));
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setTerm(!term.classList.contains('open')); return; }
    if (e.key === 'Escape') { setTerm(false); setMenu(false); if (matrixOn) setMatrix(false); return; }
    if (typing) return;
    if (e.key === '/' ) { e.preventDefault(); setTerm(true); return; }
    kp = (e.key === KON[kp] || e.key.toLowerCase() === KON[kp]) ? kp + 1 : (e.key === KON[0] ? 1 : 0);
    if (kp === KON.length) { kp = 0; setMatrix(!matrixOn); }
  });

  /* ----------------------------------------------------------------- boot */
  let started = false;
  function start() {
    if (started) return; started = true;
    root.classList.add('ready');
    counters(); typing();
  }
  function boot() {
    const el = $('#boot'), log = $('#bootLog'), bar = $('#bootBar');
    let seen = null; try { seen = sessionStorage.getItem('anil-booted'); } catch (e) { /* ignore */ }
    if (!el || seen || reduce) { if (el) el.classList.add('done'); start(); return; }
    const lines = [
      ['> mounting /dev/portfolio', 'OK'], ['> loading .NET 10 runtime', 'OK'], ['> spinning up python::fastapi', 'OK'],
      ['> connecting neural mesh', 'OK'], ['> calibrating 3D globe — locking Pune 18.52°N', 'OK'], ['> compiling holographic UI', 'OK'], ['> access: GRANTED', 'READY']
    ];
    let i = 0, finished = false;
    function finish() {
      if (finished) return; finished = true;
      bar.style.width = '100%'; el.classList.add('done'); try { sessionStorage.setItem('anil-booted', '1'); } catch (e) { /* ignore */ }
      setTimeout(start, 250);
    }
    (function next() {
      if (finished) return;
      if (i >= lines.length) { setTimeout(finish, 450); return; }
      const [t, s] = lines[i++];
      log.innerHTML += esc(t) + ' <span class="ok">[' + s + ']</span>\n';
      bar.style.width = Math.round(i / lines.length * 100) + '%';
      setTimeout(next, 210);
    })();
    el.addEventListener('click', finish);
    addEventListener('keydown', finish, { once: true });
  }

  /* ----------------------------------------------------------------- init */
  function init() {
    readColors();
    const saved = store.get('anil-accent'); setAccent(['cyan', 'magenta', 'lime', 'amber'].includes(saved) ? saved : 'amber', true);
    resize(); addEventListener('resize', () => { resize(); onScroll(); });
    prepReveal(); techFilter(); expLogs(); certFilter(); github(); gallery(); contact();
    const y = $('#current-year'); if (y) y.textContent = new Date().getFullYear();
    onScroll(); telPos();
    requestAnimationFrame(frame);
    if (reduce) { /* single static frame is enough; loop still cheap */ }
    boot();
    window.addEventListener('hashchange', () => { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
