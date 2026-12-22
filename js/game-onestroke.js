/* ⑮ 한 붓 그리기 — ✏️ 한 번에 이어 그리기
   점과 선을 한 번도 떼지 않고 모든 선을 한 번씩 지나는 오일러 경로 퍼즐
   쉬움(5~7선)·보통(8~11선)·어려움(12~16선) 각 100판 — v1.5에서 선 개수를 줄여 더 쉽고 직관적으로 조정
   모든 판을 '실제 오일러 경로(trail)'로 만들어 연결 그래프·홀수 꼭짓점 2개 = 해가 반드시 존재
   기본 화면에는 출발·도착 표시를 숨기고 어느 점에서도 시작 가능 · 💡 힌트를 누르면 시작점(출발점 1곳)만 표시
   지나간 선(주황) / 남은 선(청회색) · 현재 위치 표시 · 되돌리기 / 처음부터 */
(function () {
  'use strict';
  var BP = window.BP;
  var SPEC = {
    easy: { cols: 3, rows: 3, minE: 5, maxE: 7 },
    normal: { cols: 4, rows: 3, minE: 8, maxE: 11 },
    hard: { cols: 4, rows: 4, minE: 12, maxE: 16 }
  };
  var CELL = 150, MARGIN = 110, HIT_R = 54;

  function vid(cols, r, c) { return r * cols + c; }

  function buildCandidates(cols, rows) {
    var E = [], r, c;
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        if (c + 1 < cols) E.push({ a: vid(cols, r, c), b: vid(cols, r, c + 1), d: -1 });
        if (r + 1 < rows) E.push({ a: vid(cols, r, c), b: vid(cols, r + 1, c), d: -1 });
        if (r + 1 < rows && c + 1 < cols) {
          E.push({ a: vid(cols, r, c), b: vid(cols, r + 1, c + 1), d: r * cols + c });
          E.push({ a: vid(cols, r, c + 1), b: vid(cols, r + 1, c), d: r * cols + c });
        }
      }
    }
    return E;
  }

  /* 목표한 선 개수만큼 정확히 잇는 무작위 trail을 찾는다(백트래킹).
     같은 선을 두 번 쓰지 않는 한 줄 trail → 이 길 자체가 오일러 경로!
     양 끝점만 홀수 차수(2개), 나머지는 짝수 차수라 '해가 반드시 존재'한다.
     시작점과 끝점이 같으면(닫힌 고리) 홀수 꼭짓점이 0개가 되므로 끝점이 다른 길만 채택. */
  function walkTrail(cols, rows, rng, minE, maxE) {
    var E = buildCandidates(cols, rows), V = cols * rows;
    var off = [], i;
    for (i = 0; i < V; i++) off.push([]);
    for (i = 0; i < E.length; i++) { off[E[i].a].push(i); off[E[i].b].push(i); }
    var target = minE + BP.rint(rng, maxE - minE + 1);
    var starts = [];
    for (i = 0; i < V; i++) if (off[i].length >= 2) starts.push(i);
    var start = starts.length ? starts[BP.rint(rng, starts.length)] : 0;
    var used = {}, diag = {}, order = [], seq = [start];
    var budget = 40000;
    function dfs(v, depth) {
      if (depth === target) return v !== start;
      if (budget-- <= 0) return false;
      var opts = [];
      for (var k = 0; k < off[v].length; k++) {
        var ei = off[v][k], e = E[ei];
        if (used[ei]) continue;
        if (e.d >= 0 && diag[e.d]) continue;
        opts.push(ei);
      }
      for (var a = opts.length - 1; a > 0; a--) {
        var b = BP.rint(rng, a + 1), t = opts[a]; opts[a] = opts[b]; opts[b] = t;
      }
      for (var j = 0; j < opts.length; j++) {
        var idx = opts[j], ed = E[idx];
        var nxt = ed.a === v ? ed.b : ed.a;
        used[idx] = true; if (ed.d >= 0) diag[ed.d] = true;
        order.push(idx); seq.push(nxt);
        if (dfs(nxt, depth + 1)) return true;
        used[idx] = false; if (ed.d >= 0) diag[ed.d] = false;
        order.pop(); seq.pop();
        if (budget-- <= 0) break;
      }
      return false;
    }
    if (!dfs(start, 0)) return null;
    return { cols: cols, rows: rows, all: E, order: order, seq: seq, start: start, end: seq[seq.length - 1] };
  }

  var GEN_CACHE = { easy: [], normal: [], hard: [] };

  function edgeKeyOf(edges) {
    var keys = [];
    for (var i = 0; i < edges.length; i++) keys.push(edges[i].a < edges[i].b ? edges[i].a + '-' + edges[i].b : edges[i].b + '-' + edges[i].a);
    keys.sort();
    return keys.join(',');
  }

  function pickWalk(spec, rng) {
    var g = null, t;
    for (t = 0; t < 40 && !g; t++) g = walkTrail(spec.cols, spec.rows, rng, spec.minE, spec.maxE);
    if (!g) return null;
    // 표시용 데이터로 정리: 쓴 선만 추린다
    var edges = [], i;
    for (i = 0; i < g.order.length; i++) {
      var e = g.all[g.order[i]];
      edges.push({ a: e.a, b: e.b });
    }
    var nV = g.cols * g.rows, deg = [];
    for (i = 0; i < nV; i++) deg.push(0);
    for (i = 0; i < edges.length; i++) { deg[edges[i].a]++; deg[edges[i].b]++; }
    var lv = {
      cols: g.cols, rows: g.rows, start: g.start, end: g.end,
      edges: edges, deg: deg, seq: g.seq,
      odd: (function () { var o = []; for (var v = 0; v < nV; v++) if (deg[v] % 2 === 1) o.push(v); return o; })()
    };
    lv.key = edgeKeyOf(edges);
    return lv;
  }

  /* (난이도, 번호)별 결정적 생성 + 같은 난이도 100판이 서로 겹치지 않게 재시도 */
  function genLevel(diff, idx) {
    var spec = SPEC[diff] || SPEC.easy;
    var cache = GEN_CACHE[diff] || (GEN_CACHE[diff] = []);
    idx = ((idx % 100) + 100) % 100;
    if (cache[idx]) return cache[idx];
    var seen = {}, q;
    for (q = 0; q < cache.length; q++) if (cache[q]) seen[cache[q].key] = true;
    for (var k = cache.length; k <= idx; k++) {
      var lv = null;
      for (var salt = 0; salt < 200 && !lv; salt++) {
        var rng = BP.rngFor('onestroke', diff, k + (salt ? '#' + salt : ''));
        var cand = pickWalk(spec, rng);
        if (!cand || seen[cand.key]) continue;
        lv = cand; seen[cand.key] = true;
      }
      if (!lv) {
        var fb = 0;
        do { lv = pickWalk(spec, BP.rngFor('onestroke', diff, k + '!fb' + (fb++))); } while (!lv && fb < 200);
      }
      cache[k] = lv;
    }
    return cache[idx];
  }

  function isEulerian(level) {
    // 연결성 + 홀수 꼭짓점이 정확히 2개면 오일러 경로 존재
    var nV = level.cols * level.rows, adj = [], i;
    for (i = 0; i < nV; i++) adj.push([]);
    for (i = 0; i < level.edges.length; i++) {
      adj[level.edges[i].a].push(level.edges[i].b);
      adj[level.edges[i].b].push(level.edges[i].a);
    }
    var start = -1;
    for (i = 0; i < nV; i++) if (level.deg[i] > 0) { start = i; break; }
    if (start < 0) return false;
    var seen = {}, stack = [start]; seen[start] = true;
    while (stack.length) {
      var v = stack.pop();
      for (i = 0; i < adj[v].length; i++) if (!seen[adj[v][i]]) { seen[adj[v][i]] = true; stack.push(adj[v][i]); }
    }
    for (i = 0; i < nV; i++) if (level.deg[i] > 0 && !seen[i]) return false;
    var odd = 0;
    for (i = 0; i < nV; i++) if (level.deg[i] % 2 === 1) odd++;
    return odd === 2 || odd === 0;
  }

  BP.register('onestroke', {
    emoji: '✏️', title: '한 붓 그리기', theme: '한 번에 이어 그리기', bodyClass: 'onestroke-page', kind: 'puzzle', timeLimit: 120,
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="os-wrap">' +
        '  <div class="os-board" data-role="board"></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <section class="p-card"><div class="p-title">✏️ 붓을 떼지 말고 이어요!</div>' +
        '    <p class="p-text">어느 점에서든 시작해도 좋아요. 모든 선을 <b>한 번씩만</b> 지나면 완성! 막히면 <b>💡 힌트</b>로 시작점을 확인해 보세요.</p></section>' +
        '  <section class="p-card">' +
        '    <div class="p-label">선 구분</div>' +
        '    <div class="os-legend"><span class="lg-line passed"></span><em style="font-style:normal">지나간 선</em><span class="lg-line left" style="margin-left:8px"></span><em style="font-style:normal">남은 선</em></div>' +
        '    <div class="os-legend"><span class="lg-badge cur">✏️ 지금 여기</span><span class="os-legend-note">시작점은 힌트로 확인!</span></div>' +
        '    <div class="btn-row" style="margin-top:8px"><button class="btn ghost btn-sm" type="button" data-role="hint">💡 힌트</button></div>' +
        '  </section>' +
        '  <section class="p-card">' +
        '    <div class="p-label" data-role="progLabel">쉬움 진행률 · 1번째 문제</div>' +
        '    <div class="progress-big"><div class="nums"><span data-role="passN">0</span><small data-role="totN"> / 0개 선</small></div>' +
        '      <div class="bar"><i data-role="passBar" style="width:0%"></i></div></div>' +
        '    <div class="tiny-note" data-role="passNote">남은 선 0개 · 모든 선을 이으면 완성!</div>' +
        '    <div class="tiny-note" data-role="allNote"></div>' +
        '  </section>' +
        '  <div class="btn-row">' +
        '    <button class="btn ghost btn-sm" type="button" data-role="undo">↩ 되돌리기</button>' +
        '    <button class="btn btn-sm" type="button" data-role="restart">🔄 처음부터</button>' +
        '  </div>' +
        '</aside>';

      var boardEl = stage.querySelector('[data-role="board"]');
      var progLabel = stage.querySelector('[data-role="progLabel"]');
      var passN = stage.querySelector('[data-role="passN"]');
      var totN = stage.querySelector('[data-role="totN"]');
      var passBar = stage.querySelector('[data-role="passBar"]');
      var passNote = stage.querySelector('[data-role="passNote"]');
      var allNote = stage.querySelector('[data-role="allNote"]');
      var hintBtn = stage.querySelector('[data-role="hint"]');

      var lv = null, cols = 3, rows = 3, nV = 9, W = 520, H = 520;
      var pts = [], edgeAt = {}, used = [], path = [], cur = null;
      var hintOn = false, done = false, dragging = false, timers = [];
      var svg = null;

      function edgeKey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }

      function buildGeometry() {
        cols = lv.cols; rows = lv.rows; nV = cols * rows;
        W = (cols - 1) * CELL + MARGIN * 2;
        H = (rows - 1) * CELL + MARGIN * 2;
        pts = [];
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) pts[r * cols + c] = { x: MARGIN + c * CELL, y: MARGIN + r * CELL };
        }
        edgeAt = {}; used = [];
        for (var i = 0; i < lv.edges.length; i++) {
          used.push(false);
          edgeAt[edgeKey(lv.edges[i].a, lv.edges[i].b)] = i;
        }
        boardEl.style.aspectRatio = W + ' / ' + H;
      }

      function line(a, b, stroke, width, dy) {
        var pa = pts[a], pb = pts[b];
        return '<line x1="' + pa.x + '" y1="' + (pa.y + (dy || 0)) + '" x2="' + pb.x + '" y2="' + (pb.y + (dy || 0)) +
          '" stroke="' + stroke + '" stroke-width="' + width + '" stroke-linecap="round"/>';
      }

      function render() {
        var html = '', i;
        html += '<svg class="os-svg" data-role="svg" viewBox="0 0 ' + W + ' ' + H + '" aria-label="한 붓 그리기 판">';
        // 남은 선
        for (i = 0; i < lv.edges.length; i++) if (!used[i]) html += line(lv.edges[i].a, lv.edges[i].b, '#c9d6ee', 9, 0);
        // 지나간 선 (그림자 + 본선)
        for (i = 0; i < lv.edges.length; i++) if (used[i]) html += line(lv.edges[i].a, lv.edges[i].b, '#d0611f', 11, 4);
        for (i = 0; i < lv.edges.length; i++) if (used[i]) html += line(lv.edges[i].a, lv.edges[i].b, '#ff8a4c', 11, 0);
        // 현재 위치 표시 (점선 링 + 연필)
        if (cur != null) {
          var pc = pts[cur];
          html += '<circle cx="' + pc.x + '" cy="' + pc.y + '" r="28" fill="rgba(255,138,76,.14)" stroke="#ff8a4c" stroke-width="4" stroke-dasharray="7 8"/>';
        }
        // 꼭짓점
        var visited = {};
        for (i = 0; i < lv.edges.length; i++) if (used[i]) { visited[lv.edges[i].a] = true; visited[lv.edges[i].b] = true; }
        var hx = -1, hy = -1;
        if (hintOn && !done) {
          var ps = pts[lv.start];
          hx = ps.x; hy = ps.y;
          html += '<circle cx="' + hx + '" cy="' + hy + '" r="21" fill="none" stroke="#2fb36b" stroke-width="4"/>';
        }
        for (var v = 0; v < nV; v++) {
          if (!lv.deg[v]) continue;
          var p = pts[v];
          if (v === lv.start && hintOn && !done) {
            html += '<circle class="os-v" data-v="' + v + '" cx="' + p.x + '" cy="' + p.y + '" r="14" fill="#fff7ef" stroke="#ff8a4c" stroke-width="5"/>';
          } else if (visited[v]) {
            html += '<circle class="os-v" data-v="' + v + '" cx="' + p.x + '" cy="' + p.y + '" r="13" fill="#fff7ef" stroke="#ff8a4c" stroke-width="5"/>';
          } else {
            html += '<circle class="os-v" data-v="' + v + '" cx="' + p.x + '" cy="' + p.y + '" r="13" fill="#ffffff" stroke="#9fb2d6" stroke-width="4.5"/>';
          }
        }
        // 💡 힌트: 출발점 배지 1곳만
        if (hx >= 0) {
          var bx = hx - 104 >= 4 ? hx - 104 : hx + 34;
          html += '<rect x="' + bx + '" y="' + (hy - 16) + '" width="70" height="32" rx="16" fill="#2fb36b"/>' +
            '<text x="' + (bx + 35) + '" y="' + (hy + 7) + '" text-anchor="middle" font-family="Jua, sans-serif" font-size="19" fill="#fff">출발</text>';
        }
        // 연필 마커
        if (cur != null && !done) {
          var q = pts[cur];
          var px = q.x + 42, py = q.y + 42;
          if (px > W - 30) px = q.x - 42;
          if (py > H - 30) py = q.y - 42;
          html += '<circle cx="' + px + '" cy="' + py + '" r="23" fill="#ffffff" stroke="#ffcf9f" stroke-width="3.5"/>' +
            '<text x="' + px + '" y="' + (py + 9) + '" text-anchor="middle" font-size="26">✏️</text>';
        }
        html += '</svg>';
        boardEl.innerHTML = html;
        svg = boardEl.querySelector('svg');

        var passed = 0;
        for (i = 0; i < used.length; i++) if (used[i]) passed++;
        var total = lv.edges.length;
        passN.textContent = passed;
        totN.textContent = ' / ' + total + '개 선';
        passBar.style.width = Math.round(passed / total * 100) + '%';
        var left = total - passed;
        passNote.textContent = left === 0 ? '모든 선을 이었어요!' : ('남은 선 ' + left + '개 · 모든 선을 이으면 완성!');
        allNote.textContent = api.diffLabel(api.diff) + ' 진행률 ' + BP.progressOf('onestroke', api.diff) + ' / 100';
        hintBtn.classList.toggle('hint-on', hintOn);
      }

      function toSvgPoint(ev) {
        if (!svg || !svg.getScreenCTM) return null;
        var pt = svg.createSVGPoint();
        pt.x = ev.clientX; pt.y = ev.clientY;
        var m = svg.getScreenCTM();
        if (!m) return null;
        var p = pt.matrixTransform(m.inverse());
        return { x: p.x, y: p.y };
      }
      function vertexNear(p) {
        if (!p) return -1;
        var best = -1, bd = HIT_R * HIT_R;
        for (var v = 0; v < nV; v++) {
          if (!lv.deg[v]) continue;
          var dx = pts[v].x - p.x, dy = pts[v].y - p.y, d = dx * dx + dy * dy;
          if (d <= bd) { bd = d; best = v; }
        }
        return best;
      }
      function hasUnused(v) {
        for (var i = 0; i < lv.edges.length; i++) {
          if (used[i]) continue;
          if (lv.edges[i].a === v || lv.edges[i].b === v) return true;
        }
        return false;
      }

      function traverse(to) {
        if (done || cur == null || to < 0 || to === cur) return false;
        var ei = edgeAt[edgeKey(cur, to)];
        if (ei == null || used[ei]) return false;
        used[ei] = true;
        path.push({ e: ei, from: cur, to: to });
        cur = to;
        render();
        if (path.length === lv.edges.length) { finish(); return true; }
        if (!hasUnused(cur)) {
          var left = lv.edges.length - path.length;
          api.toast('막혔어요! 남은 선 ' + left + '개 — 되돌리기로 돌아가요', 1400);
        }
        return true;
      }

      function finish() {
        if (done) return;
        done = true; dragging = false;
        render();
        timers.push(setTimeout(function () {
          api.complete();
          var modal = stage.querySelector('.bp-overlay .bp-modal');
          if (!modal) return;
          var h2 = modal.querySelector('h2'), p = modal.querySelector('p');
          if (h2 && h2.textContent.indexOf('100판') < 0) h2.textContent = '한 붓으로 이어 그렸어요!';
          if (p) p.innerHTML = '붓을 떼지 않고 ' + lv.edges.length + '개 선을 모두 지났어요!<br>' + p.innerHTML;
        }, 320));
      }

      function onDown(ev) {
        if (done) return;
        var p = toSvgPoint(ev);
        var v = vertexNear(p);
        if (v < 0) return;
        ev.preventDefault();
        try { boardEl.setPointerCapture(ev.pointerId); } catch (e) { }
        if (cur == null) {
          // 어느 점에서든 시작 가능
          cur = v;
          path = [];
          for (var i = 0; i < used.length; i++) used[i] = false;
          dragging = true;
          render();
          return;
        }
        if (v === cur) { dragging = true; return; }
        if (traverse(v)) { dragging = true; return; }
        // 다른 점을 눌렀는데 이어진 남은 선이 없으면: 아직 아무것도 안 그렸을 때만 출발점 이동
        if (path.length === 0) { cur = v; dragging = true; render(); return; }
        dragging = true;
      }
      function onMove(ev) {
        if (!dragging || done || cur == null) return;
        var p = toSvgPoint(ev);
        if (!p) return;
        var v = vertexNear(p);
        if (v < 0 || v === cur) return;
        traverse(v);
      }
      function onUp() { dragging = false; }

      boardEl.addEventListener('pointerdown', onDown);
      boardEl.addEventListener('pointermove', onMove);
      boardEl.addEventListener('pointerup', onUp);
      boardEl.addEventListener('pointercancel', onUp);

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        lv = genLevel(diff, idx);
        if (!isEulerian(lv)) lv = genLevel(diff, 0);
        used = []; path = []; cur = null; hintOn = false; done = false; dragging = false;
        buildGeometry();
        progLabel.textContent = api.diffLabel(diff) + ' 진행률 · ' + (idx + 1) + '번째 문제';
        render();
      }

      hintBtn.addEventListener('click', function () {
        if (done) return;
        hintOn = !hintOn;
        render();
        if (hintOn) {
          if (path.length === 0) api.toast('출발점은 여기예요! 초록 점에서 시작해 보세요', 1500);
          else if (cur !== lv.start) api.toast('힌트! 출발점은 초록색 점이에요', 1400);
          else api.toast('이 점에서 시작하면 돼요!', 1200);
        } else {
          api.toast('힌트를 숨겼어요', 1000);
        }
      });
      stage.querySelector('[data-role="undo"]').addEventListener('click', function () {
        if (done) return;
        if (!path.length) { api.toast('되돌릴 선이 없어요', 1100); return; }
        var last = path.pop();
        used[last.e] = false;
        cur = last.from;
        render();
      });
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });

      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });

  /* 검증용 유틸 */
  BP._onestrokeUtil = { gen: genLevel, isEulerian: isEulerian, spec: SPEC };
})();
