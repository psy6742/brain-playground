/* ⑥ 짝 잇기 — ⚡ 포켓몬 친구들 (실제 포켓몬 100종 랜덤 · 5×5 / 6×6 / 7×7 · 각 100판)
   빈 칸 없이 모든 칸에 포켓몬을 꽉 채우고, 같은 포켓몬을 굽은 횟수 2번 이내의 길로 이어 모두 없애면 클리어 */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 5, normal: 6, hard: 7 };
  var COLORS = ['#f5b800', '#3fbf5a', '#3d8bfd', '#ff7b3d', '#f263b0', '#8e5cf0', '#12a6a6', '#e0488a', '#4b5fc9', '#2fa85a', '#e53935', '#7c3aed'];
  var ROCK_SVG = '<svg viewBox="0 0 24 24"><path d="M4 19 L6 9 L11 5 L18 8 L20 19Z" fill="#8d99b5" stroke="#5b6889" stroke-width="1.5"/><path d="M11 5 L10 19 M18 8 L13 10" stroke="#5b6889" stroke-width="1.2"/></svg>';

  BP.register('pair', {
    emoji: '⚡', title: '짝 잇기', theme: '포켓몬 친구들', bodyClass: 'pair-page', kind: 'puzzle', timeLimit: 150,
    diffShort: { easy: '5×5', normal: '6×6', hard: '7×7' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="pr-wrap">' +
        '  <div class="pair-board"><div class="pair-grid" data-role="grid"><svg class="pair-lines" data-role="lines" viewBox="0 0 1000 1000" preserveAspectRatio="none"></svg></div></div>' +
        '  <div class="pr-pool"><span class="pool-label">🎲 인기 포켓몬 <b>100종</b> 중 매 판 <b>랜덤</b> 출제!</span><span class="pool-minis" data-role="minis"></span></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">⚡ 같은 포켓몬끼리 선을 이어요!</div><p class="p-text">판이 <b>빈 칸 없이 포켓몬으로 가득</b> 차 있어요. 같은 포켓몬 두 마리를 <b>굽기 2번 이내</b>의 길로 이어 모두 없애면 클리어!</p></div>' +
        '  <div class="p-card"><div class="mem-stats"><div class="mem-stat"><b data-role="leftN">0</b><span>남은 짝</span></div><div class="mem-stat"><b data-role="doneN">0</b><span>이은 짝</span></div></div></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var linesSvg = stage.querySelector('[data-role="lines"]');
      var minisEl = stage.querySelector('[data-role="minis"]');
      var leftEl = stage.querySelector('[data-role="leftN"]');
      var doneEl = stage.querySelector('[data-role="doneN"]');
      var SPR = window.POKE_SPRITES || {}, IDS = window.POKE_SPRITE_IDS || Object.keys(SPR).map(Number);

      var n = 5, P = 7, cells = [], grid = [], sel = null, pairsLeft = 0, pairsTotal = 0, pairsDone = 0, done = false, lock = false, timers = [];

      // preview strip
      (function () {
        var show = [133, 6, 658, 448, 151, 150, 143, 778, 384, 130];
        minisEl.innerHTML = show.map(function (id) { var p = SPR[id]; return p ? '<img src="' + p.uri + '" alt="">' : ''; }).join('');
      })();

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        n = SIZES[diff] || 5; P = n + 2;
        var rng = BP.rngFor('pair', diff, idx);
        var rock = (n % 2 === 1) ? [Math.floor(n / 2) + 1, Math.floor(n / 2) + 1] : null;
        var playable = n * n - (rock ? 1 : 0);
        pairsTotal = playable / 2; pairsLeft = pairsTotal; pairsDone = 0;
        grid = [];
        for (var r = 0; r < P; r++) { grid.push(new Array(P).fill(0)); }
        grid[rock ? rock[0] : 0][rock ? rock[1] : 0] = rock ? -1 : 0;
        var species = BP.shuffle(IDS.slice(), rng).slice(0, pairsTotal);
        var bag = BP.shuffle(species.concat(species), rng);
        cells = [];
        var bi = 0;
        for (r = 1; r <= n; r++) for (var c = 1; c <= n; c++) {
          if (rock && r === rock[0] && c === rock[1]) { cells.push({ r: r, c: c, rock: true }); continue; }
          var id = bag[bi++];
          grid[r][c] = id;
          cells.push({ r: r, c: c, id: id, rock: false });
        }
        sel = null; done = false; lock = false;
        linesSvg.innerHTML = '';
        linesSvg.setAttribute('viewBox', '0 0 1000 1000');
        renderAll();
        updateStats();
      }

      function renderAll() {
        gridEl.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        gridEl.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        // keep svg element, remove cells
        gridEl.querySelectorAll('.pc-cell').forEach(function (el) { el.remove(); });
        var html = '';
        cells.forEach(function (cell, i) {
          if (cell.rock) {
            html += '<div class="pc-cell" data-i="' + i + '"><div class="pc-sq" style="display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#e3e8f3,#c3cde0)">' + ROCK_SVG + '</div></div>';
            return;
          }
          var id = grid[cell.r][cell.c];
          var col = COLORS[cell.id % COLORS.length];
          var p = SPR[id];
          var img = (p && id) ? '<img src="' + p.uri + '" alt="' + (p.name || '') + '" draggable="false">' : '';
          var tok = id ? '<div class="pc-token" style="--ring:' + col + '" data-i="' + i + '">' + img + '</div>' : '';
          html += '<div class="pc-cell" data-i="' + i + '"><div class="pc-sq"></div>' + tok + '</div>';
        });
        gridEl.insertAdjacentHTML('beforeend', html);
        gridEl.querySelectorAll('.pc-token').forEach(function (tk) {
          tk.addEventListener('click', function (ev) { ev.stopPropagation(); onToken(+tk.getAttribute('data-i')); });
        });
        // restore selection highlight
        if (sel) { var st = gridEl.querySelector('.pc-token[data-i="' + sel.i + '"]'); if (st) st.classList.add('sel'); }
      }

      function updateStats() {
        leftEl.textContent = pairsLeft; doneEl.textContent = pairsDone;
      }

      function cellAt(i) { return cells[i]; }

      function isEmpty(r, c) { return grid[r][c] === 0; }
      function direct(a, b) {
        if (a.r === b.r) {
          var c1 = Math.min(a.c, b.c), c2 = Math.max(a.c, b.c);
          for (var c = c1 + 1; c < c2; c++) if (grid[a.r][c] !== 0) return false;
          return true;
        }
        if (a.c === b.c) {
          var r1 = Math.min(a.r, b.r), r2 = Math.max(a.r, b.r);
          for (var r = r1 + 1; r < r2; r++) if (grid[r][a.c] !== 0) return false;
          return true;
        }
        return false;
      }
      function pathBetween(a, b) {
        if ((a.r === b.r || a.c === b.c) && direct(a, b)) return [a, b];
        var corners = [{ r: a.r, c: b.c }, { r: b.r, c: a.c }];
        for (var i = 0; i < 2; i++) {
          var k = corners[i];
          if (isEmpty(k.r, k.c) && direct(a, k) && direct(k, b)) return [a, k, b];
        }
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var di = 0; di < 4; di++) {
          var r = a.r + dirs[di][0], c = a.c + dirs[di][1];
          while (r >= 0 && r <= n + 1 && c >= 0 && c <= n + 1 && grid[r][c] === 0) {
            var p = { r: r, c: c };
            if ((p.r === b.r || p.c === b.c) && direct(p, b)) return [a, p, b];
            var cs = [{ r: p.r, c: b.c }, { r: b.r, c: p.c }];
            for (var j = 0; j < 2; j++) {
              var q = cs[j];
              if (q.r === p.r && q.c === p.c) { if (direct(p, b)) return [a, p, b]; continue; }
              if (isEmpty(q.r, q.c) && direct(p, q) && direct(q, b)) {
                var pts = [a, p]; pts.push(q); pts.push(b); return pts;
              }
            }
            r += dirs[di][0]; c += dirs[di][1];
          }
        }
        return null;
      }

      function anyMove() {
        var posBy = {};
        for (var r = 1; r <= n; r++) for (var c = 1; c <= n; c++) {
          var v = grid[r][c];
          if (v > 0) { (posBy[v] = posBy[v] || []).push({ r: r, c: c }); }
        }
        for (var k in posBy) {
          var arr = posBy[k];
          if (arr.length >= 2 && pathBetween(arr[0], arr[1])) return true;
        }
        return false;
      }

      function shuffleRemaining() {
        var positions = [], ids = [];
        for (var r = 1; r <= n; r++) for (var c = 1; c <= n; c++) {
          if (grid[r][c] > 0) { positions.push({ r: r, c: c }); ids.push(grid[r][c]); }
        }
        for (var att = 0; att < 40; att++) {
          ids = BP.shuffle(ids, Math.random);
          for (var i = 0; i < positions.length; i++) grid[positions[i].r][positions[i].c] = ids[i];
          if (anyMove()) break;
        }
        sel = null;
        renderAll();
        api.toast('이을 수 있는 짝이 없어서 섞었어요! 🎲', 1800);
      }

      function drawPath(pts, colorIdx) {
        var col = COLORS[colorIdx % COLORS.length];
        var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + ((p.c + 0.5) / P * 1000).toFixed(1) + ' ' + ((p.r + 0.5) / P * 1000).toFixed(1); }).join(' ');
        var w = 1000 / P * 0.26;
        var g = '<g><path d="' + d + '" fill="none" stroke="' + col + '" stroke-opacity=".35" stroke-width="' + (w * 2.1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="' + (w * 0.28) + '" stroke-linecap="round" stroke-linejoin="round"/></g>';
        linesSvg.insertAdjacentHTML('beforeend', g);
        var last = linesSvg.lastElementChild;
        timers.push(setTimeout(function () { if (last && last.parentNode) last.parentNode.removeChild(last); }, 520));
      }

      function onToken(i) {
        if (lock || done) return;
        var cell = cellAt(i);
        if (!cell || cell.rock) return;
        if (!grid[cell.r][cell.c]) return;
        if (sel && sel.i === i) { sel = null; renderAll(); return; }
        if (!sel) { sel = { i: i, r: cell.r, c: cell.c, id: grid[cell.r][cell.c] }; renderAll(); return; }
        var a = { r: sel.r, c: sel.c }, b = { r: cell.r, c: cell.c };
        if (grid[a.r][a.c] !== grid[b.r][b.c]) { sel = { i: i, r: cell.r, c: cell.c, id: grid[cell.r][cell.c] }; renderAll(); return; }
        var pts = pathBetween(a, b);
        if (!pts) {
          var els = gridEl.querySelectorAll('.pc-token[data-i="' + sel.i + '"], .pc-token[data-i="' + i + '"]');
          els.forEach(function (el) { el.classList.add('nope'); });
          timers.push(setTimeout(function () { els.forEach(function (el) { el.classList.remove('nope'); }); }, 340));
          api.toast('길이 막혔어요! 다른 길로 이어 보세요', 1400);
          return;
        }
        lock = true;
        var colorIdx = sel.id;
        var ai = sel.i, bi = i;
        grid[a.r][a.c] = 0; grid[b.r][b.c] = 0;
        drawPath(pts, colorIdx);
        sel = null;
        var tokA = gridEl.querySelector('.pc-token[data-i="' + ai + '"]');
        var tokB = gridEl.querySelector('.pc-token[data-i="' + bi + '"]');
        if (tokA) tokA.classList.add('gone');
        if (tokB) tokB.classList.add('gone');
        pairsLeft--; pairsDone++;
        updateStats();
        timers.push(setTimeout(function () {
          var cA = gridEl.querySelector('.pc-cell[data-i="' + ai + '"]'), cB = gridEl.querySelector('.pc-cell[data-i="' + bi + '"]');
          if (cA) { cA.classList.add('removed'); var t1 = cA.querySelector('.pc-token'); if (t1) t1.remove(); }
          if (cB) { cB.classList.add('removed'); var t2 = cB.querySelector('.pc-token'); if (t2) t2.remove(); }
          lock = false;
          if (pairsLeft <= 0) {
            done = true;
            timers.push(setTimeout(function () { api.complete(); }, 380));
          } else if (!anyMove()) {
            shuffleRemaining();
          }
        }, 300));
      }

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
