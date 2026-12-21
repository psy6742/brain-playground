/* ⑩ 오목 — 고전 나무 바둑판 15×15, AI 쉬움/보통/어려움 + 2인용, 생각 시간, 무르기, 승/패/무 전적
   v1.1: AI 대결 시 내 말(흑/백)을 고르고 시작 · 전통 규칙대로 흑 선공(내가 백이면 AI가 먼저)
   v1.2: 난이도 차이를 분명히 — 쉬움은 돌 근처·변두리 금지 + 3목/4목 방어에 적당한 빈틈(아이도 이길 수 있게),
   보통은 대부분 방어하되 가끔 빈틈, 어려움은 열린 4목·4목을 모두 막고 2수 앞까지 읽는다 */
(function () {
  'use strict';
  var BP = window.BP;
  var N = 15, PITCH = 30, MARGIN = 15, VB = 450;
  var DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

  // 패턴 점수
  var S_WIN = 10000000, S_OPEN4 = 1000000, S_FOUR = 100000, S_OPEN3 = 20000, S_THREE = 2000;
  var S_OPEN2 = 800, S_TWO = 150, S_OPEN1 = 20, S_ONE = 4;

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
  // (r,c)에 p를 놓는다고 가정했을 때 4방향의 [연속 개수, 열린 끝 수]
  function linesThrough(b, r, c, p) {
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
      if (cnt >= 5) return S_WIN;
      if (cnt === 4) total += open === 2 ? S_OPEN4 : (open === 1 ? S_FOUR : 0);
      else if (cnt === 3) total += open === 2 ? S_OPEN3 : (open === 1 ? S_THREE : 0);
      else if (cnt === 2) total += open === 2 ? S_OPEN2 : (open === 1 ? S_TWO : 0);
      else if (cnt === 1) total += open === 2 ? S_OPEN1 : (open === 1 ? S_ONE : 0);
    }
    return total;
  }
  function candidates(b) {
    var out = [], any = false;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (b[r][c]) { any = true; break; }
    if (!any) return [{ r: 7, c: 7 }];
    for (r = 0; r < N; r++) for (c = 0; c < N; c++) {
      if (b[r][c]) continue;
      var near = false;
      for (var dr = -2; dr <= 2 && !near; dr++) for (var dc = -2; dc <= 2; dc++) {
        if (!inB(r + dr, c + dc)) continue;
        if (b[r + dr][c + dc]) { near = true; break; }
      }
      if (near) out.push({ r: r, c: c });
    }
    return out;
  }
  function copyBoard(b) { return b.map(function (row) { return row.slice(); }); }

  function near1(b, r, c) {
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      if (inB(r + dr, c + dc) && b[r + dr][c + dc]) return true;
    }
    return false;
  }
  function bestBy(list, fn) {
    var best = null, bv = -Infinity;
    for (var i = 0; i < list.length; i++) { var v = fn(list[i]); if (v > bv) { bv = v; best = list[i]; } }
    return best;
  }

  // 쉬움: 돌 근처에서만 두고(변두리 금지), 3목/4목 방어는 적당한 빈틈을 남긴다
  function easyChoose(b, me, opp, scored) {
    var pool = scored.filter(function (x) {
      var tactical = x.atk >= S_THREE || x.def >= S_THREE;
      if (tactical) return true;
      if (x.r === 0 || x.r === N - 1 || x.c === 0 || x.c === N - 1) return false;
      return near1(b, x.r, x.c);
    });
    if (!pool.length) pool = scored;
    function dropHighThreat(list, limit) {
      var alt = list.filter(function (x) { return x.def < limit; });
      return alt.length ? alt : list;
    }

    // 1) 상대가 바로 이기는 수(4목 → 5목): 78%만 막는다 — 가끔 빈틈을 남겨 아이가 이길 수 있게
    var defWin = pool.filter(function (x) { return x.def >= S_WIN; });
    if (defWin.length) {
      if (Math.random() < 0.78) return pickOne(bestBy(defWin, function (x) { return x.atk + x.def * 0.4; }));
      pool = dropHighThreat(pool, S_WIN); // 놓칠 때는 막는 자리를 일부러 피하고 공격
    }

    // 2) 내 열린 4목(무조건 이기는 수)은 대부분 잡는다
    var myOpen4 = pool.filter(function (x) { return x.atk >= S_OPEN4; });
    if (myOpen4.length && Math.random() < 0.9) return pickOne(bestBy(myOpen4, function (x) { return x.atk + x.def; }));

    // 3) 상대 열린 4목을 허용하는 자리(열린 3목의 끝 등): 45%만 막는다
    var defOpen4 = pool.filter(function (x) { return x.def >= S_OPEN4; });
    if (defOpen4.length) {
      if (Math.random() < 0.45) return pickOne(bestBy(defOpen4, function (x) { return x.atk + x.def * 0.3; }));
      pool = dropHighThreat(pool, S_OPEN4);
    }

    // 4) 상대 4목(한쪽 끝)을 허용하는 자리: 35%만 막는다
    var defFour = pool.filter(function (x) { return x.def >= S_FOUR; });
    if (defFour.length) {
      if (Math.random() < 0.35) return pickOne(bestBy(defFour, function (x) { return x.atk + x.def * 0.3; }));
      pool = dropHighThreat(pool, S_FOUR);
    }

    // 5) 상대 열린 3목: 절반 조금 넘게(55%) 막는다
    var defOpen3 = pool.filter(function (x) { return x.def >= S_OPEN3; });
    if (defOpen3.length) {
      if (Math.random() < 0.55) return pickOne(bestBy(defOpen3, function (x) { return x.atk + x.def * 0.25; }));
      pool = dropHighThreat(pool, S_OPEN3);
    }

    // 6) 그 외: 공격 위주로 두되 돌 근처 상위 3곳 중 하나를 고른다
    pool.forEach(function (x) { x.total = x.atk + x.def * 0.25; });
    pool.sort(function (a, b2) { return b2.total - a.total; });
    var top = pool.slice(0, Math.min(3, pool.length));
    var r = Math.random();
    var idx = r < 0.55 ? 0 : (r < 0.82 ? Math.min(1, top.length - 1) : Math.min(2, top.length - 1));
    if (idx > 0 && top[idx].total < top[0].total * 0.45) idx = 0;
    return pickOne(top[idx]);
  }

  // 보통: 대부분 막되 가끔 한 수씩 빈틈을 둔다 (어려움보다 한 단계 낮은 수비)
  function normalChoose(scored) {
    var defOpen4 = scored.filter(function (x) { return x.def >= S_OPEN4; });
    if (defOpen4.length) {
      if (Math.random() < 0.9) return pickOne(bestBy(defOpen4, function (x) { return x.atk + x.def * 0.5; }));
      scored = scored.filter(function (x) { return x.def < S_FOUR; });
      if (!scored.length) return pickOne(bestBy(defOpen4, function (x) { return x.atk + x.def * 0.5; }));
    }
    var defFour = scored.filter(function (x) { return x.def >= S_FOUR; });
    if (defFour.length) {
      if (Math.random() < 0.85) return pickOne(bestBy(defFour, function (x) { return x.atk + x.def * 0.5; }));
      scored = scored.filter(function (x) { return x.def < S_OPEN3; });
      if (!scored.length) return pickOne(bestBy(defFour, function (x) { return x.atk + x.def * 0.5; }));
    }
    var defOpen3 = scored.filter(function (x) { return x.def >= S_OPEN3; });
    if (defOpen3.length) {
      if (Math.random() < 0.8) return pickOne(bestBy(defOpen3, function (x) { return x.atk + x.def * 0.5; }));
      var alt = scored.filter(function (x) { return x.def < S_OPEN3; });
      if (alt.length) scored = alt;
    }
    scored.forEach(function (x) { x.total = x.atk + x.def * 1.0; });
    scored.sort(function (a, b2) { return b2.total - a.total; });
    if (scored.length > 1 && scored[1].total >= scored[0].total * 0.9 && Math.random() < 0.2) return pickOne(scored[1]);
    return pickOne(scored[0]);
  }

  function aiChoose(b, me, level) {
    var opp = me === 'X' ? 'O' : 'X';
    var cands = candidates(b);
    if (!cands.length) return null;
    var scored = cands.map(function (q) {
      var atk = scorePoint(b, q.r, q.c, me), def = scorePoint(b, q.r, q.c, opp);
      return { r: q.r, c: q.c, atk: atk, def: def, total: atk + def };
    });

    // 1) 내가 바로 이기는 수 (전 난이도 공통)
    var wins = scored.filter(function (x) { return x.atk >= S_WIN; });
    if (wins.length) return pickOne(bestBy(wins, function (x) { return x.atk + x.def; }));

    if (level === 'easy') return easyChoose(b, me, opp, scored);

    // 2) 상대가 바로 이기는 수는 반드시 막는다 (보통·어려움)
    var blocks = scored.filter(function (x) { return x.def >= S_WIN; });
    if (blocks.length) return pickOne(bestBy(blocks, function (x) { return x.atk + x.def * 0.5; }));

    // 3) 내가 열린 4목(다음 수에 무조건 승리)을 만드는 수
    var open4 = scored.filter(function (x) { return x.atk >= S_OPEN4; });
    if (open4.length) return pickOne(bestBy(open4, function (x) { return x.atk + x.def; }));

    if (level === 'normal') return normalChoose(scored);

    // 4) 어려움: 상대 위협(열린 4목·4목)을 모두 막고 상위 8개를 2수 앞까지 확인
    var defW = 1.06;
    scored.forEach(function (x) { x.total = x.atk + x.def * defW; });
    scored.sort(function (a, b2) { return b2.total - a.total; });

    var open4Def = scored.filter(function (x) { return x.def >= S_OPEN4; });
    if (open4Def.length) {
      open4Def.sort(function (a, b2) { return (b2.atk + b2.def * defW) - (a.atk + a.def * defW); });
      return pickOne(open4Def[0]);
    }
    var fourDef = scored.filter(function (x) { return x.def >= S_FOUR; });
    if (fourDef.length && scored[0].atk < S_FOUR) {
      fourDef.sort(function (a, b2) { return (b2.atk + b2.def * defW) - (a.atk + a.def * defW); });
      return pickOne(fourDef[0]);
    }

    var tried = scored.slice(0, Math.min(8, scored.length));
    var best = null, bestVal = -Infinity;
    for (var t = 0; t < tried.length; t++) {
      var mv = tried[t];
      var nb = copyBoard(b);
      nb[mv.r][mv.c] = me;
      var oc = candidates(nb);
      var oppBestAtk = 0, oppWin = false;
      for (var k = 0; k < oc.length; k++) {
        var q = oc[k];
        var oa = scorePoint(nb, q.r, q.c, opp);
        if (oa >= S_WIN) { oppWin = true; break; }
        if (oa > oppBestAtk) oppBestAtk = oa;
      }
      if (oppWin) continue; // 상대가 바로 이기는 수를 허용하는 수
      var forcing = mv.atk >= S_FOUR; // 4목 이상을 만들면 상대는 막아야 한다
      var val = mv.atk + mv.def * 1.05 - (forcing ? 0 : oppBestAtk * 0.85);
      if (val > bestVal) { bestVal = val; best = mv; }
    }
    if (best) return pickOne(best);
    return pickOne(tried[0] || scored[0]);
  }
  function pickOne(x) { return x ? { r: x.r, c: x.c } : null; }
  // 테스트용 (AI 판단 검증)
  BP._omokAI = { choose: aiChoose, score: scorePoint, candidates: candidates, S: { WIN: S_WIN, OPEN4: S_OPEN4, FOUR: S_FOUR, OPEN3: S_OPEN3 } };

  var STONES_SVG = '<svg class="stones-ic" viewBox="0 0 44 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#1f232c" stroke="#05070a" stroke-width="1.5"/><circle cx="9" cy="8" r="3" fill="#6f7585" opacity=".85"/><circle cx="31" cy="12" r="10" fill="#fff" stroke="#9aa4b8" stroke-width="1.5"/><circle cx="28" cy="8" r="3" fill="#e4e9f2"/></svg>';

  BP.register('omok', {
    emoji: STONES_SVG, title: '오목', theme: '고전 나무 바둑판', bodyClass: 'omok-page', kind: 'board',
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
        '  <div class="p-card" data-role="sideCard"><div class="p-label">내 말 (AI 대결)</div>' +
        '    <div class="seg side-seg" data-role="sideSeg">' +
        '      <button type="button" class="seg-btn" data-side="X">⚫ 흑 <small>먼저</small></button>' +
        '      <button type="button" class="seg-btn" data-side="O">⚪ 백 <small>AI 먼저</small></button>' +
        '    </div><div class="tiny-note" data-role="sideNote"></div></div>' +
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
      var sideCard = stage.querySelector('[data-role="sideCard"]');
      var sideSeg = stage.querySelector('[data-role="sideSeg"]');
      var sideNote = stage.querySelector('[data-role="sideNote"]');
      var b = [], turn = 'X', over = false, history = [], aiTimer = null, lastMove = null, winCells = null, aiThinking = false;
      var myColor = 'X', sideChosen = false;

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
      function aiColor() { return myColor === 'X' ? 'O' : 'X'; }
      function humanTurn() { return !isAIMode() || turn === myColor; }

      function updateSideUI() {
        sideCard.hidden = !isAIMode();
        sideSeg.querySelectorAll('[data-side]').forEach(function (btn) {
          var on = btn.getAttribute('data-side') === myColor;
          btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        sideNote.textContent = myColor === 'X' ? '흑 · 내가 먼저 둬요' : '백 · AI(흑)가 먼저 둬요';
      }
      function showSideChooser() {
        api.overlay({
          emoji: '🎯', title: '내 말을 골라요!', msg: '전통 규칙대로 흑이 먼저 둬요.\n백을 고르면 AI가 먼저 둬요.',
          buttons: [
            { label: '⚫ 흑 · 내가 먼저', cls: 'warm', fn: function () { chooseSide('X'); } },
            { label: '⚪ 백 · AI 먼저', cls: 'ghost', fn: function () { chooseSide('O'); } }
          ]
        });
      }
      function chooseSide(c) {
        myColor = (c === 'O') ? 'O' : 'X'; sideChosen = true;
        updateSideUI(); newGame();
      }

      function render() {
        drawStones();
        turnIc.className = 'stone-ic ' + (turn === 'X' ? 'black' : 'white');
        if (over) {
          turnTxt.textContent = '게임 끝!';
          turnSub.textContent = winCells ? (winnerLabel() + ' 승리!') : '무승부!';
        } else if (isAIMode()) {
          turnTxt.textContent = humanTurn() ? '내 차례' : 'AI가 생각 중…';
          var colLbl = turn === 'X' ? '흑' : '백';
          turnSub.textContent = humanTurn() ? (colLbl + ' · 나(사람)') : (colLbl + ' · AI ' + api.modeLabel(api.mode).replace('AI ', ''));
        } else {
          turnTxt.textContent = turn === 'X' ? '흑 차례' : '백 차례';
          turnSub.textContent = '2인용 대결';
        }
        undoBtn.disabled = !history.length || aiThinking;
      }
      function winnerLabel() {
        if (api.mode === '2p') return turn === 'X' ? '흑' : '백';
        return turn === myColor ? '나' : 'AI';
      }

      function newGame() {
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        api.stopThink();
        b = emptyBoard(); turn = 'X'; over = false; history = []; lastMove = null; winCells = null; aiThinking = false;
        updateSideUI(); drawBoardBase(); render();
        if (isAIMode() && !sideChosen) { showSideChooser(); return; }
        startTurn();
      }

      function startTurn() {
        if (over) return;
        if (isAIMode() && turn === aiColor()) {
          api.stopThink(); aiThinking = true; render();
          aiTimer = setTimeout(function () {
            aiTimer = null; aiThinking = false;
            if (over) return;
            var mv = aiChoose(b, aiColor(), api.mode);
            if (mv) play(mv.r, mv.c, aiColor());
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
        if (isAIMode()) result = winner === myColor ? 'w' : winner === aiColor() ? 'l' : 'd';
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
          // 내 마지막 수(있으면)와 그 앞의 AI 수를 되돌린다
          if (history.length && history[history.length - 1].p === myColor) history.pop();
          if (history.length && history[history.length - 1].p === aiColor()) history.pop();
        } else {
          history.pop();
        }
        b = emptyBoard();
        history.forEach(function (m) { b[m.r][m.c] = m.p; });
        lastMove = history.length ? { r: history[history.length - 1].r, c: history[history.length - 1].c } : null;
        winCells = null; over = false;
        turn = history.length ? (history[history.length - 1].p === 'X' ? 'O' : 'X') : 'X';
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        aiThinking = false;
        render();
        startTurn();
      }

      sideSeg.querySelectorAll('[data-side]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var c = btn.getAttribute('data-side');
          if (!isAIMode()) return;
          if (c === myColor && sideChosen) { newGame(); return; }
          chooseSide(c);
        });
      });
      svg.addEventListener('click', onBoardClick);
      undoBtn.addEventListener('click', undo);
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () {
        api.overlay({ emoji: '🔄', title: '새 게임을 시작할까요?', msg: '', buttons: [{ label: '새 게임', cls: 'warm', fn: newGame }, { label: '취소', cls: 'ghost', fn: function () { } }] });
      });
      api.on('mode', function () { newGame(); });
      api.on('think', function () { if (!over && humanTurn()) api.beginThink(function () { if (over) return; api.toast('⏰ 시간 초과!', 1200); var mv = aiChoose(b, turn, 'normal'); if (mv) play(mv.r, mv.c, turn); }); });
      updateSideUI();
      return function () { if (aiTimer) clearTimeout(aiTimer); api.stopThink(); };
    }
  });
})();
