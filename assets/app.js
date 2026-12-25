/* Page behaviour: language, theme, protocol explorer, panel demo, charts. */
(() => {
  'use strict';
  const $ = (sel, from = document) => from.querySelector(sel);
  const $$ = (sel, from = document) => Array.from(from.querySelectorAll(sel));
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Both languages are written into the page; CSS shows the active one.
  const t = (fa, en) => `<span class="fa">${fa}</span><span class="en">${en}</span>`;
  const faDigits = v => String(v).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
  const num = v => t(faDigits(v), v);
  const isEn = () => root.lang === 'en';
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } };

  // Calls on() while the element is on screen and the tab is visible, off() otherwise.
  function whileVisible(el, on, off) {
    let seen = false;
    let running = false;
    const apply = () => {
      const want = seen && !document.hidden;
      if (want === running) return;
      running = want;
      (want ? on : off)();
    };
    new IntersectionObserver(entries => {
      seen = entries[entries.length - 1].isIntersecting;
      apply();
    }, { threshold: 0.15 }).observe(el);
    document.addEventListener('visibilitychange', apply);
  }

  /* ---------- language, theme, menu ---------- */
  const titles = { fa: 'PortBridge — تانل، VPN و پنل مدیریت سرورها', en: 'PortBridge — tunnels, VPN and a server panel' };
  function setLang(lang) {
    root.lang = lang;
    root.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.title = titles[lang];
  }
  setLang(isEn() ? 'en' : 'fa');
  $('#lang-btn').addEventListener('click', () => {
    const next = isEn() ? 'fa' : 'en';
    setLang(next);
    save('pb-lang', next);
  });
  $('#theme-btn').addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    $('meta[name="theme-color"]').content = next === 'light' ? '#ffffff' : '#05070f';
    save('pb-theme', next);
  });
  const nav = $('#nav-links');
  const menuBtn = $('#menu-btn');
  const setMenu = open => {
    nav.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------- copy, downloads, card spotlight ---------- */
  $$('.copy').forEach(btn => {
    const label = btn.innerHTML;
    let timer = 0;
    btn.addEventListener('click', async () => {
      const text = $(btn.dataset.copy).textContent.trim();
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch (e) {
        const area = document.createElement('textarea');
        area.value = text;
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        area.remove();
      }
      btn.innerHTML = ok ? t('کپی شد ✓', 'Copied ✓') : t('ناموفق', 'Failed');
      clearTimeout(timer);
      timer = setTimeout(() => { btn.innerHTML = label; }, 1600);
    });
  });

  // Direct download links; the buttons fall back to the releases page.
  const downloads = 'https://github.com/Nima786/portbridge-releases/';
  fetch('https://api.github.com/repos/Nima786/portbridge-releases/releases?per_page=40')
    .then(res => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .then(releases => {
      const newest = releases
        .filter(r => !r.draft && !r.prerelease)
        .sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));
      $$('[data-asset]').forEach(link => {
        for (const release of newest) {
          const file = (release.assets || []).find(a => a.name === link.dataset.asset);
          if (file && String(file.browser_download_url).startsWith(downloads)) {
            link.href = file.browser_download_url;
            return;
          }
        }
      });
    })
    .catch(() => { /* the links already point at the releases page */ });

  document.addEventListener('pointermove', e => {
    const card = e.target.closest && e.target.closest('.spot');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });

  const sleeper = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('offscreen', !e.isIntersecting)), { rootMargin: '100px' });
  $$('.section, .numbers').forEach(section => sleeper.observe(section));

  /* ---------- protocol marquee ---------- */
  const chips = (list, color) => list.map(name => `<span style="--c:var(--${color})"><i></i>${name}</span>`).join('');
  const rowA = chips(['Fake TLS', 'XHTTP', 'gRPC', 'HTTP/2', 'MP4 Stream', 'Split-Stream'], 'blue') +
    chips(['QUIC · HTTP/3', 'KCP + FEC', 'Port-Hop', 'WebRTC', 'Twin-Path'], 'cyan') +
    chips(['FakeTCP', 'ICMP', 'SNI Spoof', 'IP Spoof'], 'amber') + chips(['GRE', 'SIT 6in4'], 'green');
  const rowB = chips(['VLESS Reality', 'Hysteria2', 'TUIC v5', 'AnyTLS', 'Shadowsocks 2022', 'VMess', 'mKCP'], 'violet') +
    chips(['WireGuard', 'AmneziaWG 2.0', 'DNSTT', 'Mieru', 'Outline', 'SSH'], 'green') +
    chips(['ECH', 'uTLS', 'Cloudflare', 'Bunny', 'Fastly', 'Telegram WebProxy'], 'rose');
  $('#marquee-a').innerHTML = rowA + rowA;
  $('#marquee-b').innerHTML = rowB + rowB;

  /* ---------- protocol explorer data ---------- */
  const KINDS = {
    tls: ['blue', t('TCP و TLS', 'TCP and TLS')], cdn: ['violet', 'CDN'], udp: ['cyan', 'UDP'],
    raw: ['amber', t('خام و جعل', 'Raw and spoofing')], mix: ['rose', t('ترکیبی', 'Hybrid')],
    l3: ['green', t('لایه ۳', 'Layer 3')], xray: ['blue', 'Xray'], quic: ['cyan', 'sing-box'],
    vpn: ['green', t('VPN مستقل', 'Standalone VPN')], tg: ['cyan', 'Telegram']
  };
  const P = (kind, name, fa, en, star) => ({ kind, name, fa, en, star });
  const TUNNEL = [
    P('tls', 'Fake TLS Website', 'مثل بازدید عادی از یک سایت معروف، با REALITY.', 'Looks like a normal visit to a well-known site, with REALITY.', true),
    P('tls', 'SplitHTTP / XHTTP', 'شبیه دانلود صفحه و ارسال فرم؛ بدون CDN.', 'Looks like page downloads and form uploads. No CDN needed.'),
    P('tls', 'gRPC · HTTP/2', 'کاربران داخل فریم‌های استاندارد gRPC.', 'Users ride inside standard HTTP/2 gRPC frames.'),
    P('tls', 'Split-Stream TLS', 'هر ۱۴ کیلوبایت اتصال تازه، ضد فریز شدن.', 'A fresh connection every 14 KB, against freezing.'),
    P('tls', 'MP4 Video Stream', 'شبیه دریافت ویدیو؛ بدون TLS و رمزشده.', 'Looks like a video download: no TLS, still encrypted.'),
    P('tls', 'Raw TCP', 'سریع‌ترین، برای مسیرهای تمیز.', 'The fastest, for clean routes.'),
    P('tls', 'TCP + Web Header', 'تانل ساده‌ای که مثل درخواست وب شروع می‌شود.', 'A plain link that opens like a web request.'),
    P('cdn', 'TLS + CDN Fallback', 'مستقیم کار می‌کند؛ اگر بسته شد می‌رود روی CDN.', 'Runs direct, and moves to your CDN if blocked.'),
    P('cdn', 'XHTTP via CDN', 'روی پلن رایگان کلادفلر هم کار می‌کند.', 'Works even on Cloudflare’s free plan.'),
    P('cdn', 'WebSocket via CDN', 'WSS کلاسیک از پشت دامنه خودتان.', 'Classic WSS through your own domain.'),
    P('cdn', 'gRPC via CDN', 'gRPC روی HTTP/2 از مسیر CDN.', 'HTTP/2 gRPC through the CDN.'),
    P('cdn', 'HTTP/3 via CDN', 'تا لبه CDN با QUIC روی UDP.', 'QUIC to the CDN edge over UDP.'),
    P('udp', 'QUIC / HTTP/3', 'شبیه HTTP/3 مرورگر؛ دور از قطع TCP.', 'Looks like browser HTTP/3, immune to TCP resets.'),
    P('udp', 'KCP + FEC', 'UDP سریع که بسته‌های گم‌شده را جبران می‌کند.', 'Fast UDP that repairs lost packets.'),
    P('udp', 'KCP Port-Hopping', 'هر ۱۵ ثانیه بین ۸ پورت جابه‌جا می‌شود.', 'Hops across 8 UDP ports every 15 seconds.'),
    P('udp', 'WebRTC Video Call', 'از بیرون مثل یک تماس ویدیویی است.', 'From outside it looks like a video call.'),
    P('udp', 'Twin-Path 1+1', 'بسته‌های مهم دو بار فرستاده می‌شوند؛ برای گیم.', 'Key packets are sent twice. For games and calls.'),
    P('raw', 'FakeTCP', 'بسته‌های TCP خام که KCP را حمل می‌کنند.', 'Raw TCP packets carrying KCP.'),
    P('raw', 'ICMP Ping Tunnel', 'وقتی TCP و UDP بسته‌اند، داخل پینگ.', 'Inside ping packets when TCP and UDP are blocked.'),
    P('raw', 'SNI Spoofing', 'یک نام مجاز ساختگی قبل از اتصال واقعی.', 'A decoy allowed name goes ahead of the real one.'),
    P('raw', 'Source IP Spoof', 'آدرس مبدأ و نام مجاز؛ نیاز به VPS مناسب.', 'Allowed source address and name. Needs a suitable VPS.'),
    P('mix', 'Asymmetric Dual-Path', 'آپلود از XHTTP، دانلود از UDP.', 'Uploads over XHTTP, downloads over UDP.'),
    P('mix', 'Asymmetric CDN', 'آپلود از CDN، دانلود مستقیم از UDP.', 'Uploads via CDN, downloads over direct UDP.'),
    P('l3', 'Private GRE', 'لینک خصوصی (پروتکل ۴۷) وقتی TCP قطع می‌شود.', 'A private link (protocol 47) when TCP gets cut.'),
    P('l3', 'Private 6in4 (SIT)', 'IPv6 داخل IPv4 (پروتکل ۴۱).', 'IPv6 inside IPv4 (protocol 41).')
  ];
  const VPN = [
    P('tls', 'HTTPS / TLS Stealth', 'روی هر VPS، بدون دامنه؛ اثر انگشت Chrome و REALITY.', 'Any VPS, no domain: Chrome fingerprint and REALITY cover.', true),
    P('tls', 'SplitHTTP / XHTTP', 'شبیه درخواست‌های معمولی وب.', 'Looks like ordinary web requests.'),
    P('tls', 'gRPC Stealth', 'gRPC مستقیم روی HTTP/2.', 'Direct gRPC over HTTP/2.'),
    P('tls', 'MP4 Video Stream', 'شبیه تماشای ویدیو، بدون TLS.', 'Looks like video playback, no TLS.'),
    P('udp', 'WebRTC Video Call', 'شبیه تماس ویدیویی.', 'Looks like a video call.'),
    P('udp', 'UDP Port-Hop', 'KCP با جبران بسته و پرش بین پورت‌ها.', 'KCP with packet repair and port hopping.'),
    P('cdn', 'CDN WebSocket', 'پشت Cloudflare، Bunny یا Fastly.', 'Behind Cloudflare, Bunny or Fastly.'),
    P('cdn', 'CDN XHTTP', 'همان مسیر CDN با چند IP تمیز هم‌زمان.', 'The CDN path, spread over several clean IPs.')
  ];
  const LAB = [
    P('xray', 'VLESS Reality', 'TCP، XHTTP و gRPC.', 'TCP, XHTTP and gRPC.', true),
    P('xray', 'VLESS + TLS', 'با SSL واقعی و سایت پوششی.', 'With real SSL and a decoy site.'),
    P('xray', 'XHTTP Dual-Path', 'آپلود و دانلود از دو مسیر جدا.', 'Upload and download on separate paths.'),
    P('xray', 'TLS Fragmentation', 'سازگار با 3X-UI.', 'Compatible with 3X-UI.'),
    P('xray', 'WebSocket · HTTPUpgrade', 'مستقیم یا پشت CDN.', 'Direct or behind a CDN.'),
    P('xray', 'VMess · SS 2022', 'برای کلاینت‌های قدیمی و جدید.', 'For older and newer clients.'),
    P('xray', 'mKCP', 'با ظاهر WeChat، SRTP، DTLS یا WireGuard.', 'Dressed as WeChat, SRTP, DTLS or WireGuard.'),
    P('quic', 'Hysteria2', 'با Salamander و پرش پورت.', 'With Salamander and port hopping.'),
    P('quic', 'TUIC v5', 'پروتکل نسل جدید روی QUIC.', 'Next-generation protocol on QUIC.'),
    P('quic', 'AnyTLS', 'استتار TLS نسل جدید.', 'A newer TLS disguise.'),
    P('cdn', 'Cloudflare CDN', 'رکورد و SSL موقت خودکار.', 'Temporary records and SSL, automatic.'),
    P('cdn', 'Bunny CDN', 'Pull Zone خودکار ساخته می‌شود.', 'The pull zone is made for you.'),
    P('cdn', 'Fastly CDN', 'XHTTP روی حساب رایگان.', 'XHTTP on a free account.'),
    P('xray', 'IPv6 Direct', 'Reality، XHTTP و Hysteria2 روی IPv6.', 'Reality, XHTTP and Hysteria2 over IPv6.'),
    P('vpn', 'WireGuard', 'استاندارد، با QR و فایل تنظیمات.', 'Standard, with QR and config file.'),
    P('vpn', 'AmneziaWG 1.0 / 2.0', 'WireGuard تغییرشکل‌داده برای عبور از فیلتر.', 'WireGuard reshaped to get through filters.'),
    P('vpn', 'DNSTT', 'تانل DNS برای زمان قطعی شدید.', 'A DNS tunnel for near-blackouts.'),
    P('vpn', 'Mieru', 'استتار کامل جریان، بدون TLS.', 'Full-stream obfuscation without TLS.'),
    P('vpn', 'Outline', 'Shadowsocks با پیشوند HTTP.', 'Shadowsocks with an HTTP prefix.'),
    P('vpn', 'SSH Direct', 'فقط انتقال پورت، بدون دسترسی شل.', 'Port forwarding only, no shell.')
  ];
  const TG = [
    P('tg', 'Bunny CDN', 'ساده‌ترین راه؛ حتی وقتی ۴۴۳ اشغال است.', 'The easiest, even when 443 is busy.', true),
    P('tg', 'Cloudflare CDN', 'دامنه خودتان با SSL و قانون خودکار.', 'Your domain, with automatic SSL and rule.'),
    P('tg', 'Direct TLS :443', 'مستقیم به سرور با SSL رایگان.', 'Straight to your server with free SSL.')
  ];
  const SETS = {
    tunnel: { list: TUNNEL, note: t('مستقیم یا معکوس (چند مدل فقط مستقیم). رایگان تا ۲ تانل.', 'Direct or reverse (a few are direct only). Free for up to 2 tunnels.') },
    vpn: { list: VPN, note: t('۸ تا ۲۴ مسیر موازی، TCP و UDP، لینک pb:// و اشتراک خودکار، امکان عبور از سرور ایران.', '8–24 parallel pipes, TCP and UDP, pb:// and subscription links, optional Iran relay.') },
    lab: { list: LAB, note: t('بیش از ۴۰ کانفیگ موقت؛ تست با v2rayNG، Hiddify، Streisand و v2rayN، و ارسال برنده به 3X-UI. پلن Pro.', 'Over 40 temporary configs: test in v2rayNG, Hiddify, Streisand or v2rayN, then push the winner to 3X-UI. Pro.') },
    tg: { list: TG, note: t('پروکسی وب رسمی تلگرام برای اندروید ۱۲.۱۰+، دسکتاپ ۷.۱+ و iOS؛ لینک، QR و تعویض رمز. پلن Pro.', 'Telegram’s official web proxy for Android 12.10+, Desktop 7.1+ and iOS: link, QR, secret rotation. Pro.') }
  };

  /* ---------- protocol explorer ---------- */
  const grid = $('#proto-grid');
  const filterBar = $('#filters');
  const protoTabs = $$('#proto-tabs button');
  let activeSet = 'tunnel';
  let activeKind = 'all';

  function renderGrid() {
    const set = SETS[activeSet];
    const list = set.list.filter(p => activeKind === 'all' || p.kind === activeKind);
    grid.innerHTML = list.map((p, i) => {
      const [color, label] = KINDS[p.kind];
      return `<article class="card spot proto" style="--i:${i};--c:var(--${color})">` +
        `<div class="proto-top"><span class="proto-kind"><i></i>${label}</span>` +
        `${p.star ? `<span class="pill pill-ok">${t('پیشنهادی', 'Start here')}</span>` : ''}</div>` +
        `<h3>${p.name}</h3><p>${t(p.fa, p.en)}</p></article>`;
    }).join('');
    $('#proto-note').innerHTML = set.note;
  }
  function renderFilters() {
    const kinds = [...new Set(SETS[activeSet].list.map(p => p.kind))];
    filterBar.innerHTML = kinds.length < 2 ? '' : ['all', ...kinds].map(k =>
      `<button type="button" data-kind="${k}" aria-pressed="${k === activeKind}">${k === 'all' ? t('همه', 'All') : KINDS[k][1]}</button>`
    ).join('');
  }
  filterBar.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    activeKind = button.dataset.kind;
    $$('button', filterBar).forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    renderGrid();
  });

  // Arrow keys move along a row of tabs, mirrored for right-to-left.
  function tabKeys(list, choose) {
    list.forEach((tab, index) => tab.addEventListener('keydown', e => {
      const arrow = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!arrow) return;
      e.preventDefault();
      const flip = !isEn() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? -1 : 1;
      const next = (index + arrow * flip + list.length) % list.length;
      choose(next);
      list[next].focus();
    }));
  }
  function chooseSet(index) {
    protoTabs.forEach((b, i) => {
      b.setAttribute('aria-selected', String(i === index));
      b.tabIndex = i === index ? 0 : -1;
    });
    activeSet = protoTabs[index].dataset.set;
    activeKind = 'all';
    renderFilters();
    renderGrid();
  }
  protoTabs.forEach((b, i) => b.addEventListener('click', () => chooseSet(i)));
  tabKeys(protoTabs, chooseSet);
  chooseSet(0);

  /* ---------- anti-filter visuals: strategy race and hidden name ---------- */
  (function race() {
    const box = $('#race');
    const lanes = $$('div', box);
    let timers = [];
    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    function round() {
      stop();
      const winner = Math.floor(Math.random() * 3);
      lanes.forEach(lane => {
        lane.classList.remove('win');
        const bar = $('i', lane);
        bar.style.setProperty('--t', '0s');
        bar.style.setProperty('--p', '0');
      });
      timers.push(setTimeout(() => lanes.forEach((lane, i) => {
        const bar = $('i', lane);
        bar.style.setProperty('--t', `${0.9 + i * 0.22}s`);
        bar.style.setProperty('--p', String(i === winner ? 1 : 0.35 + Math.random() * 0.35));
      }), 60));
      timers.push(setTimeout(() => lanes[winner].classList.add('win'), 1700));
      timers.push(setTimeout(round, 3600));
    }
    if (reduced) {
      lanes.forEach((lane, i) => $('i', lane).style.setProperty('--p', i === 1 ? '1' : '.5'));
      lanes[1].classList.add('win');
      return;
    }
    whileVisible(box, round, stop);
  })();

  (function hiddenName() {
    const el = $('#ech-text');
    const name = 'cdn.yourdomain.com';
    const glyphs = 'ABCDEF0123456789•·#%&';
    let timer = 0;
    let step = 0;
    if (reduced) { el.textContent = '••••••••••••••••••'; el.classList.add('locked'); return; }
    const tick = () => {
      step = (step + 1) % 60;
      // Readable, then scrambled letter by letter, then held encrypted.
      const hidden = Math.max(0, Math.min(name.length, step - 14));
      el.textContent = Array.from(name, (c, i) => (i < hidden ? glyphs[Math.floor(Math.random() * glyphs.length)] : c)).join('');
      el.classList.toggle('locked', hidden === name.length);
    };
    whileVisible(el, () => { timer = setInterval(tick, 90); }, () => clearInterval(timer));
  })();

  /* ---------- panel demo: each screen is drawn from a step number ---------- */
  const SCREENS = [];
  const setPill = (el, kind, html) => {
    el.className = `pill pill-${kind}`;
    el.innerHTML = html;
  };
  const wobble = (base, by) => Math.max(1, Math.round(base + (reduced ? 0 : (Math.random() - 0.5) * by)));
  const spark = (color) => {
    const pts = Array.from({ length: 16 }, (_, i) => `${i * 10},${(26 - Math.random() * 18).toFixed(1)}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  };

  // Screen 1: the fleet, updating one server at a time.
  (function serversScreen() {
    const box = $('#s-servers');
    const list = [
      { name: t('فرانکفورت (پنل)', 'Frankfurt (panel)'), cpu: 9, ram: 31, speed: 398, users: 0 },
      { name: t('تهران · ایران', 'Tehran · Iran'), cpu: 14, ram: 42, speed: 412, users: 184 },
      { name: t('آمستردام', 'Amsterdam'), cpu: 6, ram: 27, speed: 88, users: 37 }
    ];
    const gauge = (label, key, color) => `<div class="gauge g-${key}" style="--g:${color};--v:0"><span><b></b><small>${label}</small></span></div>`;
    box.innerHTML =
      `<div class="scr-head"><h3>${t('سرورها', 'Servers')}</h3><span class="mbtn">${t('آپدیت همه', 'Update everything')}</span></div>` +
      `<div class="total"><div><b class="sum-speed" dir="ltr"></b><span>${t('ترافیک لحظه‌ای', 'Traffic now')}</span></div>` +
      `<div><b class="sum-users"></b><span>${t('IP آنلاین', 'Users online')}</span></div>` +
      `<div><b>${num(3)}</b><span>${t('تانل فعال', 'Tunnels up')}</span></div></div>` +
      `<div class="servers-grid">${list.map(s => `<div class="node"><h4><i></i>${s.name}</h4>` +
        `<div class="gauges">${gauge('CPU', 'cpu', 'var(--cyan)')}${gauge(t('رم', 'RAM'), 'ram', 'var(--violet)')}</div>` +
        `<svg class="spark" viewBox="0 0 150 30" preserveAspectRatio="none"></svg>` +
        `<div class="meta"><b class="n-speed" dir="ltr"></b><span class="pill"></span></div></div>`).join('')}</div>` +
      `<div class="scr-foot"><span class="summary"></span></div>`;
    const nodes = $$('.node', box);

    // Steps: 0 waiting, 1 pressed, 2-4 one server each, 5 done.
    SCREENS.push({ box, steps: 5, ms: 1100, update(step) {
      let traffic = 0;
      let users = 0;
      nodes.forEach((node, i) => {
        const s = list[i];
        const busy = step === i + 2;
        const speed = busy ? 0 : wobble(s.speed, s.speed * 0.14);
        traffic += speed;
        users += s.users;
        node.classList.toggle('busy', busy);
        [['cpu', wobble(s.cpu, 5)], ['ram', wobble(s.ram, 4)]].forEach(([key, value]) => {
          const g = $(`.g-${key}`, node);
          g.style.setProperty('--v', value);
          $('b', g).innerHTML = t(`${faDigits(value)}٪`, `${value}%`);
        });
        $('.spark', node).innerHTML = spark(busy ? 'var(--amber)' : 'var(--cyan)');
        $('.n-speed', node).textContent = `${speed} Mbps`;
        if (busy) setPill($('.pill', node), 'wait', t('در حال آپدیت', 'Updating'));
        else if (step > i + 2) setPill($('.pill', node), 'ok', t('به‌روز ✓', 'Up to date ✓'));
        else setPill($('.pill', node), 'info', t('نسخه جدید', 'New version'));
      });
      $('.sum-speed', box).textContent = `${traffic} Mbps`;
      $('.sum-users', box).innerHTML = num(wobble(users, 9));
      $('.summary', box).innerHTML = step >= 5 ? t('همه سرورها به‌روز شدند ✓', 'Every server is up to date ✓')
        : step >= 2 ? t('هر بار فقط یک سرور ری‌استارت می‌شود', 'Only one server restarts at a time')
          : t('نسخه جدید منتشر شده', 'A new version is out');
      $('.mbtn', box).classList.toggle('press', step === 1);
      $('.mbtn', box).classList.toggle('off', step >= 2);
    } });
  })();

  // Screen 2: Find Best Tunnel Mode.
  (function bestScreen() {
    const box = $('#s-best');
    const routes = [
      ['Raw TCP', 'stall'], ['Fake TLS', 38], ['XHTTP', 44], ['gRPC · HTTP/2', 35],
      ['QUIC / HTTP/3', 'blocked'], ['KCP Port-Hop', 61], ['WebRTC', 29], ['ICMP', 9]
    ];
    const top = Math.max(...routes.map(r => Number(r[1]) || 0));
    const winner = routes.find(r => r[1] === top)[0];
    box.innerHTML =
      `<div class="scr-head"><h3 dir="ltr">Find Best Tunnel Mode</h3><span class="pill pill-info">${t('تهران ⇄ فرانکفورت', 'Tehran ⇄ Frankfurt')}</span></div>` +
      routes.map(([name]) => `<div class="row-box probe"><span class="name">${name}</span><span class="bar"><i></i></span><span class="res"></span></div>`).join('') +
      `<div class="scr-foot"><span class="summary"></span><span class="mbtn">${t('ساخت تانل با این مسیر', 'Use this route')}</span></div>`;
    const rows = $$('.probe', box);

    SCREENS.push({ box, steps: routes.length, ms: 620, update(step) {
      const done = step >= routes.length;
      rows.forEach((row, i) => {
        const value = routes[i][1];
        const state = i < step ? 'done' : i === step ? 'run' : 'wait';
        const bar = $('.bar', row);
        const fill = $('i', bar);
        const res = $('.res', row);
        row.classList.toggle('dim', state === 'wait');
        row.classList.toggle('win', done && value === top);
        bar.classList.toggle('run', state === 'run');
        res.className = 'res';
        fill.style.width = '';
        fill.style.background = '';
        if (state === 'wait') {
          res.innerHTML = '—';
        } else if (state === 'run') {
          res.classList.add('run');
          res.innerHTML = t('در حال تست', 'testing');
        } else if (typeof value === 'number') {
          fill.style.width = `${Math.round((value / top) * 100)}%`;
          res.innerHTML = t(`${faDigits(value)} مگابیت`, `${value} Mbps`);
        } else {
          res.classList.add('bad');
          fill.style.width = value === 'stall' ? '8%' : '0';
          fill.style.background = 'var(--red)';
          res.innerHTML = value === 'stall' ? t('دیتا نمی‌رسد', 'stalls') : t('بسته', 'blocked');
        }
      });
      $('.summary', box).innerHTML = done
        ? t(`سریع‌ترین مسیر سالم: <b dir="ltr">${winner}</b>`, `Fastest working route: <b>${winner}</b>`)
        : t(`تست ${faDigits(step + 1)} از ${faDigits(routes.length)}`, `Testing ${step + 1} of ${routes.length}`);
      $('.mbtn', box).classList.toggle('off', !done);
    } });
  })();

  // Screen 3: Direct Config Lab and the 3X-UI push.
  (function labScreen() {
    const box = $('#s-lab');
    const configs = [['VLESS · Reality', null], ['XHTTP · Bunny CDN', 41], ['Hysteria2 · Port-Hop', 23], ['AmneziaWG 2.0', null], ['DNSTT', 1]];
    box.innerHTML =
      `<div class="scr-head"><h3 dir="ltr">Direct Config Lab</h3><span class="pill pill-wait">${t('۳۰ دقیقه، بعد پاک می‌شود', 'Expires in 30 min')}</span></div>` +
      `<div class="lab"><div class="lab-list">${configs.map(([name]) => `<div class="row-box cfg"><span><b class="mono">${name}</b><small></small></span><span class="pill"></span></div>`).join('')}</div>` +
      `<div class="tester"><div class="dev">📱</div><b>${t('شیراز', 'Shiraz')}</b><small>${t('اینترنت موبایل', 'Mobile data')}</small><small class="hits"></small></div></div>` +
      `<div class="row-box x-ui"><span><b dir="ltr">3X-UI</b> · <span class="x-state"></span></span><span class="mbtn">${t('ارسال برنده', 'Push winner')}</span></div>`;
    const rows = $$('.cfg', box);

    // Steps: 0 link sent, 1-5 results, 6 push pressed, 7 added.
    SCREENS.push({ box, steps: 7, ms: 850, update(step) {
      let hits = 0;
      rows.forEach((row, i) => {
        const speed = configs[i][1];
        const done = step > i;
        const running = step === i;
        if (done && speed) hits++;
        row.classList.toggle('dim', !done && !running);
        row.classList.toggle('win', step >= 6 && speed === 41);
        const pill = $('.pill', row);
        const note = $('small', row);
        if (!done) {
          setPill(pill, running ? 'wait' : 'info', running ? t('تست', 'testing') : t('در صف', 'queued'));
          note.innerHTML = running ? t('گوشی در حال امتحان است', 'The phone is trying it') : t('منتظر', 'Waiting');
        } else if (speed) {
          setPill(pill, 'ok', t('وصل شد', 'works'));
          note.innerHTML = speed === 1 ? t('کند ولی وصل؛ برای قطعی شدید', 'Slow but alive, for near-blackouts')
            : t(`${faDigits(speed)} مگابیت`, `${speed} Mbps`);
        } else {
          setPill(pill, 'bad', t('وصل نشد', 'failed'));
          note.innerHTML = t('روی این اینترنت بسته است', 'Blocked on this network');
        }
      });
      $('.dev', box).classList.toggle('scan', step < 5);
      $('.hits', box).innerHTML = t(`${faDigits(hits)} اتصال موفق`, `${hits} hits`);
      const added = step >= 7;
      $('.x-ui', box).classList.toggle('win', added);
      $('.x-state', box).innerHTML = added
        ? t('کانفیگ برنده اضافه شد و موارد موقت پاک شد ✓', 'Winner added, temporary items removed ✓')
        : t('دست‌نخورده', 'untouched');
      const button = $('.x-ui .mbtn', box);
      button.hidden = added;
      button.classList.toggle('off', step < 5);
      button.classList.toggle('press', step === 6);
    } });
  })();

  // Screen 4: Telegram web proxy set-up.
  (function telegramScreen() {
    const box = $('#s-tg');
    const tasks = [
      t('رکورد DNS ساخته شد', 'DNS record created'),
      t('گواهی SSL گرفته شد', 'SSL certificate issued'),
      t('پورت ۴۴۳ اشغال است ← قانون کلادفلر اضافه شد', 'Port 443 busy → Cloudflare rule added'),
      t('لینک و QR آماده است', 'Link and QR code ready')
    ];
    box.innerHTML =
      `<div class="scr-head"><h3>${t('پروکسی وب تلگرام', 'Telegram web proxy')}</h3><span class="pill pill-info mono">tg.example.com</span></div>` +
      `<div class="tg"><div class="tg-steps">${tasks.map(label => `<div class="row-box task"><span>${label}</span><span class="pill"></span></div>`).join('')}` +
      '<div class="link-box">https://t.me/webproxy?server=tg.example.com&amp;port=443&amp;secret=••••••••</div></div>' +
      `<div class="chat"><div class="bubble">${t('لینک پروکسی را فرستادم', 'Sent you the proxy link')}</div>` +
      `<div class="bubble me">${t('زدم 👍', 'Tapped it 👍')}</div><div class="bubble"><span class="tg-state"></span></div></div></div>` +
      `<div class="scr-foot"><span>${t('بدون روشن کردن VPN، داخل خود تلگرام', 'No VPN app: it works inside Telegram')}</span><span class="mbtn">${t('تعویض رمز', 'New secret')}</span></div>`;
    const rows = $$('.task', box);

    SCREENS.push({ box, steps: 5, ms: 900, update(step) {
      rows.forEach((row, i) => {
        const done = step > i;
        const running = step === i;
        row.classList.toggle('dim', !done && !running);
        setPill($('.pill', row), done ? 'ok' : running ? 'wait' : 'info', done ? '✓' : running ? '…' : '•');
      });
      $('.link-box', box).classList.toggle('dim', step < 4);
      $('.chat', box).classList.toggle('dim', step < 4);
      $('.tg-state', box).innerHTML = step >= 5 ? t('وصل شد ✓', 'Connected ✓') : t('در انتظار…', 'Waiting…');
    } });
  })();

  // Screen 5: Website Bridge.
  (function bridgeScreen() {
    const box = $('#s-bridge');
    const node = (icon, title, sub) => `<div class="box"><svg class="ic"><use href="#i-${icon}"/></svg>${title}<small>${sub}</small></div>`;
    const routes = [
      [t('درگاه بانکی و شاپرک', 'Bank gateways (Shaparak)'), t('از IP ایران', 'via Iran IP')],
      [t('پنل پیامک', 'SMS providers'), t('از IP ایران', 'via Iran IP')],
      [t('تلگرام و آپدیت افزونه‌ها', 'Telegram and plugin updates'), t('مستقیم از خارج', 'direct from abroad')],
      [t('IP واقعی بازدیدکننده در وردپرس', 'Real visitor IP in WordPress'), '✓']
    ];
    box.innerHTML =
      `<div class="scr-head"><h3>${t('پل وب‌سایت', 'Website Bridge')}</h3><span class="pill pill-info">WordPress · CyberPanel · LiteSpeed · Nginx</span></div>` +
      `<div class="bridge">${node('globe', t('بازدیدکننده', 'Visitor'), t('ایران', 'Iran'))}<div class="wire"></div>` +
      `${node('server', t('IP ایران', 'Iran IP'), t('سرور ارزان ایران', 'Cheap Iran VPS'))}<div class="wire"></div>` +
      `${node('web', t('سایت شما', 'Your site'), t('سرور خارج', 'Foreign server'))}</div>` +
      routes.map(([what, how]) => `<div class="row-box out"><span>${what}</span><span class="pill">${how}</span></div>`).join('') +
      `<div class="scr-foot"><span>${t('چند دامنه روی یک پل، بر اساس نام سایت', 'Many domains on one bridge, routed by name')}</span></div>`;
    const boxes = $$('.box', box);
    const rows = $$('.out', box);

    SCREENS.push({ box, steps: 7, ms: 800, update(step) {
      boxes.forEach((b, i) => b.classList.toggle('hot', step % 3 === i && step < 3));
      rows.forEach((row, i) => {
        const on = step >= i + 3;
        row.classList.toggle('dim', !on);
        $('.pill', row).className = `pill pill-${on ? (i === 2 ? 'info' : 'ok') : 'wait'}`;
      });
    } });
  })();

  /* ---------- panel demo: tabs, auto-advance and tilt ---------- */
  (function showcase() {
    const win = $('#window');
    const tabs = $$('.side button');
    const HOLD = 4;
    let current = 0;
    let step = 0;
    let timer = 0;
    let picked = false;
    let running = false;

    function progress() {
      tabs.forEach(tab => $('.prog', tab).classList.remove('run'));
      if (picked || !running || reduced) return;
      const bar = $('.prog', tabs[current]);
      const screen = SCREENS[current];
      bar.style.setProperty('--dur', `${((screen.steps + HOLD + 1) * screen.ms) / 1000}s`);
      void bar.offsetWidth; // restart the animation
      bar.classList.add('run');
    }
    function show(index) {
      current = index;
      step = 0;
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
        SCREENS[i].box.hidden = i !== index;
      });
      SCREENS[index].update(reduced ? SCREENS[index].steps : 0);
      // On narrow screens the tab strip scrolls; keep the active tab in view.
      const strip = tabs[index].parentElement;
      if (strip.scrollWidth > strip.clientWidth) {
        const tab = tabs[index].getBoundingClientRect();
        const box = strip.getBoundingClientRect();
        strip.scrollBy({ left: tab.left + tab.width / 2 - (box.left + box.width / 2), behavior: 'smooth' });
      }
      progress();
      schedule();
    }
    function schedule() {
      clearTimeout(timer);
      if (!running || reduced) return;
      const screen = SCREENS[current];
      timer = setTimeout(() => {
        step += 1;
        if (step > screen.steps + HOLD) {
          if (!picked) return show((current + 1) % SCREENS.length);
          step = 0;
        }
        screen.update(Math.min(step, screen.steps));
        return schedule();
      }, screen.ms);
    }
    const choose = index => { picked = true; show(index); };
    tabs.forEach((tab, i) => tab.addEventListener('click', () => choose(i)));
    tabKeys(tabs, choose);
    show(0);
    whileVisible(win, () => { running = true; progress(); schedule(); }, () => { running = false; clearTimeout(timer); progress(); });

    // The window leans back until it is scrolled into the middle of the screen.
    let ticking = false;
    function tilt() {
      ticking = false;
      if (reduced || window.innerWidth < 960) { win.style.transform = ''; return; }
      const top = win.parentElement.getBoundingClientRect().top;
      const p = Math.max(0, Math.min(1, (window.innerHeight - top) / (window.innerHeight * 0.75)));
      win.style.transform = `rotateX(${((1 - p) * 18).toFixed(2)}deg) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
    }
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(tilt); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    tilt();
  })();

  /* ---------- self-healing timeline ---------- */
  (function healChart() {
    const svg = $('#heal-svg');
    const events = $$('#heal-events li');
    const NS = 'http://www.w3.org/2000/svg';
    // [end x, speed, colour] for each event on the 0-700 timeline.
    const parts = [
      [150, 57, 'var(--green)'], [220, 0, 'var(--red)'], [300, 0, 'var(--amber)'], [430, 46, 'var(--violet)'],
      [480, 0, 'var(--red)'], [600, 51, 'var(--violet)'], [700, 57, 'var(--green)']
    ];
    const y = v => 200 - v * 3;
    let seed = 7;
    const noise = () => { seed = (seed * 137 + 91) % 251; return (seed / 251 - 0.5) * 7; };
    const add = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      svg.appendChild(el);
      return el;
    };
    [50, 100, 150, 200].forEach(line => add('line', { x1: 0, x2: 700, y1: line, y2: line, stroke: 'var(--line)', 'vector-effect': 'non-scaling-stroke' }));
    const samples = [];
    let start = 0;
    let previous = 57;
    parts.forEach(([end, speed, color]) => {
      if (color === 'var(--red)') add('rect', { x: start, y: 0, width: end - start, height: 210, fill: color, opacity: 0.1 });
      const points = [[start, y(previous)]];
      for (let x = start + 6; x <= end; x += 6) points.push([x, y(speed ? speed + noise() : color === 'var(--amber)' && x % 18 < 7 ? 9 : 0)]);
      previous = speed;
      const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1].toFixed(1)}`).join(' ');
      add('path', { d: `${d} L${points[points.length - 1][0]} 210 L${start} 210 Z`, fill: color, opacity: 0.13 });
      add('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.6, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' });
      points.forEach(p => samples.push(p));
      start = points[points.length - 1][0];
    });
    const cursor = add('line', { x1: 0, x2: 0, y1: 0, y2: 210, stroke: 'var(--ink)', 'stroke-width': 1, opacity: 0.55, 'vector-effect': 'non-scaling-stroke' });

    function at(x) {
      const index = Math.max(0, parts.findIndex(p => x <= p[0]));
      let level = 200;
      for (const p of samples) { if (p[0] > x) break; level = p[1]; }
      cursor.setAttribute('x1', x);
      cursor.setAttribute('x2', x);
      events.forEach((li, i) => li.classList.toggle('now', i === index));
      $('#heal-now').textContent = `${Math.max(0, Math.round((200 - level) / 3))} Mbps`;
    }
    if (reduced) { at(680); return; }
    let frameId = 0;
    let x = 60;
    let last = 0;
    const frame = now => {
      x = (x + Math.min(now - last, 64) * 0.052) % 700;
      last = now;
      at(x);
      frameId = requestAnimationFrame(frame);
    };
    at(x);
    whileVisible(svg, () => { last = performance.now(); frameId = requestAnimationFrame(frame); }, () => cancelAnimationFrame(frameId));
  })();

  /* ---------- VPN app mock-ups ---------- */
  (function apps() {
    const phone = $('#phone');
    const button = $('#connect-btn');
    const status = $('#ph-status');
    const labels = {
      off: t('قطع است؛ برای اتصال بزنید', 'Off. Tap to connect'),
      busy: t('باز کردن مسیرهای موازی…', 'Opening parallel pipes…'),
      on: t('وصل و محافظت‌شده', 'Connected and protected')
    };
    let connectTimer = 0;
    let meterTimer = 0;
    let touched = false;
    const meters = () => {
      const on = phone.dataset.state === 'on';
      $('#ph-down').innerHTML = num(on ? Math.round(52 + Math.random() * 34) : 0);
      $('#ph-up').innerHTML = num(on ? Math.round(12 + Math.random() * 14) : 0);
      $('#win-down').textContent = Math.round(58 + Math.random() * 30);
      $('#win-up').textContent = Math.round(14 + Math.random() * 12);
    };
    const set = state => {
      phone.dataset.state = state;
      status.innerHTML = labels[state];
      button.setAttribute('aria-label', state === 'off' ? 'Connect' : 'Disconnect');
      meters();
    };
    const connect = () => {
      set('busy');
      clearTimeout(connectTimer);
      connectTimer = setTimeout(() => set('on'), 1400);
    };
    button.addEventListener('click', () => {
      touched = true;
      if (phone.dataset.state === 'off') connect();
      else { clearTimeout(connectTimer); set('off'); }
    });
    set(reduced ? 'on' : 'off');
    whileVisible(phone, () => {
      if (!touched && phone.dataset.state === 'off') connect();
      if (!reduced) meterTimer = setInterval(meters, 1000);
    }, () => clearInterval(meterTimer));
  })();

  /* ---------- terminal: lines light up once, in order ---------- */
  (function terminal() {
    const body = $('#term-body');
    const lines = $$('p', body).slice(1);
    if (reduced) return;
    lines.forEach(p => p.classList.add('later'));
    let started = false;
    whileVisible(body, () => {
      if (started) return;
      started = true;
      lines.forEach((p, i) => setTimeout(() => p.classList.remove('later'), 500 + i * 520));
    }, () => {});
  })();
})();
