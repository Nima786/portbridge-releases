/* Protocols drawn as a transit map: one line per family, one station per protocol. */
(() => {
  'use strict';
  const { $, $$, t, tabKeys, reduced, whileVisible, KINDS, SETS } = window.PB;
  const metro = $('#metro');
  const board = $('#station');
  const tabs = $$('#map-tabs button');
  const COLOR = { tls: 'accent', cdn: 'blue', udp: 'ok', raw: 'warn', mix: 'pink', l3: 'grey', xray: 'accent', quic: 'ok', vpn: 'warn', tg: 'blue' };
  // Where each set of lines starts and ends.
  const HUBS = {
    tunnel: [t('سرور ایران', 'Iran server'), t('سرور خارج', 'Foreign server')],
    vpn: [t('گوشی و کامپیوتر', 'Your devices'), t('سرور خارج', 'Foreign server')],
    lab: [t('کاربر', 'A tester'), t('سرور خارج', 'Foreign server')],
    tg: [t('تلگرام کاربر', 'Telegram app'), t('سرور خارج', 'Foreign server')]
  };
  let set = 'tunnel';
  let order = [];
  let current = 0;
  let timer = 0;
  let touring = !reduced;

  function pick(index) {
    current = index;
    const { item, button } = order[index];
    order.forEach(o => o.button.setAttribute('aria-pressed', String(o.button === button)));
    $$('.rail', metro).forEach(rail => rail.classList.toggle('live', rail.contains(button)));
    board.style.setProperty('--c', `var(--${COLOR[item.kind]})`);
    board.innerHTML = `<div><span class="fam">${KINDS[item.kind][1]}</span><h3>${item.name}</h3></div><p>${t(item.fa, item.en)}</p>`;
  }

  function draw() {
    const list = SETS[set].list;
    const kinds = [...new Set(list.map(p => p.kind))];
    const stop = p => `<button type="button" class="stop" aria-pressed="false"><i></i><span><b>${p.name}</b><small>${t(p.fa, p.en)}</small></span></button>`;
    metro.innerHTML =
      `<div class="hub"><span>${HUBS[set][0]}</span></div><div class="rails">` +
      kinds.map(kind => `<div class="rail" style="--c:var(--${COLOR[kind]})"><span class="rail-name">${KINDS[kind][1]}</span>` +
        `<div class="stations">${list.filter(p => p.kind === kind).map(stop).join('')}</div></div>`).join('') +
      `</div><div class="hub end"><span>${HUBS[set][1]}</span></div>`;
    const items = kinds.flatMap(kind => list.filter(p => p.kind === kind));
    order = $$('.stop', metro).map((button, i) => ({ button, item: items[i] }));
    order.forEach((o, i) => {
      o.button.addEventListener('click', () => { touring = false; pick(i); });
      o.button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { touring = false; pick(i); } });
      o.button.addEventListener('focus', () => pick(i));
    });
    $('#map-note').innerHTML = SETS[set].note;
    pick(0);
  }

  function choose(index) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    set = tabs[index].dataset.set;
    draw();
  }
  tabs.forEach((tab, i) => tab.addEventListener('click', () => choose(i)));
  tabKeys(tabs, choose);
  choose(0);

  // Until the visitor takes over, a train calls at one station after another.
  whileVisible(metro, () => {
    timer = setInterval(() => { if (touring) pick((current + 1) % order.length); }, 2600);
  }, () => clearInterval(timer));
})();
