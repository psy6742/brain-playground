/* ⑫ 러시아워 — 6×6 주차장 빨간 차 탈출 (쉬움/보통/어려움 각 100판, 전 판 BFS 해결 검증 · 터치/드래그 · 되돌리기) */
(function () {
  'use strict';
  var BP = window.BP;
  var COLORS = ['#2f7de1', '#2fa85a', '#f2b100', '#8e5cf0', '#f07c1e', '#12a6a6', '#e0488a', '#4b5fc9', '#7ac943', '#ff8a5c', '#5c9bff', '#b78cff'];
  var SIZE = 6;
  // 빨간 차: 오른쪽 출구(→)를 향하는 자동차 그림 (앞유리·헤드라이트가 오른쪽)
  var RED_CAR_SVG = '<svg class="red-car-svg" viewBox="0 0 80 40" aria-hidden="true">' +
    '<path d="M4 31 V22 Q4 17 10 16 L22 14 L31 5 Q34 2 39 2 H51 Q57 2 60 6 L65 14 L72 16 Q77 18 77 24 V31 Z" fill="#fff7f5" stroke="#7f1d1d" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<path d="M35 13 L41 5.5 Q43 4 46 4 H50 Q54 4 56 7 L60 13 Z" fill="#9ad8ff" stroke="#7f1d1d" stroke-width="2"/>' +
    '<rect x="24" y="14" width="8" height="8" rx="1.5" fill="#9ad8ff" stroke="#7f1d1d" stroke-width="2"/>' +
    '<path d="M64 15 L70 17" stroke="#7f1d1d" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="21" cy="31" r="6.2" fill="#2c2f45" stroke="#fff" stroke-width="2.2"/>' +
    '<circle cx="61" cy="31" r="6.2" fill="#2c2f45" stroke="#fff" stroke-width="2.2"/>' +
    '<circle cx="21" cy="31" r="2.2" fill="#aab4c8"/><circle cx="61" cy="31" r="2.2" fill="#aab4c8"/>' +
    '<circle cx="74.5" cy="21" r="2.6" fill="#ffe066" stroke="#b45309" stroke-width="1"/>' +
    '<path d="M78 26 h-5" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>';

  function occupancy(cars, skip) {
    var occ = [];
    for (var r = 0; r < SIZE; r++) occ.push(new Array(SIZE).fill(-1));
    cars.forEach(function (car, i) {
      if (i === skip) return;
      for (var k = 0; k < car.len; k++) occ[car.r + (car.dir === 1 ? k : 0)][car.c + (car.dir === 0 ? k : 0)] = i;
    });
    return occ;
  }
  function range(cars, idx) {
    var car = cars[idx], occ = occupancy(cars, idx);
    if (car.dir === 0) {
      var lo = car.c, hi = car.c;
      while (lo > 0 && occ[car.r][lo - 1] === -1) lo--;
      while (hi + car.len < SIZE && occ[car.r][hi + car.len] === -1) hi++;
      return [lo, hi];
    }
    var lo2 = car.r, hi2 = car.r;
    while (lo2 > 0 && occ[lo2 - 1][car.c] === -1) lo2--;
    while (hi2 + car.len < SIZE && occ[hi2 + car.len][car.c] === -1) hi2++;
    return [lo2, hi2];
  }

  BP.register('rushhour', {
    emoji: '🚗', title: '러시아워', theme: '빨간 차 탈출', bodyClass: 'rush-page', kind: 'puzzle', timeLimit: 180,
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="rush-wrap"><div class="rush-board"><div class="rush-lot">' +
        '  <div class="rush-grid" data-role="grid"></div>' +
        '  <div class="rush-cars" data-role="cars"></div>' +
        '  <div class="rush-exit"><span>➡</span></div>' +
        '</div></div></section>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🚗 빨간 차를 출구로!</div><p class="p-text">차를 손가락으로 <b>옆으로 밀어</b> 빨간 차가 오른쪽 <b>출구</b>로 나가게 해요. 차는 앞뒤로만 움직여요.</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="mem-stats"><div class="mem-stat"><b data-role="mvN">0</b><span>움직인 횟수</span></div><div class="mem-stat"><b data-role="minN">0</b><span>최소 횟수</span></div></div>' +
        '    <div class="tiny-note" data-role="note" style="text-align:center; white-space:normal"></div></div>' +
        '  <div class="p-card"><div class="btn-row">' +
        '    <button type="button" class="btn ghost btn-sm" data-role="undo">↩ 되돌리기</button>' +
        '    <button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button>' +
        '  </div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var carsEl = stage.querySelector('[data-role="cars"]');
      var mvEl = stage.querySelector('[data-role="mvN"]');
      var minEl = stage.querySelector('[data-role="minN"]');
      var noteEl = stage.querySelector('[data-role="note"]');
      var undoBtn = stage.querySelector('[data-role="undo"]');

      var cellsHtml = '';
      for (var i = 0; i < 36; i++) cellsHtml += '<div class="rush-cell"></div>';
      gridEl.innerHTML = cellsHtml;

      var diff = 'easy', idx = 0, level = null, cars = [], undoStack = [], done = false, drag = null, timers = [];

      function load(d, ix) {
        timers.forEach(clearTimeout); timers = [];
        diff = d; idx = ix;
        var levels = (window.RUSH_LEVELS && window.RUSH_LEVELS[d]) || [];
        level = levels[ix % Math.max(1, levels.length)] || { c: [[2, 0, 2, 0]], m: 1 };
        cars = level.c.map(function (cl) { return { r: cl[0], c: cl[1], len: cl[2], dir: cl[3] }; });
        undoStack = []; done = false; drag = null;
        minEl.textContent = level.m;
        noteEl.textContent = api.diffLabel(d) + ' ' + (ix + 1) + '번째 판 · 최소 ' + level.m + '번이면 탈출!';
        renderCars();
        updateStats();
      }

      function carStyle(car) {
        var u = 100 / SIZE;
        var pad = 0.45;
        if (car.dir === 0) return { left: (car.c * u + pad) + '%', top: (car.r * u + pad) + '%', width: (car.len * u - pad * 2) + '%', height: (u - pad * 2) + '%' };
        return { left: (car.c * u + pad) + '%', top: (car.r * u + pad) + '%', width: (u - pad * 2) + '%', height: (car.len * u - pad * 2) + '%' };
      }
      function renderCars() {
        var html = '';
        cars.forEach(function (car, i) {
          var s = carStyle(car);
          var cls = 'rush-car' + (i === 0 ? ' red' : '') + (car.dir === 1 ? ' vert' : '');
          var color = i === 0 ? '' : 'background:linear-gradient(160deg,' + COLORS[(i - 1) % COLORS.length] + ',' + COLORS[(i - 1) % COLORS.length] + 'cc 65%,#00000033 140%);';
          html += '<div class="' + cls + '" data-i="' + i + '" style="left:' + s.left + ';top:' + s.top + ';width:' + s.width + ';height:' + s.height + ';' + color + '">' + (i === 0 ? '<span class="car-num">' + RED_CAR_SVG + '</span>' : '') + '</div>';
        });
        carsEl.innerHTML = html;
        carsEl.querySelectorAll('.rush-car').forEach(function (el) {
          el.addEventListener('pointerdown', function (ev) { onDown(ev, +el.getAttribute('data-i'), el); });
        });
      }
      function positionCar(i) {
        var el = carsEl.querySelector('.rush-car[data-i="' + i + '"]');
        if (!el) return;
        var s = carStyle(cars[i]);
        el.style.left = s.left; el.style.top = s.top;
      }
      function updateStats() {
        mvEl.textContent = undoStack.length;
        undoBtn.disabled = !undoStack.length || done;
      }
      function isSolved() { return cars[0].c >= SIZE - cars[0].len; }
      function finish() {
        if (done) return;
        done = true;
        undoBtn.disabled = true;
        var carEl = carsEl.querySelector('.rush-car[data-i="0"]');
        if (carEl) { carEl.style.transition = 'left .35s ease, transform .35s ease, opacity .35s'; carEl.style.left = '108%'; carEl.style.opacity = '.2'; }
        api.toast('탈출 성공! 🚗💨', 1400);
        timers.push(setTimeout(function () { api.complete(); }, 700));
      }

      function onDown(ev, i, el) {
        if (done) return;
        ev.preventDefault();
        var lot = carsEl.getBoundingClientRect();
        var cellPx = lot.width / SIZE;
        var car = cars[i];
        var rg = range(cars, i);
        drag = { i: i, el: el, x: ev.clientX, y: ev.clientY, cellPx: cellPx, orig: car.dir === 0 ? car.c : car.r, rg: rg, moved: false, dir: car.dir };
        el.classList.add('drag');
        try { el.setPointerCapture(ev.pointerId); } catch (e) { }
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      }
      function onMove(ev) {
        if (!drag || done) return;
        var car = cars[drag.i];
        var dPx = drag.dir === 0 ? (ev.clientX - drag.x) : (ev.clientY - drag.y);
        var step = Math.round(dPx / drag.cellPx);
        var target = Math.max(drag.rg[0], Math.min(drag.rg[1], drag.orig + step));
        var cur = drag.dir === 0 ? car.c : car.r;
        if (target !== cur) {
          if (drag.dir === 0) car.c = target; else car.r = target;
          drag.moved = true;
          positionCar(drag.i);
        }
      }
      function onUp(ev) {
        if (!drag) return;
        var d = drag; drag = null;
        d.el.classList.remove('drag');
        d.el.removeEventListener('pointermove', onMove);
        d.el.removeEventListener('pointerup', onUp);
        d.el.removeEventListener('pointercancel', onUp);
        if (done) return;
        var car = cars[d.i];
        var now = car.dir === 0 ? car.c : car.r;
        if (!d.moved) {
          // tap: slide 1 cell in a free direction (prefer positive direction)
          var rg = d.rg;
          if (now < rg[1]) { now = now + 1; }
          else if (now > rg[0]) { now = now - 1; }
          if (now !== d.orig) {
            if (car.dir === 0) car.c = now; else car.r = now;
            positionCar(d.i);
          }
        }
        now = car.dir === 0 ? car.c : car.r;
        if (now !== d.orig) {
          undoStack.push({ i: d.i, from: d.orig, to: now });
          updateStats();
          if (isSolved()) finish();
        }
      }

      function undo() {
        if (done || !undoStack.length) return;
        var mv = undoStack.pop();
        if (cars[mv.i].dir === 0) cars[mv.i].c = mv.from; else cars[mv.i].r = mv.from;
        positionCar(mv.i);
        updateStats();
      }

      undoBtn.addEventListener('click', undo);
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
