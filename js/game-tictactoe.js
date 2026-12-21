/* ⑨ 틱택토 — 오프라인 AI 쉬움/보통/어려움 + 2인용, 생각 시간, 승/패/무 전적
   v1.1: AI 대결 시 내 말(X/O)을 고르고 시작 · 전통 규칙대로 X 선공(내가 O면 AI가 먼저) */
(function () {
  'use strict';
  var BP = window.BP;
  var LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  var XSVG = '<svg viewBox="0 0 100 100"><g stroke="#ff5c6c" stroke-width="13" stroke-linecap="round"><line x1="26" y1="26" x2="74" y2="74"/><line x1="74" y1="26" x2="26" y2="74"/></g></svg>';
  var OSVG = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="26" fill="none" stroke="#3d8bfd" stroke-width="13"/></svg>';

  function winnerOf(b) {
    for (var i = 0; i < LINES.length; i++) {
      var l = LINES[i];
      if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) return { w: b[l[0]], line: l };
    }
    return null;
  }
  function empties(b) { var o = []; for (var i = 0; i < 9; i++) if (!b[i]) o.push(i); return o; }

  function bestMove(b, me) {
    var opp = me === 'O' ? 'X' : 'O';
    // win
    var e = empties(b);
    for (var i = 0; i < e.length; i++) { b[e[i]] = me; if (winnerOf(b)) { b[e[i]] = ''; return e[i]; } b[e[i]] = ''; }
    for (i = 0; i < e.length; i++) { b[e[i]] = opp; if (winnerOf(b)) { b[e[i]] = ''; return e[i]; } b[e[i]] = ''; }
    // minimax
    return minimaxRoot(b, me);
  }
  function minimaxRoot(b, me) {
    var best = -2, bestIdx = -1, e = BP.shuffle(empties(b), Math.random);
    for (var i = 0; i < e.length; i++) {
      b[e[i]] = me;
      var sc = minimax(b, 0, false, me);
      b[e[i]] = '';
      if (sc > best) { best = sc; bestIdx = e[i]; }
    }
    return bestIdx >= 0 ? bestIdx : e[0];
  }
  function minimax(b, depth, isMax, me) {
    var w = winnerOf(b);
    if (w) return w.w === me ? 10 - depth : depth - 10;
    var e = empties(b);
    if (!e.length) return 0;
    var opp = me === 'O' ? 'X' : 'O';
    var best = isMax ? -99 : 99;
    for (var i = 0; i < e.length; i++) {
      b[e[i]] = isMax ? me : opp;
      var sc = minimax(b, depth + 1, !isMax, me);
      b[e[i]] = '';
      best = isMax ? Math.max(best, sc) : Math.min(best, sc);
    }
    return best;
  }

  BP.register('tictactoe', {
    emoji: '⭕', title: '틱택토', theme: '3×3 삼목', bodyClass: 'ttt-page', kind: 'board',
    mount: function (stage, api) {
      stage.innerHTML =
        '<div class="ttt-wrap"><div class="ttt-board"><div class="ttt-grid" data-role="grid"></div></div></div>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">⭕ 내 차례를 기다려요</div>' +
        '    <div class="turn-box" style="margin-top:8px"><span class="stone-ic" data-role="turnIc" style="display:flex;align-items:center;justify-content:center;background:#fff;padding:4px"></span>' +
        '    <div class="turn-txt"><b data-role="turnTxt">내 차례</b><span data-role="turnSub">X · 나</span></div></div>' +
        '    <div style="margin-top:10px"><span class="turn-pill" data-bp-think>🕰 제한 없음</span></div></div>' +
        '  <div class="p-card" data-role="sideCard"><div class="p-label">내 말 (AI 대결)</div>' +
        '    <div class="seg side-seg" data-role="sideSeg">' +
        '      <button type="button" class="seg-btn" data-side="X">X <small>먼저</small></button>' +
        '      <button type="button" class="seg-btn" data-side="O">O <small>AI 먼저</small></button>' +
        '    </div><div class="tiny-note" data-role="sideNote"></div></div>' +
        api.recCard() +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 새 게임</button></div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var turnIc = stage.querySelector('[data-role="turnIc"]');
      var turnTxt = stage.querySelector('[data-role="turnTxt"]');
      var turnSub = stage.querySelector('[data-role="turnSub"]');
      var sideCard = stage.querySelector('[data-role="sideCard"]');
      var sideSeg = stage.querySelector('[data-role="sideSeg"]');
      var sideNote = stage.querySelector('[data-role="sideNote"]');
      var board = new Array(9).fill(''), turn = 'X', over = false, winLine = null, aiTimer = null, aiThinking = false;
      var myMark = 'X', sideChosen = false;

      for (var i = 0; i < 9; i++) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'ttt-cell'; b.setAttribute('data-i', i);
        b.addEventListener('click', (function (idx) { return function () { onCell(idx); }; })(i));
        gridEl.appendChild(b);
      }

      function isAIMode() { return api.mode !== '2p'; }
      function aiMark() { return myMark === 'X' ? 'O' : 'X'; }
      function humanTurn() { return !isAIMode() || turn === myMark; }

      function updateSideUI() {
        sideCard.hidden = !isAIMode();
        sideSeg.querySelectorAll('[data-side]').forEach(function (btn) {
          var on = btn.getAttribute('data-side') === myMark;
          btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        sideNote.textContent = myMark === 'X' ? 'X · 내가 먼저 둬요' : 'O · AI(X)가 먼저 둬요';
      }

      function showSideChooser() {
        api.overlay({
          emoji: '🎯', title: '내 말을 골라요!', msg: '전통 규칙대로 X가 먼저 둬요.\nO를 고르면 AI가 먼저 둬요.',
          buttons: [
            { label: 'X · 내가 먼저', cls: 'warm', fn: function () { chooseSide('X'); } },
            { label: 'O · AI 먼저', cls: 'ghost', fn: function () { chooseSide('O'); } }
          ]
        });
      }
      function chooseSide(m) {
        myMark = (m === 'O') ? 'O' : 'X'; sideChosen = true;
        updateSideUI(); newGame();
      }

      function render() {
        var cells = gridEl.querySelectorAll('.ttt-cell');
        for (var i = 0; i < 9; i++) {
          var c = cells[i];
          c.innerHTML = board[i] === 'X' ? XSVG : board[i] === 'O' ? OSVG : '';
          c.classList.toggle('win', !!(winLine && winLine.indexOf(i) >= 0));
          c.disabled = !!board[i] || over || !humanTurn() || aiThinking;
        }
        var ic = turn === 'X' ? XSVG : OSVG;
        turnIc.innerHTML = ic;
        if (over) {
          turnTxt.textContent = '게임 끝!';
          turnSub.textContent = winLine ? (winnerText() + ' 승리!') : '무승부!';
        } else {
          if (isAIMode()) {
            turnTxt.textContent = humanTurn() ? '내 차례' : 'AI가 생각 중…';
            turnSub.textContent = turn + ' · ' + (humanTurn() ? '나(사람)' : 'AI ' + api.modeLabel(api.mode).replace('AI ', ''));
          } else {
            turnTxt.textContent = turn === 'X' ? 'X 차례' : 'O 차례';
            turnSub.textContent = '2인용 대결';
          }
        }
      }
      function winnerText() {
        if (!winLine) return '';
        var w = board[winLine[0]];
        if (api.mode === '2p') return w;
        return w === myMark ? '나' : 'AI';
      }

      function newGame() {
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        api.stopThink();
        updateSideUI();
        board = new Array(9).fill(''); turn = 'X'; over = false; winLine = null; aiThinking = false;
        if (isAIMode() && !sideChosen) {
          render();
          showSideChooser();
          return;
        }
        render();
        startTurn();
      }

      function startTurn() {
        if (over) return;
        if (isAIMode() && turn === aiMark()) {
          api.stopThink(); aiThinking = true; render();
          aiTimer = setTimeout(function () {
            aiTimer = null; aiThinking = false;
            if (over) return;
            var idx = aiPick();
            if (idx < 0) return;
            play(idx, aiMark());
          }, 420);
        } else {
          render();
          api.beginThink(function () {
            if (over) return;
            api.toast('⏰ 생각 시간이 끝나서 대신 놓았어요!', 1500);
            var e = empties(board);
            if (!e.length) return;
            play(BP.pick(e, Math.random), turn);
          });
        }
      }

      function aiPick() {
        var e = empties(board);
        if (!e.length) return -1;
        var me = aiMark();
        if (api.mode === 'easy') {
          if (Math.random() < 0.45) return bestMove(board.slice(), me);
          return BP.pick(e, Math.random);
        }
        if (api.mode === 'normal') {
          if (Math.random() < 0.85) return bestMove(board.slice(), me);
          return BP.pick(e, Math.random);
        }
        return bestMove(board.slice(), me);
      }

      function play(i, p) {
        if (over || board[i]) return;
        api.stopThink();
        board[i] = p;
        var w = winnerOf(board);
        if (w) { winLine = w.line; over = true; turn = p; render(); finish(w.w); return; }
        if (!empties(board).length) { over = true; render(); finish(null); return; }
        turn = p === 'X' ? 'O' : 'X';
        render();
        startTurn();
      }

      function finish(winner) {
        var result;
        if (isAIMode()) result = winner === myMark ? 'w' : winner === aiMark() ? 'l' : 'd';
        else result = winner === 'X' ? 'w' : winner === 'O' ? 'l' : 'd';
        api.record(result);
        var emoji = result === 'w' ? '🏆' : result === 'l' ? '💪' : '🤝';
        var title = result === 'w' ? (api.mode === '2p' ? 'X 승리!' : '내가 이겼어요!') : result === 'l' ? (api.mode === '2p' ? 'O 승리!' : '아쉽게 졌어요!') : '무승부!';
        var msg = result === 'w' ? '멋져요! 한 번 더 해 볼까요?' : result === 'l' ? '다음엔 이길 수 있어요!' : '비겼어요. 다시 도전!';
        setTimeout(function () {
          api.overlay({
            emoji: emoji, title: title, msg: msg,
            buttons: [
              { label: '↺ 다시 하기', cls: 'warm', fn: newGame },
              { label: '홈으로', cls: 'ghost', fn: function () { location.hash = '#/'; } }
            ]
          });
        }, 380);
      }

      function onCell(i) {
        if (over || aiThinking || !humanTurn() || board[i]) return;
        play(i, turn);
      }

      sideSeg.querySelectorAll('[data-side]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var m = btn.getAttribute('data-side');
          if (!isAIMode()) return;
          if (m === myMark && sideChosen) { newGame(); return; }
          chooseSide(m);
        });
      });

      api.on('mode', function () { newGame(); });
      api.on('think', function () { if (!over && humanTurn()) api.beginThink(function () { api.toast('⏰ 시간 초과!', 1200); var e = empties(board); if (e.length) play(BP.pick(e, Math.random), turn); }); });
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () {
        api.overlay({ emoji: '🔄', title: '새 게임을 시작할까요?', msg: '', buttons: [{ label: '새 게임', cls: 'warm', fn: newGame }, { label: '취소', cls: 'ghost', fn: function () { } }] });
      });
      updateSideUI();
      return function () { if (aiTimer) clearTimeout(aiTimer); api.stopThink(); };
    }
  });
})();
