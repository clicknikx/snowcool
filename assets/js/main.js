/* =========================================================
   SNOWCOOL INDIA — motion engine
   GSAP + ScrollTrigger + Lenis. Canvas systems:
   - Flow:  airflow streamlines (potential flow around the pipe)
   - Pipe:  insulated copper line built up layer by layer
   - Fire:  Cisbond FR 802 fire test
   SVG systems: air path (ch. 05), VB 30 build-up (ch. 07)
   ========================================================= */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const mq = q => matchMedia(q).matches;
  const reduced = mq('(prefers-reduced-motion: reduce)');
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const canHover = mq('(hover: hover) and (pointer: fine)');
  const small = () => innerWidth <= 760;
  const lowPower = mq('(max-width: 760px)') || (navigator.hardwareConcurrency || 8) <= 4;
  const DPR = Math.min(devicePixelRatio || 1, lowPower ? 1.5 : 2);
  const TAU = Math.PI * 2;

  if (reduced) root.classList.add('reduced');
  if (!hasGSAP) root.classList.add('no-js');
  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
  }

  // the loader plays once per browser session
  let seen = false;
  try { seen = sessionStorage.getItem('sc-seen') === '1'; sessionStorage.setItem('sc-seen', '1'); } catch (e) { /* storage blocked */ }
  if (seen) root.classList.add('seen');

  $$('[data-year]').forEach(e => (e.textContent = new Date().getFullYear()));

  /* ---------- split headings into words ---------- */
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  $$('[data-split]').forEach(el => {
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.innerHTML = text.split(/\s+/)
      .map(w => `<span class="w" aria-hidden="true"><span class="wi">${esc(w)}</span></span>`)
      .join(' ');
  });

  /* ---------- smooth scroll (wheel only; touch stays native) ---------- */
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ duration: 1.1, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    if (hasGSAP) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  /* =========================================================
     NAV · DRAWER · PROGRESS · MOBILE ACTION BAR
     ========================================================= */
  const nav = $('[data-nav]');
  const burger = $('[data-burger]');
  const drawer = $('[data-drawer]');
  const bar = $('.progress i');
  const mcta = $('[data-mcta]');
  const heroEl = $('.hero');
  const contactEl = $('#contact');
  let drawerOpen = false;

  const setDrawer = open => {
    drawerOpen = open;
    drawer.classList.toggle('is-open', open);
    nav.classList.toggle('is-menu', open);
    if (open) drawer.removeAttribute('inert'); else drawer.setAttribute('inert', '');
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) nav.classList.remove('is-hidden');
    if (lenis) open ? lenis.stop() : lenis.start();
    else document.body.style.overflow = open ? 'hidden' : '';
    updateMcta();
  };
  burger.addEventListener('click', () => setDrawer(!drawerOpen));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && drawerOpen) { setDrawer(false); burger.focus(); }
  });

  function updateMcta() {
    if (!mcta) return;
    const past = scrollY > heroEl.offsetHeight * .55;
    const c = contactEl.getBoundingClientRect();
    const atContact = c.top < innerHeight * .92 && c.bottom > 0;
    mcta.classList.toggle('is-on', past && !atContact && !drawerOpen);
  }

  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (!drawerOpen) {
      if (y > lastY + 4 && y > 320) nav.classList.add('is-hidden');
      else if (y < lastY - 4) nav.classList.remove('is-hidden');
    }
    lastY = y;
    updateMcta();
  };
  addEventListener('scroll', onScroll, { passive: true });

  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    const t = id.length > 1 && $(id);
    if (!t) return;
    e.preventDefault();
    if (drawerOpen) setDrawer(false);
    if (lenis) lenis.scrollTo(id === '#top' ? 0 : t, { offset: -8, duration: 1.4 });
    else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  }));

  /* current section → desktop link highlight + mobile chapter label */
  (function sections() {
    const links = $$('[data-navlink]');
    const no = $('[data-nav-no]'), name = $('[data-nav-name]');
    let current = null;
    const show = sec => {
      if (sec === current) return;
      current = sec;
      links.forEach(a => a.classList.toggle('is-active', a.dataset.navlink === sec.id));
      if (sec.dataset.chapter) {
        const changed = nav.classList.contains('has-chapter') && no.textContent !== sec.dataset.chapter;
        no.textContent = sec.dataset.chapter;
        name.textContent = sec.dataset.name;
        nav.classList.add('has-chapter');
        if (changed && hasGSAP && !reduced) gsap.fromTo([no, name], { yPercent: 90, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .5, ease: 'expo.out', stagger: .04 });
      } else nav.classList.remove('has-chapter');
    };
    const io = new IntersectionObserver(entries => entries.forEach(en => en.isIntersecting && show(en.target)), { rootMargin: '-42% 0px -57% 0px' });
    $$('[data-chapter], [data-section]').forEach(s => io.observe(s));
  })();

  /* ---------- shared ticker for canvas modules ---------- */
  const modules = [];
  const tick = dt => modules.forEach(m => m.visible && m.frame(Math.min(dt, .05)));
  if (hasGSAP) gsap.ticker.add((t, d) => tick(d / 1000));
  else { let p = performance.now(); const loop = n => { tick((n - p) / 1000); p = n; requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  const watch = (m, el) => {
    m.visible = false;
    new IntersectionObserver(([en]) => (m.visible = en.isIntersecting), { rootMargin: '120px' }).observe(el);
  };

  /* =========================================================
     PIPE — copper → insulation → glass cloth → Cisbond VB 30
     ========================================================= */
  function Pipe(canvas) {
    const ctx = canvas.getContext('2d');
    const S = { cu: 0, ins: 0, cloth: 0, coat: 0, dry: 0, rot: 0 };
    const G = { rb: .20, rc: .26, ri: .54, rf: .575, rp: .612 };
    let W = 0, c = 0, u = 0;
    const heat = [], drops = [], cells = [], water = [];
    const mouse = { a: 0, near: 0 };
    const START = -Math.PI / 2;
    const HEAT_MAX = lowPower ? 150 : 260;

    for (let i = 0; i < (lowPower ? 220 : 340); i++) cells.push({ a: Math.random() * TAU, rr: Math.random(), s: .6 + Math.random() * 1.3 });
    for (let i = 0; i < 46; i++) water.push({ a: Math.random() * TAU, rr: .15 + Math.random() * .8, v: .4 + Math.random() * .9 });

    // woven glass-cloth texture
    const tile = document.createElement('canvas');
    tile.width = tile.height = 8;
    const tc = tile.getContext('2d');
    tc.fillStyle = '#EEF2F4'; tc.fillRect(0, 0, 8, 8);
    tc.fillStyle = '#C3CED6'; tc.fillRect(0, 1, 8, 2); tc.fillRect(0, 5, 8, 2);
    tc.fillStyle = 'rgba(140,156,168,.75)'; tc.fillRect(1, 0, 1.4, 8); tc.fillRect(5, 0, 1.4, 8);
    const cloth = ctx.createPattern(tile, 'repeat');

    function resize() {
      W = canvas.clientWidth;
      canvas.width = W * DPR; canvas.height = W * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      c = W / 2; u = (W / 2) * .86;
    }
    new ResizeObserver(resize).observe(canvas);
    resize();

    if (canHover) {
      canvas.parentElement.addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        const x = e.clientX - r.left - c, y = e.clientY - r.top - c;
        mouse.a = Math.atan2(y, x);
        mouse.near = Math.max(0, 1 - Math.hypot(x, y) / (W * .7));
      });
      canvas.parentElement.addEventListener('pointerleave', () => (mouse.near = 0));
    }

    const covered = (a, p) => { const n = ((a - START) % TAU + TAU) % TAU; return n <= p * TAU; };
    const ringSweep = (r0, r1, p, fill) => {
      if (p <= 0) return;
      const end = START + TAU * Math.min(p, 1);
      ctx.beginPath();
      ctx.arc(c, c, r1, START, end);
      ctx.arc(c, c, r0, end, START, true);
      ctx.closePath();
      ctx.fillStyle = fill; ctx.fill();
    };
    const head = (r, p) => {
      if (p <= 0 || p >= 1) return;
      const a = START + TAU * p, x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = '#E31C33'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.strokeStyle = 'rgba(227,28,51,.35)'; ctx.lineWidth = 1; ctx.stroke();
    };
    const spawnHeat = a => heat.push({ a: a ?? Math.random() * TAU, r: u * (1.02 + Math.random() * .12), v: -(u * (.28 + Math.random() * .3)), life: 1, bounced: false });

    let acc = 0;
    function frame(dt) {
      S.rot += dt * .06;
      if (!reduced) {
        acc += dt * ((lowPower ? 22 : 34) + mouse.near * 90);
        while (acc > 1) {
          acc--;
          const a = mouse.near > .1 && Math.random() < mouse.near ? mouse.a + (Math.random() - .5) * .9 : undefined;
          if (heat.length < HEAT_MAX) spawnHeat(a);
        }
      }
      ctx.clearRect(0, 0, W, W);

      /* drafting ring */
      ctx.save(); ctx.translate(c, c); ctx.rotate(S.rot);
      ctx.strokeStyle = 'rgba(17,26,33,.16)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * TAU, l = i % 10 === 0 ? 12 : 5, r = u;
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l));
      }
      ctx.stroke();
      ctx.setLineDash([2, 7]);
      ctx.beginPath(); ctx.arc(0, 0, u * 1.08, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.strokeStyle = 'rgba(17,26,33,.08)';
      ctx.beginPath(); ctx.moveTo(c - u * 1.15, c); ctx.lineTo(c + u * 1.15, c);
      ctx.moveTo(c, c - u * 1.15); ctx.lineTo(c, c + u * 1.15); ctx.stroke();

      /* heat particles */
      const rcPx = G.rc * u;
      const outPx = (S.coat > 0 ? G.rp : S.cloth > 0 ? G.rf : G.ri) * u;
      for (let i = heat.length - 1; i >= 0; i--) {
        const h = heat[i];
        h.r += h.v * dt;
        const insHere = S.ins > 0 && covered(h.a, S.ins);
        const barrier = insHere ? outPx : (S.cu > 0 && covered(h.a, S.cu) ? rcPx : G.rb * u);
        if (!h.bounced && h.r <= barrier) {
          if (insHere) { h.bounced = true; h.v = Math.abs(h.v) * .55; h.r = barrier; }
          else {
            if (S.cu > 0 && drops.length < 90 && S.dry < .5) drops.push({ a: h.a, s: 0, max: 2 + Math.random() * 3.6 });
            heat.splice(i, 1); continue;
          }
        }
        if (h.bounced) h.life -= dt * 1.4;
        if (h.life <= 0 || h.r > u * 1.3) { heat.splice(i, 1); continue; }
        const al = Math.min(1, (u * 1.14 - h.r) / (u * .2)) * h.life;
        ctx.fillStyle = h.bounced ? `rgba(244,138,107,${al * .8})` : `rgba(227,28,51,${al * .75})`;
        ctx.beginPath(); ctx.arc(c + Math.cos(h.a) * h.r, c + Math.sin(h.a) * h.r, h.bounced ? 1.6 : 1.9, 0, TAU); ctx.fill();
      }

      /* bore: chilled water */
      ctx.beginPath(); ctx.arc(c, c, G.rb * u, 0, TAU);
      const wg = ctx.createRadialGradient(c - u * .05, c - u * .05, 0, c, c, G.rb * u);
      wg.addColorStop(0, '#1B4A6B'); wg.addColorStop(1, '#0C2030');
      ctx.fillStyle = wg; ctx.fill();
      for (const w of water) {
        w.a += w.v * dt * 1.4;
        const r = w.rr * G.rb * u * .92;
        ctx.fillStyle = `rgba(95,168,211,${.35 + w.rr * .5})`;
        ctx.beginPath(); ctx.arc(c + Math.cos(w.a) * r, c + Math.sin(w.a) * r, 1.4, 0, TAU); ctx.fill();
      }

      /* copper */
      const cg = ctx.createRadialGradient(c - u * .1, c - u * .12, u * .05, c, c, G.rc * u);
      cg.addColorStop(0, '#F6C3A0'); cg.addColorStop(.55, '#C4693A'); cg.addColorStop(1, '#7A3518');
      ringSweep(G.rb * u, G.rc * u, S.cu, cg);

      /* condensation on bare copper */
      for (const d of drops) {
        d.s = Math.min(d.max, d.s + dt * 3);
        const diff = ((Math.PI / 2 - d.a + Math.PI) % TAU + TAU) % TAU - Math.PI;
        d.a += diff * dt * .12;
        const k = 1 - S.dry;
        if (k <= .01) continue;
        const r = G.rc * u + d.s * .6;
        const x = c + Math.cos(d.a) * r, y = c + Math.sin(d.a) * r;
        ctx.fillStyle = `rgba(120,185,225,${.85 * k})`;
        ctx.beginPath(); ctx.arc(x, y, d.s * k, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${.9 * k})`;
        ctx.beginPath(); ctx.arc(x - d.s * .3, y - d.s * .3, d.s * .3 * k, 0, TAU); ctx.fill();
      }
      if (S.dry >= 1 && drops.length) drops.length = 0;

      /* insulation */
      const ig = ctx.createRadialGradient(c, c, G.rc * u, c, c, G.ri * u);
      ig.addColorStop(0, '#11171C'); ig.addColorStop(.7, '#262E35'); ig.addColorStop(1, '#1A2026');
      ringSweep(G.rc * u, G.ri * u, S.ins, ig);
      if (S.ins > 0) {
        for (const cl of cells) {
          if (!covered(cl.a, S.ins)) continue;
          const r = (G.rc + (G.ri - G.rc) * cl.rr) * u;
          ctx.fillStyle = `rgba(160,175,188,${.10 + cl.rr * .12})`;
          ctx.beginPath(); ctx.arc(c + Math.cos(cl.a) * r, c + Math.sin(cl.a) * r, cl.s, 0, TAU); ctx.fill();
        }
      }

      /* glass cloth lagging */
      ringSweep(G.ri * u, G.rf * u, S.cloth, cloth || '#E3E9ED');

      /* Cisbond VB 30 coat */
      if (S.coat > 0) {
        const vg = ctx.createRadialGradient(c - u * .25, c - u * .3, u * .1, c, c, G.rp * u);
        vg.addColorStop(0, '#FFFFFF'); vg.addColorStop(.85, '#F4F7F9'); vg.addColorStop(1, '#DCE4EA');
        ringSweep(G.rf * u, G.rp * u, S.coat, vg);
      }

      head((G.rb + G.rc) / 2 * u, S.cu);
      head((G.rc + G.ri) / 2 * u, S.ins);
      head((G.ri + G.rf) / 2 * u, S.cloth);
      head((G.rf + G.rp) / 2 * u, S.coat);
    }

    return {
      S, frame, visible: true,
      radius: () => u * (S.ins > 0 ? G.rc + (G.rp - G.rc) * Math.min(1, S.ins) : G.rc),
    };
  }

  /* =========================================================
     FLOW — airflow streamlines
     ========================================================= */
  function Flow(canvas, o) {
    const ctx = canvas.getContext('2d');
    const host = canvas.parentElement;
    let W = 0, H = 0, t = 0, lines = [];
    const m = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4 };

    function build() {
      const n = Math.max(10, Math.round(H / o.gap));
      lines = Array.from({ length: n }, (_, i) => ({
        y0: (i + .5) * H / n, ph: Math.random() * 6.28, ph2: Math.random() * 6.28,
        pulses: [{ s: Math.random() * 1.3 - .15, v: .05 + Math.random() * .09, hot: Math.random() < o.hot }],
      }));
    }
    function resize() {
      W = host.clientWidth; H = host.clientHeight;
      canvas.width = W * DPR; canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      build();
    }
    new ResizeObserver(resize).observe(host);
    resize();

    if (canHover) {
      host.addEventListener('pointermove', e => {
        const r = host.getBoundingClientRect();
        m.tx = e.clientX - r.left; m.ty = e.clientY - r.top;
        if (m.x < -5e3) { m.x = m.tx; m.y = m.ty; }
      });
      host.addEventListener('pointerleave', () => { m.tx = m.ty = m.x = m.y = -1e4; });
    }

    function frame(dt) {
      t += dt;
      m.x += (m.tx - m.x) * .08; m.y += (m.ty - m.y) * .08;
      ctx.clearRect(0, 0, W, H);
      const ob = o.obstacle && o.obstacle();
      const step = W < 700 ? 16 : 10;
      for (const L of lines) {
        const pts = [];
        for (let x = -20; x <= W + 20; x += step) {
          let y = L.y0 + Math.sin(x * .0032 + t * .45 + L.ph) * o.amp + Math.sin(x * .009 - t * .3 + L.ph2) * o.amp * .35;
          if (ob) {
            const dx = x - ob.x, y0 = y - ob.y, R2 = ob.R * ob.R;
            let yy = y0 + Math.sign(y0 || 1) * ob.R * .3;
            for (let k = 0; k < 7; k++) yy = y0 + yy * R2 / Math.max(dx * dx + yy * yy, R2);
            y = ob.y + yy;
          }
          const mdx = x - m.x, mdy = y - m.y, md = Math.hypot(mdx, mdy);
          if (md < 150) { const f = 1 - md / 150; y += Math.sign(mdy || 1) * f * f * 42; }
          pts.push(x, y);
        }
        ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
        for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
        ctx.strokeStyle = o.line; ctx.lineWidth = 1; ctx.stroke();

        const n = pts.length / 2;
        for (const p of L.pulses) {
          p.s += p.v * dt * (reduced ? 0 : 1);
          if (p.s > 1.2) { p.s = -.15; p.hot = Math.random() < o.hot; }
          const a = Math.floor(p.s * n), len = Math.floor(n * .09);
          const i0 = Math.max(0, a - len), i1 = Math.min(n - 1, a);
          if (i1 - i0 < 2) continue;
          const col = p.hot ? '227,28,51' : o.cold;
          const g = ctx.createLinearGradient(pts[i0 * 2], 0, pts[i1 * 2], 0);
          g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${o.pa})`);
          ctx.beginPath(); ctx.moveTo(pts[i0 * 2], pts[i0 * 2 + 1]);
          for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
          ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.stroke();
        }
      }
    }
    return { frame, visible: true };
  }

  /* =========================================================
     FIRE TEST — Cisbond FR 802, 120 minutes against the flame
     ========================================================= */
  function FireTest(el) {
    const canvas = $('[data-fire-canvas]', el), ctx = canvas.getContext('2d');
    const minEl = $('[data-fire-min]', el), barEl = $('[data-fire-bar]', el);
    const status = $('[data-fire-status]', el), replay = $('[data-fire-replay]', el);
    const S = { p: 0, flame: 0 };
    const MAX = lowPower ? 200 : 420;
    let W = 0, H = 0, acc = 0, tl = null;
    const parts = [];
    const embers = Array.from({ length: 70 }, () => ({ y: Math.random(), d: Math.random(), ph: Math.random() * TAU }));
    const cool = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), v: .03 + Math.random() * .05 }));

    // soft glow sprites, one per flame age: white-hot core → orange → deep red
    const STOPS = [[0, 255, 246, 200], [.2, 255, 200, 70], [.5, 255, 110, 40], [.78, 210, 40, 22], [1, 80, 24, 24]];
    const rgb = t => {
      for (let i = 1; i < STOPS.length; i++) {
        const a = STOPS[i - 1], b = STOPS[i];
        if (t <= b[0]) {
          const k = (t - a[0]) / (b[0] - a[0]);
          return [0, 1, 2].map(j => Math.round(a[j + 1] + (b[j + 1] - a[j + 1]) * k)).join(',');
        }
      }
      return '80,24,24';
    };
    const SPR = 64, AGES = 16;
    const sprites = Array.from({ length: AGES }, (_, i) => {
      const c = document.createElement('canvas');
      c.width = c.height = SPR;
      const g = c.getContext('2d'), col = rgb(i / (AGES - 1));
      const gr = g.createRadialGradient(SPR / 2, SPR / 2, 0, SPR / 2, SPR / 2, SPR / 2);
      gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(.35, `rgba(${col},.6)`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, SPR, SPR);
      return c;
    });

    function resize() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * DPR; canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    new ResizeObserver(resize).observe(canvas);
    resize();

    const geo = () => ({
      plateX: W * .56, plateW: Math.max(5, W * .007), top: H * .14, bot: H * .9,
      nx: W * .07, ny: H * .72, impact: H * .5,
      base: Math.max(3, W * .004), swell: Math.max(8, W * .012),
    });
    const thick = (g, y) => g.base + g.swell * S.p * Math.exp(-Math.pow((y - g.impact) / (H * .2), 2));

    function spawn(g) {
      const sp = W * (.48 + Math.random() * .4);
      const ang = -.04 - Math.random() * .2 + (Math.random() - .5) * .08;
      parts.push({ x: g.nx + Math.random() * W * .01, y: g.ny + (Math.random() - .5) * H * .03, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        age: 0, life: .8 + Math.random() * .55, hit: false, s: .7 + Math.random() * .7 });
    }

    function frame(dt) {
      if (!W || !H) return;
      const g = geo();
      ctx.clearRect(0, 0, W, H);

      if (S.flame > .01 && !reduced) {
        acc += dt * (lowPower ? 170 : 320) * S.flame;
        while (acc > 1) { acc--; if (parts.length < MAX) spawn(g); }
      }

      // heat glow on the coated face
      if (S.flame > 0) {
        const gr = ctx.createRadialGradient(g.plateX, g.impact, 0, g.plateX, g.impact, W * .34);
        gr.addColorStop(0, `rgba(255,110,40,${.38 * S.flame})`); gr.addColorStop(1, 'rgba(255,110,40,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, g.plateX, H);
      }

      // protected side: calm, cool air
      ctx.fillStyle = 'rgba(95,168,211,.28)';
      for (const p of cool) {
        p.y -= p.v * dt * (reduced ? 0 : 1);
        if (p.y < 0) p.y += 1;
        const x = g.plateX + g.plateW + 14 + p.x * (W - g.plateX - g.plateW - 28);
        ctx.beginPath(); ctx.arc(x, g.top + p.y * (g.bot - g.top), 1.3, 0, TAU); ctx.fill();
      }

      // flame
      ctx.globalCompositeOperation = 'lighter';
      const k = W / 900;
      for (let i = parts.length - 1; i >= 0; i--) {
        const q = parts[i];
        q.age += dt;
        const t = q.age / q.life;
        if (t >= 1) { parts.splice(i, 1); continue; }
        q.vy -= H * .5 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        const face = g.plateX - thick(g, q.y);
        if (!q.hit && q.x >= face) {
          q.hit = true; q.x = face;
          q.vx = -Math.abs(q.vx) * .12;
          q.vy = q.vy * .3 - H * (.25 + Math.random() * .35) * (q.y < g.impact ? 1.2 : .6);
          q.life *= .85;
        }
        if (q.hit && q.x > face) q.x = face;
        const r = (7 + t * 34) * q.s * k;
        ctx.globalAlpha = (1 - t * t) * .4;
        ctx.drawImage(sprites[Math.min(AGES - 1, (t * AGES) | 0)], q.x - r, q.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      // FR 802 coat: off-white, swelling into char where the flame hits
      for (let y = g.top; y < g.bot; y += 3) {
        const th = thick(g, y);
        const n = Math.exp(-Math.pow((y - g.impact) / (H * .22), 2)) * S.p;
        ctx.fillStyle = `rgb(${Math.round(236 - 193 * n)},${Math.round(230 - 194 * n)},${Math.round(218 - 185 * n)})`;
        ctx.fillRect(g.plateX - th, y, th, 3.2);
      }
      if (S.p > .05) {
        for (const e of embers) {
          const y = g.top + e.y * (g.bot - g.top);
          const n = Math.exp(-Math.pow((y - g.impact) / (H * .2), 2)) * S.p;
          if (n < .3) continue;
          const fl = .5 + .5 * Math.sin(e.ph += dt * 6);
          ctx.fillStyle = `rgba(255,${120 + (fl * 60) | 0},40,${n * fl * (.25 + S.flame * .75)})`;
          ctx.fillRect(g.plateX - thick(g, y) * e.d - 1, y, 2, 2);
        }
      }

      // steel plate
      const sg = ctx.createLinearGradient(g.plateX, 0, g.plateX + g.plateW, 0);
      sg.addColorStop(0, '#A7B3BC'); sg.addColorStop(1, '#5E6B75');
      ctx.fillStyle = sg; ctx.fillRect(g.plateX, g.top, g.plateW, g.bot - g.top);

      // burner
      const bw = W * .06, bh = H * .07;
      ctx.fillStyle = '#2A3540';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(g.nx - bw, g.ny - bh / 2, bw, bh, 4); ctx.fill(); }
      else ctx.fillRect(g.nx - bw, g.ny - bh / 2, bw, bh);
      ctx.fillStyle = '#3B4854'; ctx.fillRect(g.nx - bw * .35, g.ny + bh / 2, bw * .2, H - g.ny - bh / 2);
      if (S.flame > 0) {
        ctx.fillStyle = `rgba(110,180,255,${.75 * S.flame})`;
        ctx.beginPath(); ctx.ellipse(g.nx + 3, g.ny, W * .012, H * .02, 0, 0, TAU); ctx.fill();
      }
    }

    const render = () => {
      minEl.textContent = Math.round(S.p * 120);
      barEl.style.transform = `scaleX(${S.p})`;
    };
    const finish = () => { status.textContent = 'Test complete · 120 min'; status.classList.add('is-done'); };

    function run() {
      if (!hasGSAP || reduced) { S.p = 1; S.flame = 0; render(); finish(); return; }
      if (tl) tl.kill();
      parts.length = 0;
      Object.assign(S, { p: 0, flame: 0 });
      render();
      status.textContent = 'Burner on';
      status.classList.remove('is-done');
      tl = gsap.timeline()
        .to(S, { flame: 1, duration: .6, ease: 'power2.out' })
        .to(S, { p: 1, duration: lowPower ? 6 : 7, ease: 'none', onUpdate: render }, 0)
        .to(S, { flame: 0, duration: 1.2, ease: 'power2.in' })
        .add(finish);
    }
    replay.addEventListener('click', run);
    if (hasGSAP && !reduced) {
      const go = () => (tl ? tl.resume() : run());
      const hold = () => tl && tl.pause();
      ScrollTrigger.create({ trigger: $('.fire__stage', el), start: 'top 78%', end: 'bottom 12%', onEnter: go, onEnterBack: go, onLeave: hold, onLeaveBack: hold });
    } else run();

    return { frame, visible: true };
  }

  /* ---------- mount canvases ---------- */
  const pipeEl = $('[data-pipe]');
  const pipe = Pipe(pipeEl);
  modules.push(pipe); watch(pipe, pipeEl);

  const heroFlow = Flow($('.hero__flow'), {
    gap: lowPower ? 34 : 26, amp: 7, line: 'rgba(17,26,33,.075)', cold: '62,127,166', hot: .22, pa: .7,
    obstacle: () => {
      const h = heroEl.getBoundingClientRect(), p = pipeEl.getBoundingClientRect();
      return { x: p.left - h.left + p.width / 2, y: p.top - h.top + p.height / 2, R: pipe.radius() * 1.18 + 6 };
    },
  });
  modules.push(heroFlow); watch(heroFlow, heroEl);

  const whyFlow = Flow($('.why__flow'), { gap: lowPower ? 40 : 30, amp: 14, line: 'rgba(255,255,255,.055)', cold: '95,168,211', hot: .3, pa: .65 });
  modules.push(whyFlow); watch(whyFlow, $('.why__inner'));

  const fireEl = $('[data-fire]');
  if (fireEl) { const fire = FireTest(fireEl); modules.push(fire); watch(fire, fireEl); }

  const pipeCap = $('[data-pipe-state]');
  const setPipeState = dry => {
    pipeCap.textContent = dry ? 'Insulated · surface dry' : 'Bare line · condensing';
    pipeCap.parentElement.classList.toggle('is-dry', dry);
  };

  /* =========================================================
     PRELOADER + HERO INTRO
     ========================================================= */
  function countUp(el, dur = 1.4, delay = 0) {
    if (!el || !hasGSAP || reduced) return;
    const end = +el.dataset.count, o = { v: 0 };
    el.textContent = '0';
    gsap.to(o, { v: end, duration: dur, delay, ease: 'power3.out', onUpdate: () => (el.textContent = Math.round(o.v)) });
  }

  function buildPipe() {
    const S = pipe.S;
    const tag = { opacity: 1, x: 0, duration: .6, ease: 'power3.out' };
    gsap.timeline({ delay: .1 })
      .to(S, { cu: 1, duration: 1, ease: 'power2.inOut' })
      .to('.tag--1', tag, '<.45')
      .to({}, { duration: 1 })
      .to(S, { ins: 1, duration: 1.3, ease: 'power2.inOut' })
      .to('.tag--2', tag, '<.5')
      .to(S, { dry: 1, duration: 1.1, onComplete: () => setPipeState(true) }, '<.7')
      .to(S, { cloth: 1, duration: .8, ease: 'power2.inOut' })
      .to('.tag--3', tag, '<.3')
      .to(S, { coat: 1, duration: .8, ease: 'power2.inOut' })
      .to('.tag--4', tag, '<.3');
  }

  function heroIntro() {
    if (!hasGSAP || reduced) {
      Object.assign(pipe.S, { cu: 1, ins: 1, cloth: 1, coat: 1, dry: 1 });
      setPipeState(true);
      return;
    }
    gsap.timeline()
      .to('.hero__title .li', { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: .09 })
      .to('.hero__eyebrow, .hero__lead, .hero__ctas', { y: 0, opacity: 1, duration: .9, ease: 'power3.out', stagger: .08 }, '-=.85')
      .to('.hero__foot > *', { y: 0, opacity: 1, duration: .8, ease: 'power3.out', stagger: .07 }, '-=.6')
      .to('.marquee', { opacity: 1, duration: .8 }, '-=.6');
    countUp($('.hero [data-count]'), 1.6, .4);
    // on phones the pipe sits below the copy: start its story when it is on screen
    if (small()) ScrollTrigger.create({ trigger: '.pipe', start: 'top 92%', once: true, onEnter: buildPipe });
    else buildPipe();
  }

  if (hasGSAP && !reduced) {
    gsap.set('.hero__title .li', { y: 0, yPercent: 110 });
    gsap.set('.hero__eyebrow, .hero__lead, .hero__ctas', { y: 24, opacity: 0 });
    gsap.set('.hero__foot > *', { y: 30, opacity: 0 });
    gsap.set('.marquee', { opacity: 0 });
    gsap.set('.tag--1, .tag--4', { opacity: 0, x: -16 });
    gsap.set('.tag--2, .tag--3', { opacity: 0, x: 16 });
  }
  root.classList.remove('js-anim');

  function runLoader(done) {
    const loader = $('.loader');
    if (!hasGSAP || reduced || seen) { if (loader) loader.remove(); done(); return; }
    if (lenis) lenis.stop();
    document.body.style.overflow = 'hidden';
    const num = $('.loader__num'), o = { v: 115 };
    gsap.timeline({ onComplete: () => loader.remove() })
      .from('.loader__logo', { scale: .6, opacity: 0, rotate: -10, duration: .6, ease: 'back.out(1.7)' })
      .from('.loader__readout', { opacity: 0, x: -14, duration: .4 }, '<.15')
      .to(o, {
        v: -40, duration: 1.1, ease: 'power2.inOut',
        onUpdate: () => { const v = Math.round(o.v); num.textContent = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); },
      }, '<')
      .to('.loader__bar i', { scaleX: 1, duration: 1.1, ease: 'power2.inOut' }, '<')
      .to('.loader__inner', { opacity: 0, y: -20, duration: .35, ease: 'power2.in' })
      .to('.loader__panel', { scaleY: 0, duration: .9, ease: 'expo.inOut' }, '-=.1')
      .add(() => { document.body.style.overflow = ''; if (lenis) lenis.start(); done(); }, '-=.55');
  }

  /* =========================================================
     SCROLL CHOREOGRAPHY
     ========================================================= */
  function scrollScenes() {
    if (!hasGSAP || reduced) return;
    const d = small() ? 40 : 70;

    $$('[data-split]').forEach(el => {
      gsap.from($$('.wi', el), {
        yPercent: 115, rotate: 4, duration: 1.1, ease: 'expo.out', stagger: .045,
        scrollTrigger: { trigger: el, start: 'top 90%' },
      });
    });

    $$('.reveal').forEach(el => {
      gsap.from(el, { y: d, opacity: 0, duration: 1.1, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 92%' } });
    });

    /* image plates wipe open from below */
    $$('.clip').forEach(el => {
      const r = el.classList.contains('why__photo') ? 24 : 18;
      const img = $('img', el);
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 88%' } });
      tl.fromTo(el, { clipPath: `inset(100% 0% 0% 0% round ${r}px)` }, { clipPath: `inset(0% 0% 0% 0% round ${r}px)`, duration: 1.25, ease: 'expo.inOut' });
      if (img && !el.classList.contains('parallax') && !el.classList.contains('why__photo')) {
        tl.fromTo(img, { scale: 1.25 }, { scale: 1, duration: 1.6, ease: 'expo.out' }, '<.15');
      }
    });

    gsap.from('.rcard', {
      y: d + 10, opacity: 0, duration: 1, ease: 'power3.out', stagger: .07,
      scrollTrigger: { trigger: '.range__grid', start: 'top 88%' },
    });

    /* chapter numerals fill with red as you read through the chapter */
    $$('.chapter').forEach(ch => {
      const no = $('.chapter__no', ch);
      if (!no) return;
      ScrollTrigger.create({
        trigger: ch, start: 'top 70%', end: 'bottom 70%',
        onUpdate: s => no.style.setProperty('--fill', (s.progress * 100).toFixed(1) + '%'),
      });
      gsap.fromTo(no, { yPercent: 30, opacity: 0 }, {
        yPercent: small() ? 0 : -18, opacity: 1, ease: 'none',
        scrollTrigger: { trigger: no, start: 'top 96%', end: 'bottom 25%', scrub: true },
      });
    });

    $$('.tin__media img').forEach(img => {
      gsap.fromTo(img, { scale: 1.15 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'center center', scrub: true } });
    });

    $$('.parallax img').forEach(img => {
      gsap.fromTo(img, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    $$('.specs').forEach(dl => {
      gsap.from(dl.children, { x: -16, opacity: 0, duration: .7, ease: 'power3.out', stagger: .05, scrollTrigger: { trigger: dl, start: 'top 88%' } });
    });

    $$('.spin').forEach(img => {
      gsap.to(img, { rotate: 120, ease: 'none', scrollTrigger: { trigger: img, start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    gsap.from('.bore circle', {
      scale: 0, transformOrigin: '50% 50%', duration: 1, ease: 'back.out(1.8)', stagger: .12,
      scrollTrigger: { trigger: '.bores', start: 'top 82%' },
    });

    [['.apps li', '.apps'], ['.services li', '.services'], ['.uses li', '.uses']].forEach(([items, trigger]) => {
      gsap.from(items, { y: 18, opacity: 0, duration: .6, stagger: .05, ease: 'power3.out', scrollTrigger: { trigger, start: 'top 90%' } });
    });

    gsap.from('.paintviz span', {
      scale: 0, duration: .8, ease: 'back.out(2)', stagger: .12,
      scrollTrigger: { trigger: '.paintviz', start: 'top 88%' },
    });

    /* coating buckets rise into their spotlight */
    $$('.spread__media').forEach(m => {
      gsap.from($('.bucket', m), { yPercent: 18, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: m, start: 'top 80%' } });
      gsap.from($('.seal', m), { scale: 0, rotate: -120, duration: 1.2, ease: 'back.out(1.6)', delay: .25, scrollTrigger: { trigger: m, start: 'top 80%' } });
    });

    /* why: the navy panel opens out to full bleed */
    gsap.fromTo('.why__inner',
      { clipPath: small() ? 'inset(0% 3% 0% 3% round 22px)' : 'inset(0% 4% 0% 4% round 40px)' },
      { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: '.why', start: 'top 92%', end: 'top 20%', scrub: true } });
    const why = $('.why__photo img');
    if (why) gsap.fromTo(why, { yPercent: -4 }, { yPercent: -12, ease: 'none', scrollTrigger: { trigger: '.why__photo', start: 'top bottom', end: 'bottom top', scrub: true } });
    $$('.why [data-count]').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => countUp(el, 1.6) }));

    gsap.from('.foot__big span', {
      yPercent: 70, ease: 'none',
      scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true },
    });

    /* hero exits with depth (desktop, where copy and pipe sit side by side) */
    gsap.matchMedia().add('(min-width: 901px)', () => {
      gsap.to('.hero__copy', { yPercent: -18, opacity: .2, ease: 'none', scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.pipe', { scale: .88, rotate: -8, ease: 'none', scrollTrigger: { trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true } });
    });

    /* marquee speeds up with scroll velocity */
    const track = $('.marquee__track');
    const anim = track.getAnimations && track.getAnimations()[0];
    if (anim) {
      let target = 1;
      ScrollTrigger.create({ onUpdate: s => (target = 1 + Math.min(Math.abs(s.getVelocity()) / 350, 6)) });
      gsap.ticker.add(() => { anim.playbackRate += (target - anim.playbackRate) * .08; target += (1 - target) * .05; });
    }
  }

  /* =========================================================
     05 · AIR PATH
     ========================================================= */
  (function airpath() {
    const fig = $('[data-airpath]');
    if (!fig || !hasGSAP || reduced) return;
    const clip = $('[data-cloth-clip]', fig);
    const pan = $('[data-pan]', fig), view = $('.airpath__view', fig);
    gsap.to($('.ap__blade', fig), { rotation: 52, transformOrigin: '50% 50%', duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1, repeatDelay: 1, stagger: .08 });
    gsap.matchMedia().add({ mob: '(max-width: 760px)', desk: '(min-width: 761px)' }, ctx => {
      if (ctx.conditions.desk) {
        // the whole diagram fits on screen: wrap the cloth while it sits in view
        gsap.fromTo(clip, { attr: { width: 0 } }, {
          attr: { width: 600 }, ease: 'none',
          scrollTrigger: { trigger: fig, start: 'center 72%', end: 'center 50%', scrub: .5 },
        });
        return;
      }
      // phones: hold the diagram in place until the camera has followed the air from fan to outlet
      const dist = () => Math.max(0, pan.offsetWidth - view.clientWidth);
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: fig, start: 'center 50%', end: () => '+=' + Math.round(dist() * 1.6 + innerHeight * .3),
          pin: true, scrub: .4, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 2,
        },
      })
        .fromTo(pan, { x: 0 }, { x: () => -dist(), duration: 1 }, 0)
        .fromTo(clip, { attr: { width: 0 } }, { attr: { width: 600 }, duration: .75 }, .05);
    });
  })();

  /* =========================================================
     07 · VB 30 BUILD-UP (pipe, insulation, coat, fabric, coat, coat)
     ========================================================= */
  (function build() {
    const box = $('[data-build]');
    if (!box) return;
    const svg = $('[data-build-svg]', box), defs = $('defs', svg);
    const gL = $('[data-build-layers]', svg), gT = $('[data-build-labels]', svg), brush = $('[data-build-brush]', svg);
    const steps = $$('[data-steps] li', box);
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text) n.textContent = text; return n; };
    const cy = 180, x1 = 900, K = .24;
    const L = [
      { key: 'pipe', x0: 40, h: 30, fill: '#2B3137', face: '#4A545D', name: 'Pipe', note: 'chilled water', pos: 'below', sheen: true },
      { key: 'ins', x0: 150, h: 70, fill: 'url(#cells)', face: '#2C353D', name: 'Insulation', note: 'nitrile · XLPE · PU · glass wool', pos: 'above' },
      { key: 'c1', x0: 290, h: 75, fill: '#E8EEF2', face: '#C2CDD5', name: '1st coat', note: 'Cisbond VB 30', pos: 'below', sheen: true },
      { key: 'fab', x0: 410, h: 80, fill: 'url(#weave2)', face: '#AFBDC8', name: 'Lagging fabric', note: 'glass cloth', pos: 'above' },
      { key: 'c2', x0: 530, h: 85, fill: '#F1F5F7', face: '#C8D2DA', name: '2nd coat', note: 'crosswise', pos: 'below', sheen: true },
      { key: 'c3', x0: 650, h: 90, fill: '#FFFFFF', face: '#D0D9E0', name: '3rd coat', note: 'crosswise, cured', pos: 'above', sheen: true },
    ];
    const ell = (x, rx, ry) => `M${x - rx} ${cy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 Z`;

    let prevH = 0;
    L.forEach((l, i) => {
      const rx = l.h * K, hi = prevH, rxi = hi * K;
      const cp = mk('clipPath', { id: `bclip-${l.key}` });
      const left = l.x0 - rx - 2;
      l.clip = mk('rect', { x: left, y: cy - l.h - 4, width: 0, height: 2 * l.h + 8 });
      l.left = left;
      l.full = (x1 + rx + 4) - left;
      cp.appendChild(l.clip); defs.appendChild(cp);

      const g = mk('g', { 'clip-path': `url(#bclip-${l.key})` });
      g.appendChild(mk('ellipse', { cx: x1, cy, rx, ry: l.h, fill: l.fill }));
      let body = `M${l.x0} ${cy - l.h} H${x1} V${cy + l.h} H${l.x0} Z`;
      if (hi) body += ` M${l.x0} ${cy - hi} a${rxi} ${hi} 0 0 1 0 ${2 * hi} Z`;
      g.appendChild(mk('path', { d: body, fill: l.fill, 'fill-rule': 'evenodd' }));
      if (l.sheen) g.appendChild(mk('rect', { x: l.x0 + 4, y: cy - l.h, width: x1 - l.x0 - 4, height: 2 * l.h, fill: 'url(#sheen)' }));
      let face = ell(l.x0, rx, l.h);
      if (hi) face += ' ' + ell(l.x0, rxi, hi);
      g.appendChild(mk('path', { d: face, fill: l.face, 'fill-rule': 'evenodd' }));
      if (l.key === 'pipe') g.appendChild(mk('ellipse', { cx: l.x0, cy, rx: rx * .72, ry: l.h * .72, fill: '#0C2030' }));
      gL.appendChild(g);

      const xa = l.x0 + rx, xb = i < L.length - 1 ? L[i + 1].x0 - L[i + 1].h * K : x1;
      const xm = (xa + xb) / 2;
      const lab = mk('g', { class: 'bl' });
      if (l.pos === 'above') {
        lab.appendChild(mk('path', { class: 'bl__lead', d: `M${xm} 64 V${cy - l.h - 6}` }));
        lab.appendChild(mk('text', { x: xm, y: 34, class: 'bl__name' }, l.name));
        lab.appendChild(mk('text', { x: xm, y: 54, class: 'bl__note' }, l.note));
      } else {
        lab.appendChild(mk('path', { class: 'bl__lead', d: `M${xm} ${cy + l.h + 6} V298` }));
        lab.appendChild(mk('text', { x: xm, y: 322, class: 'bl__name' }, l.name));
        lab.appendChild(mk('text', { x: xm, y: 342, class: 'bl__note' }, l.note));
      }
      gT.appendChild(lab);
      l.label = lab;
      prevH = l.h;
    });

    const setLayer = (l, p) => l.clip.setAttribute('width', (l.full * p).toFixed(1));
    if (!hasGSAP || reduced) {
      L.forEach(l => setLayer(l, 1));
      steps.forEach(s => s.classList.add('is-on'));
      brush.setAttribute('height', 0);
      return;
    }

    const moveBrush = (l, p) => {
      const on = p > .002 && p < .998;
      brush.setAttribute('opacity', on ? 1 : 0);
      if (!on) return;
      brush.setAttribute('x', (l.left + l.full * p - 3).toFixed(1));
      brush.setAttribute('y', cy - l.h - 10);
      brush.setAttribute('height', 2 * l.h + 20);
    };
    const SEG = [[0, .07], [.05, .18], [.24, .38], [.42, .56], [.6, .74], [.78, .94]];
    const ON = [.02, .24, .42, .6];

    const nowNo = $('[data-build-no]', box), nowStep = $('[data-build-step]', box);
    const names = steps.map(s => $('b', s).textContent);
    gsap.matchMedia().add({
      wide: '(min-width: 901px) and (min-height: 600px)',
      mob: '(max-width: 760px)',
      all: 'all',
    }, ctx => {
      const { wide, mob } = ctx.conditions;
      const view = $('[data-build-view]', box), pan = $('[data-build-pan]', box);
      const st = L.map(() => ({ p: 0 }));
      let cur = -1;
      L.forEach(l => { setLayer(l, 0); gsap.set(l.label, { opacity: 0 }); });
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate() {
          const p = this.progress();
          let k = 0;
          ON.forEach((t, i) => { if (p >= t) k = i; });
          steps.forEach((s, i) => s.classList.toggle('is-on', p >= ON[i]));
          if (k !== cur) { cur = k; nowNo.textContent = k + 1; nowStep.textContent = names[k]; }
        },
      });
      L.forEach((l, i) => {
        tl.to(st[i], { p: 1, duration: SEG[i][1] - SEG[i][0], onUpdate: () => { setLayer(l, st[i].p); moveBrush(l, st[i].p); } }, SEG[i][0]);
        tl.to(l.label, { opacity: 1, duration: .05 }, SEG[i][1] - .02);
      });
      tl.to({}, { duration: .06 }, .94);
      if (mob) {
        // camera steps to each newly exposed band so its label is centred while that layer goes on
        const CX = [165, 165, 350, 470, 590, 775];
        const panTo = cx => () => {
          const s = (pan.offsetWidth - 28) / 960, max = pan.offsetWidth - view.clientWidth;
          return Math.max(-max, Math.min(0, view.clientWidth / 2 - (14 + cx * s)));
        };
        gsap.set(pan, { x: 0 });
        for (let i = 2; i < L.length; i++) tl.to(pan, { x: panTo(CX[i]), duration: SEG[i][1] - SEG[i][0], ease: 'power1.inOut' }, SEG[i][0]);
      }
      // wide screens hold the whole panel (steps + drawing); smaller screens hold the drawing with its step caption
      ScrollTrigger.create({
        trigger: wide ? box : view, animation: tl, pin: true, scrub: .5, anticipatePin: 1, invalidateOnRefresh: true, refreshPriority: 1,
        start: wide ? 'center 50%' : 'center 52%',
        end: () => '+=' + Math.round(innerHeight * (mob ? 1.4 : 1.1)),
      });
    });
  })();

  /* =========================================================
     07 · UV BLOCKING BARS
     ========================================================= */
  (function uv() {
    const el = $('[data-uv]');
    if (!el || !hasGSAP || reduced) return;
    const bars = $$('.uv__row b', el), nums = $$('[data-uvn]', el);
    gsap.set(bars, { scaleX: 0 });
    nums.forEach(n => (n.textContent = '0'));
    ScrollTrigger.create({
      trigger: el, start: 'top 86%', once: true,
      onEnter: () => {
        gsap.to(bars, { scaleX: 1, duration: 1.4, ease: 'expo.out', stagger: .14 });
        nums.forEach((n, i) => { const o = { v: 0 }; gsap.to(o, { v: 100, duration: 1.4, delay: i * .14, ease: 'expo.out', onUpdate: () => (n.textContent = Math.round(o.v)) }); });
      },
    });
  })();

  /* =========================================================
     01 · THICKNESS LAB
     ========================================================= */
  (function lab() {
    const el = $('[data-lab]');
    if (!el) return;
    const ins = $('[data-ins]', el), foil = $('[data-foil]', el);
    const dim = $('[data-dim]', el), dimEnd = $('[data-dimend]', el), dimTxt = $('[data-dimtxt]', el);
    const qEl = $('[data-q]', el), saveEl = $('[data-save]', el);
    const only50 = $('[data-nitrile-only]', el);
    const r1 = 9.525, dT = 28;
    let k = .031, t = 25;
    const q = (k, t) => 2 * Math.PI * k * dT / Math.log((r1 + t) / r1);
    const rOf = t => 48 + t * 2.8;
    const out = { q: q(k, t), s: (1 - q(k, t) / q(k, 6)) * 100 };
    const render = () => {
      qEl.textContent = out.q.toFixed(1);
      saveEl.textContent = out.s < .5 ? '0' : '−' + Math.round(out.s);
    };
    function update() {
      const R = rOf(t), qv = q(k, t), sv = (1 - qv / q(k, 6)) * 100;
      dimTxt.textContent = t + ' mm';
      ins.setAttribute('fill', k === .031 ? 'url(#insx)' : 'url(#ins)');
      if (hasGSAP && !reduced) {
        const e = { duration: .9, ease: 'expo.out' };
        gsap.to(ins, { attr: { r: R }, ...e });
        gsap.to(foil, { attr: { r: R + 4 }, ...e });
        gsap.to(dim, { attr: { x2: 200 + R }, ...e });
        gsap.to(dimEnd, { attr: { x1: 200 + R, x2: 200 + R }, ...e });
        gsap.to(dimTxt, { attr: { x: (248 + 200 + R) / 2 }, ...e });
        gsap.to(out, { q: qv, s: sv, ...e, onUpdate: render });
      } else {
        ins.setAttribute('r', R); foil.setAttribute('r', R + 4);
        dim.setAttribute('x2', 200 + R); dimEnd.setAttribute('x1', 200 + R); dimEnd.setAttribute('x2', 200 + R);
        dimTxt.setAttribute('x', (248 + 200 + R) / 2);
        out.q = qv; out.s = sv; render();
      }
    }
    const radio = (group, btn) => $$('button', group).forEach(b => b.setAttribute('aria-checked', b === btn));
    $$('.seg button', el).forEach(b => b.addEventListener('click', () => {
      radio(b.parentElement, b);
      k = +b.dataset.k;
      only50.hidden = k !== .038;
      if (k === .031 && t === 50) { t = 40; radio($('.thick', el), $('[data-t="40"]', el)); }
      update();
    }));
    $$('.thick button', el).forEach(b => b.addEventListener('click', () => {
      radio(b.parentElement, b); t = +b.dataset.t; update();
    }));
    update();
  })();

  /* =========================================================
     02 · SR 505 COVERAGE CALCULATOR
     ========================================================= */
  (function calc() {
    const el = $('[data-calc]');
    if (!el) return;
    const area = $('[data-area]', el), range = $('[data-area-range]', el);
    const lmin = $('[data-lmin]', el), lmax = $('[data-lmax]', el), drumsEl = $('[data-drums]', el), row = $('[data-drum-row]', el);
    const o = { a: 0, b: 0, d: 0 };
    let shown = 0;
    const fmt = v => Math.round(v).toLocaleString('en-IN');
    const paint = () => { lmin.textContent = fmt(o.a); lmax.textContent = fmt(o.b); drumsEl.textContent = Math.round(o.d); };
    function update(v) {
      v = Math.max(0, Math.min(100000, +v || 0));
      const a = v / 5, b = v / 4, d = Math.ceil(b / 30);
      if (hasGSAP && !reduced) gsap.to(o, { a, b, d, duration: .6, ease: 'power3.out', onUpdate: paint });
      else { Object.assign(o, { a, b, d }); paint(); }
      const n = Math.min(d, 24);
      row.innerHTML = Array.from({ length: n }, () => '<i></i>').join('') + (d > 24 ? `<span class="more">+${d - 24}</span>` : '');
      if (hasGSAP && !reduced && n > shown) gsap.from([...row.children].slice(shown, n), { y: -18, opacity: 0, duration: .5, ease: 'back.out(2)', stagger: .03 });
      shown = n;
    }
    area.addEventListener('input', () => { range.value = Math.min(+area.value || 0, +range.max); update(area.value); });
    range.addEventListener('input', () => { area.value = range.value; update(range.value); });
    update(area.value);
  })();

  /* =========================================================
     03 · STRUT PROFILE
     ========================================================= */
  (function strut() {
    const svg = $('[data-strut]');
    if (!svg) return;
    const path = $('[data-strut-path]', svg), vdim = $('[data-strut-vdim]', svg), htxt = $('[data-strut-h]', svg);
    const S = 120 / 41;
    const d = h => {
      const T = +(190 - h * S).toFixed(1);
      return `M104 ${T + 20} V${T} H70 V190 H190 V${T} H156 V${T + 20} H164 V${T + 8} H182 V182 H78 V${T + 8} H96 V${T + 20} Z`;
    };
    const vd = h => { const T = +(190 - h * S).toFixed(1); return `M216 ${T} V190 M208 ${T} H224 M208 190 H224`; };
    const set = (h, anim) => {
      const T = 190 - h * S;
      if (anim && hasGSAP && !reduced) {
        gsap.to(path, { attr: { d: d(h) }, duration: .8, ease: 'expo.inOut' });
        gsap.to(vdim, { attr: { d: vd(h) }, duration: .8, ease: 'expo.inOut' });
        gsap.to(htxt, { attr: { y: (T + 190) / 2 + 4 }, duration: .8, ease: 'expo.inOut' });
      } else {
        path.setAttribute('d', d(h)); vdim.setAttribute('d', vd(h)); htxt.setAttribute('y', (T + 190) / 2 + 4);
      }
      htxt.textContent = h;
    };
    set(41, false);
    $$('[data-strut-size]').forEach(b => b.addEventListener('click', () => {
      $$('[data-strut-size]').forEach(x => x.setAttribute('aria-checked', x === b));
      set(+b.dataset.strutSize, true);
    }));
    if (hasGSAP && !reduced) {
      const len = path.getTotalLength();
      gsap.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, {
        strokeDashoffset: 0, duration: 2, ease: 'power2.inOut',
        scrollTrigger: { trigger: svg, start: 'top 82%' },
        onComplete: () => gsap.set(path, { strokeDasharray: 'none' }),
      });
      gsap.from($$('.dim, .dimtxt', svg), { opacity: 0, duration: .8, delay: 1.4, scrollTrigger: { trigger: svg, start: 'top 82%' } });
    }
  })();

  /* =========================================================
     MICRO-INTERACTIONS (mouse and trackpad only)
     ========================================================= */
  if (hasGSAP && !reduced && canHover) {
    $$('.magnetic').forEach(b => {
      const xTo = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' });
      const yTo = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * .3);
        yTo((e.clientY - r.top - r.height / 2) * .4);
      });
      b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });

    $$('[data-tilt]').forEach(el => {
      const img = $('img', el);
      gsap.set(el, { transformPerspective: 900 });
      const rx = gsap.quickTo(el, 'rotationX', { duration: .7, ease: 'power3' });
      const ry = gsap.quickTo(el, 'rotationY', { duration: .7, ease: 'power3' });
      const ix = img && gsap.quickTo(img, 'x', { duration: .7, ease: 'power3' });
      const iy = img && gsap.quickTo(img, 'y', { duration: .7, ease: 'power3' });
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        rx(-py * 9); ry(px * 11);
        if (img) { ix(px * 18); iy(py * 18); }
      });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); if (img) { ix(0); iy(0); } });
    });
  }

  /* =========================================================
     ENQUIRY FORM
     ========================================================= */
  (function form() {
    const f = $('[data-form]');
    if (!f) return;
    const msg = $('[data-form-msg]', f);
    const done = $('[data-form-done]', f), textEl = $('[data-form-text]', f), mailto = $('[data-mailto]', f);
    const copyBtn = $('[data-copy]', f), copyLabel = $('span', copyBtn);

    f.addEventListener('submit', e => {
      e.preventDefault();
      const v = n => (f.elements[n].value || '').trim();
      const missing = ['name', 'phone'].filter(n => !v(n));
      ['name', 'phone'].forEach(n => f.elements[n].setAttribute('aria-invalid', missing.includes(n)));
      if (missing.length) {
        msg.textContent = 'Add your name and phone number so we can call back with rates.';
        f.elements[missing[0]].focus();
        return;
      }
      const cats = $$('input[name="cat"]:checked', f).map(c => c.value).join(', ');
      const head = [
        `Name: ${v('name')}`,
        v('company') && `Company: ${v('company')}`,
        `Phone: ${v('phone')}`,
        v('city') && `Project city: ${v('city')}`,
        cats && `Materials: ${cats}`,
      ].filter(Boolean).join('\n');
      const body = `${head}\n\nItems, sizes and quantities:\n${v('items') || '(BOQ attached)'}`;
      const subject = `BOQ enquiry: ${v('company') || v('name')}`;
      msg.textContent = '';
      textEl.textContent = `Subject: ${subject}\n\n${body}`;
      mailto.href = `mailto:si.snowcoolindia@gmail.com?cc=si.snowcool@yahoo.in&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      done.hidden = false;
      copyLabel.textContent = 'Copy enquiry';
      if (hasGSAP && !reduced) gsap.from(done, { y: 20, opacity: 0, duration: .6, ease: 'power3.out' });
      if (hasGSAP) ScrollTrigger.refresh();
    });

    const selectText = () => {
      const r = document.createRange(); r.selectNodeContents(textEl);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    };
    copyBtn.addEventListener('click', () => {
      const ok = () => (copyLabel.textContent = 'Copied');
      const fail = () => { selectText(); copyLabel.textContent = 'Selected · copy it now'; };
      try { navigator.clipboard.writeText(textEl.textContent).then(ok, fail); } catch (e) { fail(); }
    });
  })();

  /* ---------- go ---------- */
  scrollScenes();
  runLoader(heroIntro);
  onScroll();
  addEventListener('load', () => hasGSAP && ScrollTrigger.refresh());
})();
