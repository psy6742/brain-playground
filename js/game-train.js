/* ⑤ 길 이어주기 — 🚂 기차 선로 (5×5 / 7×7 / 9×9 · 각 100판, 출발역→터널 연결 판정) */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 4, normal: 5, hard: 6 };
  var N = 1, E = 2, S = 4, W = 8;
  var DIR = { 1: [-1, 0], 2: [0, 1], 4: [1, 0], 8: [0, -1] };
  var OPP = { 1: 4, 4: 1, 2: 8, 8: 2 };

  function openMask(t) {
    if (t.kind !== 'rail') return t.mask;
    if (t.shape === 's') return (t.rot % 2 === 0) ? (N | S) : (E | W);
    return [N | E, E | S, S | W, W | N][t.rot % 4];
  }

  function maskToShape(m) {
    if (m === (N | S)) return { shape: 's', rot: 0 };
    if (m === (E | W)) return { shape: 's', rot: 1 };
    var idx = [N | E, E | S, S | W, W | N].indexOf(m);
    return { shape: 'c', rot: idx >= 0 ? idx : 0 };
  }

  function makePath(n, rng) {
    function attempt(requireLong) {
      var visited = new Uint8Array(n * n);
      var path = [[0, 0]]; visited[0] = 1;
      var minLen = requireLong ? Math.max(n + 2, Math.floor(n * n * 0.42)) : 2 * n - 1;
      var steps = 0;
      function dfs(r, c) {
        steps++;
        if (steps > 12000) return false;
        if (r === n - 1 && c === n - 1) return path.length >= minLen;
        var dirs = BP.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]], rng);
        for (var i = 0; i < dirs.length; i++) {
          var nr = r + dirs[i][0], nc = c + dirs[i][1];
          if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
          if (visited[nr * n + nc]) continue;
          // avoid touching earlier path cells (keeps a clean single route)
          var touch = false;
          var nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          for (var k = 0; k < 4; k++) {
            var ar = nr + nb[k][0], ac = nc + nb[k][1];
            if (ar < 0 || ar >= n || ac < 0 || ac >= n) continue;
            if (visited[ar * n + ac] && !(ar === r && ac === c)) { touch = true; break; }
          }
          if (touch) continue;
          visited[nr * n + nc] = 1; path.push([nr, nc]);
          if (dfs(nr, nc)) return true;
          visited[nr * n + nc] = 0; path.pop();
        }
        return false;
      }
      if (dfs(0, 0)) return path;
      return null;
    }
    for (var a = 0; a < 12; a++) { var p = attempt(true); if (p) return p; }
    // fallback: monotonic zigzag path (always valid)
    var path2 = [[0, 0]], r = 0, c = 0;
    while (r < n - 1 || c < n - 1) {
      var opts = [];
      if (c < n - 1) opts.push([0, 1]);
      if (r < n - 1) opts.push([1, 0]);
      var d = BP.pick(opts, rng);
      r += d[0]; c += d[1]; path2.push([r, c]);
    }
    return path2;
  }

  function genBoard(n, rng) {
    var path = makePath(n, rng);
    var tiles = [];
    for (var r = 0; r < n; r++) { tiles.push([]); for (var c = 0; c < n; c++) tiles[r].push(null); }
    function dirBetween(a, b) {
      var dr = b[0] - a[0], dc = b[1] - a[1];
      if (dr === -1) return N; if (dr === 1) return S; if (dc === 1) return E; return W;
    }
    for (var i = 0; i < path.length; i++) {
      var p = path[i], r2 = p[0], c2 = p[1];
      if (i === 0) {
        var md = dirBetween(path[0], path[1]);
        tiles[r2][c2] = { kind: 'station', mask: md };
      } else if (i === path.length - 1) {
        tiles[r2][c2] = { kind: 'tunnel', mask: dirBetween(path[i], path[i - 1]) };
      } else {
        var m = dirBetween(p, path[i - 1]) | dirBetween(p, path[i + 1]);
        var sh = maskToShape(m);
        tiles[r2][c2] = { kind: 'rail', shape: sh.shape, rot: Math.floor(rng() * 4), onPath: true };
      }
    }
    for (r = 0; r < n; r++) for (var c3 = 0; c3 < n; c3++) {
      if (!tiles[r][c3]) tiles[r][c3] = { kind: 'rail', shape: rng() < 0.5 ? 's' : 'c', rot: Math.floor(rng() * 4), onPath: false };
    }
    // make sure it's not solved at start: rotate a random path tile until disconnected
    var pathTiles = path.slice(1, -1).map(function (q) { return tiles[q[0]][q[1]]; });
    var guard = 0;
    while (connected(tiles, n).ok && guard < 60 && pathTiles.length) {
      var t = BP.pick(pathTiles, rng); t.rot = (t.rot + 1) % 4; guard++;
    }
    return { tiles: tiles, path: path };
  }

  function connected(tiles, n) {
    var seen = new Uint8Array(n * n);
    var stack = [[0, 0]]; seen[0] = 1;
    while (stack.length) {
      var cur = stack.pop(), r = cur[0], c = cur[1];
      if (r === n - 1 && c === n - 1) return { ok: true, seen: seen };
      var m = openMask(tiles[r][c]);
      for (var bit in DIR) {
        if (!(m & +bit)) continue;
        var nr = r + DIR[bit][0], nc = c + DIR[bit][1];
        if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
        if (seen[nr * n + nc]) continue;
        if (!(openMask(tiles[nr][nc]) & OPP[+bit])) continue;
        seen[nr * n + nc] = 1; stack.push([nr, nc]);
      }
    }
    return { ok: false, seen: seen };
  }

  /* ---------- svg pieces ---------- */
  function railSvg(shape) {
    if (shape === 's') {
      return '<svg viewBox="0 0 100 100"><rect x="34" y="0" width="32" height="100" fill="#ecd3a8"/><g stroke="#b98a56" stroke-width="6"><line x1="34" y1="18" x2="66" y2="18"/><line x1="34" y1="40" x2="66" y2="40"/><line x1="34" y1="62" x2="66" y2="62"/><line x1="34" y1="84" x2="66" y2="84"/></g><g stroke="#6f7f95" stroke-width="7"><line x1="42" y1="0" x2="42" y2="100"/><line x1="58" y1="0" x2="58" y2="100"/></g><g stroke="#dbe4f0" stroke-width="2"><line x1="42" y1="0" x2="42" y2="100"/><line x1="58" y1="0" x2="58" y2="100"/></g></svg>';
    }
    return '<svg viewBox="0 0 100 100"><path d="M50 0 Q50 50 100 50" fill="none" stroke="#ecd3a8" stroke-width="32"/><path d="M50 0 Q50 50 100 50" fill="none" stroke="#6f7f95" stroke-width="20"/><path d="M50 0 Q50 50 100 50" fill="none" stroke="#b98a56" stroke-width="6" stroke-dasharray="4 10"/><path d="M50 0 Q50 50 100 50" fill="none" stroke="#dbe4f0" stroke-width="2.6"/></svg>';
  }
  function stationSvg() {
    // 기본 방향: 출발역 집에서 선로가 오른쪽(→)으로 나간다. (rotate 90 = 아래(↓))
    return '<svg viewBox="0 0 100 100">' +
      '<rect x="52" y="42" width="48" height="16" fill="#ecd3a8"/>' +
      '<g stroke="#6f7f95" stroke-width="5"><line x1="54" y1="46" x2="100" y2="46"/><line x1="54" y1="54" x2="100" y2="54"/></g>' +
      '<g stroke="#b98a56" stroke-width="4"><line x1="64" y1="39" x2="64" y2="61"/><line x1="78" y1="39" x2="78" y2="61"/><line x1="92" y1="39" x2="92" y2="61"/></g>' +
      '<rect x="6" y="24" width="48" height="52" rx="8" fill="#ffd166" stroke="#c98a1a" stroke-width="3"/>' +
      '<path d="M2 28 L30 6 L58 28Z" fill="#ff8a5c" stroke="#c25a2a" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="14" y="36" width="12" height="12" rx="3" fill="#7be7ff" stroke="#3a8fb0" stroke-width="1.5"/>' +
      '<rect x="32" y="52" width="14" height="24" rx="3" fill="#8a5a2b"/>' +
      '<circle cx="43" cy="64" r="1.8" fill="#ffe066"/>' +
      '<path d="M62 26 h16 m-6 -6 l6 6 -6 6" stroke="#e2574c" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
  }
  function tunnelSvg() {
    // 기본 방향: 터널 입구가 왼쪽(←)을 향한다. 주의: rotate(90deg)=위(↑)쪽으로 회전
    return '<svg viewBox="0 0 100 100">' +
      '<g stroke="#6f7f95" stroke-width="6"><line x1="0" y1="45" x2="52" y2="45"/><line x1="0" y1="55" x2="52" y2="55"/></g>' +
      '<g stroke="#b98a56" stroke-width="4"><line x1="10" y1="38" x2="10" y2="62"/><line x1="24" y1="38" x2="24" y2="62"/><line x1="38" y1="38" x2="38" y2="62"/></g>' +
      '<path d="M46 86 V46 C46 14 96 14 96 46 V86Z" fill="#b98a6a" stroke="#8a5a2b" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M46 86 V50 C46 32 68 32 68 50 V86Z" fill="#2a3550"/>' +
      '<circle cx="76" cy="42" r="4.4" fill="#ffd84d"/><circle cx="86" cy="54" r="3.2" fill="#ffd84d" opacity=".7"/>' +
      '</svg>';
  }

  BP.register('train', {
    emoji: '🚂', title: '길 이어주기', theme: '기차 선로', bodyClass: 'train-page', kind: 'puzzle', timeLimit: 100,
    diffShort: { easy: '4×4', normal: '5×5', hard: '6×6' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="tr-wrap"><div class="tr-board"><div class="tr-grid" data-role="grid"></div></div></section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🚂 기차역에서 터널까지!</div><p class="p-text">선로 칸을 <b>눌러서 돌리세요</b>. 기차역에서 출발해 <b>터널</b>까지 길이 이어지면 클리어! 이어진 길은 <b>노란색</b>으로 빛나요.</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="p-label">이번 판</div><div class="tiny-note" data-role="note" style="margin-top:0"></div></div>' +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 준비</button></div></div>' +
        '</aside>';

      var grid = stage.querySelector('[data-role="grid"]');
      var noteEl = stage.querySelector('[data-role="note"]');
      var n = 4, tiles = [], cellEls = [], done = false, timers = [];

      function dirRotStation(m) { return m === E ? 0 : m === S ? 1 : m === W ? 2 : 3; }
      function dirRotTunnel(m) { return m === W ? 0 : m === N ? 1 : m === E ? 2 : 3; }

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        n = SIZES[diff] || 4;
        var b = genBoard(n, BP.rngFor('train', diff, idx));
        tiles = b.tiles; done = false;
        grid.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        grid.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        grid.style.gap = n <= 4 ? '10px' : (n === 5 ? '8px' : '6px');
        var html = '';
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
          var t = tiles[r][c];
          var inner, rotDeg = 0, extra = '';
          if (t.kind === 'station') { inner = stationSvg(); rotDeg = dirRotStation(t.mask) * 90; extra = ' station fixed'; }
          else if (t.kind === 'tunnel') { inner = tunnelSvg(); rotDeg = dirRotTunnel(t.mask) * 90; extra = ' tunnel fixed'; }
          else { inner = railSvg(t.shape); rotDeg = t.rot * 90; }
          html += '<button type="button" class="tile' + extra + '" data-r="' + r + '" data-c="' + c + '"><span class="tile-in" style="transform:rotate(' + rotDeg + 'deg)">' + inner + '</span></button>';
        }
        grid.innerHTML = html;
        cellEls = [];
        grid.querySelectorAll('.tile').forEach(function (el) {
          var r = +el.getAttribute('data-r'), c = +el.getAttribute('data-c');
          cellEls.push(el);
          el.addEventListener('click', function () { onTile(r, c); });
        });
        noteEl.textContent = n + '×' + n + ' 선로 · 칸을 눌러 돌려요';
        evaluate(false);
      }

      function onTile(r, c) {
        if (done) return;
        var t = tiles[r][c];
        if (t.kind !== 'rail') { api.toast('기차역과 터널은 돌릴 수 없어요'); return; }
        t.rot = (t.rot + 1) % 4;
        var el = grid.querySelector('.tile[data-r="' + r + '"][data-c="' + c + '"] .tile-in');
        if (el) el.style.transform = 'rotate(' + (t.rot * 90) + 'deg)';
        evaluate(true);
      }

      function evaluate(notify) {
        var res = connected(tiles, n);
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
          var el = grid.querySelector('.tile[data-r="' + r + '"][data-c="' + c + '"]');
          if (!el) continue;
          var t = tiles[r][c];
          var conn = res.seen[r * n + c] && t.kind === 'rail';
          el.classList.toggle('conn', !!conn);
        }
        if (res.ok && !done) {
          done = true;
          api.toast('길이 이어졌어요! 🚂💨');
          timers.push(setTimeout(function () { api.complete(); }, 750));
        }
      }

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
