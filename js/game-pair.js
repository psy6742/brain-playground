/* ⑥ 짝 잇기 — ⚡ 포켓몬 친구들 (정석 Flow Free / Numberlink)
   보드에는 같은 포켓몬 짝(끝점)들만 놓여 있고 나머지 칸은 빈 땅.
   손가락으로 빈 칸을 지나 선(길)을 그어 같은 포켓몬끼리 연결하고,
   모든 짝을 연결 + 안 지나간 빈 칸 없이 판 전체를 100% 채우면 클리어!
   실제 포켓몬 100종 랜덤 출제 · 4×4 / 5×5 / 6×6 각 100판 (js/pair-levels.js: 전 판 전체 채우기 해 검증)
   v1.2: 판 크기 하향(쉬움 4×4·보통 5×5·어려움 6×6) + 오른쪽 패널에
   '이번 판 친구들 · N쌍 연결 / M쌍 남음'과 이번 판 포켓몬 미니 원형 목록(연결 완료/미연결) 표시 */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 4, normal: 5, hard: 6 };
  var COLORS = ['#f5b800', '#3fbf5a', '#3d8bfd', '#ff7b3d', '#f263b0', '#8e5cf0', '#12a6a6', '#e0488a', '#4b5fc9', '#2fa85a', '#e53935', '#7c3aed'];
  var STROKES = ['#c58f00', '#26903e', '#2668cc', '#cc5618', '#cc3a8a', '#6a3bd0', '#0a7f7f', '#b02f6a', '#36489f', '#1c7a40', '#b32422', '#5a25bf'];
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  BP.register('pair', {
    emoji: '⚡', title: '짝 잇기', theme: '포켓몬 친구들', bodyClass: 'pair-page', kind: 'puzzle', timeLimit: 150,
    diffShort: { easy: '4×4', normal: '5×5', hard: '6×6' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="pr-wrap">' +
        '  <div class="pair-board"><div class="pair-grid" data-role="grid"><svg class="pair-lines" data-role="lines" viewBox="0 0 1000 1000" preserveAspectRatio="none"></svg></div></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">⚡ 같은 포켓몬끼리 선을 이어요!</div><p class="p-text">같은 포켓몬에서 손가락으로 <b>빈 칸을 지나 선</b>을 그어 이어요. <b>모든 짝을 잇고 빈 칸 없이 판 전체를 가득 채우면</b> 클리어!</p></div>' +
        '  <div class="p-card" data-role="friendsCard"><div class="p-label" data-role="friendsLabel">이번 판 친구들 · 0쌍 연결 / 0쌍 남음</div>' +
        '    <div class="pair-mons" data-role="monList"></div>' +
        '    <div class="tiny-note" data-role="fillNote" style="text-align:center"></div></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var linesSvg = stage.querySelector('[data-role="lines"]');
      var friendsLabel = stage.querySelector('[data-role="friendsLabel"]');
      var monListEl = stage.querySelector('[data-role="monList"]');
      var fillNoteEl = stage.querySelector('[data-role="fillNote"]');
      var SPR = window.POKE_SPRITES || {}, IDS = window.POKE_SPRITE_IDS || Object.keys(SPR).map(Number);
      var LEVELS = window.PAIR_LEVELS || { easy: [], normal: [], hard: [] };

      var n = 5, K = 0, endId = [], owner = [], paths = [], pokeOf = [], drag = null, done = false, timers = [];

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        var list = LEVELS[diff] || LEVELS.easy || [];
        var lv = list[idx % Math.max(1, list.length)];
        if (!lv) lv = { n: 4, k: 2, e: '0...1...........', s: [] };
        n = lv.n; K = lv.k;
        endId = []; owner = []; paths = [];
        for (var i = 0; i < n * n; i++) {
          endId.push(lv.e.charAt(i) === '.' ? -1 : +lv.e.charAt(i));
          owner.push(-1);
        }
        for (var p = 0; p < K; p++) paths.push(null);
        var rng = BP.rngFor('pair', diff, idx);
        var picks = BP.shuffle(IDS.slice(), rng).slice(0, K);
        pokeOf = picks;

        done = false; drag = null;
        gridEl.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        gridEl.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        linesSvg.innerHTML = '';
        var html = '';
        for (var j = 0; j < n * n; j++) {
          var pid = endId[j];
          if (pid >= 0) {
            var sp = SPR[pokeOf[pid]] || {};
            var col = COLORS[pid % COLORS.length];
            html += '<div class="pc-cell" data-i="' + j + '"><div class="pc-sq"></div>' +
              '<div class="pc-token end" data-i="' + j + '" data-pid="' + pid + '" style="--ring:' + col + '">' +
              (sp.uri ? '<img src="' + sp.uri + '" alt="' + BP.esc(sp.name || '') + '" draggable="false">' : '') +
              '</div></div>';
          } else {
            html += '<div class="pc-cell" data-i="' + j + '"><div class="pc-sq"></div></div>';
          }
        }
        gridEl.querySelectorAll('.pc-cell').forEach(function (el) { el.remove(); });
        gridEl.insertAdjacentHTML('beforeend', html);
        // 이번 판 포켓몬 목록 (미니 원형 이미지 + 이름 + 연결 상태)
        var fr = '';
        for (var pid = 0; pid < K; pid++) {
          var spp = SPR[pokeOf[pid]] || {};
          fr += '<div class="mon-row todo" data-pid="' + pid + '">' +
            '<span class="mon-ava" style="--ring:' + COLORS[pid % COLORS.length] + '">' +
            (spp.uri ? '<img src="' + spp.uri + '" alt="' + BP.esc(spp.name || '') + '" draggable="false">' : '') +
            '</span><b>' + BP.esc(spp.name || ('포켓몬 ' + (pid + 1))) + '</b><span class="mon-state">이어 주세요!</span></div>';
        }
        monListEl.innerHTML = fr;
        updateStats();
        renderPaths();
      }

      function cellFromPoint(cx, cy) {
        var rect = gridEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return -1;
        var c = Math.floor((cx - rect.left) / rect.width * n);
        var r = Math.floor((cy - rect.top) / rect.height * n);
        if (r < 0 || r >= n || c < 0 || c >= n) return -1;
        return r * n + c;
      }

      function otherEnd(pid) {
        var found = -1;
        for (var i = 0; i < n * n; i++) if (endId[i] === pid) { if (found < 0) found = i; else if (endId[found] === pid && found !== i) return i; }
        return found;
      }
      function isOtherEnd(pid, cell) { return endId[cell] === pid && paths[pid] && paths[pid].length > 0 && cell !== paths[pid][0]; }

      function clearPath(pid) {
        var p = paths[pid];
        if (!p) return;
        for (var i = 0; i < p.length; i++) if (owner[p[i]] === pid) owner[p[i]] = -1;
        paths[pid] = null;
      }

      function cutPathAt(pid, pos) {
        // pos부터 끝까지 잘라낸다 (그 칸부터는 비워짐)
        var p = paths[pid];
        if (!p) return;
        for (var i = pos; i < p.length; i++) if (owner[p[i]] === pid) owner[p[i]] = -1;
        if (pos <= 0) paths[pid] = null;
        else paths[pid] = p.slice(0, pos);
      }

      function startDrag(cell) {
        var pid = endId[cell];
        if (pid < 0 || done) return;
        // 같은 짝의 기존 선은 지우고 새로 긋기 시작
        clearPath(pid);
        paths[pid] = [cell];
        owner[cell] = pid;
        drag = { pid: pid, pointerId: null };
        renderPaths(); updateStats();
      }

      function extendTo(pid, cell) {
        var p = paths[pid];
        var cur = p[p.length - 1];
        var cr = Math.floor(cur / n), cc = cur % n;
        var nr = Math.floor(cell / n), nc = cell % n;
        if (Math.abs(cr - nr) + Math.abs(cc - nc) !== 1) return false;
        if (cell === cur) return false;
        // 이미 내 길에 있는 칸이면 그 칸까지 되돌아가기(잘라내기)
        var ownIdx = p.indexOf(cell);
        if (ownIdx >= 0) { cutPathAt(pid, ownIdx + 1); return true; }
        // 다른 짝의 끝점이면 막힘
        if (endId[cell] >= 0) {
          if (endId[cell] !== pid) return false;
          // 같은 짝의 반대쪽 끝점에 도착 → 연결 완료
          p.push(cell); owner[cell] = pid; return true;
        }
        // 다른 짝의 선이 지나가는 칸이면 그 선을 그 칸부터 잘라내고 내가 이어 간다
        if (owner[cell] >= 0 && owner[cell] !== pid) {
          var op = owner[cell];
          var oq = paths[op] || [];
          var opos = oq.indexOf(cell);
          if (opos <= 0) return false;
          cutPathAt(op, opos);
        }
        // 내 현재 끝이 이미 반대쪽 끝점이면 더 못 나감
        if (isOtherEnd(pid, cur)) return false;
        p.push(cell); owner[cell] = pid;
        return true;
      }

      function traceTo(pid, target) {
        if (target < 0 || !paths[pid] || !paths[pid].length) return;
        var guard = 0;
        while (guard++ < n * n + 2) {
          var p = paths[pid];
          var cur = p[p.length - 1];
          if (cur === target) break;
          if (isOtherEnd(pid, cur)) break;
          var cr = Math.floor(cur / n), cc = cur % n;
          var tr = Math.floor(target / n), tc = target % n;
          var dr = tr - cr, dc = tc - cc;
          if (dr === 0 && dc === 0) break;
          var moves = [];
          if (Math.abs(dc) >= Math.abs(dr)) {
            if (dc !== 0) moves.push([0, dc > 0 ? 1 : -1]);
            if (dr !== 0) moves.push([dr > 0 ? 1 : -1, 0]);
          } else {
            if (dr !== 0) moves.push([dr > 0 ? 1 : -1, 0]);
            if (dc !== 0) moves.push([0, dc > 0 ? 1 : -1]);
          }
          // 목표가 바로 이웃하면 그 칸으로 바로
          if (Math.abs(dr) + Math.abs(dc) === 1) moves = [[dr, dc]];
          var did = false;
          for (var m = 0; m < moves.length; m++) {
            var nr = cr + moves[m][0], nc = cc + moves[m][1];
            if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
            var ni = nr * n + nc;
            if (extendTo(pid, ni)) { did = true; break; }
          }
          if (!did) break;
          if (guard > 1 && Math.abs(Math.floor(paths[pid][paths[pid].length - 1] / n) - tr) + Math.abs(paths[pid][paths[pid].length - 1] % n - tc) > 6) break;
        }
        renderPaths(); updateStats(); checkWin();
      }

      function renderPaths() {
        var cell = 1000 / n;
        var html = '';
        for (var pid = 0; pid < K; pid++) {
          var p = paths[pid];
          if (!p || p.length < 2) continue;
          var col = COLORS[pid % COLORS.length], dk = STROKES[pid % STROKES.length];
          var d = p.map(function (idx, i) {
            var r = Math.floor(idx / n), c = idx % n;
            return (i ? 'L' : 'M') + ((c + 0.5) * cell).toFixed(1) + ' ' + ((r + 0.5) * cell).toFixed(1);
          }).join(' ');
          html += '<g class="pp" data-pid="' + pid + '">' +
            '<path d="' + d + '" fill="none" stroke="' + dk + '" stroke-width="' + (cell * 0.48).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (cell * 0.375).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="' + d + '" fill="none" stroke="#ffffff" stroke-opacity=".38" stroke-width="' + (cell * 0.075).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
            '</g>';
        }
        linesSvg.innerHTML = html;
        // 칸 채움 표시(빈 칸이 얼마나 남았는지 한눈에)
        var cells = gridEl.querySelectorAll('.pc-cell');
        for (var i = 0; i < cells.length; i++) {
          var own = owner[i];
          cells[i].classList.toggle('covered', own >= 0);
          if (own >= 0) cells[i].style.setProperty('--pc', COLORS[own % COLORS.length]);
          else cells[i].style.removeProperty('--pc');
        }
        // 현재 긋는 중인 끝점 강조
        gridEl.querySelectorAll('.pc-token.end').forEach(function (tk) {
          var c = +tk.getAttribute('data-i');
          var pid2 = endId[c];
          var pth = paths[pid2];
          tk.classList.toggle('sel', !!(drag && drag.pid === pid2 && pth && pth.length > 0 && pth[pth.length - 1] === c));
        });
        updateFriends();
      }

      function isConnected(pid) {
        var p = paths[pid];
        if (!p || p.length < 2) return false;
        var last = p[p.length - 1];
        return endId[last] === pid && last !== p[0];
      }
      function updateFriends() {
        var conn = 0;
        for (var pid = 0; pid < K; pid++) {
          var ok = isConnected(pid);
          if (ok) conn++;
          var row = monListEl.querySelector('.mon-row[data-pid="' + pid + '"]');
          if (row) {
            row.classList.toggle('ok', ok);
            row.classList.toggle('todo', !ok);
            row.classList.toggle('now', !!(drag && drag.pid === pid && !ok));
            var st = row.querySelector('.mon-state');
            if (st) st.textContent = ok ? '연결 완료 ✓' : '이어 주세요!';
          }
        }
        if (friendsLabel) friendsLabel.textContent = '이번 판 친구들 · ' + conn + '쌍 연결 / ' + (K - conn) + '쌍 남음';
      }

      function updateStats() {
        var conn = 0, filled = 0;
        for (var pid = 0; pid < K; pid++) if (isConnected(pid)) conn++;
        for (var i = 0; i < n * n; i++) if (owner[i] >= 0) filled++;
        if (friendsLabel) friendsLabel.textContent = '이번 판 친구들 · ' + conn + '쌍 연결 / ' + (K - conn) + '쌍 남음';
        if (fillNoteEl) fillNoteEl.textContent = '채운 칸 ' + filled + ' / ' + (n * n);
      }

      function checkWin() {
        if (done) return;
        for (var i = 0; i < n * n; i++) if (owner[i] < 0) return;
        for (var pid = 0; pid < K; pid++) {
          var p = paths[pid];
          if (!p || p.length < 2 || endId[p[0]] !== pid || endId[p[p.length - 1]] !== pid) return;
        }
        done = true;
        drag = null;
        renderPaths();
        api.toast('판 전체를 가득 채웠어요! ⚡🎉', 1500);
        timers.push(setTimeout(function () { api.complete(); }, 450));
      }

      function onDown(ev) {
        if (done) return;
        var cell = cellFromPoint(ev.clientX, ev.clientY);
        if (cell < 0) return;
        if (endId[cell] < 0) return;
        ev.preventDefault();
        startDrag(cell);
        drag.pointerId = ev.pointerId;
        try { gridEl.setPointerCapture(ev.pointerId); } catch (e) { }
      }
      function onMove(ev) {
        if (!drag || done) return;
        ev.preventDefault();
        var cell = cellFromPoint(ev.clientX, ev.clientY);
        if (cell < 0) return;
        traceTo(drag.pid, cell);
      }
      function onUp(ev) {
        if (!drag) return;
        var pid = drag.pid;
        drag = null;
        var p = paths[pid];
        // 끝점만 톡 누른 경우(움직이지 않음)는 선을 남기지 않음
        if (p && p.length === 1) clearPath(pid);
        renderPaths(); updateStats(); checkWin();
      }
      gridEl.addEventListener('pointerdown', onDown);
      gridEl.addEventListener('pointermove', onMove);
      gridEl.addEventListener('pointerup', onUp);
      gridEl.addEventListener('pointercancel', onUp);

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
