/* ② 스도쿠 — 🧱 블록(레고풍) 숫자판 (4×4 / 6×6 / 9×9 · 각 100판, 굵은 구역 경계) */
(function () {
  'use strict';
  var BP = window.BP;
  var SPEC = {
    easy: { N: 4, boxW: 2, boxH: 2, remove: 8, cls: 'lv-4' },
    normal: { N: 6, boxW: 3, boxH: 2, remove: 18, cls: 'lv-6' },
    hard: { N: 9, boxW: 3, boxH: 3, remove: 45, cls: 'lv-9' }
  };

  function popcount(x) { var c = 0; while (x) { x &= x - 1; c++; } return c; }

  function solveCount(g, N, boxW, boxH, limit) {
    var rows = new Array(N).fill(0), cols = new Array(N).fill(0), boxes = new Array(N).fill(0);
    var br = N / boxH, bc = N / boxW;
    function boxIdx(r, c) { return Math.floor(r / boxH) * bc + Math.floor(c / boxW); }
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = g[r * N + c];
      if (v) { var b = 1 << (v - 1); rows[r] |= b; cols[c] |= b; boxes[boxIdx(r, c)] |= b; }
    }
    var full = (1 << N) - 1, count = 0;
    function rec() {
      var best = -1, bestAvail = 0, bestCnt = 99;
      for (var i = 0; i < N * N; i++) {
        if (g[i]) continue;
        var r = Math.floor(i / N), c = i % N;
        var avail = full & ~(rows[r] | cols[c] | boxes[boxIdx(r, c)]);
        var pc = popcount(avail);
        if (pc < bestCnt) { bestCnt = pc; best = i; bestAvail = avail; if (pc <= 1) break; }
      }
      if (best < 0) { count++; return count >= limit; }
      if (bestCnt === 0) return false;
      var r2 = Math.floor(best / N), c2 = best % N, bi = boxIdx(r2, c2);
      for (var d = 0; d < N; d++) {
        var b = 1 << d;
        if (!(bestAvail & b)) continue;
        g[best] = d + 1; rows[r2] |= b; cols[c2] |= b; boxes[bi] |= b;
        if (rec()) { g[best] = 0; return true; }
        g[best] = 0; rows[r2] &= ~b; cols[c2] &= ~b; boxes[bi] &= ~b;
      }
      return false;
    }
    rec();
    return count;
  }

  function genFull(N, boxW, boxH, rng) {
    var g = new Array(N * N).fill(0);
    var rows = new Array(N).fill(0), cols = new Array(N).fill(0), boxes = new Array(N).fill(0);
    var bc = N / boxW;
    function boxIdx(r, c) { return Math.floor(r / boxH) * bc + Math.floor(c / boxW); }
    var full = (1 << N) - 1;
    function rec(i) {
      if (i === N * N) return true;
      var r = Math.floor(i / N), c = i % N, bi = boxIdx(r, c);
      var avail = full & ~(rows[r] | cols[c] | boxes[bi]);
      var digits = [];
      for (var d = 0; d < N; d++) if (avail & (1 << d)) digits.push(d + 1);
      digits = BP.shuffle(digits, rng);
      for (var k = 0; k < digits.length; k++) {
        var v = digits[k], b = 1 << (v - 1);
        g[i] = v; rows[r] |= b; cols[c] |= b; boxes[bi] |= b;
        if (rec(i + 1)) return true;
        g[i] = 0; rows[r] &= ~b; cols[c] &= ~b; boxes[bi] &= ~b;
      }
      return false;
    }
    rec(0);
    return g;
  }

  function makePuzzle(spec, rng) {
    var N = spec.N;
    var sol = genFull(N, spec.boxW, spec.boxH, rng);
    var puz = sol.slice();
    var order = BP.shuffle(Array.from({ length: N * N }, function (_, i) { return i; }), rng);
    var removed = 0;
    for (var k = 0; k < order.length && removed < spec.remove; k++) {
      var i = order[k], keep = puz[i];
      if (!keep) continue;
      puz[i] = 0;
      if (solveCount(puz.slice(), N, spec.boxW, spec.boxH, 2) === 1) removed++;
      else puz[i] = keep;
    }
    return { sol: sol, puz: puz };
  }

  var DIGIT_NAMES = {};

  BP.register('sudoku', {
    emoji: '🧱', title: '스도쿠', theme: '블록 숫자판', bodyClass: 'sudoku-page', kind: 'puzzle', timeLimit: 120,
    diffShort: { easy: '4×4', normal: '6×6', hard: '9×9' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="sg-col">' +
        '  <div class="sg-board" data-role="board"></div>' +
        '  <div class="sg-tray" data-role="tray">' +
        '    <div class="tray-label"><b>블록을 골라요</b><span data-role="msg">빈 칸을 먼저 누르세요</span></div>' +
        '    <div class="pal-row" data-role="pal"></div>' +
        '  </div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🧱 같은 줄·구역에 겹치지 않게!</div><p class="p-text">진하고 <b>굵은 테두리</b> 안이 한 구역이에요. 한 줄과 한 구역에 <b>1부터 차례대로</b> 한 번씩만 들어가요.</p></div>' +
        api.progressCard() +
        '  <div class="p-card">' +
        '    <div class="p-label">보기 방식</div>' +
        '    <div class="mode-seg"><button type="button" data-smode="block" class="on">🧱 색 블록</button><button type="button" data-smode="num">🔢 숫자</button></div>' +
        '    <div class="btn-row" style="margin-top:8px"><button type="button" class="btn ghost btn-sm" data-role="hint">💡 힌트</button><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div>' +
        '  </div>' +
        '</aside>';

      var board = stage.querySelector('[data-role="board"]');
      var tray = stage.querySelector('[data-role="tray"]');
      var pal = stage.querySelector('[data-role="pal"]');
      var msgEl = stage.querySelector('[data-role="msg"]');
      var spec = SPEC.easy, N = 4, boxW = 2, boxH = 2;
      var sol = [], givens = [], grid = [], picked = null, plain = false, done = false, cellEls = {};

      function key(r, c) { return r + ':' + c; }
      function setMsg(s) { msgEl.textContent = s; }

      function buildBoard() {
        board.className = 'sg-board ' + spec.cls + (plain ? ' plain' : '');
        cellEls = {};
        var html = '';
        var br = N / boxH, bc = N / boxW;
        for (var b = 0; b < br; b++) {
          for (var a = 0; a < bc; a++) {
            html += '<div class="sg-quad">';
            for (var qr = 0; qr < boxH; qr++) {
              for (var qc = 0; qc < boxW; qc++) {
                var r = b * boxH + qr, c = a * boxW + qc;
                html += '<div class="sg-cell" data-r="' + r + '" data-c="' + c + '"><span class="sg-studs"><i></i><i></i><i></i><i></i></span><b></b></div>';
              }
            }
            html += '</div>';
          }
        }
        board.innerHTML = html;
        board.querySelectorAll('.sg-cell').forEach(function (ce) {
          cellEls[key(+ce.getAttribute('data-r'), +ce.getAttribute('data-c'))] = ce;
          ce.addEventListener('click', function () { onCell(+ce.getAttribute('data-r'), +ce.getAttribute('data-c')); });
        });
      }

      function buildPalette() {
        var html = '';
        for (var d = 1; d <= N; d++) {
          if (plain) html += '<button type="button" class="pal-btn" data-d="' + d + '" style="background:#fff; box-shadow:0 4px 0 rgba(20,40,80,.18), inset 0 0 0 2px #c7d7f0; width:56px; height:52px;"><b style="color:#1d3f86; text-shadow:none;">' + d + '</b></button>';
          else html += '<button type="button" class="pal-btn c' + d + '" data-d="' + d + '"><span class="pal-st"><i></i><i></i><i></i><i></i></span><b>' + d + '</b></button>';
        }
        pal.innerHTML = html;
        pal.querySelectorAll('.pal-btn').forEach(function (b) {
          b.addEventListener('click', function () { onDigit(+b.getAttribute('data-d')); });
        });
      }

      function paintCell(r, c) {
        var ce = cellEls[key(r, c)];
        if (!ce) return;
        var v = grid[r * N + c], given = givens[r * N + c];
        ce.className = 'sg-cell';
        ce.querySelector('b').textContent = '';
        if (v) {
          ce.querySelector('b').textContent = v;
          if (plain) { ce.classList.add('usr'); ce.style.setProperty('--c', given ? '#1d3f86' : '#0f7a4a'); }
          else {
            ce.style.removeProperty('--c');
            if (given) ce.classList.add('filled', 'c' + v);
            else ce.classList.add('usr');
          }
        }
        if (picked && picked[0] === r && picked[1] === c) ce.classList.add('picked');
      }

      function paintAll() {
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) paintCell(r, c);
      }

      function load(diff, idx) {
        spec = SPEC[diff] || SPEC.easy;
        N = spec.N; boxW = spec.boxW; boxH = spec.boxH;
        tray.className = 'sg-tray ' + spec.cls;
        var pz = makePuzzle(spec, BP.rngFor('sudoku', diff, idx));
        sol = pz.sol; grid = pz.puz.slice();
        givens = pz.puz.map(function (v) { return v > 0; });
        picked = null; done = false; cellEls = {};
        buildBoard(); buildPalette(); paintAll();
        setMsg('빈 칸을 먼저 누르세요');
      }

      function onCell(r, c) {
        if (done) return;
        picked = [r, c];
        paintAll();
        setMsg(givens[r * N + c] ? '주어진 블록이에요. 빈 칸을 골라요' : '아래에서 숫자 블록을 골라요');
      }

      function findNextEmpty(r0, c0) {
        var start = (r0 * N + c0 + 1) % (N * N);
        for (var k = 0; k < N * N; k++) {
          var i = (start + k) % (N * N);
          if (!grid[i]) return [Math.floor(i / N), i % N];
        }
        return null;
      }

      function checkComplete() {
        for (var i = 0; i < N * N; i++) if (grid[i] !== sol[i]) return false;
        return true;
      }

      function onDigit(d) {
        if (done) return;
        if (!picked) { setMsg('빈 칸을 먼저 누르세요'); return; }
        var r = picked[0], c = picked[1];
        if (givens[r * N + c]) { setMsg('주어진 블록이에요. 빈 칸을 골라요'); return; }
        var ce = cellEls[key(r, c)];
        if (d === sol[r * N + c]) {
          grid[r * N + c] = d;
          ce.classList.remove('wrong');
          paintCell(r, c);
          if (checkComplete()) {
            done = true; picked = null; paintAll();
            setTimeout(function () { api.complete(); }, 320);
            return;
          }
          var nx = findNextEmpty(r, c);
          if (nx) { picked = nx; paintAll(); setMsg('좋아요! 다음 빈 칸을 채워요'); }
          else { picked = null; paintAll(); }
        } else {
          ce.classList.add('wrong');
          setMsg('앗, 이 칸에는 ' + d + '이(가) 안 맞아요. 다시 골라요!');
          setTimeout(function () { ce.classList.remove('wrong'); }, 420);
        }
      }

      function hint() {
        if (done) return;
        var empties = [];
        for (var i = 0; i < N * N; i++) if (!grid[i]) empties.push(i);
        if (!empties.length) { if (checkComplete()) finishNow(); return; }
        var pickIdx = picked ? (picked[0] * N + picked[1]) : -1;
        var target = (pickIdx >= 0 && !grid[pickIdx]) ? pickIdx : empties[0];
        grid[target] = sol[target];
        var r = Math.floor(target / N), c = target % N;
        picked = [r, c];
        paintAll();
        var ce = cellEls[key(r, c)];
        if (ce) ce.classList.add('hinted');
        setMsg('힌트! ' + sol[target] + '을(를) 채웠어요');
        if (checkComplete()) finishNow();
      }
      function finishNow() {
        if (done) return; done = true; picked = null; paintAll();
        setTimeout(function () { api.complete(); }, 300);
      }

      stage.querySelector('[data-role="hint"]').addEventListener('click', hint);
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      stage.querySelectorAll('[data-smode]').forEach(function (b) {
        b.addEventListener('click', function () {
          var m = b.getAttribute('data-smode');
          plain = (m === 'num');
          stage.querySelectorAll('[data-smode]').forEach(function (x) { x.classList.toggle('on', x === b); });
          board.classList.toggle('plain', plain);
          buildPalette(); paintAll();
        });
      });
      api.on('load', load);
    }
  });
})();
