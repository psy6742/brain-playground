/* ⑦ 다른 하나 찾기 — 🔍 캐릭터·일러스트·숫자·도형 (4×4 / 5×5 / 6×6 · 각 100판) */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 4, normal: 5, hard: 6 };

  var TYPES = [
    {
      name: '병아리', asym: true, colors: ['#ffd43b', '#ffb347', '#ff8fab', '#74c0fc'],
      draw: function (c) { return '<circle cx="-2" cy="4" r="25" fill="' + c + '"/><ellipse cx="-8" cy="8" rx="12" ry="9" fill="#fff" opacity=".4"/><circle cx="10" cy="-6" r="16" fill="' + c + '"/><path d="M24 -6 l13 5 l-13 5z" fill="#ff8a3d"/><circle cx="13" cy="-10" r="3" fill="#3a2a00"/><circle cx="12" cy="-11" r="1" fill="#fff"/><path d="M-10 28 l-6 8 M6 28 l4 8" stroke="#ff8a3d" stroke-width="4" stroke-linecap="round"/><path d="M4 -22 q4 -9 9 -3 M-4 -20 q0 -9 5 -8" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>'; }
    },
    {
      name: '토끼', asym: false, colors: ['#ffffff', '#ffd6e0', '#c9e7ff', '#fff0b3'],
      draw: function (c) { return '<ellipse cx="-10" cy="-26" rx="8" ry="19" fill="' + c + '" stroke="#c9b9d6" stroke-width="2.5"/><ellipse cx="10" cy="-26" rx="8" ry="19" fill="' + c + '" stroke="#c9b9d6" stroke-width="2.5"/><ellipse cx="-10" cy="-25" rx="3.5" ry="12" fill="#ffb3c8"/><ellipse cx="10" cy="-25" rx="3.5" ry="12" fill="#ffb3c8"/><circle cx="0" cy="10" r="24" fill="' + c + '" stroke="#c9b9d6" stroke-width="2.5"/><circle cx="-9" cy="6" r="3.4" fill="#3a2a4a"/><circle cx="9" cy="6" r="3.4" fill="#3a2a4a"/><path d="M-3 14 q3 3 6 0" stroke="#ff7b9d" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; }
    },
    {
      name: '물고기', asym: true, colors: ['#ff9f43', '#4dabf7', '#ff6b9d', '#51cf66'],
      draw: function (c) { return '<ellipse cx="-4" cy="0" rx="24" ry="15" fill="' + c + '"/><path d="M20 0 l16 -13 v26z" fill="' + c + '"/><path d="M-4 -15 q4 -10 12 -4" fill="' + c + '"/><circle cx="-15" cy="-4" r="3.6" fill="#20304f"/><circle cx="-16" cy="-5" r="1.2" fill="#fff"/><path d="M-22 6 q6 3 12 0" stroke="#20304f" stroke-width="2.2" fill="none" stroke-linecap="round"/>'; }
    },
    {
      name: '숫자', asym: true, colors: ['#e53935', '#2f7de1', '#2fa85a', '#8e5cf0', '#f07c1e'],
      draw: function (c) { var d = [2, 3, 4, 5, 6, 7, 9][TYPES[3]._n % 7]; return '<text x="0" y="22" text-anchor="middle" font-family="Jua, sans-serif" font-size="76" fill="' + c + '">' + d + '</text>'; },
      _n: 0
    },
    {
      name: '사과', asym: false, colors: ['#e53935', '#2fa85a', '#ffd43b', '#8e5cf0'],
      draw: function (c) { return '<path d="M0 -22 C22 -34 38 -10 30 12 C24 28 10 32 0 24 C-10 32 -24 28 -30 12 C-38 -10 -22 -34 0 -22Z" fill="' + c + '"/><path d="M0 -22 q2 -10 8 -14" stroke="#8a5a2b" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M6 -30 q12 -10 18 0 q-10 8 -18 0z" fill="#51cf66"/><ellipse cx="-13" cy="-6" rx="5" ry="8" fill="#fff" opacity=".45" transform="rotate(25 -13 -6)"/>'; }
    },
    {
      name: '자동차', asym: true, colors: ['#e53935', '#2f7de1', '#f2b100', '#2fa85a'],
      draw: function (c) { return '<path d="M-32 6 L-28 -10 L-12 -12 L-4 -26 L16 -26 L24 -12 L32 -8 L32 10 H-32Z" fill="' + c + '"/><rect x="-6" y="-22" width="11" height="10" rx="2" fill="#bfe9ff"/><rect x="8" y="-22" width="11" height="10" rx="2" fill="#bfe9ff"/><circle cx="-18" cy="12" r="8" fill="#2b3345"/><circle cx="-18" cy="12" r="3" fill="#cbd5e1"/><circle cx="18" cy="12" r="8" fill="#2b3345"/><circle cx="18" cy="12" r="3" fill="#cbd5e1"/><circle cx="28" cy="-2" r="3" fill="#fff7c2"/>'; }
    },
    {
      name: '별', asym: false, colors: ['#ffd43b', '#b197fc', '#ff8fab', '#74c0fc'],
      draw: function (c) { return '<path d="M0 -32 L9 -10 L33 -8 L15 8 L21 32 L0 19 L-21 32 L-15 8 L-33 -8 L-9 -10Z" fill="' + c + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><circle cx="-8" cy="-2" r="2.6" fill="#3a2a00"/><circle cx="8" cy="-2" r="2.6" fill="#3a2a00"/><path d="M-6 6 q6 5 12 0" stroke="#3a2a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>'; }
    },
    {
      name: '꽃', asym: false, colors: ['#ff6b9d', '#6b9dff', '#ffb84d', '#b78cff'],
      draw: function (c) { return '<path d="M0 34 V6" stroke="#2fa85a" stroke-width="5" stroke-linecap="round"/><ellipse cx="10" cy="20" rx="10" ry="6" fill="#2fa85a" transform="rotate(-30 10 20)"/><circle cx="0" cy="-12" r="11" fill="' + c + '"/><circle cx="-13" cy="-3" r="11" fill="' + c + '"/><circle cx="13" cy="-3" r="11" fill="' + c + '"/><circle cx="-8" cy="12" r="11" fill="' + c + '"/><circle cx="8" cy="12" r="11" fill="' + c + '"/><circle cx="0" cy="0" r="9" fill="#ffe066"/>'; }
    },
    {
      name: '버섯', asym: false, colors: ['#e53935', '#2f7de1', '#8e5cf0', '#f07c1e'],
      draw: function (c) { return '<rect x="-11" y="4" width="22" height="28" rx="8" fill="#fff4e0"/><path d="M-32 6 C-32 -26 32 -26 32 6Z" fill="' + c + '"/><circle cx="-13" cy="-6" r="5.5" fill="#fff"/><circle cx="10" cy="-10" r="4.5" fill="#fff"/><circle cx="16" cy="0" r="3.4" fill="#fff"/><circle cx="-2" cy="14" r="2.2" fill="#3a2a00"/><circle cx="6" cy="14" r="2.2" fill="#3a2a00"/>'; }
    },
    {
      name: '고양이', asym: false, colors: ['#ffb347', '#b197fc', '#74c0fc', '#ff8fab'],
      draw: function (c) { return '<path d="M-26 -10 L-22 -34 L-6 -20Z M26 -10 L22 -34 L6 -20Z" fill="' + c + '"/><circle cx="0" cy="6" r="26" fill="' + c + '"/><circle cx="-10" cy="2" r="3.6" fill="#3a2a00"/><circle cx="10" cy="2" r="3.6" fill="#3a2a00"/><path d="M-4 12 l4 4 l4 -4z" fill="#ff7b9d"/><path d="M-18 14 l-12 2 M-18 20 l-12 6 M18 14 l12 2 M18 20 l12 6" stroke="#3a2a00" stroke-width="2" stroke-linecap="round"/>'; }
    },
    {
      name: '나비', asym: true, colors: ['#ff8a5c', '#a78bfa', '#ff6b9d', '#4dabf7'],
      draw: function (c) { return '<ellipse cx="-14" cy="-10" rx="14" ry="18" fill="' + c + '"/><ellipse cx="14" cy="-10" rx="14" ry="18" fill="' + c + '"/><ellipse cx="-11" cy="13" rx="10" ry="13" fill="' + c + '" opacity=".8"/><ellipse cx="11" cy="13" rx="10" ry="13" fill="' + c + '" opacity=".8"/><ellipse cx="0" cy="0" rx="4" ry="19" fill="#3a2a55"/><path d="M-2 -16 q-8 -10 -13 -7 M2 -16 q8 -10 13 -7" stroke="#3a2a55" stroke-width="2.4" fill="none"/>'; }
    },
    {
      name: '우산', asym: false, colors: ['#e53935', '#2f7de1', '#f2b100', '#2fa85a', '#b78cff'],
      draw: function (c) { return '<path d="M-34 4 C-34 -34 34 -34 34 4 Q25 -6 17 4 Q9 -6 0 4 Q-9 -6 -17 4 Q-25 -6 -34 4Z" fill="' + c + '"/><path d="M0 4 V26 Q0 36 -10 36 Q-18 36 -18 28" fill="none" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/><circle cx="0" cy="-32" r="3.4" fill="#8a5a2b"/>'; }
    },
    {
      name: '화살표', asym: true, colors: ['#e53935', '#2f7de1', '#2fa85a', '#f07c1e', '#8e5cf0'],
      draw: function (c) { return '<path d="M-34 -10 H4 V-24 L36 0 L4 24 V10 H-34Z" fill="' + c + '"/>'; }
    }
  ];

  function renderType(ti, color, opts) {
    var T = TYPES[ti];
    if (ti === 3) T._n = opts.digit;
    var s = opts.scale || 1;
    var flip = opts.flip ? -1 : 1;
    var mark = opts.mark ? '<path d="M26 -26 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#ffd43b" stroke="#e0a800" stroke-width="1.5"/>' : '';
    return '<g transform="translate(50 50) scale(' + (flip * s) + ' ' + s + ')">' + T.draw(color) + mark + '</g>';
  }

  BP.register('odd', {
    emoji: '🔍', title: '다른 하나 찾기', theme: '캐릭터 · 숫자 · 그림', bodyClass: 'odd-page', kind: 'puzzle', timeLimit: 60,
    diffShort: { easy: '4×4', normal: '5×5', hard: '6×6' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<div class="gx-wrap"><div class="odd-board"><div class="odd-grid" data-role="grid"></div></div></div>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🔍 딱 하나만 달라요!</div><p class="p-text">똑같이 생긴 친구들 사이에 <b>혼자 다른 친구</b>가 한 마리(한 개) 숨어 있어요. 찾아서 눌러 보세요!</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="mem-stats"><div class="mem-stat"><b data-role="mistakes">0</b><span>틀린 횟수</span></div><div class="mem-stat"><b data-role="kind">-</b><span>이번 판</span></div></div></div>' +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var mistEl = stage.querySelector('[data-role="mistakes"]');
      var kindEl = stage.querySelector('[data-role="kind"]');
      var n = 4, oddIdx = -1, mistakes = 0, done = false, timers = [];

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        n = SIZES[diff] || 4;
        var rng = BP.rngFor('odd', diff, idx);
        var ti = Math.floor(rng() * TYPES.length);
        var T = TYPES[ti];
        var color = T.colors[Math.floor(rng() * T.colors.length)];
        var altColors = T.colors.filter(function (c) { return c !== color; });
        var altColor = altColors[Math.floor(rng() * altColors.length)] || '#ff6b9d';
        var ops = ['color', 'scale', 'mark'];
        if (T.asym) ops.push('flip');
        var op = ops[Math.floor(rng() * ops.length)];
        var digit = [2, 3, 4, 5, 6, 7, 9][Math.floor(rng() * 7)];
        var baseOpts = { digit: digit };
        var oddOpts = { digit: (op === 'flip') ? digit : digit };
        if (op === 'color') oddOpts.color = altColor;
        if (op === 'scale') oddOpts.scale = 1.3;
        if (op === 'flip') oddOpts.flip = true;
        if (op === 'mark') oddOpts.mark = true;
        var total = n * n;
        oddIdx = Math.floor(rng() * total);
        mistakes = 0; done = false;
        mistEl.textContent = 0;
        kindEl.textContent = T.name;
        gridEl.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        gridEl.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        gridEl.style.gap = n >= 6 ? '7px' : (n === 5 ? '8px' : '10px');
        var normalSvg = renderType(ti, color, baseOpts);
        var oddSvg = renderType(ti, (op === 'color') ? altColor : color, oddOpts);
        var html = '';
        for (var i = 0; i < total; i++) {
          html += '<button type="button" class="od-tile" data-i="' + i + '"><svg viewBox="0 0 100 100">' + (i === oddIdx ? oddSvg : normalSvg) + '</svg></button>';
        }
        gridEl.innerHTML = html;
        gridEl.querySelectorAll('.od-tile').forEach(function (el) {
          el.addEventListener('click', function () { onTile(+el.getAttribute('data-i'), el); });
        });
      }

      function onTile(i, el) {
        if (done) return;
        if (i === oddIdx) {
          done = true;
          el.classList.add('found');
          el.insertAdjacentHTML('beforeend', '<span class="od-chk"><svg viewBox="0 0 24 24"><path d="M5 13 l5 5 L19 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>');
          api.toast('바로 이 친구! 🎯', 1000);
          timers.push(setTimeout(function () { api.complete(); }, 420));
        } else {
          mistakes++; mistEl.textContent = mistakes;
          el.classList.add('wrong');
          timers.push(setTimeout(function () { el.classList.remove('wrong'); }, 360));
        }
      }

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
