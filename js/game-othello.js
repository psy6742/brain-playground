/* ⑭ 오델로 (리버시) — 🟢 흑백 뒤집기 대결
   녹색 8×8 판 · 흑/백 알 개수·비율 막대 · 놓을 수 있는 칸 은은한 점
   AI 대결(쉬움/보통/어려움) + 2인용 · 진입 시 내 말 고르기 팝업(오목과 같은 스타일) · 흑 선공 · 백 선택 시 AI 흑 선공
   패스 안내 팝업(확인 버튼) · AI 한 수마다 약 1초 간격 · 방금 둔 돌 테두리/점 표시 · 되돌리기/처음부터 · 전적 저장 */
(function () {
  'use strict';
  var BP = window.BP;
  var BLACK = 1, WHITE = 2;
  var DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  // 위치 가중치 (구석 +, X귀퉁이 -)
  var W = [
    [120, -28, 22, 8, 8, 22, -28, 120],
    [-28, -48, -6, -4, -4, -6, -48, -28],
    [22, -6, 6, 2, 2, 6, -6, 22],
    [8, -4, 2, 0, 0, 2, -4, 8],
    [8, -4, 2, 0, 0, 2, -4, 8],
    [22, -6, 6, 2, 2, 6, -6, 22],
    [-28, -48, -6, -4, -4, -6, -48, -28],
    [120, -28, 22, 8, 8, 22, -28, 120]
  ];
  var CORNERS = [0, 7, 56, 63];

  function flipsAt(b, idx, p) {
    if (b[idx] !== 0) return null;
    var r = (idx / 8) | 0, c = idx % 8, opp = 3 - p, fl = [];
    for (var d = 0; d < 8; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], rr = r + dr, cc = c + dc, line = [];
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === opp) {
        line.push(rr * 8 + cc); rr += dr; cc += dc;
      }
      if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === p) fl = fl.concat(line);
    }
    return fl.length ? fl : null;
  }
  function legalMoves(b, p) {
    var out = [];
    for (var i = 0; i < 64; i++) { var f = flipsAt(b, i, p); if (f) out.push({ i: i, fl: f }); }
    return out;
  }
  function countMoves(b, p) {
    var n = 0;
    for (var i = 0; i < 64; i++) if (flipsAt(b, i, p)) n++;
    return n;
  }
  function countDiscs(b) {
    var bl = 0, wh = 0;
    for (var i = 0; i < 64; i++) { if (b[i] === BLACK) bl++; else if (b[i] === WHITE) wh++; }
    return { b: bl, w: wh };
  }
  function applyMove(b, idx, p) {
    var fl = flipsAt(b, idx, p);
    if (!fl) return null;
    b[idx] = p;
    for (var k = 0; k < fl.length; k++) b[fl[k]] = p;
    return fl;
  }

  function evalBoard(b, me) {
    var opp = 3 - me, score = 0, my = 0, op = 0;
    for (var i = 0; i < 64; i++) {
      if (b[i] === me) { score += W[(i / 8) | 0][i % 8]; my++; }
      else if (b[i] === opp) { score -= W[(i / 8) | 0][i % 8]; op++; }
    }
    score += 2.4 * (countMoves(b, me) - countMoves(b, opp));
    var empties = 64 - my - op;
    score += (empties <= 10 ? 6 : 1.2) * (my - op);
    return score;
  }
  function finalScore(b, me) {
    var d = countDiscs(b); var diff = me === BLACK ? d.b - d.w : d.w - d.b;
    return diff > 0 ? 1000 + diff : diff < 0 ? -1000 + diff : 0;
  }
  var nodeBudget = 0;
  function minimax(b, turn, depth, alpha, beta, me) {
    if (nodeBudget-- <= 0) return evalBoard(b, me);
    var mv = legalMoves(b, turn);
    if (!mv.length) {
      if (!legalMoves(b, 3 - turn).length) return finalScore(b, me);
      return minimax(b, 3 - turn, depth, alpha, beta, me);
    }
    if (depth <= 0) return evalBoard(b, me);
    mv.sort(function (x, y) { return W[(y.i / 8) | 0][y.i % 8] - W[(x.i / 8) | 0][x.i % 8]; });
    var maxing = turn === me, best = maxing ? -1e9 : 1e9;
    for (var k = 0; k < mv.length; k++) {
      var nb = b.slice();
      applyMove(nb, mv[k].i, turn);
      var sc = minimax(nb, 3 - turn, depth - 1, alpha, beta, me);
      if (maxing) { if (sc > best) best = sc; if (best > alpha) alpha = best; }
      else { if (sc < best) best = sc; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }
  function pickAI(b, aiColor, mode) {
    var mv = legalMoves(b, aiColor);
    if (!mv.length) return -1;
    if (mode === 'easy') {
      var cs = mv.filter(function (m) { return CORNERS.indexOf(m.i) >= 0; });
      if (cs.length && Math.random() < 0.5) return BP.pick(cs, Math.random).i;
      return BP.pick(mv, Math.random).i;
    }
    if (mode === 'normal') {
      var best = -1e9, bi = mv[0].i;
      for (var k = 0; k < mv.length; k++) {
        var nb = b.slice();
        applyMove(nb, mv[k].i, aiColor);
        var sc = evalBoard(nb, aiColor) + Math.random() * 6;
        if (sc > best) { best = sc; bi = mv[k].i; }
      }
      return bi;
    }
    // hard — alpha-beta
    var empties = 0; for (var i = 0; i < 64; i++) if (b[i] === 0) empties++;
    var depth = empties <= 10 ? 6 : 4;
    nodeBudget = 140000;
    var bestH = -1e9, biH = mv[0].i;
    mv.sort(function (x, y) { return W[(y.i / 8) | 0][y.i % 8] - W[(x.i / 8) | 0][x.i % 8]; });
    var alpha = -1e9, beta = 1e9;
    for (var j = 0; j < mv.length; j++) {
      var nb2 = b.slice();
      applyMove(nb2, mv[j].i, aiColor);
      var sc2 = minimax(nb2, 3 - aiColor, depth - 1, alpha, beta, aiColor);
      if (sc2 > bestH) { bestH = sc2; biH = mv[j].i; }
      if (bestH > alpha) alpha = bestH;
    }
    return biH;
  }

  BP.register('othello', {
    emoji: '<svg class="stones-ic" viewBox="0 0 44 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1f232c" stroke="#05070a" stroke-width="1.5"/><circle cx="9" cy="8" r="3" fill="#6f7585" opacity=".85"/><circle cx="31" cy="12" r="10" fill="#fff" stroke="#9aa4b8" stroke-width="1.5"/><circle cx="28" cy="8" r="3" fill="#e4e9f2"/></svg>',
    title: '오델로', theme: '흑백 뒤집기 대결', bodyClass: 'othello-page', kind: 'board',
    mount: function (stage, api) {
      stage.innerHTML =
        '<div class="oth-wrap"><div class="oth-board"><div class="oth-grid" data-role="grid"></div></div></div>' +
        '<aside class="panel">' +
        '  <section class="p-card">' +
        '    <div class="p-label">돌 개수</div>' +
        '    <div class="oth-score">' +
        '      <div class="sc"><span class="disc sm b"></span><div><em>흑</em><b data-role="cntB">2</b></div></div>' +
        '      <div class="sc sc-w"><span class="disc sm w"></span><div><em>백</em><b data-role="cntW">2</b></div></div>' +
        '    </div>' +
        '    <div class="oth-bar"><i class="b" data-role="barB" style="width:50%"></i><i class="w" data-role="barW" style="width:50%"></i></div>' +
        '  </section>' +
        '  <section class="p-card">' +
        '    <div class="p-label">차례</div>' +
        '    <div class="oth-turn"><span class="disc xs b" data-role="turnDisc"></span><span data-role="turnTxt">흑 차례 · 내 차례!</span></div>' +
        '    <p class="p-text" data-role="turnNote">은은한 점이 보이는 곳에 놓을 수 있어요.</p>' +
        '  </section>' +
        '  <section class="p-card" data-role="sideCard">' +
        '    <div class="p-label">내 말</div>' +
        '    <div class="oth-side">' +
        '      <button class="os-btn on" type="button" data-side="B"><span class="disc xs b"></span>흑</button>' +
        '      <button class="os-btn" type="button" data-side="W"><span class="disc xs w"></span>백</button>' +
        '    </div>' +
        '    <div class="tiny-note" data-role="sideNote">흑이 항상 먼저 둬요. AI는 반대 편 말을 둬요.</div>' +
        '  </section>' +
        api.recCard() +
        '  <div class="btn-row">' +
        '    <button class="btn ghost btn-sm" type="button" data-role="undo">↩ 되돌리기</button>' +
        '    <button class="btn btn-sm" type="button" data-role="restart">🔄 처음부터</button>' +
        '  </div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var cntB = stage.querySelector('[data-role="cntB"]');
      var cntW = stage.querySelector('[data-role="cntW"]');
      var barB = stage.querySelector('[data-role="barB"]');
      var barW = stage.querySelector('[data-role="barW"]');
      var turnDisc = stage.querySelector('[data-role="turnDisc"]');
      var turnTxt = stage.querySelector('[data-role="turnTxt"]');
      var turnNote = stage.querySelector('[data-role="turnNote"]');
      var sideCard = stage.querySelector('[data-role="sideCard"]');
      var sideNote = stage.querySelector('[data-role="sideNote"]');

      var board = [], turn = BLACK, over = false, last = -1, history = [];
      var mySide = 'B', aiTimer = null, aiBusy = false, finishTimer = null, timers = [];
      var sideChosen = false, paused = false;
      var AI_DELAY_MIN = 900, AI_DELAY_MAX = 1100; // AI 한 수마다 0.9~1.1초 간격

      // 64칸 만들기
      var cellHtml = '';
      for (var i = 0; i < 64; i++) cellHtml += '<div class="oc" data-i="' + i + '"></div>';
      gridEl.innerHTML = cellHtml;
      var cellEls = gridEl.children;

      function isAIMode() { return api.mode !== '2p'; }
      function myColor() { return mySide === 'W' ? WHITE : BLACK; }
      function aiColor() { return myColor() === BLACK ? WHITE : BLACK; }
      function humanTurn() { return !isAIMode() || turn === myColor(); }
      function colorName(p) { return p === BLACK ? '흑' : '백'; }

      function newGame() {
        clearTimeout(aiTimer); clearTimeout(finishTimer); aiTimer = null; finishTimer = null;
        api.stopThink(); aiBusy = false; paused = false;
        api.closeOverlay();
        board = new Array(64).fill(0);
        board[27] = WHITE; board[28] = BLACK; board[35] = BLACK; board[36] = WHITE; // d4 W · e4 B · d5 B · e5 W
        turn = BLACK; over = false; last = -1; history = [];
        updateSideUI();
        if (isAIMode() && !sideChosen) { render(); showSideChooser(); return; }
        scheduleTurn();
      }

      /* 오목(game-omok.js)의 시작 팝업과 똑같은 스타일 — 내 말 고르기 (● 흑 선공 / ○ 백 후공) */
      function showSideChooser() {
        api.overlay({
          emoji: '🎯', title: '내 말을 골라요!', msg: '전통 규칙대로 흑이 먼저 둬요.\n백을 고르면 AI가 먼저 둬요.',
          buttons: [
            { label: '⚫ 흑 · 내가 먼저', cls: 'warm', fn: function () { chooseSide('B'); } },
            { label: '⚪ 백 · AI 먼저', cls: 'ghost', fn: function () { chooseSide('W'); } }
          ]
        });
      }
      function chooseSide(s) {
        mySide = (s === 'W') ? 'W' : 'B';
        sideChosen = true;
        updateSideUI();
        newGame();
      }

      function updateSideUI() {
        sideCard.hidden = !isAIMode();
        stage.querySelectorAll('[data-side]').forEach(function (b) {
          var on = b.getAttribute('data-side') === mySide;
          b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        sideNote.textContent = mySide === 'B' ? '흑이 항상 먼저 둬요. AI는 백(○)을 둬요.' : '백(○)을 골랐어요. 흑(AI)이 먼저 둬요.';
      }

      function render() {
        var lv = legalMoves(board, turn), legalSet = {};
        var chooserOpen = isAIMode() && !sideChosen;
        var showHints = !over && !aiBusy && !paused && !chooserOpen && humanTurn();
        for (var k = 0; k < lv.length; k++) legalSet[lv[k].i] = true;
        for (var i = 0; i < 64; i++) {
          var el = cellEls[i], v = board[i], cls = 'oc', inner = '';
          if (v === BLACK) { cls += ' has'; inner = '<span class="disc lg b"></span>'; }
          else if (v === WHITE) { cls += ' has'; inner = '<span class="disc lg w"></span>'; }
          else if (showHints && legalSet[i]) { cls += ' hint-cell'; inner = '<span class="hint"></span>'; }
          if (i === last) cls += ' last';
          el.className = cls;
          if (el.innerHTML !== inner) el.innerHTML = inner;
        }
        var d = countDiscs(board);
        cntB.textContent = d.b; cntW.textContent = d.w;
        var tot = Math.max(1, d.b + d.w);
        barB.style.width = (d.b / tot * 100).toFixed(1) + '%';
        barW.style.width = (d.w / tot * 100).toFixed(1) + '%';
        turnDisc.className = 'disc xs ' + (turn === BLACK ? 'b' : 'w');
        if (chooserOpen) {
          turnTxt.textContent = '내 말을 골라 주세요';
          turnNote.textContent = '흑이 먼저 둬요. 백을 고르면 AI(흑)가 먼저 둬요.';
        } else if (over) {
          turnTxt.textContent = '게임 끝! 흑 ' + d.b + ' · 백 ' + d.w;
          turnNote.textContent = d.b > d.w ? '흑이 더 많아요!' : d.w > d.b ? '백이 더 많아요!' : '동점이에요!';
        } else if (isAIMode()) {
          turnTxt.textContent = colorName(turn) + ' 차례 · ' + (humanTurn() ? '내 차례!' : 'AI 생각 중…');
          turnNote.textContent = humanTurn()
            ? ('은은한 점이 보이는 ' + lv.length + '곳에 놓을 수 있어요.')
            : 'AI가 둘 곳을 고르는 중이에요…';
        } else {
          turnTxt.textContent = colorName(turn) + ' 차례';
          turnNote.textContent = '은은한 점이 보이는 ' + lv.length + '곳에 놓을 수 있어요.';
        }
      }

      function scheduleTurn() {
        clearTimeout(aiTimer); aiTimer = null;
        api.stopThink();
        if (over) { aiBusy = false; render(); return; }
        if (paused) { aiBusy = false; render(); return; }
        if (isAIMode() && turn === aiColor()) {
          aiBusy = true; render();
          var wait = AI_DELAY_MIN + Math.floor(Math.random() * (AI_DELAY_MAX - AI_DELAY_MIN + 1));
          aiTimer = setTimeout(function () {
            aiTimer = null;
            if (over || paused) { aiBusy = false; return; }
            var idx = pickAI(board, aiColor(), api.mode);
            aiBusy = false;
            if (idx >= 0) doMove(idx, turn);
            else scheduleTurn();
          }, wait);
        } else {
          aiBusy = false; render();
          api.beginThink(function () {
            if (over || aiBusy) return;
            var mv = legalMoves(board, turn);
            if (!mv.length) return;
            api.toast('⏰ 생각 시간이 끝나서 대신 놓았어요!', 1500);
            doMove(BP.pick(mv, Math.random).i, turn);
          });
        }
      }

      /* 패스 안내 팝업 — 확인을 눌러야 진행 */
      function showPassNotice(skipped, mover) {
        var msg;
        if (isAIMode()) {
          msg = skipped === myColor()
            ? '놓을 곳이 없어서 한 번 쉬어요!\n상대가 한 번 더 둬요'
            : 'AI(' + colorName(skipped) + ')가 놓을 곳이 없어서 한 번 쉬어요!\n내가 한 번 더 둬요';
        } else {
          msg = colorName(skipped) + '이 놓을 곳이 없어서 한 번 쉬어요!\n' + colorName(mover) + '가 한 번 더 둬요';
        }
        api.overlay({
          emoji: '😮', title: '놓을 곳이 없어요!', msg: msg,
          buttons: [{ label: '확인', cls: 'warm', fn: function () { paused = false; scheduleTurn(); } }]
        });
      }

      function doMove(idx, p) {
        if (over || board[idx] !== 0) return false;
        var fl = flipsAt(board, idx, p);
        if (!fl) return false;
        api.stopThink();
        history.push({ board: board.slice(), turn: turn, last: last });
        if (history.length > 120) history.shift();
        applyMove(board, idx, p);
        last = idx;
        turn = 3 - p;
        if (!legalMoves(board, turn).length) {
          var skipped = turn, other = 3 - turn;
          if (!legalMoves(board, other).length) { render(); finish(); return true; }
          turn = other;
          paused = true;
          render();
          showPassNotice(skipped, other);
          return true;
        }
        scheduleTurn();
        return true;
      }

      function finish() {
        if (over) return;
        over = true; aiBusy = false; clearTimeout(aiTimer); aiTimer = null;
        api.stopThink();
        var d = countDiscs(board);
        var winner = d.b > d.w ? BLACK : d.w > d.b ? WHITE : 0;
        var result;
        if (isAIMode()) result = winner === myColor() ? 'w' : winner === aiColor() ? 'l' : 'd';
        else result = winner === BLACK ? 'w' : winner === WHITE ? 'l' : 'd';
        api.record(result);
        render();
        var emoji = result === 'w' ? '🏆' : result === 'l' ? '💪' : '🤝';
        var title = result === 'w' ? (isAIMode() ? '내가 이겼어요!' : '흑 승리!') :
          result === 'l' ? (isAIMode() ? '아쉽게 졌어요!' : '백 승리!') : '무승부!';
        var msg = '흑 ' + d.b + ' · 백 ' + d.w + '\n' +
          (result === 'w' ? '멋져요! 한 번 더 해 볼까요?' : result === 'l' ? '다음엔 이길 수 있어요!' : '비겼어요. 다시 도전!');
        finishTimer = setTimeout(function () {
          api.overlay({
            emoji: emoji, title: title, msg: msg,
            buttons: [
              { label: '↺ 다시 하기', cls: 'warm', fn: newGame },
              { label: '홈으로', cls: 'ghost', fn: function () { location.hash = '#/'; } }
            ]
          });
        }, 380);
      }

      function undo() {
        if (!history.length) { api.toast('되돌릴 수가 없어요', 1100); return; }
        clearTimeout(aiTimer); aiTimer = null; clearTimeout(finishTimer); finishTimer = null;
        api.stopThink(); aiBusy = false; paused = false; api.closeOverlay();
        over = false;
        var target = isAIMode() ? myColor() : null;
        var guard = 0;
        while (history.length && guard++ < 80) {
          var st = history.pop();
          board = st.board.slice(); turn = st.turn; last = st.last;
          if (target === null || turn === target) break;
        }
        scheduleTurn();
      }

      gridEl.addEventListener('click', function (ev) {
        var el = ev.target.closest ? ev.target.closest('.oc') : null;
        if (!el) return;
        if (over || aiBusy || paused || (isAIMode() && !sideChosen) || !humanTurn()) return;
        var idx = +el.getAttribute('data-i');
        if (board[idx] !== 0) return;
        if (!flipsAt(board, idx, turn)) return;
        doMove(idx, turn);
      });

      stage.querySelectorAll('[data-side]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (!isAIMode()) return;
          var s = b.getAttribute('data-side');
          if (s === mySide && sideChosen) return;
          chooseSide(s);
        });
      });
      stage.querySelector('[data-role="undo"]').addEventListener('click', undo);
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { newGame(); });

      api.on('mode', function () { newGame(); });
      api.on('think', function () { if (!over && !paused && humanTurn() && !(isAIMode() && !sideChosen)) scheduleTurn(); });
      newGame();
      return function () { clearTimeout(aiTimer); clearTimeout(finishTimer); api.stopThink(); };
    }
  });
})();
