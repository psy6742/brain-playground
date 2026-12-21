/* ⑪ 체스 — 오프라인 AI 쉬움/보통/어려움 + 2인용, 생각 시간, 합법 수 표시·캐슬링·폰 프로모션, 승/패/무 전적
   규칙·탐색 엔진은 chess-kids의 검증된 chess-engine.js(CHESS)를 그대로 재사용
   v1.2: AI 대결에서 흑을 고르면 판을 180° 회전해 내 말(흑)이 항상 아래쪽(8·7행),
   백 말이 위쪽(2·1행)에 오게 표시 — 클릭·합법 수·프로모션·좌표(파일/랭크) 표기 모두 회전 반영.
   2인용은 기본(하단 백) 유지 */
(function () {
  'use strict';
  var BP = window.BP;
  var CHESS = window.CHESS;

  var SHAPES = {
    p: '<circle cx="50" cy="30" r="13"/><path d="M31 80 C31 60 40 56 44 48 H56 C60 56 69 60 69 80Z"/><rect x="26" y="78" width="48" height="10" rx="5"/>',
    r: '<path d="M26 22 h11 v10 h8 v-10 h10 v10 h8 v-10 h11 v20 l-6 10 v24 h8 v10 h-66 v-10 h8 v-24 l-6 -10z"/>',
    n: '<path d="M26 84 C28 62 38 46 52 32 L44 18 L58 20 L68 32 C78 44 76 58 66 64 L70 84Z"/><rect x="22" y="82" width="56" height="10" rx="5"/><circle cx="56" cy="38" r="3.5" fill="#fff" stroke="none"/>',
    b: '<circle cx="50" cy="16" r="7"/><path d="M50 24 C68 36 70 56 60 66 H40 C30 56 32 36 50 24Z"/><path d="M50 36 v16 M42 44 h16" stroke-width="3.5" fill="none"/><rect x="34" y="64" width="32" height="8" rx="4"/><rect x="26" y="80" width="48" height="10" rx="5"/>',
    q: '<path d="M20 72 L14 30 L32 48 L40 22 L50 44 L60 22 L68 48 L86 30 L80 72Z"/><circle cx="14" cy="26" r="6"/><circle cx="40" cy="17" r="6"/><circle cx="60" cy="17" r="6"/><circle cx="86" cy="26" r="6"/><rect x="20" y="72" width="60" height="8" rx="4"/><rect x="16" y="86" width="68" height="10" rx="5"/>',
    k: '<path d="M45 6 h10 v8 h8 v10 h-8 v8 h-10 v-8 h-8 v-10 h8z"/><path d="M22 76 L18 40 L35 54 L50 34 L65 54 L82 40 L78 76Z"/><rect x="20" y="76" width="60" height="8" rx="4"/><rect x="16" y="88" width="68" height="10" rx="5"/>'
  };
  function pieceSvg(p) {
    if (!p) return '';
    var white = p === p.toUpperCase();
    var t = p.toLowerCase();
    var fill = white ? '#fbfbf7' : '#30344e';
    var stroke = white ? '#3d4560' : '#0d1024';
    return '<svg viewBox="0 0 100 100"><g fill="' + fill + '" stroke="' + stroke + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' + SHAPES[t] + '</g></svg>';
  }
  var REASON = { checkmate: '체크메이트!', stalemate: '스테일메이트 · 무승부', fifty: '50수 규칙 · 무승부', repetition: '같은 자리 반복 · 무승부', material: '기물이 부족해 · 무승부' };

  BP.register('chess', {
    emoji: '♟️', title: '체스', theme: '왕과 폰의 대결', bodyClass: 'chess-page', kind: 'board',
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="chess-wrap"><div class="chess-board"><div class="chess-grid" data-role="grid"></div></div></section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">♟️ 왕을 잡아라!</div>' +
        '    <div class="turn-box" style="margin-top:8px"><span class="stone-ic" data-role="turnIc" style="display:flex;align-items:center;justify-content:center;background:#fff;padding:3px"></span>' +
        '    <div class="turn-txt"><b data-role="turnTxt">내 차례</b><span data-role="turnSub">백 · 나(사람)</span></div></div>' +
        '    <div style="margin-top:10px; display:flex; gap:6px; align-items:center; flex-wrap:wrap"><span class="turn-pill" data-bp-think>🕰 제한 없음</span><span class="turn-pill" data-role="statusMsg">정상</span></div></div>' +
        '  <div class="p-card" data-role="sideCard"><div class="p-label">내 말 (AI 대결)</div>' +
        '    <div class="seg side-seg" data-role="sideSeg">' +
        '      <button type="button" class="seg-btn" data-side="w">♔ 백 <small>먼저</small></button>' +
        '      <button type="button" class="seg-btn" data-side="b">♚ 흑 <small>AI 먼저</small></button>' +
        '    </div><div class="tiny-note" data-role="sideNote"></div></div>' +
        api.recCard() +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 새 게임</button></div>' +
        '    <div class="tiny-note" style="white-space:normal; line-height:1.4">말을 누르면 움직일 수 있는 칸이 점으로 보여요. 합법 수만 움직여요.</div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var turnIc = stage.querySelector('[data-role="turnIc"]');
      var turnTxt = stage.querySelector('[data-role="turnTxt"]');
      var turnSub = stage.querySelector('[data-role="turnSub"]');
      var statusMsg = stage.querySelector('[data-role="statusMsg"]');
      var sideCard = stage.querySelector('[data-role="sideCard"]');
      var sideSeg = stage.querySelector('[data-role="sideSeg"]');
      var sideNote = stage.querySelector('[data-role="sideNote"]');
      var st = null, keys = [], legal = [], selected = null, over = false, lastMove = null, aiTimer = null, aiThinking = false, promoMoves = null;
      var myColor = 'w', sideChosen = false;

      // DOM 칸 순서(0=화면 왼쪽 위 … 63=화면 오른쪽 아래)는 그대로 두고,
      // 흑을 고르면 화면 칸 p가 보드 칸 63-p 를 나타내도록 180° 회전한다.
      function flipped() { return isAIMode() && myColor === 'b'; }
      function boardOfDom(p) { return flipped() ? 63 - p : p; }

      // build 64 squares
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
        var p0 = r * 8 + c;
        var sq = document.createElement('button');
        sq.type = 'button';
        sq.className = 'ch-sq ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
        sq.setAttribute('data-sq', p0);
        sq.addEventListener('click', (function (p) { return function () { onSquare(boardOfDom(p)); }; })(p0));
        gridEl.appendChild(sq);
      }

      function isAIMode() { return api.mode !== '2p'; }
      function aiColor() { return myColor === 'w' ? 'b' : 'w'; }
      function humanTurn() { return !isAIMode() || st.t === myColor; }

      function updateSideUI() {
        sideCard.hidden = !isAIMode();
        sideSeg.querySelectorAll('[data-side]').forEach(function (btn) {
          var on = btn.getAttribute('data-side') === myColor;
          btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        sideNote.textContent = myColor === 'w' ? '백(흰색) · 내가 먼저 둬요' : '흑(검은색) · AI가 먼저 둬요 (흑은 아래쪽)';
      }
      function showSideChooser() {
        api.overlay({
          emoji: '🎯', title: '내 말을 골라요!', msg: '전통 규칙대로 백(흰색)이 먼저 둬요.\n흑을 고르면 AI가 먼저 둬요.',
          buttons: [
            { label: '♔ 백 · 내가 먼저', cls: 'warm', fn: function () { chooseSide('w'); } },
            { label: '♚ 흑 · AI 먼저', cls: 'ghost', fn: function () { chooseSide('b'); } }
          ]
        });
      }
      function chooseSide(c) {
        myColor = (c === 'b') ? 'b' : 'w'; sideChosen = true;
        updateSideUI(); newGame();
      }

      function refreshLegal() { legal = CHESS.genLegal(st); }

      function render() {
        var sqs = gridEl.children;
        var inChk = CHESS.inCheck(st, st.t);
        var kingSq = inChk ? CHESS.kingSquare(st.b, st.t) : -1;
        var moveTargets = {};
        if (selected !== null) {
          legal.forEach(function (m) { if (m.from === selected) { moveTargets[m.to] = st.b[m.to] || (m.flag === 'ep') ? 'cap' : 'move'; } });
        }
        var flip = flipped();
        gridEl.classList.toggle('flipped', flip);
        for (var i = 0; i < 64; i++) {
          var p = flip ? 63 - i : i;
          var el = sqs[p];
          var cls = 'ch-sq ' + (((i >> 3) + (i & 7)) % 2 === 0 ? 'light' : 'dark');
          if (selected === i) cls += ' sel';
          if (lastMove && (lastMove.from === i || lastMove.to === i)) cls += ' last';
          if (i === kingSq) cls += ' check';
          if (moveTargets[i]) cls += ' ' + moveTargets[i];
          el.className = cls;
          el.setAttribute('data-sq', i);
          var piece = st.b[i];
          // 좌표 표기는 화면 위치(p) 기준: 파일은 맨 아래 줄, 랭크는 맨 왼쪽 열
          var vr = Math.floor(p / 8), vc = p % 8;
          var labels = (vr === 7 ? '<span class="ch-file">' + 'abcdefgh'[i & 7] + '</span>' : '') +
            (vc === 0 ? '<span class="ch-rank">' + (8 - (i >> 3)) + '</span>' : '');
          el.innerHTML = labels + pieceSvg(piece);
        }
        // turn box
        var iconP = st.t === 'w' ? 'K' : 'k';
        turnIc.innerHTML = pieceSvg(iconP);
        if (over) {
          turnTxt.textContent = '게임 끝!';
          turnSub.textContent = statusMsg.textContent;
        } else if (isAIMode()) {
          turnTxt.textContent = humanTurn() ? '내 차례' : 'AI가 생각 중…';
          var myLbl = myColor === 'w' ? '백' : '흑', aiLbl = myColor === 'w' ? '흑' : '백';
          turnSub.textContent = humanTurn() ? (myLbl + ' · 나(사람)') : (aiLbl + ' · AI ' + api.modeLabel(api.mode).replace('AI ', ''));
        } else {
          turnTxt.textContent = st.t === 'w' ? '백(흰색) 차례' : '흑(검은색) 차례';
          turnSub.textContent = '2인용 대결';
        }
        statusMsg.textContent = inChk && !over ? '체크!' : '정상';
      }

      function newGame() {
        if (aiTimer) { clearTimeout(aiTimer); aiTimer = null; }
        api.stopThink();
        CHESS.clearMateCache && CHESS.clearMateCache();
        st = CHESS.parseFEN(CHESS.START_FEN); keys = [CHESS.posKey(st)];
        selected = null; over = false; lastMove = null; aiThinking = false; promoMoves = null;
        updateSideUI(); refreshLegal(); render();
        if (isAIMode() && !sideChosen) { showSideChooser(); return; }
        startTurn();
      }

      function startTurn() {
        if (over) return;
        if (isAIMode() && st.t === aiColor()) {
          api.stopThink(); aiThinking = true; render();
          aiTimer = setTimeout(function () {
            aiTimer = null;
            if (over) return;
            var mv = pickAI();
            aiThinking = false;
            if (mv) applyMove(mv); else { refreshLegal(); }
          }, 380);
        } else {
          render();
          api.beginThink(function () {
            if (over) return;
            api.toast('⏰ 생각 시간이 끝나서 대신 움직였어요!', 1700);
            var res = null; try { res = CHESS.search(st, { depth: 2, timeMs: 150 }); } catch (e) { res = null; }
            var mv = (res && res.move) || legal[0];
            if (mv) applyMove(mv);
          });
        }
      }

      function pickAI() {
        var moves = CHESS.genLegal(st);
        if (!moves.length) return null;
        if (api.mode === 'easy') return BP.pick(moves, Math.random);
        try {
          var res = CHESS.search(st, api.mode === 'hard' ? { depth: 3, timeMs: 900 } : { depth: 2, timeMs: 220 });
          if (res && res.move) return res.move;
        } catch (e) { }
        return BP.pick(moves, Math.random);
      }

      function applyMove(m) {
        api.stopThink();
        var prevCaptured = m.capture;
        st = CHESS.makeMove(st, m);
        keys.push(CHESS.posKey(st));
        lastMove = { from: m.from, to: m.to };
        selected = null; promoMoves = null;
        refreshLegal();
        var status = CHESS.status(st, keys);
        if (status.over) {
          over = true;
          statusMsg.textContent = REASON[status.reason] || '게임 끝';
          render();
          finish(status);
          return;
        }
        render();
        startTurn();
      }

      function finish(status) {
        var result;
        if (status.result === 'draw') result = 'd';
        else if (isAIMode()) result = (status.result === (myColor === 'w' ? 'white' : 'black')) ? 'w' : 'l';
        else result = (status.result === 'white') ? 'w' : 'l';
        api.record(result);
        var humanWon = result === 'w';
        var emoji = result === 'd' ? '🤝' : humanWon ? '🏆' : '💪';
        var title;
        if (api.mode === '2p') title = status.result === 'white' ? '백(흰색) 승리!' : status.result === 'black' ? '흑(검은색) 승리!' : '무승부!';
        else title = result === 'w' ? '내가 이겼어요!' : result === 'l' ? '아쉽게 졌어요!' : '무승부!';
        var msg = (REASON[status.reason] || '') + (result === 'd' ? '' : result === 'w' ? ' 멋진 승리예요!' : ' 다음엔 이길 수 있어요!');
        setTimeout(function () {
          api.overlay({
            emoji: emoji, title: title, msg: msg.trim(),
            buttons: [
              { label: '↺ 다시 하기', cls: 'warm', fn: newGame },
              { label: '홈으로', cls: 'ghost', fn: function () { location.hash = '#/'; } }
            ]
          });
        }, 420);
      }

      function onSquare(idx) {
        if (over || aiThinking || !humanTurn() || promoMoves) return;
        if (selected !== null) {
          var cand = legal.filter(function (m) { return m.from === selected && m.to === idx; });
          if (cand.length) {
            if (cand.some(function (m) { return !!m.promo; })) {
              promoMoves = cand;
              showPromo();
              return;
            }
            applyMove(cand[0]);
            return;
          }
        }
        var p = st.b[idx];
        if (p && CHESS.colorOf(p) === st.t) {
          selected = idx;
          render();
        } else {
          selected = null; render();
        }
      }

      function showPromo() {
        api.overlay({
          emoji: '♛', title: '폰 승급!', msg: '어떤 말로 바꿀까요?',
          buttons: [
            { label: '♕ 퀸', cls: 'warm', fn: function () { choosePromo('q'); } },
            { label: '♖ 룩', fn: function () { choosePromo('r'); } },
            { label: '♗ 비숍', fn: function () { choosePromo('b'); } },
            { label: '♘ 나이트', fn: function () { choosePromo('n'); } }
          ]
        });
      }
      function choosePromo(t) {
        if (!promoMoves) return;
        var m = promoMoves.filter(function (x) { return x.promo === t; })[0] || promoMoves[0];
        promoMoves = null;
        applyMove(m);
      }

      sideSeg.querySelectorAll('[data-side]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var c = btn.getAttribute('data-side');
          if (!isAIMode()) return;
          if (c === myColor && sideChosen) { newGame(); return; }
          chooseSide(c);
        });
      });
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () {
        api.overlay({ emoji: '🔄', title: '새 게임을 시작할까요?', msg: '', buttons: [{ label: '새 게임', cls: 'warm', fn: newGame }, { label: '취소', cls: 'ghost', fn: function () { } }] });
      });
      api.on('mode', function () { newGame(); });
      updateSideUI();
      api.on('think', function () { if (!over && humanTurn()) api.beginThink(function () { if (over) return; api.toast('⏰ 시간 초과!', 1200); var legalNow = CHESS.genLegal(st); if (legalNow.length) applyMove(BP.pick(legalNow, Math.random)); }); });
      return function () { if (aiTimer) clearTimeout(aiTimer); api.stopThink(); };
    }
  });
})();
