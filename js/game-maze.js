/* ① 미로찾기 — 🚀 우주 탐험 (11×11 / 15×15 / 21×21 · 각 100판 시드 생성)
   v1.1: 화면 격자 순서와 미로 데이터를 100% 일치시키고, 벽을 절대 통과하지 못하는
   한 칸씩 이동(터치·드래그·방향키 공통 move())으로 수정
   v1.2: 판 크기는 그대로 두고 생성 알고리즘을 개선 —
   (1) 시작→도착까지 최대한 많은 칸을 돌아가는 긴 뼈대 경로를 Warnsdorff 규칙으로 찾고,
   (2) 뼈대에 가지를 여러 번 뻗어 갈래길·막다른 길을 늘리고,
   (3) 통로 사이 벽 일부를 뚫어 고리(우회로)를 추가(최단 경로가 너무 짧아지지 않게) */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 11, normal: 15, hard: 21 };
  var ROCKET = '<svg viewBox="0 0 64 64"><g transform="translate(32 34) rotate(45)"><path d="M0 -26 C10 -16 12 2 9 14 L-9 14 C-12 2 -10 -16 0 -26Z" fill="#f4f7ff" stroke="#b9c8ee" stroke-width="1.5"/><path d="M0 -26 C5 -21 8 -12 9.4 -4 L-9.4 -4 C-8 -12 -5 -21 0 -26Z" fill="#ff5c6c"/><circle cx="0" cy="2" r="5" fill="#5ac8ff" stroke="#2b6cb0" stroke-width="2"/><path d="M-9 6 L-18 19 L-9 15Z M9 6 L18 19 L9 15Z" fill="#ff5c6c"/><path d="M-5 15 Q0 33 5 15 Q0 22 -5 15Z" fill="#ffb347"/></g></svg>';

  // v1.2 미로 생성: 판 크기 n(홀수)은 그대로, 알고리즘만 개선
  //  1) 긴 뼈대 경로: 시작(1,1) → 도착(n-2,n-2)까지 최대한 많은 칸을 돌아가는 긴 외길을
  //     Warnsdorff 규칙(막다른 곳 우선)으로 찾는다 → 직선·지름길이 줄고 우회로가 길어진다.
  //  2) 나머지 칸 채우기: 뼈대의 모든 칸에서 가지를 뻗어(성장 트리) 갈래길·막다른 길을 늘린다.
  //  3) 고리 뚫기: 통로(분기점 포함) 사이의 벽을 일부 뚫어 우회로(고리)를 만든다.
  //     단, 정답 최단 경로가 너무 짧아지지 않는 벽만 뚫는다.
  var LOOP_RATIO = 1.0;       // 고리 후보 벽을 모두 검사해 뚫을 수 있는 만큼 뚫는다
  var BACKBONE_RATIO = 0.62;  // 뼈대가 차지할 목표 칸 비율
  var MIN_PATH_RATIO = 0.90;  // 고리 뚫은 뒤에도 유지할 최단 경로 / 뼈대 경로
  var MAX_BRANCH = 1;         // 가지 하나가 한 번에 뻗는 칸 수(1 → 가지마다 끝이 생겨 막다른 길이 늘어남)

  function cellNeighbors(m) {
    var nb = [];
    for (var r = 0; r < m; r++) for (var c = 0; c < m; c++) {
      var a = [];
      if (r > 0) a.push((r - 1) * m + c);
      if (r < m - 1) a.push((r + 1) * m + c);
      if (c > 0) a.push(r * m + c - 1);
      if (c < m - 1) a.push(r * m + c + 1);
      nb.push(a);
    }
    return nb;
  }

  // 시작(0) → 도착(total-1) 까지 targetLen 칸 이상을 지나는 단순 경로를 찾는다.
  function findLongPath(m, total, targetLen, rng) {
    var nb = cellNeighbors(m), goal = total - 1;
    for (var attempt = 0; attempt < 80; attempt++) {
      var visited = new Uint8Array(total), path = [0], steps = 0, maxSteps = 12000;
      visited[0] = 1;
      function walk(v) {
        if (v === goal) return path.length >= targetLen;
        if (steps++ > maxSteps) return false;
        var cand = [];
        for (var i = 0; i < nb[v].length; i++) {
          var w = nb[v][i];
          if (visited[w]) continue;
          if (w === goal && path.length + 1 < targetLen) continue;
          // Warnsdorff: 다음 칸에서 더 갈 곳이 적은 칸을 먼저 (막다른 곳을 남기지 않음)
          var deg = 0, wn = nb[w];
          for (var k = 0; k < wn.length; k++) if (!visited[wn[k]] && !(wn[k] === goal && path.length + 2 < targetLen)) deg++;
          cand.push([deg + rng() * 0.9, w]);
        }
        cand.sort(function (a, b) { return a[0] - b[0]; });
        for (var j = 0; j < cand.length; j++) {
          var nw = cand[j][1];
          visited[nw] = 1; path.push(nw);
          if (walk(nw)) return true;
          path.pop(); visited[nw] = 0;
          if (steps > maxSteps) return false;
        }
        return false;
      }
      if (walk(0)) return path;
    }
    return null; // 아주 드물게 못 찾으면 뼈대 없이 채우기로 폴백
  }

  function genMaze(n, rng, opts) {
    var loopRatio = opts && opts.loop != null ? opts.loop : LOOP_RATIO;
    var backboneRatio = opts && opts.backbone != null ? opts.backbone : BACKBONE_RATIO;
    var minPathRatio = opts && opts.minPath != null ? opts.minPath : MIN_PATH_RATIO;
    var maxBranch = opts && opts.maxBranch != null ? opts.maxBranch : MAX_BRANCH;
    var m = (n - 1) / 2, total = m * m;
    var g = [], r, c;
    for (r = 0; r < n; r++) { g.push([]); for (c = 0; c < n; c++) g[r].push(1); }
    function gx(ci) { return Math.floor(ci / m) * 2 + 1; }
    function gy(ci) { return (ci % m) * 2 + 1; }
    function openCell(ci) { g[gx(ci)][gy(ci)] = 0; }
    function link(a, b) {
      openCell(a); openCell(b);
      g[(gx(a) + gx(b)) / 2][(gy(a) + gy(b)) / 2] = 0;
    }
    var NB = cellNeighbors(m);
    var CELL_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    var backbone = findLongPath(m, total, Math.ceil(total * backboneRatio), rng);
    var carved = new Uint8Array(total);
    var backboneSet = new Uint8Array(total);
    if (backbone) {
      for (var i = 0; i < backbone.length; i++) {
        carved[backbone[i]] = 1; backboneSet[backbone[i]] = 1; openCell(backbone[i]);
        if (i > 0) { var a = backbone[i - 1], b = backbone[i]; g[(gx(a) + gx(b)) / 2][(gy(a) + gy(b)) / 2] = 0; }
      }
    } else {
      carved[0] = 1; backboneSet[0] = 1; openCell(0); backbone = [0];
    }

    // 2) 가지 뻗기: 뼈대(또는 기존 가지)의 열린 칸에서 짧은 가지를 여러 번 뻗어
    //    갈래길(분기점)과 막다른 길(가지 끝)을 함께 늘린다.
    function unvisitedNbrs(ci) {
      var out = [], arr = NB[ci];
      for (var k = 0; k < arr.length; k++) if (!carved[arr[k]]) out.push(arr[k]);
      return out;
    }
    var guard = 0;
    while (guard++ < total * 4) {
      var frontier = [], bbFront = [];
      for (var v = 0; v < total; v++) {
        if (!carved[v]) continue;
        if (unvisitedNbrs(v).length) { frontier.push(v); if (backboneSet[v]) bbFront.push(v); }
      }
      if (!frontier.length) break;
      var src = (bbFront.length && rng() < 0.72) ? bbFront[Math.floor(rng() * bbFront.length)] : frontier[Math.floor(rng() * frontier.length)];
      var len = 1 + Math.floor(rng() * maxBranch);
      var cur = src;
      for (var s = 0; s < len; s++) {
        var cands = unvisitedNbrs(cur);
        if (!cands.length) break;
        // 다음 칸 주변에 빈 칸이 적은 쪽(막다른 곳)을 살짝 선호해 요철 많은 가지를 만든다
        var best = cands[Math.floor(rng() * cands.length)];
        var nxt = best;
        carved[nxt] = 1; link(cur, nxt); cur = nxt;
      }
    }
    // 혹시 남은 칸이 있으면 이어서 채운다 (안전장치)
    for (var v2 = 0; v2 < total; v2++) {
      if (carved[v2]) continue;
      for (var k2 = 0; k2 < NB[v2].length; k2++) if (carved[NB[v2][k2]]) { carved[v2] = 1; link(NB[v2][k2], v2); break; }
    }

    // 3) 고리(우회로) 뚫기 — 막다른 길이 아닌 두 통로를 잇는 벽만,
    //    정답 최단 경로가 짧아지지 않는 벽만 뚫는다.
    function bfsPathLen() {
      var N = n * n, dist = new Int32Array(N).fill(-1), q = [n + 1], head = 0;
      dist[n + 1] = 1; var goal = (n - 2) * n + (n - 2);
      while (head < q.length) {
        var u = q[head++]; if (u === goal) return dist[u];
        var ur = Math.floor(u / n), uc = u % n;
        for (var k = 0; k < 4; k++) {
          var vr = ur + CELL_DIRS[k][0], vc = uc + CELL_DIRS[k][1];
          if (vr < 0 || vr >= n || vc < 0 || vc >= n) continue;
          var vi = vr * n + vc;
          if (g[vr][vc] === 0 && dist[vi] < 0) { dist[vi] = dist[u] + 1; q.push(vi); }
        }
      }
      return -1;
    }
    var baseLen = bfsPathLen();
    var minLen = Math.ceil(baseLen * minPathRatio);
    function degOf(rr, cc) {
      var k = 0;
      for (var q = 0; q < 4; q++) { var aa = rr + CELL_DIRS[q][0], bb = cc + CELL_DIRS[q][1]; if (aa >= 0 && aa < n && bb >= 0 && bb < n && g[aa][bb] === 0) k++; }
      return k;
    }
    function makes2x2(rr, cc) {
      for (var dr = -1; dr <= 0; dr++) for (var dc = -1; dc <= 0; dc++) {
        var aa = rr + dr, bb = cc + dc;
        if (aa < 0 || bb < 0 || aa + 1 >= n || bb + 1 >= n) continue;
        var open = 0;
        for (var x = 0; x < 2; x++) for (var y = 0; y < 2; y++) { if (g[aa + x][bb + y] === 0 || (aa + x === rr && bb + y === cc)) open++; }
        if (open === 4) return true;
      }
      return false;
    }
    var walls = [];
    for (r = 1; r < n - 1; r++) for (c = 1; c < n - 1; c++) {
      if (g[r][c] !== 1) continue;
      if ((r % 2 === 1) === (c % 2 === 1)) continue; // 기둥(짝수·짝수)은 뚫지 않는다
      if (c % 2 === 0) {
        if (g[r][c - 1] === 0 && g[r][c + 1] === 0 && degOf(r, c - 1) >= 2 && degOf(r, c + 1) >= 2) walls.push([r, c]);
      } else {
        if (g[r - 1][c] === 0 && g[r + 1][c] === 0 && degOf(r - 1, c) >= 2 && degOf(r + 1, c) >= 2) walls.push([r, c]);
      }
    }
    walls = BP.shuffle(walls, rng);
    var target = Math.max(1, Math.round(walls.length * loopRatio)), opened = 0;
    for (var w = 0; w < walls.length && opened < target; w++) {
      var wr = walls[w][0], wc = walls[w][1];
      if (makes2x2(wr, wc)) continue;
      g[wr][wc] = 0;
      if (bfsPathLen() < minLen) { g[wr][wc] = 1; continue; }
      opened++;
    }
    g[1][1] = 0; g[n - 2][n - 2] = 0;
    return g;
  }

  // 검증용: 미로 지표(정답 경로 길이·분기점·막다른 길·고리·직선 비율)
  function mazeStats(g) {
    var n = g.length, r, c;
    var idx = function (rr, cc) { return rr * n + cc; };
    var N = n * n, nb = [];
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) nb.push([]);
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], edges = 0, cells = 0;
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) {
      if (g[r][c] === 1) continue; cells++;
      for (var i = 0; i < 4; i++) {
        var nr = r + dirs[i][0], nc = c + dirs[i][1];
        if (nr < 0 || nr >= n || nc < 0 || nc >= n || g[nr][nc] === 1) continue;
        nb[idx(r, c)].push(idx(nr, nc)); edges++;
      }
    }
    edges = edges / 2;
    var junctions = 0, deadEnds = 0, straight = 0, corridor = 0;
    for (var v = 0; v < N; v++) {
      var d = nb[v].length;
      if (d === 0) continue;
      if (d >= 3) junctions++;
      if (d === 1) deadEnds++;
      if (d === 2) {
        var a = nb[v][0], b = nb[v][1];
        // 두 이웃이 일직선으로 마주 보면 직선 통로
        if (Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 2 || Math.abs((a % n) - (b % n)) === 2) straight++;
        corridor++;
      }
    }
    // 정답 경로(BFS 최단) 및 그 위의 갈래길·직선 구간
    var start = idx(1, 1), goal = idx(n - 2, n - 2), prev = {}, q = [start], head = 0;
    prev[start] = -2;
    while (head < q.length) {
      var u = q[head++]; if (u === goal) break;
      for (var k = 0; k < nb[u].length; k++) { var w = nb[u][k]; if (prev[w] === undefined) { prev[w] = u; q.push(w); } }
    }
    var pathLen = 0, pathJunctions = 0;
    if (prev[goal] !== undefined) {
      var cur = goal;
      while (cur !== start) {
        pathLen++;
        if (nb[cur].length >= 3) pathJunctions++;
        cur = prev[cur];
      }
      pathLen++; // 칸 수
    }
    // 전체 단순 경로 수 대신 고리 수 = E - V + 1 (연결 그래프)
    var loops = edges - cells + 1;
    // 정답 경로에서 막다른 길까지 거리(갈림길에서 안쪽 깊이) 평균
    var maxStraightRun = 0;
    // 경로 칸 수 기준 직선 연속 최대 길이
    var pathCells = [], cur2 = goal;
    while (cur2 !== start) { pathCells.push(cur2); cur2 = prev[cur2]; }
    pathCells.push(start); pathCells.reverse();
    var run = 1;
    for (var p = 1; p < pathCells.length - 1; p++) {
      var a1 = pathCells[p - 1], b1 = pathCells[p + 1];
      if (Math.abs(Math.floor(a1 / n) - Math.floor(b1 / n)) === 2 || Math.abs((a1 % n) - (b1 % n)) === 2) { run++; if (run > maxStraightRun) maxStraightRun = run; }
      else run = 1;
    }
    return { cells: cells, edges: edges, junctions: junctions, deadEnds: deadEnds, loops: loops, straightRatio: corridor ? straight / corridor : 0, pathLen: pathLen, pathJunctions: pathJunctions, manhattan: (n - 3) * 2, pathRatio: pathLen / ((n - 3) * 2), maxStraightRun: maxStraightRun };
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

  // 테스트용 (미로 생성 지표 검증)
  BP._mazeUtil = { gen: genMaze, stats: mazeStats, sizes: SIZES };
})();
