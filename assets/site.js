'use strict';

(() => {
  const root = document.documentElement;
  const INSTALL_CMD = 'bash <(curl -fsSL https://raw.githubusercontent.com/Nima786/portbridge-releases/main/install.sh)';

  let lang = localStorage.getItem('pb_site_lang') || 'fa';
  let theme = localStorage.getItem('pb_site_theme') || 'dark';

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
    localStorage.setItem('pb_site_theme', theme);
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
})();
