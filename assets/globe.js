/* Hero globe: a tunnel route gets filtered and the tunnel moves to a CDN route. */
(() => {
  'use strict';
  const stage = document.getElementById('globe-stage');
  const canvas = document.getElementById('globe');
  const fxCanvas = document.getElementById('globe-fx');
  if (!stage || !canvas || !fxCanvas || !canvas.getContext) return;
  // The planet is painted once on its own layer. Only the routes are redrawn each frame.
  const baseCtx = canvas.getContext('2d');
  const fxCtx = fxCanvas.getContext('2d');
  let ctx = fxCtx;
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RAD = Math.PI / 180;
  const both = (fa, en) => `<span class="fa">${fa}</span><span class="en">${en}</span>`;

  const vec = (lat, lon) => [
    Math.cos(lat * RAD) * Math.sin(lon * RAD),
    Math.sin(lat * RAD),
    Math.cos(lat * RAD) * Math.cos(lon * RAD)
  ];
  const raw = window.PB_LAND || [];
  const land = [];
  for (let i = 0; i < raw.length; i += 2) land.push(vec(raw[i] / 10, raw[i + 1] / 10));

  const CITY = {
    thr: vec(35.7, 51.4), fra: vec(50.1, 8.7), ams: vec(52.4, 4.9), hel: vec(60.2, 24.9), cdn: vec(29.5, 24),
    shz: vec(29.6, 52.5), msh: vec(36.3, 59.6), tbz: vec(38.1, 46.3), bnd: vec(27.2, 56.3)
  };

  function slerp(a, b, t) {
    const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const o = Math.acos(dot) || 1e-6;
    const k1 = Math.sin((1 - t) * o) / Math.sin(o);
    const k2 = Math.sin(t * o) / Math.sin(o);
    return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2];
  }
  // A great-circle route lifted off the surface.
  function arc(a, b, lift, n = 56) {
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const v = slerp(a, b, t);
      const r = 1 + lift * Math.sin(Math.PI * t);
      return [v[0] * r, v[1] * r, v[2] * r];
    });
  }
  const ROUTES = {
    direct: arc(CITY.thr, CITY.fra, 0.17),
    cdn: arc(CITY.thr, CITY.cdn, 0.13, 40).concat(arc(CITY.cdn, CITY.fra, 0.07, 40).slice(1)),
    ams: arc(CITY.thr, CITY.ams, 0.3),
    hel: arc(CITY.thr, CITY.hel, 0.1)
  };
  const USERS = [CITY.shz, CITY.msh, CITY.tbz, CITY.bnd].map(c => arc(c, CITY.thr, 0.04, 20));

  let W = 0;
  let H = 0;
  let R = 0;
  let cx = 0;
  let cy = 0;
  let pitch = 10 * RAD;
  let sinY = 0;
  let cosY = 1;
  let sinP = 0;
  let cosP = 1;

  function layout() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    const screen = window.devicePixelRatio || 1;
    // The moving layer uses fewer pixels: its soft lights look the same and cost less.
    [[canvas, baseCtx, Math.min(screen, 2)], [fxCanvas, fxCtx, Math.min(screen, 1.5)]].forEach(([el, c, dpr]) => {
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    const chart = document.getElementById('spark');
    chart.width = Math.round((chart.clientWidth || 220) * Math.min(screen, 2));
    chart.height = Math.round((chart.clientHeight || 54) * Math.min(screen, 2));
    chartScale = Math.min(screen, 2);
    // The whole planet fits across, so it is never cut at the sides. Only its
    // lower part may run past the bottom, where it fades into the page.
    R = Math.min(W / 2 - 8, H * 0.58);
    cx = W / 2;
    cy = R + 8;
    // Tilt the globe so the routes sit in the upper part.
    const want = H * 0.36;
    pitch = 43 * RAD - Math.asin(Math.max(-1, Math.min(1, (cy - want) / R)));
    // The planet holds still: a slowly turning dot map shimmers and costs a full repaint.
    const yaw = 30 * RAD;
    sinY = Math.sin(yaw);
    cosY = Math.cos(yaw);
    sinP = Math.sin(pitch);
    cosP = Math.cos(pitch);
  }
  // Unit (or lifted) vector to screen. Hidden only when behind the globe's disc.
  function project(v) {
    const x = v[0] * cosY - v[2] * sinY;
    const z1 = v[0] * sinY + v[2] * cosY;
    const y = v[1] * cosP - z1 * sinP;
    const z = v[1] * sinP + z1 * cosP;
    return { x: cx + R * x, y: cy - R * y, z, vis: z >= 0 || x * x + y * y > 1 };
  }
  // Hex colours only: the glow sprites add an alpha suffix to them.
  const THEMES = {
    dark: {
      core: '#1a1a1f', edge: '#0d0d0f', rim: 'rgba(255,255,255,.2)', dot: '196,194,188',
      direct: '#3ecf8e', back: '#f4f3ef', home: '#f4f3ef', cdn: '#ff5a1f', bad: '#ff5468', wait: '#f5c542', user: '#9e9da6'
    },
    light: {
      core: '#ffffff', edge: '#f0f0ec', rim: 'rgba(18,18,20,.26)', dot: '52,52,58',
      direct: '#0c8a59', back: '#1d5fd1', home: '#0c8a59', cdn: '#d9430a', bad: '#c9223b', wait: '#b07800', user: '#6b6b73'
    }
  };
  let color = THEMES.dark;

  function drawSphere() {
    const body = ctx.createRadialGradient(cx, cy - R * 0.75, R * 0.1, cx, cy, R);
    body.addColorStop(0, color.core);
    body.addColorStop(1, color.edge);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color.rim;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  const dots = new Float32Array(land.length * 3);
  function drawDots() {
    let n = 0;
    for (const v of land) {
      const p = project(v);
      if (p.z < 0.02 || p.y > H + 4 || p.x < -4 || p.x > W + 4) continue;
      dots[n++] = p.x;
      dots[n++] = p.y;
      dots[n++] = p.z;
    }
    const size = Math.max(1.5, R / 235);
    // A few opacity bands, so the fill style changes only a few times per frame.
    for (let band = 0; band < 5; band++) {
      ctx.fillStyle = `rgba(${color.dot},${0.34 + band * 0.16})`;
      const lo = band / 5;
      const hi = band === 4 ? 2 : (band + 1) / 5;
      for (let i = 0; i < n; i += 3) {
        if (dots[i + 2] >= lo && dots[i + 2] < hi) ctx.fillRect(dots[i] - size / 2, dots[i + 1] - size / 2, size, size);
      }
    }
  }
  // The planet does not move, so every route is turned into screen points just once.
  const onScreenPoints = {};
  function mapPoints() {
    for (const key in ROUTES) onScreenPoints[key] = ROUTES[key].map(project);
    onScreenPoints.users = USERS.map(route => route.map(project));
    for (const key in CITY) onScreenPoints[key + 'City'] = project(CITY[key]);
  }

  function drawBase() {
    ctx = baseCtx;
    ctx.clearRect(0, 0, W, H);
    drawSphere();
    drawDots();
    // Where the planet runs past the bottom, fade it out instead of stopping on a line.
    if (cy + R > H) {
      const fade = ctx.createLinearGradient(0, H * 0.62, 0, H);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = fade;
      ctx.fillRect(0, H * 0.62, W, H * 0.38 + 1);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx = fxCtx;
  }

  const sprites = new Map();
  // A soft light drawn from a ready-made image, far cheaper than a canvas shadow.
  function glow(x, y, radius, stroke, alpha) {
    // On white a wide halo reads as a smudge, so the light theme gets a tighter one.
    const tight = color === THEMES.light;
    const key = `${stroke}${tight ? '-tight' : ''}`;
    let sprite = sprites.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = 64;
      sprite.height = 64;
      const g = sprite.getContext('2d');
      const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fill.addColorStop(0, stroke);
      fill.addColorStop(0.2, stroke);
      fill.addColorStop(tight ? 0.24 : 0.3, `${stroke}${tight ? '38' : '66'}`);
      fill.addColorStop(tight ? 0.5 : 1, `${stroke}00`);
      g.fillStyle = fill;
      g.fillRect(0, 0, 64, 64);
      sprites.set(key, sprite);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius * 5, y - radius * 5, radius * 10, radius * 10);
  }

  function line(points, stroke, width, alpha, dash, time = 0, upto = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    if (dash) {
      ctx.setLineDash(dash);
      ctx.lineDashOffset = -time * 40;
    }
    ctx.beginPath();
    let pen = false;
    const count = Math.floor(upto * (points.length - 1));
    for (let i = 0; i <= count; i++) {
      const p = points[i];
      if (!p.vis) { pen = false; continue; }
      if (pen) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      pen = true;
    }
    if (upto < 1 && pen) {
      const tip = along(points, upto);
      ctx.lineTo(tip.x, tip.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function along(points, u) {
    const f = Math.max(0, Math.min(1, u)) * (points.length - 1);
    const i = Math.floor(f);
    const t = f - i;
    const a = points[i];
    const b = points[Math.min(i + 1, points.length - 1)];
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, vis: a.vis && b.vis };
  }

  // A moving light with a fading tail. dir -1 runs the route backwards.
  function comet(points, u, stroke, size, dir = 1, alpha = 1) {
    if (alpha <= 0.01) return;
    const at = s => along(points, dir > 0 ? s : 1 - s);
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineCap = 'round';
    let a = at(u - 0.13);
    for (let k = 1; k <= 8; k++) {
      const b = at(u - 0.13 + (0.13 * k) / 8);
      if (a.vis && b.vis) {
        ctx.globalAlpha = (alpha * k) / 8;
        ctx.lineWidth = size * (0.3 + (0.7 * k) / 8);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      a = b;
    }
    if (a.vis) glow(a.x, a.y, size * 0.75, stroke, alpha);
    ctx.restore();
  }
  function ring(p, stroke, time, big) {
    if (!p.vis) return;
    ctx.save();
    glow(p.x, p.y, big ? 5 : 3, stroke, 1);
    if (big) {
      const wave = (time % 1.8) / 1.8;
      ctx.strokeStyle = stroke;
      ctx.globalAlpha = 1 - wave;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6 + wave * 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Each layer of the story fades towards its target, so phase changes never jump.
  const TARGETS = [
    { ok: 1, bad: 0, stuck: 0, test: 0, cdn: 0 },
    { ok: 0, bad: 1, stuck: 1, test: 0, cdn: 0 },
    { ok: 0, bad: 1, stuck: 1, test: 1, cdn: 0 },
    { ok: 0, bad: 0.4, stuck: 0, test: 0, cdn: 1 }
  ];
  const level = Object.assign({}, TARGETS[0]);
  function ease(target, dt) {
    const k = 1 - Math.exp(-dt * 7);
    for (const key in level) level[key] += (target[key] - level[key]) * k;
  }

  function drawRoutes(phase, time, since) {
    const thick = W < 500 ? 1.6 : 2.2;
    const S = onScreenPoints;
    S.users.forEach((u, i) => {
      line(u, color.user, 1, 0.4);
      comet(u, (time * 0.55 + i * 0.27) % 1, color.user, thick);
    });
    // Other tunnels from the same panel, in the background.
    [S.ams, S.hel].forEach((r, i) => {
      line(r, color.direct, 1.2, 0.34 - 0.14 * level.test);
      comet(r, (time * 0.3 + i * 0.5) % 1, color.direct, thick * 0.8);
      if (level.test > 0.01) line(r, color.wait, 1.4, 0.7 * level.test, [3, 9], time);
    });
    // The main, direct route: healthy, then cut at the filter.
    if (level.ok > 0.01) line(S.direct, color.direct, thick, 0.85 * level.ok);
    if (level.bad > 0.01) line(S.direct, color.bad, thick, 0.9 * level.bad, [5, 8]);
    for (let i = 0; i < 3; i++) {
      const out = (time * 0.42 + i / 3) % 1;
      comet(S.direct, out, color.direct, thick * 1.5, 1, level.ok);
      comet(S.direct, (time * 0.36 + i / 3 + 0.17) % 1, color.back, thick * 1.2, -1, level.ok);
      // Traffic that reaches the filter fades out there.
      if (out < 0.48) comet(S.direct, out, color.direct, thick * 1.5, 1, level.stuck * Math.min(1, (0.48 - out) / 0.1));
    }
    if (level.test > 0.01) {
      line(S.cdn, color.wait, 1.6, 0.95 * level.test, [3, 9], time);
      comet(S.cdn, (time * 0.6) % 1, color.wait, thick, 1, level.test);
    }
    if (level.cdn > 0.01) {
      const t = phase === 3 ? Math.min(1, since / 1.1) : 1;
      const grow = t * t * (3 - 2 * t);
      line(S.cdn, color.cdn, thick + 0.6, 0.95 * level.cdn, null, 0, grow);
      const lit = level.cdn * Math.max(0, Math.min(1, (since - 1.1) * 3));
      const flow = phase === 3 ? lit : level.cdn;
      for (let i = 0; i < 3; i++) {
        comet(S.cdn, (time * 0.34 + i / 3) % 1, color.cdn, thick * 1.5, 1, flow);
        comet(S.cdn, (time * 0.3 + i / 3 + 0.17) % 1, color.back, thick * 1.2, -1, flow);
      }
    }
    ring(S.thrCity, color.home, time, true);
    ring(S.fraCity, level.stuck > 0.5 ? color.bad : color.direct, time + 0.6, true);
    ring(S.amsCity, color.direct, time, false);
    ring(S.helCity, color.direct, time, false);
    if (level.test > 0.5) ring(S.cdnCity, color.wait, time, false);
    if (level.cdn > 0.5) ring(S.cdnCity, color.cdn, time, true);
  }

  const labels = Array.from(stage.querySelectorAll('.city'));
  const wallPoint = ROUTES.direct[Math.round((ROUTES.direct.length - 1) * 0.5)];
  // Where each name sits relative to its point, so neighbours never overlap.
  const OFFSET = {
    thr: ['-30%', '55%'], fra: ['-50%', '55%'], ams: ['-108%', '-75%'],
    cdn: ['-50%', '55%'], wall: ['-50%', '-140%']
  };
  // The planet holds still, so names are placed once per layout.
  function placeLabels() {
    for (const el of labels) {
      const name = el.dataset.city;
      const p = project(name === 'wall' ? wallPoint : CITY[name]);
      const [dx, dy] = OFFSET[name];
      // Keep names inside the screen on narrow phones.
      const half = el.offsetWidth / 2;
      const x = Math.max(half + 4, Math.min(W - half - 4, p.x));
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(p.y)}px) translate(${dx}, ${dy})`;
      el.dataset.off = String(!p.vis || p.y > H - 30);
    }
  }
  function showLabels(phase) {
    for (const el of labels) {
      const name = el.dataset.city;
      let shown = el.dataset.off !== 'true';
      if (name === 'wall') shown = shown && phase > 0;
      if (name === 'cdn') shown = shown && phase >= 2;
      el.style.opacity = shown ? '1' : '0';
    }
  }

  const PHASES = [
    { ms: 5200, route: 'Fake TLS · Direct', speed: 57, fa: 'تانل وصل است و دیتای کاربران رد می‌شود.', en: 'The tunnel is up and users’ data is flowing.' },
    { ms: 3800, route: 'Fake TLS · Direct', speed: 0, fa: 'مسیر اصلی فیلتر شد: اتصال باز می‌شود ولی دیتایی نمی‌رسد.', en: 'The main route is filtered: it connects, but no data arrives.' },
    { ms: 4000, route: 'Testing routes…', speed: 0, fa: 'مدل‌ها و مسیرهای دیگر با دیتای واقعی تست می‌شوند.', en: 'Other modes and routes are tested with real data.' },
    { ms: 6500, route: 'XHTTP · CDN', speed: 46, fa: 'تانل خودش به مسیر CDN رفت و کاربران دوباره وصل‌اند.', en: 'The tunnel moved to the CDN route by itself. Users are back.' }
  ];

  const hudText = document.getElementById('hud-text');
  const hudRoute = document.getElementById('hud-route');
  const hudSpeed = document.getElementById('hud-speed');
  const spark = document.getElementById('spark');
  const sctx = spark.getContext('2d');
  const history = Array.from({ length: 46 }, () => 55);
  const SAMPLE_MS = 160;
  let chartScale = 1;
  let speed = 57;

  // shift (0-1) slides the line smoothly between two samples.
  function drawSpark(shift = 0) {
    const w = spark.width;
    const h = spark.height;
    const step = w / (history.length - 2);
    const y = v => h - 4 - (v / 70) * (h - 8);
    sctx.clearRect(0, 0, w, h);
    sctx.beginPath();
    history.forEach((v, i) => (i ? sctx.lineTo((i - shift) * step, y(v)) : sctx.moveTo(-shift * step, y(v))));
    sctx.strokeStyle = speed === 0 ? color.bad : color.direct;
    sctx.lineWidth = 2.2 * chartScale;
    sctx.stroke();
    sctx.lineTo(w + step, h);
    sctx.lineTo(-step, h);
    sctx.closePath();
    sctx.globalAlpha = 0.16;
    sctx.fillStyle = sctx.strokeStyle;
    sctx.fill();
    sctx.globalAlpha = 1;
  }
  function addSample(phase) {
    const target = PHASES[phase].speed;
    speed = target === 0 ? 0 : Math.round(target + (Math.random() - 0.5) * 6);
    history.push(speed);
    history.shift();
  }

  const stepButtons = Array.from(stage.querySelectorAll('[data-step]'));
  const pauseBtn = document.getElementById('hud-pause');
  let phase = 0;
  let elapsed = 0;
  let since = 10;
  let time = 0;
  let last = 0;
  let sampleAt = 0;
  let textAt = 0;
  let frameId = 0;
  let onScreen = false;
  let autoPlay = !reduced;
  let frozen = false;

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawRoutes(phase, time, since);
  }

  function setPhase(next) {
    phase = next;
    elapsed = 0;
    since = reduced ? 10 : 0;
    stage.dataset.phase = String(next);
    hudText.innerHTML = both(PHASES[next].fa, PHASES[next].en);
    hudRoute.textContent = PHASES[next].route;
    stepButtons.forEach(b => {
      if (Number(b.dataset.step) === next) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    showLabels(next);
    addSample(next);
    hudSpeed.textContent = `${speed} Mbps`;
    if (reduced) Object.assign(level, TARGETS[next]);
    drawSpark();
    render();
  }

  function frame(now) {
    const dt = Math.min(now - last, 50);
    last = now;
    time += dt / 1000;
    since += dt / 1000;
    elapsed += dt;
    sampleAt += dt;
    textAt += dt;
    ease(TARGETS[phase], dt / 1000);
    if (sampleAt >= SAMPLE_MS) { sampleAt %= SAMPLE_MS; addSample(phase); }
    if (textAt >= 700) { textAt = 0; hudSpeed.textContent = `${speed} Mbps`; }
    drawSpark(sampleAt / SAMPLE_MS);
    if (autoPlay && elapsed >= PHASES[phase].ms) setPhase((phase + 1) % PHASES.length);
    else render();
    frameId = requestAnimationFrame(frame);
  }

  function run() {
    cancelAnimationFrame(frameId);
    if (reduced || frozen || !onScreen || document.hidden) return;
    last = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  function pauseState() {
    pauseBtn.textContent = autoPlay ? '❚❚' : '▶';
    pauseBtn.setAttribute('aria-label', autoPlay ? 'Pause' : 'Play');
  }
  stepButtons.forEach(b => b.addEventListener('click', () => {
    autoPlay = false;
    frozen = false;
    setPhase(Number(b.dataset.step));
    pauseState();
    run();
  }));
  pauseBtn.addEventListener('click', () => {
    autoPlay = !autoPlay;
    frozen = !autoPlay;
    pauseState();
    run();
  });

  // Full repaint: size, theme or language changed.
  function repaint() {
    color = THEMES[root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'];
    layout();
    mapPoints();
    drawBase();
    placeLabels();
    showLabels(phase);
    drawSpark();
    render();
  }
  new MutationObserver(repaint).observe(root, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  let resizeTimer = 0;
  let size = '';
  new ResizeObserver(() => {
    const next = `${stage.clientWidth}x${canvas.clientHeight}`;
    if (next === size) return;
    size = next;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(repaint, 100);
  }).observe(stage);

  repaint();
  if (reduced) {
    time = 1.1;
    pauseBtn.hidden = true;
  }
  setPhase(reduced ? 3 : 0);
  pauseState();
  new IntersectionObserver(entries => {
    onScreen = entries[entries.length - 1].isIntersecting;
    run();
  }).observe(stage);
  document.addEventListener('visibilitychange', run);
  if (document.fonts) document.fonts.ready.then(() => { placeLabels(); showLabels(phase); });
})();
