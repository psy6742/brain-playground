/* ④ 틀린 그림 찾기 — 🌈 다양한 장면 (쉬움 3곳 / 보통 4곳 / 어려움 5곳 · 각 100판) */
(function () {
  'use strict';
  var BP = window.BP;
  var W = 420, H = 440;
  var DIFFS = { easy: 3, normal: 4, hard: 5 };

  var TYPES = {
    sun: { flip: false, draw: function (c) { return '<circle r="26" fill="#ffd84d"/><g stroke="#ffb300" stroke-width="4" stroke-linecap="round"><path d="M0 -34 v-10 M0 34 v10 M-34 0 h-10 M34 0 h10 M-24 -24 l-7 -7 M24 24 l7 7 M24 -24 l7 -7 M-24 24 l-7 7"/></g><circle cx="-8" cy="-6" r="2.6" fill="#8a5a00"/><circle cx="8" cy="-6" r="2.6" fill="#8a5a00"/><path d="M-7 8 q7 6 14 0" stroke="#8a5a00" stroke-width="2.6" fill="none" stroke-linecap="round"/>'; } },
    cloud: { flip: false, draw: function (c) { return '<ellipse cx="-18" cy="4" rx="18" ry="12" fill="#fff"/><ellipse cx="4" cy="-4" rx="22" ry="16" fill="#fff"/><ellipse cx="24" cy="6" rx="16" ry="11" fill="#fff"/>'; } },
    tree: { flip: false, colors: ['#3fae5a', '#7ac943', '#e8843c', '#2f8f9d'], color: '#3fae5a', draw: function (c) { return '<rect x="-5" y="4" width="10" height="26" rx="3" fill="#8a5a2b"/><circle cx="0" cy="-10" r="20" fill="' + c + '"/><circle cx="-15" cy="2" r="14" fill="' + c + '"/><circle cx="15" cy="2" r="14" fill="' + c + '"/>'; } },
    house: { flip: false, colors: ['#f4d7a3', '#b7d7f5', '#f7b5c8', '#c7e59a'], color: '#f4d7a3', draw: function (c) { return '<rect x="-26" y="-8" width="52" height="38" rx="3" fill="' + c + '"/><path d="M-32 -8 L0 -36 L32 -8Z" fill="#e2574c"/><rect x="-8" y="10" width="16" height="20" rx="2" fill="#8a5a2b"/><rect x="12" y="2" width="11" height="11" rx="2" fill="#7be7ff" stroke="#fff" stroke-width="2"/>'; } },
    flower: { flip: false, colors: ['#ff6b9d', '#6b9dff', '#ffb84d', '#b78cff'], color: '#ff6b9d', draw: function (c) { return '<path d="M0 30 V4" stroke="#2fa85a" stroke-width="5" stroke-linecap="round"/><circle cx="0" cy="-8" r="8" fill="' + c + '"/><circle cx="-9" cy="-1" r="8" fill="' + c + '"/><circle cx="9" cy="-1" r="8" fill="' + c + '"/><circle cx="0" cy="5" r="8" fill="' + c + '"/><circle cx="0" cy="-2" r="6" fill="#ffe066"/>'; } },
    bird: { flip: true, colors: ['#2c3e66', '#e5533d', '#7c3aed'], color: '#2c3e66', draw: function (c) { return '<path d="M-24 0 q12 -15 24 0 q12 -15 24 0" fill="none" stroke="' + c + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'; } },
    butterfly: { flip: true, colors: ['#ff8a5c', '#a78bfa', '#ff6b9d', '#4dabf7'], color: '#ff8a5c', draw: function (c) { return '<ellipse cx="-11" cy="-9" rx="11" ry="14" fill="' + c + '"/><ellipse cx="11" cy="-9" rx="11" ry="14" fill="' + c + '"/><ellipse cx="-9" cy="10" rx="8" ry="10" fill="' + c + '" opacity=".8"/><ellipse cx="9" cy="10" rx="8" ry="10" fill="' + c + '" opacity=".8"/><ellipse cx="0" cy="0" rx="3" ry="14" fill="#3a2a55"/><path d="M-2 -12 q-6 -8 -10 -6 M2 -12 q6 -8 10 -6" stroke="#3a2a55" stroke-width="2" fill="none"/>'; } },
    fish: { flip: true, colors: ['#ff9f43', '#4dabf7', '#ff6b9d', '#ffd43b'], color: '#ff9f43', draw: function (c) { return '<ellipse cx="-3" cy="0" rx="20" ry="13" fill="' + c + '"/><path d="M17 0 l16 -12 v24z" fill="' + c + '"/><circle cx="-12" cy="-3" r="3" fill="#20304f"/><path d="M-16 6 q5 3 10 0" stroke="#20304f" stroke-width="2" fill="none" stroke-linecap="round"/>'; } },
    balloon: { flip: false, colors: ['#ff5c6c', '#5c9bff', '#ffd43b', '#51cf66', '#b78cff'], color: '#ff5c6c', draw: function (c) { return '<ellipse cx="0" cy="-4" rx="16" ry="21" fill="' + c + '"/><path d="M0 17 l-4 6 h8z" fill="' + c + '"/><path d="M0 23 q6 10 -2 20 q8 8 0 16" fill="none" stroke="#6b7a99" stroke-width="2.2" stroke-linecap="round"/>'; } },
    star: { flip: false, colors: ['#ffd43b', '#b197fc', '#ff8fab', '#74c0fc'], color: '#ffd43b', draw: function (c) { return '<path d="M0 -24 L7 -7 L25 -6 L11 6 L16 24 L0 14 L-16 24 L-11 6 L-25 -6 L-7 -7Z" fill="' + c + '" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>'; } },
    mushroom: { flip: false, colors: ['#e53935', '#2f7de1', '#8e5cf0', '#f07c1e'], color: '#e53935', draw: function (c) { return '<rect x="-8" y="2" width="16" height="22" rx="6" fill="#fff4e0"/><path d="M-24 4 C-24 -20 24 -20 24 4Z" fill="' + c + '"/><circle cx="-9" cy="-5" r="4" fill="#fff"/><circle cx="8" cy="-8" r="3" fill="#fff"/><circle cx="12" cy="0" r="2.4" fill="#fff"/>'; } },
    boat: { flip: true, colors: ['#e2574c', '#2f7de1', '#2fa85a', '#f2b100'], color: '#e2574c', draw: function (c) { return '<path d="M-26 8 H26 L16 22 H-16Z" fill="' + c + '"/><path d="M0 8 V-24" stroke="#8a5a2b" stroke-width="4"/><path d="M2 -22 L22 2 H2Z" fill="#fff"/><path d="M-2 -14 L-18 4 H-2Z" fill="#ffe9c9"/>'; } },
    kite: { flip: false, colors: ['#ff6b9d', '#4dabf7', '#ffd43b', '#51cf66'], color: '#ff6b9d', draw: function (c) { return '<path d="M0 -24 L18 0 L0 24 L-18 0Z" fill="' + c + '"/><path d="M0 -24 V24 M-18 0 H18" stroke="#fff" stroke-width="2"/><path d="M0 24 q8 8 -2 16 q8 8 -2 16" fill="none" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/>'; } },
    duck: { flip: true, colors: ['#ffd43b', '#ff922b', '#f8f9fa', '#74c0fc'], color: '#ffd43b', draw: function (c) { return '<ellipse cx="-2" cy="8" rx="22" ry="15" fill="' + c + '"/><circle cx="14" cy="-8" r="12" fill="' + c + '"/><path d="M24 -6 l12 4 l-12 5z" fill="#ff8a3d"/><circle cx="17" cy="-11" r="2.4" fill="#3a2a00"/><path d="M-22 6 q-8 -4 -10 2 q8 4 12 4" fill="' + c + '"/>'; } },
    rocket: { flip: true, colors: ['#e8edff', '#ff8fab', '#9be36b', '#ffd43b'], color: '#e8edff', draw: function (c) { return '<path d="M0 -28 C12 -16 13 4 9 16 H-9 C-13 4 -12 -16 0 -28Z" fill="' + c + '" stroke="#93a3d6" stroke-width="2"/><circle cx="0" cy="-2" r="6" fill="#5ac8ff" stroke="#2b6cb0" stroke-width="2"/><path d="M-9 8 L-20 22 L-9 17Z M9 8 L20 22 L9 17Z" fill="#ff5c6c"/><path d="M-5 18 Q0 32 5 18Z" fill="#ffb347"/>'; } },
    planet: { flip: false, colors: ['#ff8a5c', '#4dabf7', '#b197fc', '#51cf66'], color: '#ff8a5c', draw: function (c) { return '<ellipse cx="0" cy="0" rx="34" ry="9" fill="none" stroke="#ffd166" stroke-width="5" transform="rotate(-18)"/><circle r="20" fill="' + c + '"/><circle cx="-6" cy="-5" r="4" fill="#fff" opacity=".45"/><circle cx="7" cy="6" r="2.6" fill="#fff" opacity=".4"/>'; } },
    crab: { flip: false, colors: ['#e53e3e', '#f07c1e', '#8e5cf0'], color: '#e53e3e', draw: function (c) { return '<ellipse cy="4" rx="20" ry="14" fill="' + c + '"/><circle cx="-7" cy="-9" r="5" fill="#fff"/><circle cx="7" cy="-9" r="5" fill="#fff"/><circle cx="-6" cy="-8" r="2.4" fill="#3a1010"/><circle cx="8" cy="-8" r="2.4" fill="#3a1010"/><path d="M-18 0 q-10 -6 -12 0 q8 2 10 6 M18 0 q10 -6 12 0 q-8 2 -10 6" fill="' + c + '"/><path d="M-12 16 l-6 8 M12 16 l6 8" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>'; } }
  };

  function item(type, x, y, s, color) { return { type: type, x: x, y: y, s: s || 1, color: color || null }; }

  var SCENES = [
    {
      key: 'park', name: '숲속 소풍', emoji: '🌳',
      bg: '<defs><linearGradient id="sky-park" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9dcff"/><stop offset="1" stop-color="#e8f7ff"/></linearGradient></defs><rect width="420" height="440" fill="url(#sky-park)"/><path d="M0 300 Q120 240 220 290 Q320 250 420 300 V440 H0Z" fill="#8fdc8a"/><path d="M0 350 Q140 310 260 345 Q340 322 420 350 V440 H0Z" fill="#6fcb72"/>',
      items: [item('sun', 340, 70, 0.9), item('cloud', 110, 70, 1), item('cloud', 270, 130, 0.75), item('tree', 60, 280, 1.15), item('tree', 360, 290, 1.05, '#7ac943'), item('house', 205, 265, 1.05), item('flower', 110, 370, 0.95), item('flower', 300, 385, 0.9, '#6b9dff'), item('bird', 150, 165, 0.9), item('bird', 265, 195, 0.8, '#e5533d'), item('balloon', 330, 200, 0.85), item('butterfly', 90, 190, 0.85), item('mushroom', 250, 385, 0.8)]
    },
    {
      key: 'beach', name: '바다 해변', emoji: '🏖️',
      bg: '<defs><linearGradient id="sky-beach" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe9ff"/><stop offset="1" stop-color="#fff6d6"/></linearGradient></defs><rect width="420" height="440" fill="url(#sky-beach)"/><rect y="250" width="420" height="110" fill="#4fb3e8"/><path d="M0 250 q40 -14 80 0 t80 0 t80 0 t80 0 t80 0 t80 0" fill="none" stroke="#bdeaff" stroke-width="6" opacity=".8"/><path d="M0 360 Q120 330 220 355 Q320 335 420 360 V440 H0Z" fill="#ffe2a8"/>',
      items: [item('sun', 330, 75, 0.85), item('cloud', 120, 80, 1), item('cloud', 250, 130, 0.7), item('boat', 130, 292, 1), item('fish', 290, 300, 0.85), item('fish', 60, 330, 0.7, '#4dabf7'), item('crab', 320, 400, 0.95), item('balloon', 70, 190, 0.85), item('kite', 240, 200, 0.9), item('star', 180, 395, 0.8, '#ff8fab'), item('bird', 180, 155, 0.85), item('flower', 50, 400, 0.8)]
    },
    {
      key: 'space', name: '우주 여행', emoji: '🚀',
      bg: '<rect width="420" height="440" fill="#131a4e"/><g fill="#fff"><circle cx="40" cy="60" r="2"/><circle cx="120" cy="30" r="1.6"/><circle cx="220" cy="70" r="2"/><circle cx="330" cy="40" r="1.5"/><circle cx="380" cy="120" r="2.2"/><circle cx="60" cy="200" r="1.6"/><circle cx="150" cy="380" r="2"/><circle cx="360" cy="330" r="1.8"/><circle cx="290" cy="400" r="1.5"/><circle cx="30" cy="330" r="1.8"/></g><circle cx="120" cy="330" r="90" fill="#5a2f9c" opacity=".35"/><circle cx="330" cy="110" r="70" fill="#1f6fc9" opacity=".3"/>',
      items: [item('planet', 320, 100, 1), item('planet', 90, 300, 0.85, '#4dabf7'), item('rocket', 200, 230, 1.1), item('star', 90, 120, 0.85), item('star', 340, 300, 0.9, '#b197fc'), item('star', 170, 380, 0.75, '#74c0fc'), item('sun', 360, 400, 0.7), item('balloon', 60, 180, 0.75, '#5c9bff'), item('kite', 300, 210, 0.8, '#ffd43b')]
    },
    {
      key: 'farm', name: '농장 마을', emoji: '🚜',
      bg: '<defs><linearGradient id="sky-farm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9b8"/><stop offset="1" stop-color="#d9f4ff"/></linearGradient></defs><rect width="420" height="440" fill="url(#sky-farm)"/><path d="M0 280 Q140 220 280 275 Q350 250 420 285 V440 H0Z" fill="#a4dd7c"/><path d="M0 350 Q150 320 420 355 V440 H0Z" fill="#7ccb62"/>',
      items: [item('sun', 320, 80, 0.9), item('cloud', 110, 85, 1), item('cloud', 250, 140, 0.75), item('house', 120, 250, 1.15), item('tree', 330, 280, 1.1), item('tree', 40, 310, 0.95, '#3fae5a'), item('duck', 210, 360, 1), item('duck', 310, 385, 0.85, '#f8f9fa'), item('mushroom', 60, 395, 0.85, '#f07c1e'), item('flower', 170, 400, 0.9, '#ffb84d'), item('bird', 190, 170, 0.9), item('kite', 60, 170, 0.8)]
    },
    {
      key: 'castle', name: '마법의 성', emoji: '🏰',
      bg: '<defs><linearGradient id="sky-castle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c1a72"/><stop offset="1" stop-color="#8a5cf0"/></linearGradient></defs><rect width="420" height="440" fill="url(#sky-castle)"/><g fill="#fff"><circle cx="50" cy="50" r="2"/><circle cx="130" cy="90" r="1.5"/><circle cx="300" cy="40" r="2"/><circle cx="380" cy="90" r="1.6"/><circle cx="60" cy="150" r="1.5"/></g><path d="M0 350 H420 V440 H0Z" fill="#3b2a86"/><path d="M130 350 V250 H180 V290 H240 V250 H290 V350Z" fill="#b39ddb"/><path d="M120 250 L155 210 L190 250Z M230 250 L265 200 L300 250Z" fill="#7e57c2"/>',
      items: [item('star', 90, 90, 0.9), item('star', 330, 120, 0.85, '#ff8fab'), item('star', 230, 60, 0.75, '#74c0fc'), item('planet', 340, 260, 0.7, '#b197fc'), item('balloon', 80, 260, 0.9), item('balloon', 370, 360, 0.85, '#ffd43b'), item('kite', 200, 150, 0.9, '#51cf66'), item('butterfly', 120, 380, 0.9), item('flower', 290, 395, 0.85, '#b78cff'), item('mushroom', 50, 400, 0.8, '#8e5cf0')]
    }
  ];

  function renderSprite(it, altColor, hidden, flip, scaleMul) {
    if (hidden) return '';
    var T = TYPES[it.type];
    var col = altColor && it.alt ? it.alt : (it.color || T.color || '#333');
    var s = it.s * scaleMul;
    var transform = 'translate(' + it.x + ' ' + it.y + ') scale(' + (flip ? -s : s) + ' ' + s + ')';
    return '<g transform="' + transform + '">' + T.draw(col) + '</g>';
  }

  function buildScene(scene, rng, k) {
    // random base colors for puzzle variety
    var items = scene.items.map(function (it) {
      var T = TYPES[it.type];
      var color = it.color || (T.colors ? BP.pick(T.colors, rng) : null);
      var alt = null;
      if (T.colors && T.colors.length > 1) {
        var others = T.colors.filter(function (c) { return c !== color; });
        alt = BP.pick(others, rng);
      } else if (T.colors) { alt = '#ff6b9d'; }
      return { type: it.type, x: it.x, y: it.y, s: it.s, color: color, alt: alt };
    });
    var order = BP.shuffle(items.map(function (_, i) { return i; }), rng);
    var diffs = [];
    for (var oi = 0; oi < order.length && diffs.length < k; oi++) {
      var idx = order[oi], it = items[idx], T = TYPES[it.type];
      var ops = [];
      if (it.alt) ops.push('color');
      ops.push('hide', 'scale');
      if (T.flip) ops.push('flip');
      var op = BP.pick(ops, rng);
      var rad = Math.max(34, 30 * it.s);
      var clash = diffs.some(function (d) { return Math.hypot(d.x - it.x, d.y - it.y) < (d.r + rad) * 0.8; });
      if (clash) continue;
      diffs.push({ i: idx, op: op, x: it.x, y: it.y, r: rad });
    }
    return { items: items, diffs: diffs };
  }

  function sceneSvg(scene, built, isB) {
    var html = scene.bg;
    // sort small items later? keep order
    built.items.forEach(function (it, i) {
      var d = built.diffs.filter(function (x) { return x.i === i; })[0];
      var alt = d && d.op === 'color', hid = d && isB && d.op === 'hide';
      var flip = d && isB && d.op === 'flip', sc = d && isB && d.op === 'scale' ? 1.32 : 1;
      html += renderSprite(it, alt, hid, flip, isB ? sc : 1);
    });
    return html;
  }

  BP.register('spot', {
    emoji: '🌈', title: '틀린 그림 찾기', theme: '다양한 그림 장면', bodyClass: 'spot-page', kind: 'puzzle', timeLimit: 120,
    diffShort: { easy: '3곳', normal: '4곳', hard: '5곳' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="spot-col">' +
        '  <div class="spot-pics">' +
        '    <div class="spot-pic left" data-role="picA"><span class="pic-tag a"><i></i>그림 1</span><svg data-role="svgA" viewBox="0 0 420 440"></svg></div>' +
        '    <div class="spot-pic right" data-role="picB"><span class="pic-tag b"><i></i>그림 2</span><svg data-role="svgB" viewBox="0 0 420 440"></svg></div>' +
        '  </div>' +
        '  <div class="spot-bar"><div class="sb-l">찾은 곳 <b data-role="foundN">0</b> / <span data-role="totalN">3</span> <span class="found-dots" data-role="dots"></span></div><div class="sb-m" data-role="hintMsg">두 그림에서 서로 다른 곳을 눌러요!</div></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🔍 서로 다른 곳을 찾아요!</div><p class="p-text">그림 1과 그림 2를 비교해서 <b>다른 곳</b>을 손가락으로 누르세요. 어느 그림에서 눌러도 돼요!</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="p-label">이번 장면</div><div class="scene-grid" data-role="scenes"></div></div>' +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var svgA = stage.querySelector('[data-role="svgA"]'), svgB = stage.querySelector('[data-role="svgB"]');
      var picA = stage.querySelector('[data-role="picA"]'), picB = stage.querySelector('[data-role="picB"]');
      var foundEl = stage.querySelector('[data-role="foundN"]'), totalEl = stage.querySelector('[data-role="totalN"]');
      var dotsEl = stage.querySelector('[data-role="dots"]'), msgEl = stage.querySelector('[data-role="hintMsg"]');
      var scenesEl = stage.querySelector('[data-role="scenes"]');
      var scene, built, found = [], K = 3, done = false, timers = [];

      function paintSceneChips() {
        scenesEl.innerHTML = SCENES.map(function (s) {
          return '<span class="scene-chip' + (s === scene ? ' on' : '') + '"><b>' + s.emoji + '</b>' + s.name + '</span>';
        }).join('');
        // show alternate scenes dimmed? scene list shows all 5, current highlighted
      }
      function paintDots() {
        var html = '';
        for (var i = 0; i < K; i++) html += '<i class="' + (found[i] ? 'on' : '') + '"></i>';
        dotsEl.innerHTML = html;
        foundEl.textContent = found.filter(Boolean).length;
      }
      function buildSvgPair() {
        svgA.innerHTML = sceneSvg(scene, built, false) + '<g data-role="marksA"></g>';
        svgB.innerHTML = sceneSvg(scene, built, true) + '<g data-role="marksB"></g>';
      }
      function addMark(diff) {
        var m = '<circle class="found-ring" cx="' + diff.x + '" cy="' + diff.y + '" r="' + diff.r + '" fill="rgba(255,60,90,.14)" stroke="#ff3b5c" stroke-width="5" stroke-dasharray="10 7"/>';
        svgA.querySelector('[data-role="marksA"]').insertAdjacentHTML('beforeend', m);
        svgB.querySelector('[data-role="marksB"]').insertAdjacentHTML('beforeend', m);
      }
      function load(diffKey, idx) {
        timers.forEach(clearTimeout); timers = [];
        K = DIFFS[diffKey] || 3;
        var rng = BP.rngFor('spot', diffKey, idx);
        scene = SCENES[(idx + (diffKey === 'easy' ? 0 : diffKey === 'normal' ? 2 : 4)) % SCENES.length];
        built = buildScene(scene, rng, K);
        found = new Array(K).fill(false);
        done = false;
        totalEl.textContent = K;
        paintSceneChips(); buildSvgPair(); paintDots();
        msgEl.textContent = '두 그림에서 서로 다른 곳을 눌러요!';
      }
      function hit(svg, pic, ev) {
        if (done) return;
        var rect = svg.getBoundingClientRect();
        var vx = (ev.clientX - rect.left) / rect.width * W;
        var vy = (ev.clientY - rect.top) / rect.height * H;
        var hitIdx = -1;
        for (var i = 0; i < built.diffs.length; i++) {
          if (found[i]) continue;
          var d = built.diffs[i];
          if (Math.hypot(vx - d.x, vy - d.y) <= d.r) { hitIdx = i; break; }
        }
        if (hitIdx >= 0) {
          found[hitIdx] = true;
          addMark(built.diffs[hitIdx]);
          paintDots();
          if (found.every(Boolean)) {
            done = true; msgEl.textContent = '모두 찾았어요! 🎉';
            timers.push(setTimeout(function () { api.complete(); }, 550));
          } else {
            msgEl.textContent = '찾았어요! ' + (K - found.filter(Boolean).length) + '곳 더 남았어요';
          }
        } else {
          pic.classList.add('flash-wrong', 'shake');
          timers.push(setTimeout(function () { pic.classList.remove('flash-wrong', 'shake'); }, 380));
        }
      }
      svgA.addEventListener('click', function (ev) { hit(svgA, picA, ev); });
      svgB.addEventListener('click', function (ev) { hit(svgB, picB, ev); });
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
