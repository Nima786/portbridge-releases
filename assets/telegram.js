/* The Telegram walkthrough: the bot's panel installer and license portal, step by step. */
(() => {
  'use strict';
  const { $, $$, t, reduced, whileVisible, tabKeys } = window.PB;
  const phone = $('#tg-phone');
  const howto = $('#howto');
  const tabs = $$('.switch-tabs button');

  const HOWTO = {
    install: [
      [t('ربات را باز کنید', 'Open the bot'), t('@portbridge_bot و دکمه «نصب خودکار پنل».', '@portbridge_bot, then “Install panel”.')],
      [t('مشخصات سرور را بدهید', 'Enter your server'), t('IP، کاربر و رمز یا کلید SSH. دامنه اختیاری است.', 'IP, user and password or SSH key. A domain is optional.')],
      [t('نصب را زنده ببینید', 'Watch it install'), t('شش مرحله، از اتصال SSH تا گواهی HTTPS.', 'Six live steps, from SSH to the HTTPS certificate.')],
      [t('آدرس و رمز پنل را بگیرید', 'Get your panel'), t('روی صفحه، و اگر بخواهید در چت تلگرام.', 'On screen, and in your chat if you like.')]
    ],
    license: [
      [t('کد پنل را بیاورید', 'Bring your Panel ID'), t('در پنل وب: Settings ← License.', 'In the web panel: Settings → License.')],
      [t('سفارش دهید', 'Place the order'), t('پلن و مدت را انتخاب و شماره پیگیری را وارد کنید.', 'Pick a plan and length, add your payment reference.')],
      [t('کلید در چت می‌آید', 'The key arrives in chat'), t('بعد از تأیید پرداخت، کلید PB1 فرستاده می‌شود.', 'Once payment is confirmed, your PB1 key is sent.')],
      [t('بعداً هم همان‌جا', 'Later, same place'), t('تمدید، یادآوری پیش از پایان و انتقال سرور.', 'Renewals, expiry reminders and moving servers.')]
    ]
  };

  /* ---------- screens ---------- */
  const app = (tab, cards) =>
    '<div class="tma-scroll"><div class="tma-head"><div class="tma-brand"><img src="assets/icon.svg" alt="">' +
    `<span><b dir="ltr">PortBridge</b><small>${t('پورتال راهنما و لایسنس', 'Guide and license portal')}</small></span></div>` +
    `<div class="tma-pills"><span>ID: 1048576</span><span>${t('EN', 'فا')}</span></div></div>` +
    `<div class="tma-tabs"><span class="${tab === 'license' ? 'on' : ''}">💎 ${t('لایسنس و سفارش', 'License')}</span>` +
    `<span class="${tab === 'install' ? 'on' : ''}">🚀 ${t('نصب پنل روی سرور', 'Install panel')}</span></div>${cards}</div>`;
  const card = (title, body) => `<div class="tma-card"><h4>${title}</h4>${body}</div>`;
  const label = text => `<span class="tma-label">${text}</span>`;
  const input = (id, value, placeholder) => `<div class="tma-input${value ? '' : ' empty'}" id="${id}">${value || placeholder}</div>`;
  const choice = (id, list, on) => `<div class="tma-choice" id="${id}">${list.map((x, i) => `<span class="${i === on ? 'on' : ''}">${x}</span>`).join('')}</div>`;

  const installForm = filled => app('install', card(
    t('🚀 نصب خودکار پنل روی سرور', '🚀 Install the panel on your server'),
    `<p>${t('اطلاعات سرور لینوکس را وارد کنید تا ربات پنل را نصب، ایمن‌سازی و اجرا کند.', 'Enter your Linux server and the bot installs, secures and starts the panel.')}</p>` +
    `<div class="tma-info">🔒 ${t('رمز یا کلید SSH فقط یک بار در حافظه استفاده می‌شود و هرگز ذخیره یا ثبت نمی‌شود.', 'Your SSH password or key is used once in memory and never saved or logged.')}</div>` +
    label(t('آی‌پی یا آدرس سرور', 'Server IP or host')) + input('f-ip', filled && '203.0.113.10', 'e.g. 203.0.113.10') +
    `<div class="tma-two"><div>${label(t('کاربر SSH', 'SSH user'))}${input('f-user', 'root')}</div><div>${label(t('پورت SSH', 'SSH port'))}${input('f-port', '22')}</div></div>` +
    label(t('روش ورود', 'Sign in with')) + choice('f-auth', [t('🔑 رمز عبور', '🔑 Password'), t('📄 کلید SSH', '📄 SSH key')], 0) +
    label(t('رمز عبور SSH', 'SSH password')) + input('f-pass', filled && '••••••••••••', '••••') +
    label(t('دامنه (اختیاری)', 'Domain (optional)')) + input('f-domain', filled && 'panel.example.com', 'panel.example.com') +
    label(t('نقش این سرور', 'This server is')) + choice('f-role', [t('فقط پنل', 'Panel only'), t('سرور خارج', 'Foreign'), t('سرور ایران', 'Iran relay')], 1) +
    `<div class="tma-btn" id="f-go">${t('🚀 شروع نصب پنل', '🚀 Start installing')}</div>`
  ));

  const STAGES = [
    t('بررسی آدرس سرور و دامنه', 'Validate server & DNS'), t('اتصال SSH', 'Connect over SSH'),
    t('بررسی لینوکس، systemd و root', 'Check Linux, systemd & root'), t('نصب PortBridge', 'Install PortBridge'),
    t('تنظیم و اجرای پنل وب', 'Configure & start the panel'), t('بررسی HTTPS و آدرس ورود', 'Verify HTTPS & login URL')
  ];
  const progress = done => app('install', card(t('در حال نصب…', 'Installing…'),
    `<ul class="tma-run">${STAGES.map((s, i) => `<li class="${i < done ? 'done' : ''}"><i>${i < done ? '✓' : ''}</i>${s}</li>`).join('')}</ul>`));

  const result = () => app('install', card(`<span class="tma-ok">✓</span> ${t('پنل آماده است', 'Your panel is ready')}`,
    '<dl class="tma-result">' +
    `<dt>${t('آدرس ورود', 'Login address')}</dt><dd>https://panel.example.com:2096/k9x2vq</dd>` +
    `<dt>${t('نام کاربری', 'Username')}</dt><dd>admin</dd>` +
    `<dt>${t('رمز عبور', 'Password')}</dt><dd>••••••••••••••</dd></dl>` +
    `<div class="tma-btn">${t('📋 کپی مشخصات', '📋 Copy details')}</div>`));

  const chat = messages => `<div class="tma-chat">${messages}</div>`;
  const welcome = () => chat(
    '<div class="msg me" dir="ltr">/start</div>' +
    `<div class="msg">${t('سلام 👋 به ربات PortBridge خوش آمدید.', 'Hi 👋 Welcome to the PortBridge bot.')}` +
    `<span class="kbd">${t('✨ ورود به پورتال PortBridge', '✨ Open the PortBridge portal')}</span>` +
    `<span class="kbd" id="f-open">${t('🚀 نصب خودکار پنل روی سرور', '🚀 Install the panel on a server')}</span></div>`);

  const orderForm = filled => app('license',
    card(t('🚀 فعال‌سازی لایسنس', '🚀 Activating a license'),
      `<ol><li>${t('در پنل وب: Settings ← License', 'In the panel: Settings → License')}</li>` +
      `<li>${t('کد Panel ID را کپی و سفارش دهید', 'Copy the Panel ID and order')}</li>` +
      `<li>${t('کلید PB1 را وارد و Activate بزنید', 'Paste the PB1 key and Activate')}</li></ol>`) +
    card(t('🛒 ثبت سفارش لایسنس', '🛒 Order a license'),
      label(t('کد پنل (Panel ID)', 'Panel ID')) + input('f-pid', filled && 'PB-7Q2F-91KD-4XMA', 'PB-XXXX-XXXX-XXXX') +
      label(t('انتخاب پلن', 'Plan')) + choice('f-plan', [t('💎 Pro ۲۰ سرور', '💎 Pro, 20 servers'), t('🏢 نمایندگی', '🏢 Agency'), t('♾ مادام‌العمر', '♾ Lifetime')], filled ? 0 : -1) +
      label(t('مدت اعتبار', 'Length')) + choice('f-dur', [t('۱ ماهه', '1 month'), t('۳ ماهه', '3 months'), t('۱ ساله', '1 year')], filled ? 2 : -1) +
      label(t('شماره پیگیری / توضیح', 'Payment reference')) + input('f-ref', filled && 'TRX-48213', '…') +
      `<div class="tma-btn" id="f-go">${t('🚀 ثبت درخواست لایسنس', '🚀 Send license request')}</div>`));

  const keyChat = stage => chat(
    `<div class="msg">${t('✅ درخواست ثبت شد و در انتظار تأیید پرداخت است.', '✅ Request received, waiting for payment to be confirmed.')}</div>` +
    (stage > 0 ? `<div class="msg">${t('🎉 لایسنس Pro شما صادر شد:', '🎉 Your Pro license is ready:')}<code>PB1.eyJwbGFuIjoicHJvIiwicGFuZWwiOiJQQi03UTJG…</code></div>` : '') +
    (stage > 1 ? `<div class="msg">${t('در پنل: Settings ← License ← Activate', 'In the panel: Settings → License → Activate')}</div>` : ''));

  const myLicenses = () => app('license',
    card(t('🪪 لایسنس‌های من', '🪪 My licenses'),
      `<div class="tma-lic"><div class="row"><b class="mono">PB-7Q2F-91KD-4XMA</b><span class="tma-badge">${t('فعال', 'Active')}</span></div>` +
      '<div class="row"><span dir="ltr">PRO · 2027-12-26</span></div>' +
      `<div class="row"><span class="tma-mini">${t('کپی کلید', 'Copy key')}</span><span class="tma-mini" id="f-move">${t('🚚 انتقال سرور', '🚚 Move server')}</span></div></div>`) +
    card(t('⏰ یادآوری تمدید', '⏰ Renewal reminders'),
      `<p>${t('۳ روز و ۱ روز پیش از پایان، ربات پیام می‌دهد.', 'The bot messages you 3 days and 1 day before expiry.')}</p>`));

  /* ---------- playback ---------- */
  let flow = 'install';
  let step = 0;
  let run = 0;
  let picked = false;
  const wait = (ms, id) => new Promise((ok, stop) => setTimeout(() => (id === run ? ok() : stop(new Error('stopped'))), ms));
  const show = html => {
    phone.innerHTML = '<div class="tma"><div class="tma-bar" dir="ltr"><span>Port Bridge</span><span>⋮✕</span></div>' +
      `<div class="tma-body">${html}</div><div class="tma-foot">@portbridge_bot</div></div>`;
  };
  const el = id => $(`#${id}`, phone);
  function scrollTo(target) {
    const body = $('.tma-body', phone);
    const sheet = $('.tma-scroll', phone);
    if (!sheet || !target) return;
    const y = Math.max(0, Math.min(target.offsetTop - 70, sheet.scrollHeight - body.clientHeight));
    sheet.style.transform = `translateY(-${y}px)`;
  }
  async function type(id, text, token) {
    const field = el(id);
    field.classList.remove('empty');
    field.classList.add('typing');
    for (let i = 1; i <= text.length; i++) {
      field.textContent = text.slice(0, i);
      await wait(38, token);
    }
    field.classList.remove('typing');
  }
  async function press(id, token) {
    const button = el(id);
    button.classList.add('press');
    await wait(280, token);
    button.classList.remove('press');
  }
  const choose = (id, index) => $$(':scope > span', el(id)).forEach((s, i) => s.classList.toggle('on', i === index));

  // Each scene: how long it lasts, its finished picture, and how it gets there.
  const SCENES = {
    install: [
      { ms: 3000, end: () => show(welcome()), play: async token => {
        show(welcome());
        await wait(1900, token);
        el('f-open').style.background = '#1f4fd6';
        el('f-open').style.color = '#fff';
        await wait(1100, token);
      } },
      { ms: 6400, end: () => show(installForm(true)), play: async token => {
        show(installForm(false));
        await wait(500, token);
        await type('f-ip', '203.0.113.10', token);
        scrollTo(el('f-auth'));
        await wait(500, token);
        await type('f-pass', '••••••••••••', token);
        await type('f-domain', 'panel.example.com', token);
        scrollTo(el('f-go'));
        await wait(900, token);
        await press('f-go', token);
        await wait(300, token);
      } },
      { ms: 5200, end: () => show(progress(6)), play: async token => {
        show(progress(0));
        const items = $$('.tma-run li', phone);
        for (const item of items) {
          item.classList.add('run');
          await wait(700, token);
          item.classList.remove('run');
          item.classList.add('done');
          $('i', item).textContent = '✓';
        }
        await wait(1000, token);
      } },
      { ms: 4600, end: () => show(result()), play: async token => {
        show(result());
        await wait(4600, token);
      } }
    ],
    license: [
      { ms: 3400, end: () => show(orderForm(false)), play: async token => {
        show(orderForm(false));
        await wait(1500, token);
        scrollTo(el('f-pid'));
        await wait(900, token);
        el('f-pid').classList.remove('empty');
        el('f-pid').textContent = 'PB-7Q2F-91KD-4XMA';
        await wait(1000, token);
      } },
      { ms: 4800, end: () => { show(orderForm(true)); scrollTo(el('f-go')); }, play: async token => {
        show(orderForm(false));
        el('f-pid').classList.remove('empty');
        el('f-pid').textContent = 'PB-7Q2F-91KD-4XMA';
        scrollTo(el('f-plan'));
        await wait(900, token);
        choose('f-plan', 0);
        await wait(700, token);
        choose('f-dur', 2);
        await wait(600, token);
        scrollTo(el('f-go'));
        await type('f-ref', 'TRX-48213', token);
        await wait(700, token);
        await press('f-go', token);
        await wait(500, token);
      } },
      { ms: 5000, end: () => show(keyChat(2)), play: async token => {
        show(keyChat(0));
        await wait(1500, token);
        show(keyChat(1));
        await wait(1500, token);
        show(keyChat(2));
        await wait(2000, token);
      } },
      { ms: 4600, end: () => show(myLicenses()), play: async token => {
        show(myLicenses());
        await wait(2600, token);
        await press('f-move', token);
        await wait(1700, token);
      } }
    ]
  };

  function mark(index) {
    step = index;
    $$('li', howto).forEach((li, i) => {
      li.classList.toggle('now', i === index);
      li.style.setProperty('--dur', `${SCENES[flow][index].ms / 1000}s`);
      const bar = $('.bar-t i', li);
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = '';
    });
  }
  async function play(from) {
    const token = ++run;
    let index = from;
    try {
      for (;;) {
        mark(index);
        await SCENES[flow][index].play(token);
        index += 1;
        if (index < 4) continue;
        index = 0;
        if (!picked) {
          setFlow(flow === 'install' ? 'license' : 'install');
        }
      }
    } catch (e) {
      if (e.message !== 'stopped') throw e;
    }
  }

  function jump(index) {
    picked = true;
    if (reduced) { run++; mark(index); SCENES[flow][index].end(); return; }
    play(index);
  }
  function setFlow(name) {
    flow = name;
    tabs.forEach(tab => {
      const on = tab.dataset.flow === name;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    howto.innerHTML = HOWTO[name].map(([title, text]) =>
      `<li tabindex="0"><h3>${title}</h3><p>${text}</p><div><span class="bar-t"><i></i></span></div></li>`).join('');
    $$('li', howto).forEach((li, i) => {
      li.addEventListener('click', () => jump(i));
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(i); } });
    });
    mark(0);
  }
  const chooseTab = index => { picked = true; setFlow(tabs[index].dataset.flow); jump(0); };
  tabs.forEach((tab, i) => tab.addEventListener('click', () => chooseTab(i)));
  tabKeys(tabs, chooseTab);

  setFlow('install');
  SCENES.install[reduced ? 3 : 1].end();
  if (reduced) { mark(3); return; }
  whileVisible(phone, () => play(picked ? step : 0), () => { run++; });
})();
