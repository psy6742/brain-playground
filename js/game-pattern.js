/* ⑧ 규칙 찾기 — 🔢 패턴 퍼즐 (패턴·숫자·도형·그림 · 쉬움/보통/어려움 각 100판) */
(function () {
  'use strict';
  var BP = window.BP;
  var SHAPES = ['circle', 'triangle', 'square', 'star', 'diamond', 'heart', 'hex'];
  var COLORS = ['#e53935', '#2f7de1', '#2fa85a', '#f2b100', '#8e5cf0', '#f07c1e', '#12a6a6'];

  function shapePath(shape) {
    switch (shape) {
      case 'circle': return '<circle r="24"/>';
      case 'triangle': return '<path d="M0 -26 L25 20 L-25 20Z"/>';
      case 'square': return '<rect x="-21" y="-21" width="42" height="42" rx="5"/>';
      case 'star': return '<path d="M0 -27 L8 -8 L28 -7 L13 6 L18 26 L0 15 L-18 26 L-13 6 L-28 -7 L-8 -8Z"/>';
      case 'diamond': return '<path d="M0 -26 L22 0 L0 26 L-22 0Z"/>';
      case 'heart': return '<path d="M0 24 C-34 0 -30 -26 -12 -26 C-4 -26 0 -19 0 -14 C0 -19 4 -26 12 -26 C30 -26 34 0 0 24Z"/>';
      case 'hex': return '<path d="M0 -26 L23 -13 L23 13 L0 26 L-23 13 L-23 -13Z"/>';
    }
    return '<circle r="24"/>';
  }
  function sh(shape, color, extra) { var d = { kind: 'shape', shape: shape, color: color, rot: 0, n: 1 }; if (extra) for (var k in extra) d[k] = extra[k]; return d; }
  function num(v, color) { return { kind: 'num', value: v, color: color || '#2c2a6e' }; }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function rnd(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
  function rint(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }

  var COUNT_POS = {
    1: [[50, 50]], 2: [[31, 50], [69, 50]], 3: [[22, 50], [50, 50], [78, 50]],
    4: [[32, 32], [68, 32], [32, 68], [68, 68]],
    5: [[20, 30], [50, 30], [80, 30], [35, 72], [65, 72]],
    6: [[20, 30], [50, 30], [80, 30], [20, 72], [50, 72], [80, 72]],
    7: [[20, 26], [50, 26], [80, 26], [20, 60], [50, 60], [80, 60], [50, 86]],
    8: [[22, 26], [50, 26], [78, 26], [22, 58], [78, 58], [22, 84], [50, 84], [78, 84]],
    9: [[22, 24], [50, 24], [78, 24], [22, 52], [50, 52], [78, 52], [22, 80], [50, 80], [78, 80]]
  };

  function descSvg(d) {
    if (d.kind === 'num') {
      var digits = String(d.value).length;
      var fs = digits <= 1 ? 60 : digits === 2 ? 52 : 42;
      return '<text x="50" y="50" text-anchor="middle" dominant-baseline="central" font-family="Jua, sans-serif" font-size="' + fs + '" fill="' + (d.color || '#2c2a6e') + '">' + d.value + '</text>';
    }
    var n = d.n || 1;
    if (n > 1) {
      var pos = COUNT_POS[Math.min(9, n)] || COUNT_POS[9];
      var sz = n <= 3 ? 13 : n <= 6 ? 11 : 9.5;
      var out = '';
      for (var i = 0; i < n; i++) {
        out += '<g transform="translate(' + pos[i][0] + ' ' + pos[i][1] + ') scale(' + (sz / 24) + ') translate(0 0)" fill="' + d.color + '">' + shapePath(d.shape || 'circle') + '</g>';
      }
      return out;
    }
    return '<g transform="translate(50 50) rotate(' + (d.rot || 0) + ')" fill="' + d.color + '">' + shapePath(d.shape) + '</g>';
  }

  /* ---------- 문제 생성기 ---------- */
  function shuffleOpts(rng, answer, wrongs) {
    var opts = [answer];
    wrongs.forEach(function (w) { if (!opts.some(function (o) { return same(o, w); })) opts.push(w); });
    // fill up to 4
    var guard = 0;
    while (opts.length < 4 && guard++ < 60) {
      var w = rnd(rng, wrongs.concat([sh(rnd(rng, SHAPES), rnd(rng, COLORS)), num(rint(rng, 1, 60))]));
      if (!opts.some(function (o) { return same(o, w); })) opts.push(w);
    }
    return BP.shuffle(opts, rng);
  }

  function genShapeCycle(rng, len, seqLen) {
    var picks = BP.shuffle(SHAPES, rng).slice(0, len);
    var cols = BP.shuffle(COLORS, rng).slice(0, len);
    var base = picks.map(function (s, i) { return sh(s, cols[i]); });
    var seq = []; for (var i = 0; i < 4; i++) seq.push(base[i % len]);
    var answer = base[4 % len];
    var wrongs = base.slice();
    return { seq: seq, answer: answer, wrongs: wrongs, hint: '차례대로 반복되는 모양이에요' };
  }
  function genColorCycle(rng, len) {
    var shape = rnd(rng, SHAPES);
    var cols = BP.shuffle(COLORS, rng).slice(0, len);
    var base = cols.map(function (c) { return sh(shape, c); });
    var seq = []; for (var i = 0; i < 4; i++) seq.push(base[i % len]);
    var answer = base[4 % len];
    return { seq: seq, answer: answer, wrongs: base.concat(COLORS.filter(function (c) { return cols.indexOf(c) < 0; }).slice(0, 2).map(function (c) { return sh(shape, c); })), hint: '색이 차례대로 돌아가요' };
  }
  function genNumStep(rng, step, dir, startMin, startMax) {
    var a = rint(rng, startMin, startMax);
    var seq = [a, a + step * dir, a + step * 2 * dir, a + step * 3 * dir];
    var ans = a + step * 4 * dir;
    var col = rnd(rng, COLORS);
    var items = seq.map(function (v) { return num(v, col); });
    var wrongs = [num(ans + 1, col), num(ans - 1, col), num(ans + step * dir, col), num(ans - step * dir, col), num(seq[3], col)];
    return { seq: items, answer: num(ans, col), wrongs: wrongs, hint: '숫자가 ' + step + '씩 ' + (dir > 0 ? '커져요' : '작아져요') };
  }
  function genCount(rng, step) {
    var shape = rnd(rng, ['circle', 'star', 'square', 'heart']);
    var col = rnd(rng, COLORS);
    var start = step === 1 ? 1 : 1;
    var ns = [start, start + step, start + step * 2, start + step * 3];
    if (ns[3] > 9) ns = [1, 2, 3, 4];
    var seq = ns.map(function (n) { return sh(shape, col, { n: n }); });
    var ans = Math.min(9, ns[3] + step);
    return { seq: seq, answer: sh(shape, col, { n: ans }), wrongs: [sh(shape, col, { n: Math.max(1, ans - 1) }), sh(shape, col, { n: Math.min(9, ans + 1) }), sh(rnd(rng, SHAPES), rnd(rng, COLORS), { n: ans })], hint: '모양 개수가 ' + step + '개씩 늘어나요' };
  }
  function genRotate(rng, stepDeg) {
    var shape = rnd(rng, ['triangle', 'square', 'star', 'diamond', 'heart', 'hex']);
    var col = rnd(rng, COLORS);
    var seq = [0, 1, 2, 3].map(function (k) { return sh(shape, col, { rot: (k * stepDeg) % 360 }); });
    var ansRot = (4 * stepDeg) % 360;
    var wrongs = [(ansRot + stepDeg) % 360, (ansRot - stepDeg + 360) % 360, (ansRot + 180) % 360].map(function (r) { return sh(shape, col, { rot: r }); });
    return { seq: seq, answer: sh(shape, col, { rot: ansRot }), wrongs: wrongs, hint: '모양이 ' + stepDeg + '도씩 돌아가요' };
  }
  function genSquares(rng, kind) {
    var col = rnd(rng, COLORS);
    var seq, ans, wrongs, hint;
    if (kind === 'square') { seq = [1, 4, 9, 16]; ans = 25; wrongs = [num(20, col), num(24, col), num(36, col)]; hint = '1×1, 2×2, 3×3… 제곱수예요'; }
    else if (kind === 'double') { seq = [1, 2, 4, 8]; ans = 16; wrongs = [num(12, col), num(15, col), num(32, col)]; hint = '앞 숫자의 2배가 돼요'; }
    else if (kind === 'tri') { seq = [1, 3, 6, 10]; ans = 15; wrongs = [num(13, col), num(14, col), num(20, col)]; hint = '+2, +3, +4, +5 늘어나요'; }
    else { seq = [2, 3, 5, 8]; ans = 12; wrongs = [num(11, col), num(13, col), num(10, col)]; hint = '+1, +2, +3, +4 늘어나요'; }
    return { seq: seq.map(function (v) { return num(v, col); }), answer: num(ans, col), wrongs: wrongs.map(function (w) { return num(w.value, col); }), hint: hint };
  }
  function genGrow(rng, kind) {
    var col = rnd(rng, COLORS);
    if (kind === 'add1234') { return genSquares(rng, 'tri'); }
    if (kind === 'mult2') { return genSquares(rng, 'double'); }
    if (kind === 'sq') { return genSquares(rng, 'square'); }
    return genSquares(rng, 'tri');
  }

  var BANK = {
    easy: [
      function (rng) { return genShapeCycle(rng, 2); },
      function (rng) { return genShapeCycle(rng, 2); },
      function (rng) { return genColorCycle(rng, 2); },
      function (rng) { return genNumStep(rng, 1, 1, 1, 12); },
      function (rng) { return genNumStep(rng, 1, -1, 8, 20); },
      function (rng) { return genNumStep(rng, 2, 1, 1, 10); },
      function (rng) { return genCount(rng, 1); }
    ],
    normal: [
      function (rng) { return genShapeCycle(rng, 3); },
      function (rng) { return genColorCycle(rng, 3); },
      function (rng) { return genNumStep(rng, 2, 1, 1, 20); },
      function (rng) { return genNumStep(rng, 2, -1, 20, 40); },
      function (rng) { return genNumStep(rng, 3, 1, 1, 15); },
      function (rng) { return genRotate(rng, 45); },
      function (rng) { return genRotate(rng, 90); },
      function (rng) { return genCount(rng, 1); },
      function (rng) { var g = genShapeCycle(rng, 2); g.seq = g.seq.map(function (it, i) { return sh(it.shape, it.color, {}); }); return g; }
    ],
    hard: [
      function (rng) { return genNumStep(rng, 3, 1, 1, 30); },
      function (rng) { return genNumStep(rng, 4, -1, 40, 80); },
      function (rng) { return genSquares(rng, 'tri'); },
      function (rng) { return genSquares(rng, 'square'); },
      function (rng) { return genSquares(rng, 'double'); },
      function (rng) { return genSquares(rng, 'fib'); },
      function (rng) { return genRotate(rng, 45); },
      function (rng) { return genShapeCycle(rng, 3); },
      function (rng) { return genCount(rng, 2); }
    ]
  };

  BP.register('pattern', {
    emoji: '🔢', title: '규칙 찾기', theme: '패턴 퍼즐', bodyClass: 'pattern-page', kind: 'puzzle', timeLimit: 60,
    mount: function (stage, api) {
      stage.innerHTML =
        '<div class="pat-bg"><div class="neb" style="left:-6%;top:-10%;width:260px;height:260px;background:#7b5cff"></div><div class="neb" style="right:-4%;bottom:-10%;width:300px;height:300px;background:#c86bff"></div>' +
        '<div class="sp" style="left:8%;top:14%;width:14px;height:14px"></div><div class="sp" style="left:86%;top:22%;width:10px;height:10px"></div><div class="dot" style="left:78%;top:70%;width:8px;height:8px"></div></div>' +
        '<section class="pat-col">' +
        '  <div class="pat-seq" data-role="seq"></div>' +
        '  <div class="pat-ask">어떤 것이 들어갈까요? <span data-role="hint">규칙을 찾아보세요</span></div>' +
        '  <div class="pat-opts" data-role="opts"></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🔢 규칙을 찾아라!</div><p class="p-text">앞에 나온 그림·숫자가 <b>어떻게 바뀌는지</b> 살펴보고, 물음표 칸에 들어갈 것을 <b>보기 4개</b> 중에서 고르세요.</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="mem-stats"><div class="mem-stat"><b data-role="mistakes">0</b><span>틀린 횟수</span></div><div class="mem-stat"><b data-role="kind">-</b><span>이번 판</span></div></div></div>' +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var seqEl = stage.querySelector('[data-role="seq"]');
      var optsEl = stage.querySelector('[data-role="opts"]');
      var hintEl = stage.querySelector('[data-role="hint"]');
      var misEl = stage.querySelector('[data-role="mistakes"]');
      var kindEl = stage.querySelector('[data-role="kind"]');
      var mistakes = 0, done = false, timers = [];

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        var rng = BP.rngFor('pattern', diff, idx);
        var bank = BANK[diff] || BANK.easy;
        var gen = bank[Math.floor(rng() * bank.length)];
        var q = gen(rng);
        var answer = q.answer;
        var opts = shuffleOpts(rng, answer, q.wrongs);
        mistakes = 0; done = false;
        misEl.textContent = 0;
        var kindName = { easy: '쉬운 규칙', normal: '보통 규칙', hard: '어려운 규칙' }[diff] || '규칙';
        kindEl.textContent = kindName;
        hintEl.textContent = '규칙을 찾아보세요';
        var html = q.seq.slice(0, 4).map(function (d) { return '<div class="pat-tile"><svg viewBox="0 0 100 100">' + descSvg(d) + '</svg></div>'; }).join('');
        html += '<div class="pat-tile q"><b>?</b></div>';
        seqEl.innerHTML = html;
        optsEl.innerHTML = '';
        opts.forEach(function (d, i) {
          var b = document.createElement('button');
          b.type = 'button'; b.className = 'pat-opt'; b.setAttribute('data-i', i);
          b.innerHTML = '<i>' + (i + 1) + '</i><svg viewBox="0 0 100 100">' + descSvg(d) + '</svg>';
          b.addEventListener('click', function () { choose(i, b, d, answer, q); });
          optsEl.appendChild(b);
        });
      }

      function choose(i, btn, d, answer, q) {
        if (done || btn.classList.contains('wrongpick')) return;
        if (same(d, answer)) {
          done = true;
          btn.classList.add('right');
          hintEl.textContent = q.hint || '정답이에요!';
          timers.push(setTimeout(function () { api.complete(); }, 520));
        } else {
          mistakes++; misEl.textContent = mistakes;
          btn.classList.add('wrongpick');
          hintEl.textContent = '다시 한번 생각해 봐요!';
        }
      }

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
