'use strict';

(() => {
  const root = document.documentElement;
  const INSTALL_CMD = 'bash <(curl -fsSL https://raw.githubusercontent.com/Nima786/portbridge-releases/main/install.sh)';

  let lang = localStorage.getItem('pb_site_lang') || 'fa';
  let theme = localStorage.getItem('pb_site_theme_v2') || 'light';

  const btnLang = document.getElementById('btn-lang');
  const btnTheme = document.getElementById('btn-theme');
  const iconSun = document.getElementById('icon-sun');
  const iconMoon = document.getElementById('icon-moon');
  const btnCopy = document.getElementById('btn-copy-install');
  const copyLbl = document.getElementById('copy-install-lbl');
  const mobileBtn = document.getElementById('btn-mobile-menu');
  const mobileDrawer = document.getElementById('mobile-drawer');

  function applyLang() {
    root.lang = lang;
    root.dir = lang === 'fa' ? 'rtl' : 'ltr';
    if (btnLang) btnLang.textContent = lang === 'fa' ? 'EN' : 'فارسی';
    if (copyLbl) copyLbl.textContent = lang === 'fa' ? 'کپی دستور' : 'Copy';
    if (btnCopy) btnCopy.dir = lang === 'fa' ? 'rtl' : 'ltr';
    localStorage.setItem('pb_site_lang', lang);
  }

  function applyTheme() {
    root.dataset.theme = theme;
    if (iconSun && iconMoon) {
      iconSun.style.display = theme === 'dark' ? 'block' : 'none';
      iconMoon.style.display = theme === 'dark' ? 'none' : 'block';
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.content = theme === 'dark' ? '#09090b' : '#ffffff';
    localStorage.setItem('pb_site_theme_v2', theme);
  }

  if (btnLang) {
    btnLang.addEventListener('click', () => {
      lang = lang === 'fa' ? 'en' : 'fa';
      applyLang();
    });
  }

  if (btnTheme) {
    btnTheme.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      applyTheme();
    });
  }

  if (mobileBtn && mobileDrawer) {
    mobileBtn.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    for (const a of mobileDrawer.querySelectorAll('a')) {
      a.addEventListener('click', () => {
        mobileDrawer.classList.remove('open');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    }
  }

  // Copy install command
  if (btnCopy) {
    btnCopy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(INSTALL_CMD);
      } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = INSTALL_CMD;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } finally { document.body.removeChild(ta); }
      }
      btnCopy.classList.add('copied');
      if (copyLbl) copyLbl.textContent = lang === 'fa' ? 'کپی شد!' : 'Copied!';
      setTimeout(() => {
        btnCopy.classList.remove('copied');
        if (copyLbl) copyLbl.textContent = lang === 'fa' ? 'کپی دستور' : 'Copy';
      }, 2000);
    });
  }

  // Install card segmented tabs (Server Install vs Local ISP Scanner)
  for (const trig of document.querySelectorAll('[data-install-tab]')) {
    trig.addEventListener('click', () => {
      const target = trig.dataset.installTab;
      for (const b of document.querySelectorAll('[data-install-tab]')) {
        b.classList.toggle('active', b === trig);
        b.setAttribute('aria-selected', b === trig ? 'true' : 'false');
      }
      for (const p of document.querySelectorAll('[data-install-pane]')) {
        p.hidden = p.dataset.installPane !== target;
      }
    });
  }

  // Interactive Product Showcase Tabs
  for (const tab of document.querySelectorAll('[data-showcase-tab]')) {
    tab.addEventListener('click', () => {
      const target = tab.dataset.showcaseTab;
      for (const b of document.querySelectorAll('[data-showcase-tab]')) {
        b.classList.toggle('active', b === tab);
        b.setAttribute('aria-selected', b === tab ? 'true' : 'false');
      }
      for (const pane of document.querySelectorAll('[data-showcase-pane]')) {
        pane.classList.toggle('active', pane.dataset.showcasePane === target);
      }
    });
  }

  // shadcn Accordion FAQ
  for (const btn of document.querySelectorAll('.faq-trigger')) {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const wasOpen = item.classList.contains('open');
      for (const other of document.querySelectorAll('.faq-item.open')) {
        other.classList.remove('open');
        const ob = other.querySelector('.faq-trigger');
        if (ob) ob.setAttribute('aria-expanded', 'false');
      }
      if (!wasOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  }

  applyTheme();
  applyLang();

  // Live latest release tag + direct scanner download URLs from public GitHub API
  fetch('https://api.github.com/repos/Nima786/portbridge-releases/releases/latest')
    .then((r) => (r.ok ? r.json() : null))
    .then((rel) => {
      if (!rel || !rel.tag_name) return;
      const tag = rel.tag_name;
      for (const el of document.querySelectorAll('[data-live-version]')) {
        el.textContent = tag;
      }
      const base = `https://github.com/Nima786/portbridge-releases/releases/download/${encodeURIComponent(tag)}/`;
      for (const link of document.querySelectorAll('[data-asset-name]')) {
        link.href = base + link.dataset.assetName;
      }
    })
    .catch(() => {});

  // ------------------------------------------------------------------
  // Subtle Mouse-Follow Spotlight on Bento & Pricing Cards
  // ------------------------------------------------------------------
  for (const card of document.querySelectorAll('.bento-card, .price-card')) {
    card.addEventListener('pointermove', (ev) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`);
      card.style.setProperty('--my', `${ev.clientY - r.top}px`);
    });
  }

  // ------------------------------------------------------------------
  // Subtle Scroll-Reveal Entrance
  // ------------------------------------------------------------------
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealTargets = document.querySelectorAll('.showcase-stage, .bento-card, .price-card, .matrix-wrap, .faq-list, .cta-box');
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in-view');
          io.unobserve(e.target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    for (const el of revealTargets) {
      el.classList.add('reveal');
      io.observe(el);
    }
  }

  // ------------------------------------------------------------------
  // Subtle Ambient Tunneling & Packet-Flow Canvas (Hero Background)
  // Mirrors PortBridge's green Relay <-> blue Origin bridge architecture
  // ------------------------------------------------------------------
  const canvas = document.getElementById('tunnel-bg');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const heroBand = canvas.closest('.hero-band');
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let visible = true;
    let mouseX = 0;
    let mouseY = 0;
    let curMX = 0;
    let curMY = 0;

    // Normalized network topology placed cleanly around flanks & upper/lower arch
    // so central typography remains razor-sharp and unobstructed.
    const NODES = [
      // Right flank: Iran Relay / Edge Servers (Emerald)
      { x: 0.90, y: 0.25, kind: 'relay',  icon: 'server', label: 'RELAY · IR' },
      { x: 0.93, y: 0.52, kind: 'relay',  icon: 'router', label: 'EDGE · IR' },
      { x: 0.88, y: 0.78, kind: 'relay',  icon: 'server', label: 'MUX · IR' },
      // Open upper sky: CDN & Encrypted Tunnel bridge symbols (zero overlap with hero badges)
      { x: 0.24, y: 0.10, kind: 'cdn',    icon: 'cloud',  label: 'CDN · EDGE' },
      { x: 0.76, y: 0.10, kind: 'cdn',    icon: 'lock',   label: 'E2E · TLS' },
      // Left flank: Foreign Origin Servers (Sky Blue)
      { x: 0.10, y: 0.25, kind: 'origin', icon: 'globe',  label: 'ORIGIN · DE' },
      { x: 0.07, y: 0.52, kind: 'origin', icon: 'shield', label: 'ORIGIN · NL' },
      { x: 0.12, y: 0.78, kind: 'origin', icon: 'globe',  label: 'ORIGIN · FI' },
    ];

    // [fromIdx, toIdx, controlPointOffsetY (- arches up, + arches down)]
    const LINKS = [
      [0, 4, -0.06], // Relay -> Encrypted TLS
      [4, 3, -0.08], // Encrypted TLS -> CDN Bridge across top sky
      [3, 5, -0.06], // CDN -> Foreign Origin
      [0, 5, -0.15], // Direct high bridge across top
      [1, 6, -0.11], // Mid reverse tunnel
      [1, 5, -0.05], // Failover cross-arc
      [2, 7,  0.11], // Low symmetric bridge
      [0, 6, -0.03], // Secondary backup route
      [2, 6,  0.05], // Failover backup route
    ];

    const streams = [];
    const nodeGlows = new Float32Array(NODES.length);

    function spawnStreams() {
      streams.length = 0;
      for (let i = 0; i < LINKS.length; i++) {
        // Calm, continuous fiber-optic encrypted data beams (~55-80s traversal)
        streams.push({
          link: i,
          t: (i * 0.21) % 1,
          speed: 0.00022 + (i % 4) * 0.000035,
          len: 0.22 + (i % 3) * 0.04,
          dir: i % 2 === 0 ? 1 : -1,
          color: i % 2 === 0 ? 'emerald' : 'sky',
        });
        if (i % 3 === 0) {
          streams.push({
            link: i,
            t: ((i * 0.21) + 0.55) % 1,
            speed: 0.00019 + (i % 3) * 0.00003,
            len: 0.20,
            dir: -1,
            color: 'sky',
          });
        }
      }
    }
    spawnStreams();

    function resize() {
      if (!heroBand) return;
      const rect = heroBand.getBoundingClientRect();
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(320, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function nodePos(idx) {
      const n = NODES[idx];
      const parallax = n.kind === 'cdn' ? 4 : 7;
      return {
        x: n.x * width + curMX * parallax,
        y: n.y * height + curMY * parallax,
      };
    }

    function quadPoint(p0, cp, p1, t) {
      const mt = 1 - t;
      return {
        x: mt * mt * p0.x + 2 * mt * t * cp.x + t * t * p1.x,
        y: mt * mt * p0.y + 2 * mt * t * cp.y + t * t * p1.y,
      };
    }

    function quadTangent(p0, cp, p1, t) {
      const dx = 2 * (1 - t) * (cp.x - p0.x) + 2 * t * (p1.x - cp.x);
      const dy = 2 * (1 - t) * (cp.y - p0.y) + 2 * t * (p1.y - cp.y);
      return Math.atan2(dy, dx);
    }

    function linkGeom(linkIdx) {
      const [a, b, bend] = LINKS[linkIdx];
      const p0 = nodePos(a);
      const p1 = nodePos(b);
      const cp = {
        x: (p0.x + p1.x) * 0.5,
        y: (p0.y + p1.y) * 0.5 + bend * height,
      };
      return { p0, cp, p1, a, b };
    }

    function drawRoundedRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // Crisp Lucide-style vector network symbols centered at (cx, cy)
    function drawNetworkSymbol(kind, cx, cy, strokeCol) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = strokeCol;
      ctx.fillStyle = strokeCol;
      ctx.lineWidth = 1.25;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (kind === 'server') {
        // 2-unit stacked server rack blades with status LEDs
        drawRoundedRect(-7.5, -6.5, 15, 5.2, 1.5);
        ctx.stroke();
        drawRoundedRect(-7.5, 1.3, 15, 5.2, 1.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-4.5, -3.9, 0.9, 0, Math.PI * 2);
        ctx.arc(-4.5, 3.9, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(1.5, -3.9); ctx.lineTo(4.8, -3.9);
        ctx.moveTo(1.5, 3.9);  ctx.lineTo(4.8, 3.9);
        ctx.stroke();
      } else if (kind === 'router') {
        // Network router / edge relay gateway
        drawRoundedRect(-7.5, 0.5, 15, 5.8, 1.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-3.5, 0.5); ctx.lineTo(-3.5, -5.5);
        ctx.moveTo(3.5, 0.5);  ctx.lineTo(3.5, -5.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-3.5, -6.2, 1.1, 0, Math.PI * 2);
        ctx.arc(3.5, -6.2, 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-4.2, 3.4, 0.9, 0, Math.PI * 2);
        ctx.arc(-1.2, 3.4, 0.9, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'globe') {
        // Global foreign origin node
        ctx.beginPath();
        ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.2, 7.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-7.0, 0); ctx.lineTo(7.0, 0);
        ctx.stroke();
      } else if (kind === 'shield') {
        // Protected encrypted tunnel / firewall shield
        ctx.beginPath();
        ctx.moveTo(0, -7.5);
        ctx.lineTo(6.4, -4.6);
        ctx.lineTo(6.4, 0.6);
        ctx.quadraticCurveTo(6.4, 5.5, 0, 7.8);
        ctx.quadraticCurveTo(-6.4, 5.5, -6.4, 0.6);
        ctx.lineTo(-6.4, -4.6);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-2.5, 0.2); ctx.lineTo(-0.5, 2.2); ctx.lineTo(3.0, -1.8);
        ctx.stroke();
      } else if (kind === 'cloud') {
        // CDN edge cloud node
        ctx.beginPath();
        ctx.moveTo(-4.8, 4.5);
        ctx.lineTo(4.6, 4.5);
        ctx.arc(4.6, 1.4, 3.1, Math.PI * 0.5, -Math.PI * 0.5, true);
        ctx.arc(0.4, -1.4, 4.1, -Math.PI * 0.15, Math.PI * 1.1, true);
        ctx.arc(-4.8, 1.7, 2.8, -Math.PI * 0.5, Math.PI * 0.5, true);
        ctx.closePath();
        ctx.stroke();
      } else if (kind === 'lock') {
        // End-to-end TLS / encrypted tunnel lock
        drawRoundedRect(-5.6, -1.0, 11.2, 7.6, 1.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -1.2, 3.4, Math.PI, 0, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 2.8, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawCurveSegment(g, tStart, tEnd, steps) {
      ctx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const tt = tStart + (tEnd - tStart) * (s / steps);
        const pt = quadPoint(g.p0, g.cp, g.p1, tt);
        if (s === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
    }

    function drawFrame(advance) {
      const isLight = root.dataset.theme === 'light';
      const compact = width < 760;
      ctx.clearRect(0, 0, width, height);

      // Very gentle mouse drift smoothing
      curMX += (mouseX - curMX) * 0.025;
      curMY += (mouseY - curMY) * 0.025;

      const arcStroke = isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(148, 163, 184, 0.13)';
      const emRGB = isLight ? '5, 150, 105' : '52, 211, 153';
      const skyRGB = isLight ? '2, 132, 199' : '56, 189, 248';
      const cdnRGB = isLight ? '71, 85, 105' : '161, 161, 170';
      const nodeFill = isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(12, 12, 15, 0.90)';
      const lblCol = isLight ? 'rgba(71, 85, 105, 0.72)' : 'rgba(161, 161, 170, 0.58)';

      // Decay subtle node arrival glow
      if (advance) {
        for (let i = 0; i < nodeGlows.length; i++) {
          if (nodeGlows[i] > 0) nodeGlows[i] = Math.max(0, nodeGlows[i] - 0.012);
        }
      }

      // 1. Draw delicate hairline tunnel cables
      ctx.save();
      ctx.lineWidth = 1;
      for (let i = 0; i < LINKS.length; i++) {
        const g = linkGeom(i);
        ctx.beginPath();
        ctx.moveTo(g.p0.x, g.p0.y);
        ctx.quadraticCurveTo(g.cp.x, g.cp.y, g.p1.x, g.p1.y);
        ctx.strokeStyle = arcStroke;
        ctx.stroke();
      }
      ctx.restore();

      // 2. Draw smooth flowing fiber-optic connection beams (no floating dots!)
      for (let i = 0; i < streams.length; i++) {
        const st = streams[i];
        if (advance) {
          st.t += st.speed * st.dir;
          if (st.t > 1 + st.len) {
            st.t = 0;
            nodeGlows[LINKS[st.link][1]] = 1;
          } else if (st.t < -st.len) {
            st.t = 1;
            nodeGlows[LINKS[st.link][0]] = 1;
          }
        }

        const headT = st.t;
        const tailT = st.t - st.dir * st.len;
        const aT = Math.max(0, Math.min(1, Math.min(headT, tailT)));
        const bT = Math.max(0, Math.min(1, Math.max(headT, tailT)));
        if (bT - aT < 0.008) continue;

        const g = linkGeom(st.link);
        const rgb = st.color === 'emerald' ? emRGB : skyRGB;
        const startPt = quadPoint(g.p0, g.cp, g.p1, st.dir > 0 ? aT : bT);
        const endPt = quadPoint(g.p0, g.cp, g.p1, st.dir > 0 ? bT : aT);

        // Soft outer optical bloom ribbon
        const bloomGrad = ctx.createLinearGradient(startPt.x, startPt.y, endPt.x, endPt.y);
        bloomGrad.addColorStop(0, `rgba(${rgb}, 0)`);
        bloomGrad.addColorStop(0.55, `rgba(${rgb}, ${isLight ? 0.14 : 0.18})`);
        bloomGrad.addColorStop(0.92, `rgba(${rgb}, ${isLight ? 0.28 : 0.34})`);
        bloomGrad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        drawCurveSegment(g, aT, bT, 18);
        ctx.strokeStyle = bloomGrad;
        ctx.lineWidth = 5.5;
        ctx.stroke();

        // Crisp core data-stream fiber beam
        const coreGrad = ctx.createLinearGradient(startPt.x, startPt.y, endPt.x, endPt.y);
        coreGrad.addColorStop(0, `rgba(${rgb}, 0)`);
        coreGrad.addColorStop(0.45, `rgba(${rgb}, ${isLight ? 0.38 : 0.45})`);
        coreGrad.addColorStop(0.92, `rgba(${rgb}, ${isLight ? 0.85 : 0.92})`);
        coreGrad.addColorStop(1, `rgba(${rgb}, 0)`);

        drawCurveSegment(g, aT, bT, 18);
        ctx.strokeStyle = coreGrad;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // 3. Draw crisp vector Network Nodes (Server, Router, Cloud, Lock, Globe, Shield)
      for (let i = 0; i < NODES.length; i++) {
        const n = NODES[i];
        if (compact) continue;
        const pos = nodePos(i);
        const rgb = n.kind === 'relay' ? emRGB : (n.kind === 'origin' ? skyRGB : cdnRGB);
        const box = n.kind === 'cdn' ? 28 : 34;
        const half = box / 2;
        const glowAmt = nodeGlows[i];

        // Subtle outer halo when a data stream arrives
        if (glowAmt > 0.02) {
          drawRoundedRect(pos.x - half - 3, pos.y - half - 3, box + 6, box + 6, 12);
          ctx.strokeStyle = `rgba(${rgb}, ${(glowAmt * (isLight ? 0.32 : 0.42)).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        // Clean shadcn rounded tile container
        ctx.save();
        if (isLight) {
          ctx.shadowColor = 'rgba(15, 23, 42, 0.06)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 2;
        }
        drawRoundedRect(pos.x - half, pos.y - half, box, box, 9);
        ctx.fillStyle = nodeFill;
        ctx.fill();
        ctx.restore();

        drawRoundedRect(pos.x - half, pos.y - half, box, box, 9);
        ctx.strokeStyle = `rgba(${rgb}, ${(isLight ? 0.32 : 0.38) + glowAmt * 0.28})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Crisp vector network icon inside
        drawNetworkSymbol(n.icon, pos.x, pos.y, `rgba(${rgb}, ${isLight ? 0.88 : 0.90})`);

        // Subtle monospace node tag below
        if (n.kind !== 'cdn') {
          ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = lblCol;
          ctx.fillText(n.label, pos.x, pos.y + half + 6);
        }
      }
    }

    function loop() {
      if (!visible || document.hidden) {
        rafId = 0;
        return;
      }
      drawFrame(true);
      rafId = window.requestAnimationFrame(loop);
    }

    function start() {
      if (reducedMotion) {
        drawFrame(false);
        return;
      }
      if (!rafId && visible && !document.hidden) {
        rafId = window.requestAnimationFrame(loop);
      }
    }

    resize();
    start();

    window.addEventListener('resize', () => {
      resize();
      if (reducedMotion) drawFrame(false);
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) start();
    });

    if (heroBand) {
      heroBand.addEventListener('pointermove', (ev) => {
        const r = heroBand.getBoundingClientRect();
        mouseX = ((ev.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
        mouseY = ((ev.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
      });
      heroBand.addEventListener('pointerleave', () => {
        mouseX = 0;
        mouseY = 0;
      });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          visible = entries[0] && entries[0].isIntersecting;
          if (visible) start();
        }, { threshold: 0.02 }).observe(heroBand);
      }
    }
  }
})();
