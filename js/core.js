/* =========================================================
   두뇌 팡팡 놀이터 — core.js
   공통 저장소(localStorage) · 오늘 놀이 시간 · 화면 전환 · 게임 API · PWA 상태
   ========================================================= */
(function () {
  'use strict';

  var K_STATE = 'bp_v1';
  var K_TODAY = 'bp_today_v1';
  var GAMES = {};
  var GAME_ORDER = ['maze', 'sudoku', 'memory', 'spot', 'train', 'pair', 'odd', 'pattern', 'tictactoe', 'othello', 'omok', 'chess', 'rushhour', 'nonogram', 'onestroke', 'wordsearch'];
  var DIFFS = [
    { key: 'easy', label: '쉬움' },
    { key: 'normal', label: '보통' },
    { key: 'hard', label: '어려움' }
  ];
  var MODES = [
    { key: 'easy', label: 'AI 쉬움' },
    { key: 'normal', label: 'AI 보통' },
    { key: 'hard', label: 'AI 어려움' },
    { key: '2p', label: '2인용' }
  ];
  var THINKS = [
    { key: 0, label: '제한 없음' },
    { key: 30, label: '30초' },
    { key: 60, label: '1분' }
  ];

  /* ---------- helpers ---------- */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayISO(d) { d = d || new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // seeded RNG (mulberry32)
  function hashStr(s) { var h = 1779033703 ^ s.length; for (var i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function rngFor(gameId, diff, idx) { return mulberry32(hashStr('bp|' + gameId + '|' + diff + '|' + idx)); }
  function rint(rng, n) { return Math.floor(rng() * n); }
  function shuffle(arr, rng) { var a = arr.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

  /* ---------- state (localStorage 전용) ---------- */
  var state = loadState();
  function defaultState() { return { v: 1, progress: {}, records: {} }; }
  function loadState() {
    try {
      var raw = localStorage.getItem(K_STATE);
      if (!raw) return defaultState();
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return defaultState();
      s.progress = s.progress || {}; s.records = s.records || {};
      return s;
    } catch (e) { return defaultState(); }
  }
  function saveState() { try { localStorage.setItem(K_STATE, JSON.stringify(state)); } catch (e) { } }
  function solvedList(id, diff) {
    if (!state.progress[id]) state.progress[id] = {};
    if (!Array.isArray(state.progress[id][diff])) state.progress[id][diff] = [];
    return state.progress[id][diff];
  }
  function progressOf(id, diff) { return solvedList(id, diff).length; }
  function isSolved(id, diff, idx) { return solvedList(id, diff).indexOf(idx) >= 0; }
  function addSolved(id, diff, idx) {
    var l = solvedList(id, diff);
    if (l.indexOf(idx) < 0) { l.push(idx); saveState(); return true; }
    return false;
  }
  function recordOf(id, mode) {
    if (!state.records[id]) state.records[id] = {};
    if (!state.records[id][mode]) state.records[id][mode] = { w: 0, l: 0, d: 0 };
    return state.records[id][mode];
  }
  function addRecord(id, mode, r) {
    var rec = recordOf(id, mode);
    rec[r] = (rec[r] || 0) + 1; saveState();
    return rec;
  }

  /* ---------- 오늘 놀이 시간 ---------- */
  var today = loadToday();
  function loadToday() {
    var t = null;
    try { t = JSON.parse(localStorage.getItem(K_TODAY) || 'null'); } catch (e) { t = null; }
    var iso = todayISO();
    if (!t || t.todayISO !== iso) { t = { todayISO: iso, ms: 0 }; try { localStorage.setItem(K_TODAY, JSON.stringify(t)); } catch (e) { } }
    return t;
  }
  function saveToday() { try { localStorage.setItem(K_TODAY, JSON.stringify(today)); } catch (e) { } }
  function ensureTodayFresh() {
    var iso = todayISO();
    if (today.todayISO !== iso) { today = { todayISO: iso, ms: 0 }; saveToday(); }
  }
  function fmtToday(ms) {
    var mins = Math.floor((ms || 0) / 60000);
    if (mins < 60) return mins + '분';
    return Math.floor(mins / 60) + '시간 ' + (mins % 60) + '분';
  }
  function refreshTodayChip() {
    var b = document.querySelector('[data-bp-today]');
    if (b) b.textContent = fmtToday(today.ms);
  }

  /* ---------- 세션 휴식 알림 (20분마다 · 오늘 놀이 시간과 완전히 별개) ----------
     - 앱을 켠 시점(또는 화면을 껐다가 포그라운드로 돌아온 시점)부터 20분이 지나면
       "우리 쉬었다 하자" 팝업을 띄운다.
     - 세션 시작 시각(restStart)은 메모리에만 둔다. localStorage·sessionStorage에 절대 저장하지 않아
       앱을 새로 켜면 이전 세션 시간이 누적되지 않는다.
     - 화면이 꺼지거나(hidden) 앱을 나가면(pagehide·beforeunload) 타이머를 취소하고 세션을 버린다.
       다시 visible이 되면 0부터 새로 20분을 센다(15분+5분=20분 같은 누적 없음). */
  var REST_MS = 20 * 60 * 1000;
  var restStart = 0;      // 메모리에만 존재
  var restTimer = null;   // setTimeout 핸들
  var restOverlay = null; // 표시 중인 팝업 엘리먼트

  function clearRestTimer() {
    if (restTimer) { clearTimeout(restTimer); restTimer = null; }
  }
  function scheduleRestTimer() {
    clearRestTimer();
    if (document.hidden || restOverlay) return;
    if (!restStart) return;
    var left = REST_MS - (Date.now() - restStart);
    if (left <= 0) { showRestPopup(); return; }
    restTimer = setTimeout(function () {
      restTimer = null;
      if (document.hidden) return;        // 화면이 꺼진 동안에는 띄우지 않음(visible 시 새로 시작)
      scheduleRestTimer();                // 남은 시간을 다시 확인(조금 일찍 깨어난 경우 대비)
    }, left);
  }
  function startRestSession() {
    restStart = Date.now();               // 0부터 새로 카운트
    scheduleRestTimer();
  }
  function endRestSession() {
    clearRestTimer();
    restStart = 0;
    closeRestPopup();
  }
  function closeRestPopup() {
    if (restOverlay && restOverlay.parentNode) restOverlay.parentNode.removeChild(restOverlay);
    restOverlay = null;
    document.body.classList.remove('bp-rest-open');
  }
  function showRestPopup() {
    clearRestTimer();
    if (restOverlay || document.hidden) return;
    restOverlay = document.createElement('div');
    restOverlay.className = 'bp-rest-overlay';
    restOverlay.setAttribute('data-bp-rest', '1');
    restOverlay.innerHTML = '<div class="bp-rest-modal pop" role="dialog" aria-modal="true" aria-labelledby="bpRestTitle">' +
      '<div class="bp-rest-pill">⏰ 20분 놀이 끝</div>' +
      '<div class="bp-rest-emoji" aria-hidden="true">😌</div>' +
      '<h2 id="bpRestTitle">우리 쉬었다 하자</h2>' +
      '<p>20분 동안 신나게 놀았어요!<br>눈을 잠깐 쉬게 하고, 다시 놀자 😊</p>' +
      '<div class="btn-row"><button type="button" class="btn warm" data-bp-rest-ok="1">확인</button></div>' +
      '</div>';
    document.body.appendChild(restOverlay);
    document.body.classList.add('bp-rest-open');
    var okBtn = restOverlay.querySelector('[data-bp-rest-ok]');
    okBtn.addEventListener('click', function () {
      closeRestPopup();
      startRestSession();                 // 확인을 누르면 다음 20분 카운트를 새로 시작
    });
    try { okBtn.focus({ preventScroll: true }); } catch (e) { }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { endRestSession(); }   // 화면 꺼짐·다른 앱 전환: 세션 시간 버림
    else { startRestSession(); }                 // 포그라운드 복귀: 0부터 20분 새로
  });
  window.addEventListener('pagehide', endRestSession);
  window.addEventListener('beforeunload', endRestSession);
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted && !document.hidden) startRestSession();   // bfcache 복원
  });

  /* ---------- PWA service worker ---------- */
  var swReady = false;
  function applyOfflineChip() {
    var c = document.getElementById('offChip'); if (!c) return;
    c.classList.toggle('ready', swReady);
    var t = document.getElementById('offTxt');
    if (t) t.textContent = swReady ? '오프라인 준비 완료!' : '오프라인 준비 중…';
  }
  function initSW() {
    function markReady() {
      if (swReady) return; swReady = true;
      applyOfflineChip();
      try { sessionStorage.setItem('bp_sw_ready', '1'); } catch (e) { }
    }
    if (!('serviceWorker' in navigator)) return;
    try { if (sessionStorage.getItem('bp_sw_ready') === '1') swReady = true; } catch (e) { }
    navigator.serviceWorker.addEventListener('message', function (ev) { if (ev.data && ev.data.type === 'BP_PRECACHE_DONE') markReady(); });
    navigator.serviceWorker.register('./sw.js').catch(function () { });
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (swReady) { clearInterval(iv); return; }
      if (!window.caches || !caches.open) { if (tries > 40) clearInterval(iv); return; }
      caches.open('bp-cache-v7').then(function (c) { return c.keys(); }).then(function (keys) {
        var hasCore = keys.some(function (r) { return /poke-sprites\.js$/.test(r.url); }) && keys.some(function (r) { return /sw\.js$|index\.html\/?$/.test(r.url); });
        if (keys.length >= 35 && hasCore) { markReady(); clearInterval(iv); }
      }).catch(function () { }).then(function () { if (!navigator.serviceWorker.controller && tries > 20) { /* wait */ } });
      if (tries > 60) clearInterval(iv);
    }, 500);
  }

  /* ---------- 게임 등록 ---------- */
  function register(id, def) { def.id = id; GAMES[id] = def; }

  /* ---------- router / session ---------- */
  var app, homeTplHtml = '';
  var current = null; // {id, def, api, destroy}
  var playTickHandle = null;
  var lastPlayAt = 0;

  function currentRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    return h.split('/')[0] || '';
  }

  function renderHome() {
    if (current && current.destroy) { try { current.destroy(); } catch (e) { } }
    current = null;
    stopPlay();
    document.body.className = 'home';
    app.innerHTML = homeTplHtml;
    // fill pair card pokemon images
    var SPR = window.POKE_SPRITES || {};
    $$('img[data-poke]', app).forEach(function (img) {
      var p = SPR[+img.getAttribute('data-poke')];
      if (p) img.src = p.uri;
    });
    refreshHomeProgress();
    refreshTodayChip();
    applyOfflineChip();
    initHomeEvents();
    window.scrollTo(0, 0);
  }

  function refreshHomeProgress() {
    $$('[data-hp]', app).forEach(function (el) {
      var parts = el.getAttribute('data-hp').split(':');
      var id = parts[0], diff = parts[1];
      var n = progressOf(id, diff);
      var b = $('b', el); var bar = $('.pg-bar i', el);
      if (b) b.innerHTML = n + '<small>/100</small>';
      if (bar) bar.style.width = n + '%';
      var pg = el.closest('.pg'); if (pg) pg.classList.toggle('done', n >= 100);
    });
    $$('[data-hr]', app).forEach(function (el) {
      var parts = el.getAttribute('data-hr').split(':');
      var id = parts[0], mode = parts[1];
      var rec = (state.records[id] && state.records[id][mode]) || { w: 0, l: 0, d: 0 };
      var b = $('b', el);
      if (b) b.innerHTML = rec.w + '<i>승</i>' + rec.l + '<i>패</i>' + rec.d + '<i>무</i>';
    });
  }

  function initHomeEvents() {
    $$('.gcard', app).forEach(function (a) {
      a.addEventListener('click', function (ev) {
        var href = a.getAttribute('href') || '';
        if (href.indexOf('#/') !== 0) return;
        ev.preventDefault();
        location.hash = href;
      });
    });
    var resetBtn = $('[data-role="resetAll"]', app);
    if (resetBtn) resetBtn.addEventListener('click', showResetConfirm);
  }

  /* ---------- 전체 기록 초기화 (오늘 놀이 시간 + 12종 진행률·전적) ---------- */
  function showResetConfirm() {
    var old = $('.bp-overlay.home-overlay', app);
    if (old) old.remove();
    var ov = document.createElement('div');
    ov.className = 'bp-overlay home-overlay';
    ov.innerHTML = '<div class="bp-modal pop">' +
      '<div class="bp-emoji">🧹</div>' +
      '<h2>전체 기록을 초기화할까요?</h2>' +
      '<p>오늘 놀이 시간과 16종 게임의 진행률·전적을 모두 지워요.\n되돌릴 수 없어요!</p>' +
      '<div class="btn-row">' +
      '  <button type="button" class="btn warm" data-reset-yes="1">모두 지우기</button>' +
      '  <button type="button" class="btn ghost" data-reset-no="1">취소</button>' +
      '</div></div>';
    app.appendChild(ov);
    $('[data-reset-yes]', ov).addEventListener('click', function () { ov.remove(); resetAll(); });
    $('[data-reset-no]', ov).addEventListener('click', function () { ov.remove(); });
  }
  function resetAll() {
    state = defaultState();
    try { localStorage.removeItem(K_STATE); } catch (e) { }
    saveState();
    try { localStorage.removeItem(K_TODAY); } catch (e) { }
    today = { todayISO: todayISO(), ms: 0 };
    saveToday();
    if (!currentRoute() || !GAMES[currentRoute()]) { renderHome(); }
    else { refreshTodayChip(); }
  }

  /* play time ticking while inside a game & page visible */
  function startPlay() {
    stopPlay();
    ensureTodayFresh();
    lastPlayAt = Date.now();
    playTickHandle = setInterval(function () {
      if (document.hidden || !current) { lastPlayAt = Date.now(); return; }
      ensureTodayFresh();
      var now = Date.now();
      var d = now - lastPlayAt; lastPlayAt = now;
      if (d < 0 || d > 5000) d = 1000;
      today.ms += d; saveToday();
      refreshTodayChip();
    }, 1000);
  }
  function stopPlay() {
    if (playTickHandle) { clearInterval(playTickHandle); playTickHandle = null; }
  }
  document.addEventListener('visibilitychange', function () {
    lastPlayAt = Date.now();
    if (document.hidden) { saveToday(); }
    if (current && current.api) { current.api._onVisibility(!document.hidden); }
  });
  window.addEventListener('pagehide', function () { saveToday(); });

  /* ---------- 게임 화면 열기 ---------- */
  function openGame(id) {
    var def = GAMES[id];
    if (!def) { location.hash = '#/'; return; }
    if (current && current.destroy) { try { current.destroy(); } catch (e) { } }
    current = null;
    ensureTodayFresh();
    var api = { id: id, def: def, kind: def.kind || 'puzzle' };
    var stage;

    /* ----- header ----- */
    var rightHtml = '';
    if (api.kind === 'puzzle') {
      rightHtml = '<div class="seg" data-role="diff" role="group" aria-label="난이도">' +
        DIFFS.map(function (d) { return '<button class="seg-btn" type="button" data-diff="' + d.key + '" aria-pressed="false">' + d.label + (def.diffShort ? ' <small>' + def.diffShort[d.key] + '</small>' : '') + '</button>'; }).join('') +
        '</div>' +
        '<div class="timer-ctl" data-role="timerCtl"><span class="ic">⏱</span><span>시간 제한</span><span class="timer-val" data-role="timerVal">' + (def.timeLimit || 60) + '</span><button class="switch" type="button" data-role="switch" aria-label="시간 제한 켜고 끄기" aria-pressed="false"><i></i></button></div>';
    } else {
      rightHtml = '<div class="seg" data-role="mode" role="group" aria-label="대결 모드">' +
        MODES.map(function (m) { return '<button class="seg-btn" type="button" data-mode="' + m.key + '" aria-pressed="false">' + m.label + '</button>'; }).join('') +
        '</div>' +
        '<div class="think-ctl"><span>🕰 생각 시간</span><div class="seg" data-role="think" role="group" aria-label="생각 시간">' +
        THINKS.map(function (t) { return '<button class="seg-btn" type="button" data-think="' + t.key + '" aria-pressed="false">' + t.label + '</button>'; }).join('') +
        '</div></div>';
    }

    app.innerHTML = '<div class="app game-app">' +
      '<header class="bar">' +
      '<div class="bar-l">' +
      '<a class="back" href="#/" data-role="back" aria-label="홈으로"><svg viewBox="0 0 24 24" fill="none"><path d="M14.5 5.5 L8 12 l6.5 6.5" stroke="#1f2a4d" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>홈</a>' +
      '<div class="bar-title"><span class="t-emj">' + def.emoji + '</span><h1>' + esc(def.title) + '</h1>' + (def.theme ? '<span class="theme-tag">' + esc(def.theme) + '</span>' : '') + '</div>' +
      '</div>' +
      '<div class="bar-r">' + rightHtml + '</div>' +
      '</header>' +
      '<main class="stage" id="stage"></main>' +
      '</div>';

    document.body.className = 'game-page ' + (def.bodyClass || '');
    stage = document.getElementById('stage');
    api.host = stage;

    // back link keeps SPA
    $('[data-role="back"]', app).addEventListener('click', function (ev) { ev.preventDefault(); location.hash = '#/'; });

    /* ----- common api ----- */
    api._handlers = { load: [], timer: [], mode: [], think: [] };
    api.on = function (evt, fn) { if (!api._handlers[evt]) api._handlers[evt] = []; api._handlers[evt].push(fn); };
    api.emit = function (evt) { var a = Array.prototype.slice.call(arguments, 1); (api._handlers[evt] || []).forEach(function (f) { try { f.apply(null, a); } catch (e) { console.error(e); } }); };
    api._visHandlers = [];
    api.onVisibility = function (fn) { api._visHandlers.push(fn); };
    api._onVisibility = function (vis) { api._visHandlers.forEach(function (f) { try { f(vis); } catch (e) { } }); };

    api.toast = function (msg, ms) {
      var old = $('.bp-toast', stage); if (old) old.remove();
      var t = document.createElement('div'); t.className = 'bp-toast'; t.textContent = msg; stage.appendChild(t);
      setTimeout(function () { t.classList.add('hide'); setTimeout(function () { if (t.parentNode) t.remove(); }, 300); }, ms || 1500);
    };
    api.closeOverlay = function () { $$('.bp-overlay', stage).forEach(function (o) { o.remove(); }); };
    api.overlay = function (opt) {
      api.closeOverlay();
      var ov = document.createElement('div'); ov.className = 'bp-overlay';
      var btns = (opt.buttons || []).map(function (b, i) { return '<button type="button" class="btn ' + (b.cls || '') + '" data-bi="' + i + '">' + b.label + '</button>'; }).join('');
      ov.innerHTML = '<div class="bp-modal pop">' + (opt.emoji ? '<div class="bp-emoji">' + opt.emoji + '</div>' : '') +
        '<h2>' + (opt.title || '') + '</h2>' + (opt.msg ? '<p>' + opt.msg + '</p>' : '') +
        (btns ? '<div class="btn-row">' + btns + '</div>' : '') + '</div>';
      stage.appendChild(ov);
      $$('[data-bi]', ov).forEach(function (b) {
        b.addEventListener('click', function () {
          var item = (opt.buttons || [])[+b.getAttribute('data-bi')];
          api.closeOverlay();
          if (item && item.fn) item.fn();
        });
      });
      return ov;
    };

    /* ----- puzzle-mode api ----- */
    if (api.kind === 'puzzle') {
      api.diff = def.defaultDiff || 'easy';
      api.idx = 0;
      api.timerOn = false;
      api._timeoutFn = null;
      api._deadline = 0;
      api._timerIv = null;

      api.pickIdx = function () {
        var list = solvedList(id, api.diff);
        var startAt = (api.diff === 'easy' ? 0 : api.diff === 'normal' ? 37 : 71);
        for (var k = 0; k < 100; k++) {
          var cand = (startAt + k) % 100;
          if (list.indexOf(cand) < 0) return cand;
        }
        return Math.floor(Math.random() * 100);
      };
      api.next = function () {
        api.idx = api.pickIdx();
        api.closeOverlay();
        resetTimer();
        api.emit('load', api.diff, api.idx);
        refreshProgressLabels();
      };
      api.restart = function () { api.closeOverlay(); resetTimer(); api.emit('load', api.diff, api.idx); refreshProgressLabels(); };
      api.setDiff = function (k) {
        if (api.diff === k) return;
        api.diff = k;
        $$('[data-diff]', app).forEach(function (b) { var on = b.getAttribute('data-diff') === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        api.idx = api.pickIdx();
        api.closeOverlay(); resetTimer();
        api.emit('load', api.diff, api.idx);
        refreshProgressLabels();
      };
      api.complete = function () {
        var isNew = addSolved(id, api.diff, api.idx);
        stopTimer();
        if (api.timerOn) setTimerDisplay(0, true);
        refreshProgressLabels();
        var solvedNow = progressOf(id, api.diff);
        var allDone = solvedNow >= 100;
        var dlabel = labelOfDiff(api.diff);
        api.overlay({
          emoji: allDone ? '🏆' : '🎉',
          title: allDone ? '100판 모두 클리어!' : '정답! 클리어!',
          msg: allDone ? dlabel + ' 100판을 모두 풀었어요!' : (isNew ? dlabel + ' 진행률 ' + solvedNow + ' / 100' : dlabel + ' ' + (api.idx + 1) + '번째 문제'),
          buttons: [
            { label: '다음 판 →', cls: 'warm', fn: function () { api.next(); } },
            { label: '홈으로', cls: 'ghost', fn: function () { location.hash = '#/'; } }
          ]
        });
      };
      api.failTimeout = function () {
        stopTimer();
        setTimerDisplay(0, true);
        api.overlay({
          emoji: '⏰', title: '시간 초과!', msg: '이번 판 시간이 다 됐어요.\n같은 판을 다시 도전해 봐요!',
          buttons: [
            { label: '↺ 다시 하기', fn: function () { api.restart(); } },
            { label: '다음 판 →', cls: 'warm', fn: function () { api.next(); } }
          ]
        });
      };
      api.setTimeoutFn = function (fn) { api._timeoutFn = fn || null; };

      // timer
      function labelOfDiff(k) { for (var i = 0; i < DIFFS.length; i++) if (DIFFS[i].key === k) return DIFFS[i].label; return k; }
      api.diffLabel = labelOfDiff;
      function stopTimer() { if (api._timerIv) { clearInterval(api._timerIv); api._timerIv = null; } }
      function setTimerDisplay(sec, low) {
        var el = $('[data-role="timerVal"]', app); if (!el) return;
        sec = Math.max(0, Math.ceil(sec));
        el.textContent = Math.floor(sec / 60) + ':' + pad2(sec % 60);
        el.classList.toggle('low', !!low && sec <= 10);
      }
      function resetTimer() {
        stopTimer();
        var limit = def.timeLimit || 60;
        if (!api.timerOn) { setTimerDisplay(limit, false); return; }
        api._deadline = Date.now() + limit * 1000;
        setTimerDisplay(limit, false);
        api._timerIv = setInterval(function () {
          if (document.hidden || restOverlay) { api._deadline += 250; return; }
          var left = (api._deadline - Date.now()) / 1000;
          setTimerDisplay(left, true);
          if (left <= 0) {
            stopTimer();
            if (api._timeoutFn) api._timeoutFn(); else api.failTimeout();
          }
        }, 200);
      }
      api._resetTimer = resetTimer;
      api._stopTimer = stopTimer;
      api.setTimer = function (on) {
        api.timerOn = !!on;
        var ctl = $('[data-role="timerCtl"]', app); if (ctl) ctl.classList.toggle('on', api.timerOn);
        var sw = $('[data-role="switch"]', app); if (sw) sw.setAttribute('aria-pressed', api.timerOn ? 'true' : 'false');
        resetTimer();
        api.emit('timer', api.timerOn);
      };
      api.refreshProgressLabels = function () { refreshProgressLabels(); };
      api.progressCard = function () {
        return '<div class="p-card">' +
          '<div class="p-label" data-bp-prog-label>진행률</div>' +
          '<div class="progress-big"><div class="nums"><span data-bp-prog-nums>0</span><small> / 100</small></div><div class="bar"><i data-bp-prog-bar style="width:0%"></i></div></div>' +
          '<div class="tiny-note" data-bp-prog-note></div>' +
          '</div>';
      };
      function refreshProgressLabels() {
        var n = progressOf(id, api.diff);
        $$('[data-bp-prog-nums]', stage).forEach(function (el) { el.textContent = n; });
        $$('[data-bp-prog-bar]', stage).forEach(function (el) { el.style.width = n + '%'; });
        $$('[data-bp-prog-label]', stage).forEach(function (el) { el.textContent = labelOfDiff(api.diff) + ' 진행률'; });
        $$('[data-bp-prog-note]', stage).forEach(function (el) { el.textContent = '이번 판 · ' + labelOfDiff(api.diff) + ' ' + (api.idx + 1) + '번째 문제'; });
      }
      api._refreshProgressLabels = refreshProgressLabels;

      // wire header controls
      $$('[data-diff]', app).forEach(function (b) {
        b.addEventListener('click', function () { api.setDiff(b.getAttribute('data-diff')); });
      });
      $$('[data-diff]', app).forEach(function (b) { var on = b.getAttribute('data-diff') === api.diff; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      var sw = $('[data-role="switch"]', app);
      if (sw) sw.addEventListener('click', function () { api.setTimer(!api.timerOn); });
      api.idx = api.pickIdx();
      setTimerDisplay(def.timeLimit || 60, false);
    } else {
      /* ----- board-game api ----- */
      api.mode = def.defaultMode || 'easy';
      api.think = 0;
      api._thinkTimeout = null;
      api._thinkDeadline = 0;
      api._thinkCb = null;
      api.setMode = function (m) {
        if (api.mode === m && api._started) return;
        api.mode = m;
        $$('[data-mode]', app).forEach(function (b) { var on = b.getAttribute('data-mode') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        api.stopThink();
        refreshRec();
        api.emit('mode', m);
        api._started = true;
      };
      api.setThink = function (v) {
        api.think = v;
        $$('[data-think]', app).forEach(function (b) { var on = +b.getAttribute('data-think') === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        api.emit('think', v);
      };
      api.stopThink = function () {
        if (api._thinkTimeout) { clearInterval(api._thinkTimeout); api._thinkTimeout = null; }
        api._thinkCb = null;
        setThinkDisplay(null);
      };
      api.beginThink = function (cb) {
        api.stopThink();
        if (!api.think) { setThinkDisplay(null); return; }
        api._thinkCb = cb;
        api._thinkDeadline = Date.now() + api.think * 1000;
        setThinkDisplay(api.think);
        api._thinkTimeout = setInterval(function () {
          if (document.hidden || restOverlay) { api._thinkDeadline += 250; return; }
          var left = Math.ceil((api._thinkDeadline - Date.now()) / 1000);
          setThinkDisplay(left);
          if (left <= 0) {
            var f = api._thinkCb; api.stopThink();
            if (f) f();
          }
        }, 200);
      };
      api.thinkLeft = function () { return api.think ? Math.max(0, Math.ceil((api._thinkDeadline - Date.now()) / 1000)) : null; };
      function setThinkDisplay(sec) {
        $$('[data-bp-think]', stage).forEach(function (el) {
          if (sec === null) { el.textContent = api.think ? ('🕰 ' + api.think + '초') : '🕰 제한 없음'; el.classList.remove('low'); }
          else { el.textContent = '⏳ ' + sec + '초'; el.classList.toggle('low', sec <= 5); }
        });
      }
      api.recCard = function () {
        return '<div class="p-card">' +
          '<div class="p-label" data-bp-rec-label>전적</div>' +
          '<div class="rec-row"><div class="rec-cell"><b data-bp-rec-w>0</b><span>승</span></div><div class="rec-cell"><b data-bp-rec-l>0</b><span>패</span></div><div class="rec-cell"><b data-bp-rec-d>0</b><span>무</span></div></div>' +
          '<div class="tiny-note" data-bp-rec-note></div>' +
          '</div>';
      };
      api.record = function (r) { addRecord(id, api.mode, r); refreshRec(); return recordOf(id, api.mode); };
      api.modeLabel = function (m) { for (var i = 0; i < MODES.length; i++) if (MODES[i].key === m) return MODES[i].label; return m; };
      function refreshRec() {
        var rec = recordOf(id, api.mode);
        $$('[data-bp-rec-w]', stage).forEach(function (el) { el.textContent = rec.w; });
        $$('[data-bp-rec-l]', stage).forEach(function (el) { el.textContent = rec.l; });
        $$('[data-bp-rec-d]', stage).forEach(function (el) { el.textContent = rec.d; });
        $$('[data-bp-rec-label]', stage).forEach(function (el) { el.textContent = api.modeLabel(api.mode) + ' 전적'; });
        $$('[data-bp-rec-note]', stage).forEach(function (el) {
          el.textContent = api.mode === '2p' ? '2인용 · 먼저 두는 쪽 승 ' + rec.w + ' / 나중 쪽 승 ' + rec.l + ' / 무 ' + rec.d : '이 기기에만 저장돼요';
        });
      }
      api._refreshRec = refreshRec;
      $$('[data-mode]', app).forEach(function (b) { b.addEventListener('click', function () { api.setMode(b.getAttribute('data-mode')); }); });
      $$('[data-think]', app).forEach(function (b) { b.addEventListener('click', function () { api.setThink(+b.getAttribute('data-think')); }); });
      $$('[data-mode]', app).forEach(function (b) { var on = b.getAttribute('data-mode') === api.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      $$('[data-think]', app).forEach(function (b) { var on = +b.getAttribute('data-think') === api.think; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      api._started = false;
    }

    current = { id: id, def: def, api: api, destroy: null };
    var ret = def.mount(stage, api);
    if (typeof ret === 'function') current.destroy = ret;
    if (api.kind === 'puzzle') {
      api.emit('load', api.diff, api.idx);
      api._refreshProgressLabels();
    } else {
      api.setMode(api.mode);
      api._refreshRec();
    }
    startPlay();
    window.scrollTo(0, 0);
  }

  function onRoute() {
    var r = currentRoute();
    if (!r || !GAMES[r]) { renderHome(); return; }
    openGame(r);
  }

  /* ---------- boot ---------- */
  function boot() {
    app = document.getElementById('app');
    var tpl = document.getElementById('homeTpl');
    homeTplHtml = tpl ? tpl.innerHTML : '';
    window.addEventListener('hashchange', onRoute);
    initSW();
    onRoute();
    startRestSession();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  /* ---------- export ---------- */
  window.BP = {
    GAMES: GAMES, ORDER: GAME_ORDER, DIFFS: DIFFS, MODES: MODES, THINKS: THINKS,
    register: register,
    rngFor: rngFor, mulberry32: mulberry32, hashStr: hashStr, shuffle: shuffle, rint: rint, pick: pick, esc: esc, $: $, $$: $$,
    state: function () { return state; },
    progressOf: progressOf, isSolved: isSolved, recordOf: recordOf,
    today: function () { ensureTodayFresh(); return today; },
    fmtToday: fmtToday, refreshTodayChip: refreshTodayChip, saveToday: saveToday,
    goHome: function () { location.hash = '#/'; },
    resetAll: resetAll,
    rest: function () { return { ms: REST_MS, open: !!restOverlay, start: restStart, left: restStart ? Math.max(0, REST_MS - (Date.now() - restStart)) : null }; },
    _debugOpen: function (id) { location.hash = '#/' + id; }
  };
})();
