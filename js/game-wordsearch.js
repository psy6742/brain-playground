/* ⑯ 영어 워드 서치 — 🔤 가로·세로·대각선 영단어 찾기
   v1.5: 쉬움·보통·어려움 모두 정방향(→ · ↓ · ↘ · ↗)만 배치(거꾸로 없음)
   난이도는 판 크기와 찾을 단어 수로 조절 — 쉬움 8×8·5단어 / 보통 10×10·7단어 / 어려움 12×12·9단어
   주제 탭(동물·과일·탈것·색깔·학교) · 영어+한글 뜻 · 드래그·터치로 찾으면 형광펜 표시 · 오른쪽 목록 체크 · 🔄 새 퍼즐 · 100% 오프라인 */
(function () {
  'use strict';
  var BP = window.BP;
  var N = 8, WORDS_PER = 5;
  var SPECS = {
    easy: { n: 8, words: 5 },
    normal: { n: 10, words: 7 },
    hard: { n: 12, words: 9 }
  };
  var CATS = [
    { key: 'animal', icon: '🐾', label: '동물', words: [
      ['CAT', '고양이'], ['DOG', '강아지'], ['PIG', '돼지'], ['COW', '소'], ['DUCK', '오리'], ['BEAR', '곰'],
      ['LION', '사자'], ['FISH', '물고기'], ['BIRD', '새'], ['FROG', '개구리'], ['HORSE', '말'], ['SHEEP', '양'],
      ['RABBIT', '토끼'], ['MONKEY', '원숭이'], ['PANDA', '판다'], ['WHALE', '고래'], ['SNAKE', '뱀'], ['MOUSE', '쥐'],
      ['TIGER', '호랑이'], ['ZEBRA', '얼룩말']] },
    { key: 'fruit', icon: '🍎', label: '과일', words: [
      ['APPLE', '사과'], ['PEAR', '배'], ['GRAPE', '포도'], ['PEACH', '복숭아'], ['LEMON', '레몬'], ['MELON', '멜론'],
      ['PLUM', '자두'], ['MANGO', '망고'], ['CHERRY', '체리'], ['ORANGE', '오렌지'], ['BANANA', '바나나'], ['KIWI', '키위'],
      ['FIG', '무화과'], ['LIME', '라임'], ['BERRY', '베리'], ['COCOA', '코코아'], ['OLIVE', '올리브'], ['GUAVA', '구아바']] },
    { key: 'car', icon: '🚗', label: '탈것', words: [
      ['CAR', '자동차'], ['BUS', '버스'], ['TRAIN', '기차'], ['SHIP', '배'], ['BOAT', '보트'], ['BIKE', '자전거'],
      ['PLANE', '비행기'], ['TRUCK', '트럭'], ['TAXI', '택시'], ['ROCKET', '로켓'], ['SUBWAY', '지하철'], ['SCOOTER', '스쿠터'],
      ['VAN', '밴'], ['JEEP', '지프'], ['WAGON', '마차'], ['FERRY', '페리'], ['METRO', '메트로'], ['ROVER', '로버']] },
    { key: 'color', icon: '🎨', label: '색깔', words: [
      ['RED', '빨강'], ['BLUE', '파랑'], ['GREEN', '초록'], ['YELLOW', '노랑'], ['PINK', '분홍'], ['BLACK', '검정'],
      ['WHITE', '하양'], ['PURPLE', '보라'], ['ORANGE', '주황'], ['BROWN', '갈색'], ['GRAY', '회색'], ['GOLD', '금색'],
      ['SILVER', '은색'], ['NAVY', '남색'], ['MINT', '민트'], ['PEACH', '복숭아색'], ['LIME', '연두'], ['CORAL', '산호색']] },
    { key: 'school', icon: '🏫', label: '학교', words: [
      ['BOOK', '책'], ['PEN', '펜'], ['DESK', '책상'], ['CLASS', '교실'], ['TEACHER', '선생님'], ['FRIEND', '친구'],
      ['PENCIL', '연필'], ['SCHOOL', '학교'], ['ERASER', '지우개'], ['RULER', '자'], ['CHALK', '분필'], ['PAPER', '종이'],
      ['BAG', '가방'], ['MUSIC', '음악'], ['MATH', '수학'], ['ART', '미술'], ['GLUE', '풀'], ['NOTE', '노트']] }
  ];
  // v1.5 — 모든 난이도 공통 정방향 4방향만: 가로(→) · 세로(↓) · 대각선(↘, ↗). 거꾸로(←·↑·↖·↙) 배치 없음
  var DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1]];
  var DIR_NOTE = '가로·세로·대각선(정방향)';
  var PALETTE = [
    { c: 'y', bar: 'rgba(255,212,60,.62)' },
    { c: 'g', bar: 'rgba(60,214,150,.55)' },
    { c: 'p', bar: 'rgba(167,139,250,.55)' },
    { c: 'k', bar: 'rgba(255,143,176,.55)' },
    { c: 'b', bar: 'rgba(90,190,255,.55)' },
    { c: 'o', bar: 'rgba(255,170,90,.62)' }
  ];

  /* ---------- 퍼즐 생성 (결정적 · 시드 기반) ---------- */
  function buildPuzzle(diff, idx, catIdx) {
    var spec = SPECS[diff] || SPECS.easy;
    var n = spec.n, wcount = spec.words;
    var dirs = DIRS;
    var rng = BP.rngFor('wordsearch', diff, idx + '|' + catIdx);
    var pool = CATS[catIdx].words.map(function (w) { return { en: w[0], ko: w[1] }; });
    var letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var attempt, i, k, r, c, di, wi;
    for (attempt = 0; attempt < 500; attempt++) {
      var sh = BP.shuffle(pool.slice(), rng);
      var grid = [];
      for (i = 0; i < n * n; i++) grid.push('');
      var placed = [], used = {};
      for (wi = 0; wi < sh.length && placed.length < wcount; wi++) {
        var word = sh[wi].en;
        if (word.length < 3 || word.length > n || used[word]) continue;
        var cands = [];
        for (r = 0; r < n; r++) {
          for (c = 0; c < n; c++) {
            for (di = 0; di < dirs.length; di++) {
              var dr = dirs[di][0], dc = dirs[di][1];
              var er = r + dr * (word.length - 1), ec = c + dc * (word.length - 1);
              if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
              var ok = true, cells = [], filled = 0;
              for (k = 0; k < word.length; k++) {
                var rr = r + dr * k, cc = c + dc * k, ch = grid[rr * n + cc];
                if (ch && ch !== word.charAt(k)) { ok = false; break; }
                if (ch) filled++;
                cells.push(rr * n + cc);
              }
              if (!ok) continue;
              cands.push({ cells: cells, filled: filled });
            }
          }
        }
        if (!cands.length) continue;
        // 겹침이 0~2칸인 자리를 조금 더 선호
        var good = cands.filter(function (x) { return x.filled >= 1 && x.filled <= 2; });
        var cd = (good.length && rng() < 0.7) ? good[BP.rint(rng, good.length)] : cands[BP.rint(rng, cands.length)];
        for (k = 0; k < word.length; k++) grid[cd.cells[k]] = word.charAt(k);
        used[word] = true;
        placed.push({ en: word, ko: sh[wi].ko, cells: cd.cells });
      }
      if (placed.length === wcount) {
        for (i = 0; i < n * n; i++) if (!grid[i]) grid[i] = letters.charAt(BP.rint(rng, 26));
        return { n: n, grid: grid, words: placed, catIdx: catIdx, dirCount: dirs.length };
      }
    }
    // 안전망(거의 도달하지 않음) — 앞 단어들을 한 줄에 하나씩 가로(→)로 채움
    var g2 = [], p2 = [];
    for (i = 0; i < n * n; i++) g2.push(letters.charAt(BP.rint(rng, 26)));
    for (wi = 0; wi < wcount; wi++) {
      var w2 = pool[wi].en, cells2 = [];
      for (k = 0; k < w2.length; k++) { var idx2 = wi * n + k; g2[idx2] = w2.charAt(k); cells2.push(idx2); }
      p2.push({ en: w2, ko: pool[wi].ko, cells: cells2 });
    }
    return { n: n, grid: g2, words: p2, catIdx: catIdx, dirCount: dirs.length };
  }

  BP.register('wordsearch', {
    emoji: '🔤', title: '영어 워드 서치', theme: '정방향 영단어 찾기', bodyClass: 'word-page', kind: 'puzzle', timeLimit: 240,
    diffShort: { easy: '8×8·5', normal: '10×10·7', hard: '12×12·9' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="ws-wrap">' +
        '  <div class="ws-top">' +
        '    <div class="ws-cats" data-role="cats"></div>' +
        '    <div class="ws-tools">' +
        '      <span class="ws-chip">⭐ 찾은 단어 <b data-role="foundCount">0</b> / <span data-role="totWords">5</span></span>' +
        '      <button class="ws-new" type="button" data-role="newPuzzle">🔄 새 퍼즐</button>' +
        '    </div>' +
        '  </div>' +
        '  <div class="ws-board"><div class="ws-grid" data-role="grid"></div></div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <section class="p-card">' +
        '    <div class="p-title" data-role="hintTitle">🐾 숨은 동물 단어를 찾아요!</div>' +
        '    <p class="p-text" data-role="hintText">가로·세로·대각선(정방향)으로 숨은 영어 단어를 찾아 누르세요. 찾으면 형광펜으로 표시돼요!</p>' +
        '    <div class="tiny-note" data-role="dirNote">찾는 방향 · 가로·세로·대각선(정방향)</div>' +
        '    <div class="tiny-note" data-role="allNote"></div>' +
        '  </section>' +
        '  <section class="p-card">' +
        '    <div class="ws-list-head"><div class="p-title">찾을 단어</div><span class="ws-count" data-role="count2">0 / 5</span></div>' +
        '    <div class="ws-words" data-role="words"></div>' +
        '    <div class="tiny-note">찾은 단어는 색 형광펜으로 남아요</div>' +
        '  </section>' +
        '  <section class="p-card ws-method">' +
        '    <div class="p-title">💡 찾는 방법</div>' +
        '    <p class="p-text">단어의 첫 글자를 먼저 찾고, 옆 칸을 이어서 확인해 보세요!</p>' +
        '  </section>' +
        '</aside>';

      var catsEl = stage.querySelector('[data-role="cats"]');
      var gridEl = stage.querySelector('[data-role="grid"]');
      var wordsEl = stage.querySelector('[data-role="words"]');
      var foundCount = stage.querySelector('[data-role="foundCount"]');
      var count2 = stage.querySelector('[data-role="count2"]');
      var hintTitle = stage.querySelector('[data-role="hintTitle"]');
      var hintText = stage.querySelector('[data-role="hintText"]');
      var dirNote = stage.querySelector('[data-role="dirNote"]');
      var allNote = stage.querySelector('[data-role="allNote"]');
      var totWords = stage.querySelector('[data-role="totWords"]');

      var pz = null, catIdx = 0, found = [], done = false, sel = null, dragging = false, startCell = -1;
      var timers = [];
      var STEP = 46, CELL = 42, GAP = 4;

      function buildCats() {
        var html = '';
        for (var i = 0; i < CATS.length; i++) {
          html += '<button class="ws-cat' + (i === catIdx ? ' on' : '') + '" type="button" data-cat="' + i + '"><span>' + CATS[i].icon + '</span>' + CATS[i].label + '</button>';
        }
        catsEl.innerHTML = html;
        catsEl.querySelectorAll('[data-cat]').forEach(function (b) {
          b.addEventListener('click', function () {
            var ci = +b.getAttribute('data-cat');
            if (ci === catIdx) return;
            catIdx = ci;
            startBoard();
          });
        });
      }

      function wordRowsHtml() {
        var html = '';
        for (var i = 0; i < pz.words.length; i++) {
          var w = pz.words[i];
          html += '<div class="ws-word" data-wi="' + i + '"><span class="chk"></span><b>' + BP.esc(w.en) + '</b><small>' + BP.esc(w.ko) + '</small></div>';
        }
        return html;
      }

      function startBoard() {
        pz = buildPuzzle(api.diff, api.idx, catIdx);
        N = pz.n; WORDS_PER = pz.words.length;
        found = []; done = false; sel = null; dragging = false; startCell = -1;
        buildCats();
        gridEl.className = 'ws-grid n' + N;
        api.host.classList.toggle('ws-n10', N === 10);
        api.host.classList.toggle('ws-n12', N === 12);
        var html = '';
        for (var i = 0; i < N * N; i++) html += '<div class="ws-cell">' + pz.grid[i] + '</div>';
        gridEl.innerHTML = html;
        readMetrics();
        wordsEl.innerHTML = wordRowsHtml();
        totWords.textContent = WORDS_PER;
        var cat = CATS[catIdx];
        hintTitle.textContent = cat.icon + ' 숨은 ' + cat.label + ' 단어를 찾아요!';
        hintText.innerHTML = '숨은 영어 단어 <b>' + WORDS_PER + '</b>개를 <span style="white-space:nowrap">가로·세로·대각선(정방향)</span>에서 찾아 누르세요. 찾으면 형광펜으로 표시돼요!';
        dirNote.textContent = '찾는 방향 · ' + DIR_NOTE;
        updateUI();
      }

      function updateUI() {
        foundCount.textContent = found.length;
        count2.textContent = found.length + ' / ' + WORDS_PER;
        allNote.textContent = api.diffLabel(api.diff) + ' 진행률 ' + BP.progressOf('wordsearch', api.diff) + ' / 100 · ' + (api.idx + 1) + '번째 문제';
        var rows = wordsEl.children;
        for (var i = 0; i < rows.length; i++) {
          var f = null;
          for (var k = 0; k < found.length; k++) if (found[k].wi === i) { f = found[k]; break; }
          if (f) {
            rows[i].classList.add('found');
            rows[i].setAttribute('data-c', PALETTE[f.color].c);
            rows[i].querySelector('.chk').textContent = '✓';
          } else {
            rows[i].classList.remove('found');
            rows[i].removeAttribute('data-c');
            rows[i].querySelector('.chk').textContent = '';
          }
        }
      }

      // 난이도별 칸 크기·간격을 CSS 변수에서 읽어 형광펜 좌표 계산에 사용
      function readMetrics() {
        var gcs = window.getComputedStyle(gridEl);
        CELL = parseFloat(gcs.getPropertyValue('--ws-cell')) || CELL;
        GAP = parseFloat(gcs.getPropertyValue('--ws-gap')) || GAP;
        STEP = CELL + GAP;
      }

      function barStyle(r0, c0, r1, c1) {
        var x0 = c0 * STEP + CELL / 2, y0 = r0 * STEP + CELL / 2;
        var x1 = c1 * STEP + CELL / 2, y1 = r1 * STEP + CELL / 2;
        var dx = x1 - x0, dy = y1 - y0;
        var len = Math.sqrt(dx * dx + dy * dy) + CELL + 6;
        var ang = Math.atan2(dy, dx) * 180 / Math.PI;
        var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        return 'left:' + (cx - len / 2).toFixed(1) + 'px; top:' + (cy - (CELL + 6) / 2).toFixed(1) + 'px; width:' + len.toFixed(1) + 'px; height:' + (CELL + 6) + 'px; transform:rotate(' + ang.toFixed(1) + 'deg);';
      }

      function renderBars() {
        readMetrics();
        var old = gridEl.querySelectorAll('.ws-hl');
        for (var i = 0; i < old.length; i++) old[i].remove();
        var html = '';
        for (var k = 0; k < found.length; k++) {
          var f = found[k], cs = f.cells;
          var r0 = Math.floor(cs[0] / N), c0 = cs[0] % N, r1 = Math.floor(cs[cs.length - 1] / N), c1 = cs[cs.length - 1] % N;
          html += '<div class="ws-hl" style="' + barStyle(r0, c0, r1, c1) + 'background:' + PALETTE[f.color].bar + '"></div>';
        }
        if (sel) {
          html += '<div class="ws-hl sel" style="' + barStyle(sel.r0, sel.c0, sel.r1, sel.c1) + '"></div>';
        }
        if (html) gridEl.insertAdjacentHTML('beforeend', html);
      }

      function cellsBetween(a, b) {
        var r0 = Math.floor(a / N), c0 = a % N, r1 = Math.floor(b / N), c1 = b % N;
        var dr = r1 - r0, dc = c1 - c0;
        if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
        var len = Math.max(Math.abs(dr), Math.abs(dc));
        var sr = dr === 0 ? 0 : dr > 0 ? 1 : -1, sc = dc === 0 ? 0 : dc > 0 ? 1 : -1;
        var out = [];
        for (var k = 0; k <= len; k++) out.push((r0 + sr * k) * N + (c0 + sc * k));
        return out;
      }

      function cellAtPoint(x, y) {
        var el = document.elementFromPoint(x, y);
        if (!el || !el.closest) return -1;
        var c = el.closest('.ws-cell');
        if (!c || !gridEl.contains(c)) return -1;
        var cells = Array.prototype.indexOf.call(gridEl.children, c);
        // .ws-hl 는 pointer-events:none 이라 걸리지 않지만, 혹시 앞에 있으면 보정
        if (cells < 0 || cells >= N * N) return -1;
        return cells;
      }

      function onDown(ev) {
        if (done) return;
        var i = cellAtPoint(ev.clientX, ev.clientY);
        if (i < 0) return;
        ev.preventDefault();
        startCell = i; dragging = true;
        sel = { r0: Math.floor(i / N), c0: i % N, r1: Math.floor(i / N), c1: i % N };
        try { gridEl.setPointerCapture(ev.pointerId); } catch (e) { }
        renderBars();
      }
      function onMove(ev) {
        if (!dragging || done || startCell < 0) return;
        var i = cellAtPoint(ev.clientX, ev.clientY);
        if (i < 0) return;
        var cells = cellsBetween(startCell, i);
        if (!cells) return;
        var b = cells[cells.length - 1];
        var r0 = Math.floor(startCell / N), c0 = startCell % N, r1 = Math.floor(b / N), c1 = b % N;
        if (sel && sel.r1 === r1 && sel.c1 === c1) return;
        sel = { r0: r0, c0: c0, r1: r1, c1: c1 };
        renderBars();
      }
      function onUp() {
        if (!dragging) return;
        dragging = false;
        var s = sel; sel = null;
        if (!s || startCell < 0) { renderBars(); return; }
        var a = startCell; startCell = -1;
        var b = s.r1 * N + s.c1;
        var cells = cellsBetween(a, b);
        if (cells && cells.length >= 3) {
          var str = '';
          for (var k = 0; k < cells.length; k++) str += pz.grid[cells[k]];
          var rev = str.split('').reverse().join('');
          var hit = -1;
          for (var wi = 0; wi < pz.words.length; wi++) {
            var already = false;
            for (var f = 0; f < found.length; f++) if (found[f].wi === wi) already = true;
            if (already) continue;
            if (pz.words[wi].en === str || pz.words[wi].en === rev) { hit = wi; break; }
          }
          if (hit >= 0) {
            found.push({ wi: hit, cells: cells.slice(), color: hit % PALETTE.length });
            updateUI();
            api.toast('🎉 ' + pz.words[hit].en + ' · ' + pz.words[hit].ko + ' 찾았어요!', 1300);
            if (found.length >= WORDS_PER) { finish(); renderBars(); return; }
          }
        }
        renderBars();
      }
      gridEl.addEventListener('pointerdown', onDown);
      gridEl.addEventListener('pointermove', onMove);
      gridEl.addEventListener('pointerup', onUp);
      gridEl.addEventListener('pointercancel', onUp);

      function finish() {
        if (done) return;
        done = true; dragging = false; sel = null;
        timers.push(setTimeout(function () {
          api.complete();
          var modal = stage.querySelector('.bp-overlay .bp-modal');
          if (!modal) return;
          var h2 = modal.querySelector('h2'), p = modal.querySelector('p');
          if (h2 && h2.textContent.indexOf('100판') < 0) h2.textContent = '모든 단어를 찾았어요!';
          if (p) p.innerHTML = CATS[catIdx].icon + ' ' + CATS[catIdx].label + ' 단어 ' + WORDS_PER + '개를 모두 찾았어요!<br>' + p.innerHTML;
        }, 350));
      }

      function newPuzzle() {
        api.closeOverlay();
        var cur = api.idx, cand = -1;
        for (var k = 1; k <= 100; k++) {
          var n = (cur + k) % 100;
          if (!BP.isSolved('wordsearch', api.diff, n)) { cand = n; break; }
        }
        if (cand < 0) cand = (cur + 1) % 100;
        api.idx = cand;
        api.closeOverlay();
        api._resetTimer();
        api.emit('load', api.diff, api.idx);
        api._refreshProgressLabels();
        api.toast('새 퍼즐이에요! 🔄', 1000);
      }

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        catIdx = ((idx % CATS.length) + CATS.length) % CATS.length;
        startBoard();
      }

      stage.querySelector('[data-role="newPuzzle"]').addEventListener('click', newPuzzle);
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });

  /* 검증용 유틸 */
  BP._wordsearchUtil = {
    cats: CATS,
    dirs: DIRS,
    specs: SPECS,
    dirNote: DIR_NOTE,
    build: buildPuzzle
  };
})();
