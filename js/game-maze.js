/* ① 미로찾기 — 🚀 우주 탐험 (11×11 / 15×15 / 21×21 · 각 100판 시드 생성)
   v1.1: 화면 격자 순서와 미로 데이터를 100% 일치시키고, 벽을 절대 통과하지 못하는
   한 칸씩 이동(터치·드래그·방향키 공통 move())으로 수정 */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 11, normal: 15, hard: 21 };
  var ROCKET = '<svg viewBox="0 0 64 64"><g transform="translate(32 34) rotate(45)"><path d="M0 -26 C10 -16 12 2 9 14 L-9 14 C-12 2 -10 -16 0 -26Z" fill="#f4f7ff" stroke="#b9c8ee" stroke-width="1.5"/><path d="M0 -26 C5 -21 8 -12 9.4 -4 L-9.4 -4 C-8 -12 -5 -21 0 -26Z" fill="#ff5c6c"/><circle cx="0" cy="2" r="5" fill="#5ac8ff" stroke="#2b6cb0" stroke-width="2"/><path d="M-9 6 L-18 19 L-9 15Z M9 6 L18 19 L9 15Z" fill="#ff5c6c"/><path d="M-5 15 Q0 33 5 15 Q0 22 -5 15Z" fill="#ffb347"/></g></svg>';

  function genMaze(n, rng) {
    var g = [], r, c;
    for (r = 0; r < n; r++) { g.push([]); for (c = 0; c < n; c++) g[r].push(1); }
    var stack = [[1, 1]]; g[1][1] = 0;
    var DIRS = [[0, 2], [0, -2], [2, 0], [-2, 0]];
    while (stack.length) {
      var cur = stack[stack.length - 1], cr = cur[0], cc = cur[1];
      var opts = BP.shuffle(DIRS, rng).filter(function (d) {
        var nr = cr + d[0], nc = cc + d[1];
        return nr > 0 && nr < n - 1 && nc > 0 && nc < n - 1 && g[nr][nc] === 1;
      });
      if (!opts.length) { stack.pop(); continue; }
      var d = opts[0];
      g[cr + d[0] / 2][cc + d[1] / 2] = 0;
      g[cr + d[0]][cc + d[1]] = 0;
      stack.push([cr + d[0], cc + d[1]]);
    }
    g[1][1] = 0; g[n - 2][n - 2] = 0;
    return g;
  }

  BP.register('maze', {
    emoji: '🚀', title: '미로찾기', theme: '우주 탐험', bodyClass: 'maze-page', kind: 'puzzle', timeLimit: 90,
    diffShort: { easy: '11×11', normal: '15×15', hard: '21×21' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="maze-wrap">' +
        '  <div class="maze-frame"><div class="maze-grid" data-role="grid">' +
        '    <svg class="maze-route" data-role="route" preserveAspectRatio="none"></svg>' +
        '    <div class="maze-goal-ic" data-role="goal">🪐</div>' +
        '    <div class="maze-token" data-role="token">' + ROCKET + '</div>' +
        '  </div></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🚀 로켓을 행성까지!</div><p class="p-text">손가락으로 <b>밀거나</b>, 옆 칸을 <b>누르거나</b>, <b>방향키</b>로 로켓을 움직여요. 벽은 지나갈 수 없어요!</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div>' +
        '    <div class="tiny-note" data-role="sizeNote" style="text-align:center"></div></div>' +
        '</aside>';

      var grid = stage.querySelector('[data-role="grid"]');
      var routeSvg = stage.querySelector('[data-role="route"]');
      var token = stage.querySelector('[data-role="token"]');
      var goalEl = stage.querySelector('[data-role="goal"]');
      var n = 11, maze = [], pos = [1, 1], path = [], solved = false, cellEls = [];

      function load(diff, idx) {
        n = SIZES[diff] || 11;
        maze = genMaze(n, BP.rngFor('maze', diff, idx));
        pos = [1, 1]; path = [[1, 1]]; solved = false;
        grid.style.setProperty('--n', n);
        grid.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        grid.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        routeSvg.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
        routeSvg.innerHTML = '';
        cellEls = [];
        // 기존 칸 제거
        grid.querySelectorAll('.mcell').forEach(function (el) { el.remove(); });
        // 모든 칸을 행 우선(왼쪽→오른쪽, 위→아래) 순서 그대로 routeSvg 앞에 넣어
        // CSS 그리드 배치 순서와 maze[r][c] 데이터가 정확히 일치하도록 한다.
        var tmp = document.createElement('div');
        var html = '';
        for (var r = 0; r < n; r++) {
          for (var c = 0; c < n; c++) {
            var cls = maze[r][c] === 1 ? ('mcell wall' + ((r * 3 + c) % 3 === 1 ? ' alt' : (r * 3 + c) % 3 === 2 ? ' alt2' : '')) : 'mcell open';
            if (r === 1 && c === 1) cls += ' start';
            if (r === n - 2 && c === n - 2) cls += ' goal';
            html += '<div class="' + cls + '" data-r="' + r + '" data-c="' + c + '"></div>';
          }
        }
        tmp.innerHTML = html;
        while (tmp.firstChild) grid.insertBefore(tmp.firstChild, routeSvg);
        grid.querySelectorAll('.mcell').forEach(function (el) {
          var rr = +el.getAttribute('data-r'), cc = +el.getAttribute('data-c');
          if (!cellEls[rr]) cellEls[rr] = [];
          cellEls[rr][cc] = el;
        });
        markVisited(); updateToken(); drawRoute();
        stage.querySelector('[data-role="sizeNote"]').textContent = '이번 판 · ' + n + '×' + n + ' 미로';
      }

      function updateToken() {
        token.style.left = ((pos[1] + 0.5) / n * 100) + '%';
        token.style.top = ((pos[0] + 0.5) / n * 100) + '%';
        goalEl.style.left = ((n - 1.5) / n * 100) + '%';
        goalEl.style.top = ((n - 1.5) / n * 100) + '%';
      }
      function drawRoute() {
        var pts = path.map(function (p) { return (p[1] + 0.5) + ',' + (p[0] + 0.5); });
        routeSvg.innerHTML = '<polyline points="' + pts.join(' ') + '" fill="none" stroke="rgba(123,231,255,.75)" stroke-width="0.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0.34 0.26"/>';
      }
      function markVisited() {
        for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (cellEls[i] && cellEls[i][j]) cellEls[i][j].classList.remove('visited');
        path.forEach(function (p) { if (cellEls[p[0]] && cellEls[p[0]][p[1]]) cellEls[p[0]][p[1]].classList.add('visited'); });
      }

      // 모든 이동(터치·드래그·방향키)이 거치는 유일한 통로: 벽이면 절대 통과하지 않는다.
      function move(dr, dc) {
        if (solved) return false;
        if (Math.abs(dr) + Math.abs(dc) !== 1) return false;
        var nr = pos[0] + dr, nc = pos[1] + dc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) return false;
        if (maze[nr][nc] === 1) return false;
        pos = [nr, nc];
        var prevIdx = path.length - 2;
        if (prevIdx >= 0 && path[prevIdx][0] === nr && path[prevIdx][1] === nc) path.pop();
        else path.push([nr, nc]);
        markVisited(); updateToken(); drawRoute();
        if (nr === n - 2 && nc === n - 2) {
          solved = true;
          token.classList.add('pop');
          setTimeout(function () { api.complete(); }, 260);
        }
        return true;
      }

      function cellFromPoint(x, y) {
        var rect = grid.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        var px = x - rect.left, py = y - rect.top;
        if (px < 0 || py < 0 || px >= rect.width || py >= rect.height) return null;
        var c = Math.min(n - 1, Math.floor(px / rect.width * n));
        var r = Math.min(n - 1, Math.floor(py / rect.height * n));
        return { r: r, c: c };
      }

      // pointer: swipe drag + tap adjacent (격자 좌표를 직접 계산해 DOM·시각 좌표와 100% 일치)
      var drag = null;
      grid.addEventListener('pointerdown', function (ev) {
        if (solved) return;
        ev.preventDefault();
        var rect = grid.getBoundingClientRect();
        drag = { ax: ev.clientX, ay: ev.clientY, cell: Math.min(rect.width, rect.height) / n, moved: false };
        try { grid.setPointerCapture(ev.pointerId); } catch (e) { }
      });
      grid.addEventListener('pointermove', function (ev) {
        if (!drag || solved) return;
        ev.preventDefault();
        var th = drag.cell * 0.5;
        var guard = 0;
        while (guard++ < n * 2) {
          var dx = ev.clientX - drag.ax, dy = ev.clientY - drag.ay;
          if (Math.abs(dx) < th && Math.abs(dy) < th) break;
          var dr = 0, dc = 0;
          if (Math.abs(dx) >= Math.abs(dy)) dc = dx > 0 ? 1 : -1;
          else dr = dy > 0 ? 1 : -1;
          if (move(dr, dc)) {
            drag.moved = true;
            drag.ax += dc * drag.cell;
            drag.ay += dr * drag.cell;
          } else {
            // 벽에 막히면 그 방향 진행분을 임계값 바로 아래로 고정 (같은 방향으로 계속 밀어도 벽을 넘지 못함)
            if (dc) drag.ax = ev.clientX - dc * drag.cell * 0.48;
            else drag.ay = ev.clientY - dr * drag.cell * 0.48;
            break;
          }
        }
      });
      function endDrag(ev) {
        if (!drag) return;
        var d = drag; drag = null;
        if (solved || d.moved) return;
        // tap: 손가락 위치의 칸이 현재 칸과 상하좌우로 딱 이웃할 때만 한 칸 이동
        var hit = cellFromPoint(ev.clientX, ev.clientY);
        if (!hit) return;
        var dr = hit.r - pos[0], dc = hit.c - pos[1];
        if (Math.abs(dr) + Math.abs(dc) === 1) move(dr, dc);
      }
      grid.addEventListener('pointerup', endDrag);
      grid.addEventListener('pointercancel', function () { drag = null; });

      function onKey(ev) {
        var map = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
        var m = map[ev.key];
        if (!m) return;
        ev.preventDefault();
        move(m[0], m[1]);
      }
      window.addEventListener('keydown', onKey);

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { window.removeEventListener('keydown', onKey); };
    }
  });
})();
