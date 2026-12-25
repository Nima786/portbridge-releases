/* Filter lab: switch tools on and see which of the filter's three checks now pass. */
(() => {
  'use strict';
  const { $, $$, t, reduced, whileVisible } = window.PB;
  const TOOLS = [
    { id: 'utls', fa: 'ظاهر مرورگر Chrome', en: 'Chrome fingerprint', dfa: 'دست‌دادن TLS مثل مرورگر واقعی', den: 'A TLS hello like a real browser' },
    { id: 'frag', fa: 'تکه‌تکه کردن', en: 'Split the hello', dfa: 'نام سایت بین چند بسته می‌شکند', den: 'The site name is cut across packets' },
    { id: 'decoy', fa: 'نام مجاز ساختگی', en: 'Decoy site name', dfa: 'اول یک نام مجاز فرستاده می‌شود', den: 'An allowed name is sent first' },
    { id: 'ech', fa: 'ECH', en: 'ECH', dfa: 'نام سایت رمز می‌شود (مسیر CDN)', den: 'Encrypts the site name (CDN routes)' },
    { id: 'reality', fa: 'REALITY', en: 'REALITY', dfa: 'غریبه‌ها سایت واقعی را می‌بینند', den: 'Strangers meet the real website' }
  ];
  // The automatic tour: each entry is the set of tools switched on.
  const TOUR = [[], ['utls'], ['utls', 'frag'], ['utls', 'frag', 'reality'], ['utls', 'decoy', 'reality'], ['utls', 'ech', 'reality']];
  const on = new Set();
  const box = $('#dpi-lab');
  const packet = $('#lab-packet');
  const gate = $('.gate', box);
  let tour = !reduced;
  let at = 0;
  let timer = 0;

  $('#lab-tools').innerHTML = TOOLS.map(tool =>
    `<button type="button" data-id="${tool.id}" aria-pressed="false"><span>${t(tool.fa, tool.en)}<small>${t(tool.dfa, tool.den)}</small></span><i class="sw"></i></button>`
  ).join('');

  function checks() {
    const name = on.has('ech') ? ['••••••••••••', t('رمز است', 'encrypted'), true]
      : on.has('decoy') ? ['challenges.cloudflare.com', t('مجاز دیده شد', 'looks allowed'), true]
        : on.has('frag') ? ['my-  si  te.net', t('خوانده نشد', 'unreadable'), true]
          : ['my-site.net', t('خوانده شد', 'read'), false];
    return [
      [t('اثر انگشت TLS', 'TLS fingerprint'), on.has('utls') ? 'Chrome' : 'Go client', on.has('utls') ? t('عادی', 'normal') : t('مشکوک', 'unusual'), on.has('utls')],
      [t('نام سایت (SNI)', 'Site name (SNI)'), name[0], name[1], name[2]],
      [t('امتحان کردن پورت', 'Probing the port'), on.has('reality') ? 'speedtest.net' : 'self-signed', on.has('reality') ? t('سایت واقعی', 'real website') : t('مشکوک', 'suspicious'), on.has('reality')]
    ];
  }

  function segments() {
    const parts = [`<i>${on.has('utls') ? 'Chrome' : 'Go'}</i>`, '<i>Hello</i>'];
    if (on.has('decoy') && !on.has('ech')) parts.push('<i class="decoy">cloudflare</i>');
    if (on.has('ech')) parts.push('<i class="hidden-name">••••••</i>');
    else if (on.has('frag')) parts.push('<i>my-</i>', '<i>si</i>', '<i>te.net</i>');
    else parts.push('<i>my-site.net</i>');
    return parts.join('');
  }

  function send(passed) {
    const track = packet.parentElement;
    packet.innerHTML = segments();
    packet.classList.toggle('split', on.has('frag'));
    const gateLeft = gate.offsetLeft;
    const target = passed ? track.clientWidth - packet.offsetWidth : Math.max(0, gateLeft - packet.offsetWidth - 2);
    if (reduced || !packet.animate) { packet.style.transform = `translateX(${target}px)`; return; }
    packet.getAnimations().forEach(a => a.cancel());
    const frames = passed
      ? [{ transform: 'translateX(0)' }, { transform: `translateX(${target}px)` }]
      : [{ transform: 'translateX(0)' }, { transform: `translateX(${target}px)`, offset: 0.7 }, { transform: `translateX(${target - 8}px)`, offset: 0.8 }, { transform: `translateX(${target}px)`, offset: 0.9 }, { transform: `translateX(${target}px)` }];
    packet.animate(frames, { duration: passed ? 1300 : 1100, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
  }

  function render() {
    const list = checks();
    const passed = list.every(c => c[3]);
    $$('#lab-tools button').forEach(b => b.setAttribute('aria-pressed', String(on.has(b.dataset.id))));
    $('#lab-checks').innerHTML = list.map(([label, value, word, ok]) =>
      `<div class="check${ok ? ' pass' : ''}"><small>${label}</small><b>${value}</b><em>${ok ? '✓' : '✕'} ${word}</em></div>`).join('');
    gate.classList.toggle('open', passed);
    const verdict = $('#lab-verdict');
    verdict.className = `lab-verdict ${passed ? 'ok' : 'bad'}`;
    verdict.innerHTML = `<b>${passed ? t('بسته رد شد', 'The packet gets through') : t('مسدود شد', 'Blocked')}</b>` +
      `<small>${t('نمایش ساده‌شده؛ فیلترهای واقعی متفاوت‌اند.', 'A simplified picture; real filters differ.')}</small>`;
    send(passed);
  }

  function apply(list) {
    on.clear();
    list.forEach(id => on.add(id));
    render();
  }

  $('#lab-tools').addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    tour = false;
    const id = button.dataset.id;
    if (on.has(id)) on.delete(id);
    else on.add(id);
    render();
  });

  apply(reduced ? TOUR[3] : TOUR[0]);
  whileVisible(box, () => {
    render();
    if (reduced) return;
    timer = setInterval(() => {
      if (!tour) { render(); return; }
      at = (at + 1) % TOUR.length;
      apply(TOUR[at]);
    }, 3000);
  }, () => clearInterval(timer));
})();
