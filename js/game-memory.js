/* ③ 짝 맞추기 — 🐳 바닷속 모험 (4×4 / 6×4 / 6×6 · 각 100판)
   v1.2: 진입 직후에는 카드 뒷면과 '🎮 게임 시작' 버튼만 보여 대기 →
   게임 시작을 누르면 그때부터 미리보기(쉬움 10초/보통 15초/어려움 20초)와 시간바가 흐른다.
   미리보기 중 '바로 시작 ▶'은 스킵용으로 유지 */
(function () {
  'use strict';
  var BP = window.BP;
  var LEVELS = {
    easy: { cols: 4, rows: 4, pairs: 8, cls: '', board: '' },
    normal: { cols: 6, rows: 4, pairs: 12, cls: 'lv-6x4', board: 'wide' },
    hard: { cols: 6, rows: 6, pairs: 18, cls: 'lv-6x6', board: 'sq6' }
  };
  var PREVIEW = { easy: 10, normal: 15, hard: 20 };

  var SPR = [
    { n: '고래', c: '#3d8bfd', svg: '<path d="M14 56 C15 34 40 24 62 31 C76 35 82 46 79 57 C76 70 58 75 40 72 C25 70 14 64 14 56Z" fill="#2f7de1"/><path d="M18 62 C27 72 50 76 72 69 C67 79 44 84 30 78 C23 75 19 69 18 62Z" fill="#cfeaff"/><path d="M77 44 C86 34 94 30 99 29 C94 38 93 45 97 52 C88 54 82 52 77 53Z" fill="#2f7de1"/><circle cx="32" cy="50" r="3.4" fill="#0e2a55"/><circle cx="31" cy="48.8" r="1.2" fill="#fff"/><path d="M25 59 Q32 63 39 60" stroke="#0e2a55" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="43" cy="56" r="3.4" fill="#ff9db5" opacity=".65"/><path d="M43 24 q-5 -8 -10 -6 M43 24 q0 -10 0 -12 M43 24 q5 -8 10 -6" stroke="#a6f2ff" stroke-width="2.6" fill="none" stroke-linecap="round"/>' },
    { n: '잠수함', c: '#ffd166', svg: '<ellipse cx="50" cy="55" rx="34" ry="17" fill="#ffd166"/><rect x="41" y="26" width="18" height="15" rx="5" fill="#ffd166"/><rect x="48" y="18" width="4" height="10" fill="#ffb347"/><circle cx="38" cy="55" r="6" fill="#7be7ff" stroke="#fff" stroke-width="2.4"/><circle cx="54" cy="55" r="6" fill="#7be7ff" stroke="#fff" stroke-width="2.4"/><path d="M16 55 l-11 -9 v18z" fill="#ffb347"/><circle cx="77" cy="55" r="4" fill="#fff7c2"/>' },
    { n: '문어', c: '#ff7fb0', svg: '<circle cx="50" cy="38" r="20" fill="#ff7fb0"/><circle cx="43" cy="35" r="3" fill="#4a1435"/><circle cx="57" cy="35" r="3" fill="#4a1435"/><path d="M45 45 q5 4 10 0" stroke="#4a1435" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M30 54 q-4 14 2 20 M40 58 q-2 14 4 18 M50 60 q0 14 0 18 M60 58 q2 14 -4 18 M70 54 q4 14 -2 20" stroke="#ff7fb0" stroke-width="7" fill="none" stroke-linecap="round"/>' },
    { n: '물고기', c: '#ff9f43', svg: '<ellipse cx="46" cy="52" rx="26" ry="17" fill="#ff9f43"/><path d="M70 52 l22 -14 v28z" fill="#ff9f43"/><path d="M42 36 q5 -10 12 -4" fill="#ffb86b"/><circle cx="30" cy="47" r="3.4" fill="#20304f"/><circle cx="29" cy="46" r="1.2" fill="#fff"/><path d="M24 58 q6 3 12 0" stroke="#20304f" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M46 38 q8 14 0 28" stroke="#ffbf70" stroke-width="2.4" fill="none"/>' },
    { n: '해파리', c: '#b78cff', svg: '<path d="M22 52 C22 28 78 28 78 52Z" fill="#b78cff"/><path d="M22 52 h56" stroke="#8f63e0" stroke-width="5" stroke-linecap="round"/><path d="M30 55 q-4 12 2 20 M42 55 q3 12 -2 24 M54 55 q-3 12 3 22 M66 55 q4 12 -1 20" stroke="#b78cff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="40" cy="46" r="3" fill="#4b2b86"/><circle cx="60" cy="46" r="3" fill="#4b2b86"/><path d="M46 52 q4 3 8 0" stroke="#4b2b86" stroke-width="2" fill="none" stroke-linecap="round"/>' },
    { n: '거북이', c: '#2fa85a', svg: '<ellipse cx="50" cy="56" rx="28" ry="20" fill="#2fa85a"/><ellipse cx="50" cy="56" rx="20" ry="13" fill="#7bd88f"/><path d="M50 43 v26 M36 50 l28 12 M64 50 l-28 12" stroke="#1c7d3e" stroke-width="2" opacity=".6"/><circle cx="79" cy="48" r="9" fill="#7bd88f"/><circle cx="82" cy="46" r="2" fill="#123a22"/><path d="M30 74 l-7 9 M44 76 l-3 10 M60 76 l3 10 M72 72 l7 9" stroke="#2fa85a" stroke-width="6" stroke-linecap="round"/>' },
    { n: '게', c: '#e53e3e', svg: '<ellipse cx="50" cy="56" rx="26" ry="18" fill="#e53e3e"/><circle cx="40" cy="46" r="6" fill="#fff"/><circle cx="60" cy="46" r="6" fill="#fff"/><circle cx="41" cy="47" r="3" fill="#3a1010"/><circle cx="59" cy="47" r="3" fill="#3a1010"/><path d="M42 63 q8 5 16 0" stroke="#3a1010" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M26 50 q-12 -8 -16 -2 q10 2 12 8 M74 50 q12 -8 16 -2 q-10 2 -12 8" fill="#e53e3e" stroke="#e53e3e" stroke-width="4"/><path d="M28 68 l-10 8 M36 72 l-4 10 M64 72 l4 10 M72 68 l10 8" stroke="#e53e3e" stroke-width="5" stroke-linecap="round"/>' },
    { n: '불가사리', c: '#ff9f43', svg: '<path d="M50 14 L60 38 L86 40 L66 57 L73 84 L50 69 L27 84 L34 57 L14 40 L40 38Z" fill="#ff9f43" stroke="#e07a14" stroke-width="3" stroke-linejoin="round"/><circle cx="43" cy="48" r="2.6" fill="#5c2c00"/><circle cx="57" cy="48" r="2.6" fill="#5c2c00"/><path d="M45 58 q5 4 10 0" stroke="#5c2c00" stroke-width="2" fill="none" stroke-linecap="round"/>' },
    { n: '조개', c: '#ff8fb3', svg: '<path d="M16 58 A34 34 0 0 1 84 58Z" fill="#ff8fb3"/><path d="M50 24 V58 M34 30 L42 58 M66 30 L58 58 M24 42 L36 58 M76 42 L64 58" stroke="#e0608c" stroke-width="2.4"/><path d="M14 58 h72 a6 6 0 0 1 -6 16 h-60 a6 6 0 0 1 -6 -16z" fill="#ffc2d4"/><circle cx="50" cy="54" r="7" fill="#fff" stroke="#d9e6ff" stroke-width="1.5"/>' },
    { n: '보물상자', c: '#b7791f', svg: '<rect x="18" y="46" width="64" height="36" rx="6" fill="#a5622a"/><path d="M18 50 C18 28 82 28 82 50Z" fill="#c27a35"/><rect x="18" y="50" width="64" height="7" fill="#f6c343"/><rect x="44" y="46" width="12" height="16" rx="3" fill="#f6c343"/><circle cx="50" cy="54" r="3" fill="#7a4a12"/><circle cx="30" cy="66" r="2.4" fill="#f6c343"/><circle cx="70" cy="66" r="2.4" fill="#f6c343"/>' },
    { n: '해마', c: '#ffa94d', svg: '<path d="M56 18 C38 18 30 34 36 48 C42 60 58 60 60 74 C61 84 50 88 44 82" fill="none" stroke="#ffa94d" stroke-width="14" stroke-linecap="round"/><circle cx="60" cy="26" r="4" fill="#3a2000"/><path d="M34 30 l-8 -4 v8z" fill="#ffa94d"/><path d="M40 22 l-2 -10 l8 6 M48 18 l2 -10 l4 8" fill="#ffc27a" stroke="#ffa94d" stroke-width="2"/><path d="M62 42 l8 0 M62 48 l8 0 M60 54 l7 0" stroke="#e08a2e" stroke-width="2" stroke-linecap="round"/>' },
    { n: '돌고래', c: '#5ac8ff', svg: '<path d="M12 58 C26 36 56 30 74 42 C80 46 84 52 84 56 C72 60 60 68 44 68 C30 68 18 64 12 58Z" fill="#5ac8ff"/><path d="M48 34 q6 -14 16 -18 q-2 12 -4 18" fill="#5ac8ff"/><path d="M46 66 q4 10 0 16 q-6 -6 -8 -12" fill="#5ac8ff"/><circle cx="30" cy="52" r="3" fill="#0e2a55"/><path d="M20 60 q10 4 20 2" stroke="#cfefff" stroke-width="3" fill="none" stroke-linecap="round"/>' },
    { n: '상어', c: '#7c8fa8', svg: '<path d="M10 56 C26 42 50 36 72 42 L90 34 l-6 22 6 20 -18 -10 C50 72 26 66 10 56Z" fill="#7c8fa8"/><path d="M44 40 L52 22 L58 42Z" fill="#7c8fa8"/><path d="M22 58 C36 64 52 66 66 62 L62 70 C46 74 30 68 22 58Z" fill="#e3ebf5"/><circle cx="26" cy="51" r="2.8" fill="#1a2436"/><path d="M16 58 l8 3 M20 60 l4 5" stroke="#1a2436" stroke-width="2" stroke-linecap="round"/>' },
    { n: '복어', c: '#ffd43b', svg: '<circle cx="50" cy="52" r="26" fill="#ffd43b"/><g stroke="#e0a800" stroke-width="3" stroke-linecap="round"><path d="M50 20 v-8 M70 28 l6 -6 M80 50 h8 M70 74 l6 6 M50 84 v8 M30 74 l-6 6 M20 50 h-8 M30 28 l-6 -6"/></g><circle cx="40" cy="46" r="4" fill="#fff"/><circle cx="41" cy="47" r="2.2" fill="#3a2a00"/><circle cx="60" cy="46" r="4" fill="#fff"/><circle cx="61" cy="47" r="2.2" fill="#3a2a00"/><path d="M44 60 q6 4 12 0" stroke="#8a5a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>' },
    { n: '닻', c: '#5c7a99', svg: '<circle cx="50" cy="20" r="8" fill="none" stroke="#5c7a99" stroke-width="6"/><path d="M50 28 V80 M32 40 H68" stroke="#5c7a99" stroke-width="7" stroke-linecap="round"/><path d="M18 60 C22 78 38 86 50 86 C62 86 78 78 82 60" fill="none" stroke="#5c7a99" stroke-width="7" stroke-linecap="round"/><path d="M12 64 l6 -8 8 6 M88 64 l-6 -8 -8 6" fill="#5c7a99"/>' },
    { n: '산호', c: '#ff6b9d', svg: '<path d="M50 86 V50 M50 62 C42 54 32 52 26 38 M50 68 C60 60 70 56 74 40 M50 56 C46 46 40 40 40 26 M26 38 l-8 -4 M74 40 l8 -6 M40 26 l-2 -10 M60 72 l8 -2 M34 78 l-8 2" fill="none" stroke="#ff6b9d" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 86 q10 -8 20 0 q10 -8 20 0 q10 -8 20 0 q8 -6 14 0" fill="none" stroke="#ffb3ce" stroke-width="5" stroke-linecap="round"/>' },
    { n: '진주조개', c: '#a78bfa', svg: '<path d="M16 62 A34 34 0 0 1 84 62Z" fill="#a78bfa"/><path d="M50 28 V62 M34 34 L42 62 M66 34 L58 62 M24 46 L36 62 M76 46 L64 62" stroke="#7c5fe0" stroke-width="2.4"/><path d="M14 62 h72 a6 6 0 0 1 -6 16 h-60 a6 6 0 0 1 -6 -16z" fill="#d8c9ff"/><circle cx="50" cy="58" r="9" fill="#fff" stroke="#e3e9ff" stroke-width="2"/><circle cx="47" cy="55" r="2.6" fill="#fff" opacity=".9"/>' },
    { n: '오징어', c: '#9b6bff', svg: '<path d="M50 14 C30 14 26 40 30 56 L70 56 C74 40 70 14 50 14Z" fill="#9b6bff"/><path d="M36 22 q-6 -8 -2 -14 M50 16 q0 -10 0 -12 M64 22 q6 -8 2 -14" stroke="#c9b0ff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="42" cy="40" r="4" fill="#fff"/><circle cx="43" cy="41" r="2" fill="#2a1258"/><circle cx="60" cy="40" r="4" fill="#fff"/><circle cx="61" cy="41" r="2" fill="#2a1258"/><path d="M34 58 q-4 14 2 22 M44 58 q2 14 -2 24 M56 58 q-2 14 2 24 M66 58 q4 14 -2 22" stroke="#9b6bff" stroke-width="6" fill="none" stroke-linecap="round"/>' },
    { n: '새우', c: '#ff8a5c', svg: '<path d="M72 30 C48 20 20 34 22 54 C24 72 48 80 64 72 C74 66 76 54 70 46" fill="none" stroke="#ff8a5c" stroke-width="14" stroke-linecap="round"/><path d="M66 72 l10 6 l2 -12 M30 42 l10 -8 M26 58 l12 0 M34 72 l8 8" stroke="#ff8a5c" stroke-width="4" stroke-linecap="round"/><circle cx="64" cy="34" r="3" fill="#3a1500"/><path d="M70 24 l10 -10 M74 30 l12 -4" stroke="#ff8a5c" stroke-width="2.4" stroke-linecap="round"/>' },
    { n: '바다거북', c: '#20c997', svg: '<circle cx="52" cy="54" r="26" fill="#20c997"/><circle cx="52" cy="54" r="17" fill="#8ce8c9"/><path d="M52 38 v32 M37 48 l30 12 M67 48 l-30 12" stroke="#0f8a63" stroke-width="2.2" opacity=".55"/><circle cx="82" cy="40" r="9" fill="#8ce8c9"/><circle cx="85" cy="38" r="2" fill="#0b3a2a"/><path d="M26 42 l-10 -6 v16z M26 66 l-10 8 l14 -2 M48 80 l-6 8 M64 78 l6 8" fill="#20c997"/>' }
  ];

  BP.register('memory', {
    emoji: '🐳', title: '짝 맞추기', theme: '바닷속 모험', bodyClass: 'memory-page', kind: 'puzzle', timeLimit: 120,
    diffShort: { easy: '4×4', normal: '6×4', hard: '6×6' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<div class="ocean-bg"><div class="ray" style="left:12%"></div><div class="ray" style="left:42%"></div><div class="ray" style="left:72%"></div>' +
        '<div class="bub" style="left:8%;top:60%;width:26px;height:26px"></div><div class="bub" style="left:88%;top:30%;width:18px;height:18px"></div><div class="bub" style="left:70%;top:78%;width:22px;height:22px"></div></div>' +
        '<section class="mem-wrap">' +
        '  <div class="mem-prev" data-role="prev" data-phase="idle"><span class="mp-label" data-role="pvLabel">🎮 게임 시작 버튼을 눌러요!</span>' +
        '    <span class="mp-bar"><i data-role="pvBar" style="width:100%"></i></span>' +
        '    <button type="button" class="btn btn-sm mp-start" data-role="pvStart">🎮 게임 시작</button>' +
        '    <button type="button" class="btn btn-sm mp-skip" data-role="pvSkip">바로 시작 ▶</button></div>' +
        '  <div class="mem-board" data-role="board"><div class="mem-grid" data-role="grid"></div></div></section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🐳 같은 바다 친구를 짝지어요!</div><p class="p-text"><b>🎮 게임 시작</b>을 누르면 <b>미리보기</b> 동안 카드 앞면을 외우고, 카드를 눌러 뒤집어 <b>같은 그림 두 장</b>을 짝지어요. 모든 짝을 맞추면 클리어!</p></div>' +
        '  <div class="p-card"><div class="mem-stats"><div class="mem-stat"><b data-role="found">0</b><span>찾은 짝</span></div><div class="mem-stat"><b data-role="moves">0</b><span>뒤집은 횟수</span></div></div></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var boardEl = stage.querySelector('[data-role="board"]');
      var gridEl = stage.querySelector('[data-role="grid"]');
      var foundEl = stage.querySelector('[data-role="found"]');
      var movesEl = stage.querySelector('[data-role="moves"]');
      var prevEl = stage.querySelector('[data-role="prev"]');
      var pvBar = stage.querySelector('[data-role="pvBar"]');
      var pvLabel = stage.querySelector('[data-role="pvLabel"]');
      var pvSkip = stage.querySelector('[data-role="pvSkip"]');
      var pvStartBtn = stage.querySelector('[data-role="pvStart"]');
      var LV = null, deck = [], cards = [], first = -1, lock = false, matched = 0, moves = 0, done = false, timers = [];
      var previewing = false, pvTimer = null, pvStart = 0, pvDur = 0, phase = 'idle', curDiff = 'easy';

      function waveSvg() { return '<svg class="wave" viewBox="0 0 64 64"><path d="M6 24 q8 -8 16 0 t16 0 t16 0" fill="none" stroke="#bdf3ff" stroke-width="4" stroke-linecap="round"/><path d="M6 36 q8 -8 16 0 t16 0 t16 0" fill="none" stroke="#bdf3ff" stroke-width="4" stroke-linecap="round" opacity=".7"/><path d="M6 48 q8 -8 16 0 t16 0 t16 0" fill="none" stroke="#bdf3ff" stroke-width="4" stroke-linecap="round" opacity=".45"/></svg>'; }
      function checkSvg() { return '<svg viewBox="0 0 24 24"><path d="M5 13 l5 5 L19 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }

      function load(diff, idx) {
        LV = LEVELS[diff] || LEVELS.easy;
        timers.forEach(clearTimeout); timers = [];
        stopPreview();
        var rng = BP.rngFor('memory', diff, idx);
        var picks = BP.shuffle(SPR.map(function (_, i) { return i; }), rng).slice(0, LV.pairs);
        deck = BP.shuffle(picks.concat(picks), rng);
        cards = deck.map(function () { return { up: false, matched: false }; });
        first = -1; lock = false; matched = 0; moves = 0; done = false;
        curDiff = diff || 'easy'; phase = 'idle'; previewing = false;
        prevEl.setAttribute('data-phase', 'idle');
        prevEl.classList.remove('done');
        pvBar.style.width = '100%';
        pvLabel.textContent = '🎮 게임 시작 버튼을 눌러요!';
        boardEl.className = 'mem-board ' + LV.board;
        gridEl.className = 'mem-grid ' + LV.cls;
        gridEl.style.gridTemplateColumns = 'repeat(' + LV.cols + ',1fr)';
        gridEl.style.gridTemplateRows = 'repeat(' + LV.rows + ',1fr)';
        var html = '';
        for (var i = 0; i < deck.length; i++) {
          html += '<div class="mcard down" data-i="' + i + '"><span class="mk"></span>' + waveSvg() + '</div>';
        }
        gridEl.innerHTML = html;
        gridEl.querySelectorAll('.mcard').forEach(function (el) {
          el.addEventListener('click', function () { onCard(+el.getAttribute('data-i')); });
        });
        // 시작 버튼을 누르기 전까지는 미리보기 시간도 게임 시간 제한도 흐르지 않는다
        if (api._stopTimer) api._stopTimer();
        renderAllCards();
        updateStats();
      }

      function beginPreview(diff) {
        if (phase !== 'idle') return;
        var sec = PREVIEW[diff] || 10;
        phase = 'preview'; previewing = true;
        prevEl.setAttribute('data-phase', 'preview');
        pvDur = sec * 1000; pvStart = Date.now();
        prevEl.classList.remove('done');
        pvLabel.innerHTML = '👀 미리보기 <b data-role="pvSec">' + sec + '</b>초';
        pvBar.style.width = '100%';
        renderAllCards();
        pvTimer = setInterval(tickPreview, 100);
      }
      function tickPreview() {
        if (!previewing) return;
        var left = Math.max(0, pvDur - (Date.now() - pvStart));
        pvBar.style.width = ((left / pvDur) * 100).toFixed(2) + '%';
        var secEl = prevEl.querySelector('[data-role="pvSec"]');
        if (secEl) secEl.textContent = Math.ceil(left / 1000);
        if (left <= 0) endPreview();
      }
      function stopPreview() {
        if (pvTimer) { clearInterval(pvTimer); pvTimer = null; }
        previewing = false;
      }
      function endPreview() {
        if (phase !== 'preview') return;
        stopPreview();
        phase = 'done';
        prevEl.setAttribute('data-phase', 'done');
        prevEl.classList.add('done');
        pvLabel.textContent = '🎮 카드를 뒤집어 같은 짝을 찾아요!';
        renderAllCards();
        // 실제 게임 시간 제한은 미리보기가 끝난 뒤부터 시작
        if (api.timerOn && api._resetTimer) api._resetTimer();
      }
      function renderAllCards() {
        for (var i = 0; i < cards.length; i++) renderCard(i);
      }

      function updateStats() { foundEl.textContent = matched + ' / ' + LV.pairs; movesEl.textContent = moves; }

      function renderCard(i) {
        var el = gridEl.querySelector('.mcard[data-i="' + i + '"]');
        if (!el) return;
        var sp = SPR[deck[i]], c = cards[i];
        if (c.matched) {
          el.className = 'mcard face matched';
          el.style.setProperty('--cc', sp.c);
          el.innerHTML = '<svg class="ic" viewBox="0 0 100 100">' + sp.svg + '</svg><span class="cname">' + sp.n + '</span><span class="chk">' + checkSvg() + '</span>';
        } else if (previewing) {
          el.className = 'mcard face preview';
          el.style.setProperty('--cc', sp.c);
          el.innerHTML = '<svg class="ic" viewBox="0 0 100 100">' + sp.svg + '</svg><span class="cname">' + sp.n + '</span>';
        } else if (c.up) {
          el.className = 'mcard face flipped';
          el.style.setProperty('--cc', sp.c);
          el.innerHTML = '<svg class="ic" viewBox="0 0 100 100">' + sp.svg + '</svg><span class="cname">' + sp.n + '</span>';
        } else {
          el.className = 'mcard down';
          el.style.removeProperty('--cc');
          el.innerHTML = '<span class="mk"></span>' + waveSvg();
        }
      }

      function onCard(i) {
        if (phase !== 'done' || lock || done || cards[i].up || cards[i].matched) return;
        cards[i].up = true; renderCard(i);
        if (first < 0) { first = i; return; }
        moves++;
        var a = first; first = -1;
        if (deck[a] === deck[i]) {
          cards[a].matched = true; cards[i].matched = true; cards[a].up = false; cards[i].up = false;
          matched++; updateStats(); renderCard(a); renderCard(i);
          if (matched === LV.pairs) {
            done = true;
            timers.push(setTimeout(function () { api.complete(); }, 500));
          }
        } else {
          lock = true;
          timers.push(setTimeout(function () {
            cards[a].up = false; cards[i].up = false; lock = false;
            renderCard(a); renderCard(i);
          }, 750));
        }
        updateStats();
      }

      pvStartBtn.addEventListener('click', function () { beginPreview(curDiff); });
      pvSkip.addEventListener('click', function () { endPreview(); });
      // 시간 제한 스위치를 켜도 시작 전(대기·미리보기)에는 게임 시간이 줄지 않는다
      api.on('timer', function () { if (phase !== 'done' && api._stopTimer) api._stopTimer(); });
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); stopPreview(); };
    }
  });
})();
