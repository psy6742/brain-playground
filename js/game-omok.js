/* ⑩ 오목 — 고전 나무 바둑판 15×15, AI 쉬움/보통/어려움 + 2인용, 생각 시간, 무르기, 승/패/무 전적 */
(function () {
  'use strict';
  var BP = window.BP;
  var N = 15, PITCH = 30, MARGIN = 15, VB = 450;
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  function inB(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }
  function checkWin(b, r, c, p) {
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], cnt = 1;
      for (var s = -1; s <= 1; s += 2) {
        var rr = r + dr * s, cc = c + dc * s;
        while (inB(rr, cc) && b[rr][cc] === p) { cnt++; rr += dr * s; cc += dc * s; }
      }
      if (cnt >= 5) return true;
    }
    return false;
  }
  function linesThrough(b, r, c, p) {
    // [count, openEnds] for each direction if p placed at r,c
    var res = [];
    for (var d = 0; d < 4; d++) {
      var dr = DIRS[d][0], dc = DIRS[d][1], cnt = 1, open = 0;
      for (var s = -1; s <= 1; s += 2) {
        var rr = r + dr * s, cc = c + dc * s;
        while (inB(rr, cc) && b[rr][cc] === p) { cnt++; rr += dr * s; cc += dc * s; }
        if (inB(rr, cc) && !b[rr][cc]) open++;
      }
      res.push([cnt, open]);
    }
    return res;
  }
  function scorePoint(b, r, c, p) {
    var total = 0, ls = linesThrough(b, r, c, p);
    for (var i = 0; i < ls.length; i++) {
      var cnt = ls[i][0], open = ls[i][1];
      if (cnt >= 5) return 1000000;
      if (cnt === 4) total += open === 2 ? 120000 : (open === 1 ? 12000 : 0);
      else if (cnt === 3) total += open === 2 ? 9000 : (open === 1 ? 900 : 0);
      else if (cnt === 2) total += open === 2 ? 350 : (open === 1 ? 70 : 0);
      else if (cnt === 1) total += open === 2 ? 22 : (open === 1 ? 5 : 0);
    }
    return total;
  }
  function candidates(b) {
    var seen = {}, out = [];
    var any = false;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (b[r][c]) any = true;
    if (!any) return [{ r: 7, c: 7 }];
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      if (b[r][c]) continue;
      var near = false;
      for (var dr = -2; dr <= 2 && !near; dr++) for (var dc = -2; dc <= 2; dc++) {
        if (inB(r + dr, c + dc) && b[r + dr][c + dc]) { near = true; break; }
      }
      if (near && !seen[r * N + c]) { seen[r * N + c] = 1; out.push({ r: r, c: c }); }
    }
    return out;
  }
  function aiChoose(b, me, level) {
    var opp = me === 'X' ? 'O' : 'X';
    var cands = candidates(b);
    if (!cands.length) return null;
    // immediate win
    for (var i = 0; i < cands.length; i++) {
      if (scorePoint(b, cands[i].r, cands[i].c, me) >= 1000000) return cands[i];
    }
    if (level === 'easy') {
      if (Math.random() < 0.45) {
        var best = null, bs = -1;
        cands.forEach(function (q) { var s = scorePoint(b, q.r, q.c, me) + scorePoint(b, q.r, q.c, opp); if (s > bs) { bs = s; best = q; } });
        if (best && Math.random() < 0.6) return best;
      }
      return BP.pick(cands, Math.random);
    }
    var scored = cands.map(function (q) {
      var atk = scorePoint(b, q.r, q.c, me), def = scorePoint(b, q.r, q.c, opp);
      return { r: q.r, c: q.c, atk: atk, def: def, s: atk + def * (level === 'hard' ? 1.08 : 0.92) };
    });
    scored.sort(function (a, b2) { return b2.s - a.s; });
    if (level === 'normal') {
      var top = scored.slice(0, Math.min(3, scored.length));
      return BP.pick(top, Math.random);
    }
    // hard: block immediate threats first, then 2-ply check
    var block = scored.filter(function (q) { return q.def >= 1000000; })[0];
    if (block) return { r: block.r, c: block.c };
    var tried = scored.slice(0, Math.min(8, scored.length));
    var bestMove = null, bestScore = -1;
    for (var t = 0; t < tried.length; t++) {
      var mv = tried[t];
      var nb = b.map(function (row) { return row.slice(); });
      nb[mv.r][mv.c] = me;
      var oppBest = 0, opCands = candidates(nb);
      for (var k = 0; k < Math.min(opCands.length, 40); k++) {
        var q2 = opCands[k];
        var sc = scorePoint(nb, q2.r, q2.c, opp) + 0.35 * scorePoint(nb, q2.r, q2.c, me);
        if (sc > oppBest) oppBest = sc;
      }
      var val = mv.atk * 1.05 + mv.def * 1.0 - oppBest * 0.85;
      if (val > bestScore) { bestScore = val; bestMove = mv; }
    }
    return bestMove ? { r: bestMove.r, c: bestMove.c } : tried[0];
  }

  BP.register('omok', {
    emoji: '🪵', title: '오목', theme: '고전 나무 바둑판', bodyClass: 'omok-page', kind: 'board',
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="ok-wrap"><div class="ok-board">' +
        '  <svg data-role="board" viewBox="0 0 450 450"></svg>' +
        '</div></section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🪵 다섯 알을 먼저!</div>' +
        '    <div class="turn-box" style="margin-top:8px"><span class="stone-ic black" data-role="turnIc"></span>' +
        '    <div class="turn-txt"><b data-role="turnTxt">내 차례</b><span data-role="turnSub">흑 · 나(사람)</span></div></div>' +
        '    <div style="margin-top:10px"><span class="turn-pill" data-bp-think>🕰 제한 없음</span></div></div>' +
        api.recCard() +
        '  <div class="p-card"><div class="btn-row">' +
        '    <button type="button" class="btn ghost btn-sm" data-role="undo">↩ 무르기</button>' +
        '    <button type="button" class="btn ghost btn-sm" data-role="restart">↺ 새 게임</button>' +
        '  </div></div>' +
        '</aside>';

      var svg = stage.querySelector('[data-role="board"]');
      var turnIc = stage.querySelector('[data-role="turnIc"]');
      var turnTxt = stage.querySelector('[data-role="turnTxt"]');
      var turnSub = stage.querySelector('[data-role="turnSub"]');
      var undoBtn = stage.querySelector('[data-role="undo"]');
      var b = [], turn = 'X', over = false, history = [], aiTimer = null, lastMove = null, winCells = null, aiThinking = false;

      function emptyBoard() { var g = []; for (var r = 0; r < N; r++) { var row = []; for (var c = 0; c < N; c++) row.push(''); g.push(row); } return g; }

      function drawBoardBase() {
        var s = '<defs>' +
          '<radialGradient id="okBlack" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#6f7585"/><stop offset=".55" stop-color="#1f232c"/><stop offset="1" stop-color="#07090d"/></radialGradient>' +
          '<radialGradient id="okWhite" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#eef1f6"/><stop offset="1" stop-color="#bcc4d2"/></radialGradient>' +
          '<linearGradient id="okWood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eecb8c"/><stop offset=".55" stop-color="#dbaa63"/><stop offset="1" stop-color="#c48f4f"/></linearGradient>' +
          '</defs><rect x="0" y="0" width="450" height="450" rx="14" fill="url(#okWood)"/>';
        for (var i = 0; i < N; i++) {
          var p = MARGIN + i * PITCH;
          s += '<line x1="' + MARGIN + '" y1="' + p + '" x2="' + (VB - MARGIN) + '" y2="' + p + '" stroke="#6e4a22" stroke-width="' + (i === 0 || i === N - 1 ? 2.2 : 1.1) + '" opacity=".8"/>';
          s += '<line x1="' + p + '" y1="' + MARGIN + '" x2="' + p + '" y2="' + (VB - MARGIN) + '" stroke="#6e4a22" stroke-width="' + (i === 0 || i === N - 1 ? 2.2 : 1.1) + '" opacity=".8"/>';
        }
        [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]].forEach(function (pt) {
          s += '<circle cx="' + (MARGIN + pt[1] * PITCH) + '" cy="' + (MARGIN + pt[0] * PITCH) + '" r="3.6" fill="#5a3b18"/>';
        });
        s += '<g data-role="stones"></g><g data-role="marks"></g>';
        svg.innerHTML = s;
      }

      function px(c) { return MARGIN + c * PITCH; }
      function drawStones() {
        var g = svg.querySelector('[data-role="stones"]'), m = svg.querySelector('[data-role="marks"]');
        var html = '';
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
          if (!b[r][c]) continue;
          html += '<circle cx="' + px(c) + '" cy="' + px(r) + '" r="13.2" fill="url(#' + (b[r][c] === 'X' ? 'okBlack' : 'okWhite') + ')" stroke="' + (b[r][c] === 'X' ? '#05070a' : '#aeb7c6') + '" stroke-width="1"/>';
        }
        g.innerHTML = html;
        var mh = '';
        if (lastMove && b[lastMove.r][lastMove.c]) {
          mh += '<circle cx="' + px(lastMove.c) + '" cy="' + px(lastMove.r) + '" r="5" fill="none" stroke="' + (b[lastMove.r][lastMove.c] === 'X' ? '#ffd84d' : '#e5484d') + '" stroke-width="2.5"/>';
        }
        if (winCells) {
          winCells.forEach(function (w) {
            mh += '<circle cx="' + px(w.c) + '" cy="' + px(w.r) + '" r="14.5" fill="none" stroke="#ffd84d" stroke-width="3"/>';
          });
        }
        m.innerHTML = mh;
      }

      function isAIMode() { return api.mode !== '2p'; }
      function humanTurn() { return !isAIMode() || turn === 'X'; }

      function render() {
        drawStones();
        turnIc.className = 'stone-ic ' + (turn === 'X' ? 'black' : 'white');
        if (over) {
          turnTxt.textContent = '게임 끝!';
          turnSub.textContent = winCells ? (winnerLabel() + ' 승리!') : '무승부!';
        } else if (isAIMode()) {
          turnTxt.textContent = humanTurn() ? '내 차례' : 'AI가 생각 중…';
          turnSub.textContent = humanTurn() ? '흑 · 나(사람)' : '백 · AI ' + api.modeLabel(api.mode).replace('AI ', '');
        } else {
          turnTxt.textContent = turn === 'X' ? '흑 차례' : '백 차례';
          turnSub.textContent = '2인용 대결';
        }
        undoBtn.disabled = !history.length || aiThinking;
      }
      function winnerLabel() { return api.mode === '2p' ? (turn === 'X' ? '흑' : '백') : (turn === 'X' ? '나' : 'AI'); }

      function newGame() {
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        api.stopThink();
        b = emptyBoard(); turn = 'X'; over = false; history = []; lastMove = null; winCells = null; aiThinking = false;
        drawBoardBase(); render();
        startTurn();
      }

      function startTurn() {
        if (over) return;
        if (isAIMode() && turn === 'O') {
          api.stopThink(); aiThinking = true; render();
          aiTimer = setTimeout(function () {
            aiTimer = null; aiThinking = false;
            if (over) return;
            var mv = aiChoose(b, 'O', api.mode);
            if (mv) play(mv.r, mv.c, 'O');
          }, 380);
        } else {
          render();
          api.beginThink(function () {
            if (over) return;
            api.toast('⏰ 생각 시간이 끝나서 대신 놓았어요!', 1600);
            var mv = aiChoose(b, turn, 'normal');
            if (mv) play(mv.r, mv.c, turn);
          });
        }
      }

      function play(r, c, p) {
        if (over || b[r][c]) return;
        api.stopThink();
        b[r][c] = p; history.push({ r: r, c: c, p: p }); lastMove = { r: r, c: c };
        if (checkWin(b, r, c, p)) {
          over = true;
          winCells = [];
          for (var d = 0; d < 4; d++) {
            var cells = [{ r: r, c: c }];
            for (var s = -1; s <= 1; s += 2) {
              var rr = r + DIRS[d][0] * s, cc = c + DIRS[d][1] * s;
              while (inB(rr, cc) && b[rr][cc] === p) { cells.push({ r: rr, c: cc }); rr += DIRS[d][0] * s; cc += DIRS[d][1] * s; }
            }
            if (cells.length >= 5) { winCells = cells; break; }
          }
          turn = p;
          render();
          finish(p);
          return;
        }
        var full = true;
        for (var rr2 = 0; rr2 < N && full; rr2++) for (var cc2 = 0; cc2 < N; cc2++) if (!b[rr2][cc2]) { full = false; break; }
        if (full) { over = true; render(); finish(null); return; }
        turn = p === 'X' ? 'O' : 'X';
        render();
        startTurn();
      }

      function finish(winner) {
        var result;
        if (isAIMode()) result = winner === 'X' ? 'w' : winner === 'O' ? 'l' : 'd';
        else result = winner === 'X' ? 'w' : winner === 'O' ? 'l' : 'd';
        api.record(result);
        var emoji = result === 'w' ? '🏆' : result === 'l' ? '💪' : '🤝';
        var title = result === 'w' ? (api.mode === '2p' ? '흑 승리!' : '내가 이겼어요!') : result === 'l' ? (api.mode === '2p' ? '백 승리!' : '아쉽게 졌어요!') : '무승부!';
        var msg = result === 'w' ? '오목! 멋져요!' : result === 'l' ? '다음엔 이길 수 있어요!' : '판이 가득 찼어요. 다시 도전!';
        setTimeout(function () {
          api.overlay({
            emoji: emoji, title: title, msg: msg,
            buttons: [
              { label: '↺ 다시 하기', cls: 'warm', fn: newGame },
              { label: '홈으로', cls: 'ghost', fn: function () { location.hash = '#/'; } }
            ]
          });
        }, 420);
      }

      function onBoardClick(ev) {
        if (over || aiThinking || !humanTurn()) return;
        var rect = svg.getBoundingClientRect();
        var vx = (ev.clientX - rect.left) / rect.width * VB;
        var vy = (ev.clientY - rect.top) / rect.height * VB;
        var c = Math.round((vx - MARGIN) / PITCH), r = Math.round((vy - MARGIN) / PITCH);
        if (!inB(r, c)) return;
        if (Math.hypot(vx - px(c), vy - px(r)) > 24) return;
        if (b[r][c]) return;
        play(r, c, turn);
      }

      function undo() {
        if (over || aiThinking || !history.length) return;
        api.stopThink();
        if (isAIMode()) {
          // remove AI move (if last was AI) and human move
          if (history.length && history[history.length - 1].p === 'O') history.pop();
          if (history.length && history[history.length - 1].p === 'X') history.pop();
        } else {
          history.pop();
        }
        b = emptyBoard();
        history.forEach(function (m) { b[m.r][m.c] = m.p; });
        lastMove = history.length ? { r: history[history.length - 1].r, c: history[history.length - 1].c } : null;
        winCells = null;
        turn = 'X';
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        render();
        startTurn();
      }

      svg.addEventListener('click', onBoardClick);
      undoBtn.addEventListener('click', undo);
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () {
        api.overlay({ emoji: '🔄', title: '새 게임을 시작할까요?', msg: '', buttons: [{ label: '새 게임', cls: 'warm', fn: newGame }, { label: '취소', cls: 'ghost', fn: function () { } }] });
      });
      api.on('mode', function () { newGame(); });
      api.on('think', function () { if (!over && humanTurn()) api.beginThink(function () { if (over) return; api.toast('⏰ 시간 초과!', 1200); var mv = aiChoose(b, turn, 'normal'); if (mv) play(mv.r, mv.c, turn); }); });
      return function () { if (aiTimer) clearTimeout(aiTimer); api.stopThink(); };
    }
  });
})();
