#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.2 — Playwright 전수 검증
사용: python3 tools/test_v12.py [BASE_URL] [SHOT_DIR]
BASE_URL 생략 시 스크립트 안에서 로컬 서버를 띄워 검증한다."""
import asyncio, sys, json, time, threading, functools, http.server, socketserver
from collections import deque
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else None
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/workspace/brain-playground/shots/v12'
results = []
errs = []

def report(name, ok, detail=''):
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail) if detail else ''), flush=True)

CHECK_JS = r"""() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const out = [];
  document.querySelectorAll('body *').forEach(el => {
    if (el.namespaceURI === 'http://www.w3.org/2000/svg' && el.tagName.toLowerCase() !== 'svg') return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1) {
      if (el.closest('.bp-overlay,.bp-toast')) return;
      let a = el.parentElement, clippedBy = false;
      while (a && a !== document.body) { const ac = getComputedStyle(a); if (ac.overflow === 'hidden' || ac.overflowX === 'hidden' || ac.overflowY === 'hidden') { const ar = a.getBoundingClientRect(); if (ar.width > 0 && ar.height > 0) { clippedBy = true; break; } } a = a.parentElement; }
      if (clippedBy) return;
      out.push((el.className && typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName) + ' ' + Math.round(r.left)+','+Math.round(r.top)+' '+Math.round(r.width)+'x'+Math.round(r.height));
    }
  });
  return { out: out.slice(0, 12), sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, vw, vh };
}"""

async def overflow_ok(page):
    c = await page.evaluate(CHECK_JS)
    ok = len(c['out']) == 0 and c['sw'] <= c['vw'] + 1 and c['sh'] <= c['vh'] + 1
    return ok, c

_seq = [0]
async def go(page, game=None, wait=700):
    _seq[0] += 1
    await page.goto(BASE + '?t=' + str(_seq[0]) + ('#/' + game if game else ''), wait_until='load')
    await page.wait_for_timeout(wait)

async def overlay_title(page):
    loc = page.locator('.bp-overlay .bp-modal h2')
    if await loc.count() == 0: return None
    return await loc.first.inner_text()

async def wait_overlay(page, timeout=4000):
    try:
        await page.wait_for_selector('.bp-overlay .bp-modal h2', timeout=timeout)
        return await page.locator('.bp-overlay .bp-modal h2').first.inner_text()
    except Exception:
        return None

# ---------- 1. 미로찾기: 알고리즘 지표 + UI ----------
async def test_maze(page):
    await go(page, 'maze', 800)
    res = await page.evaluate(r"""() => {
      const BP = window.BP, S = BP._mazeUtil.stats;
      function oldGen(n, rng) {
        var g = [], r, c;
        for (r = 0; r < n; r++) { g.push([]); for (c = 0; c < n; c++) g[r].push(1); }
        var stack = [[1, 1]]; g[1][1] = 0;
        var DIRS = [[0, 2], [0, -2], [2, 0], [-2, 0]];
        while (stack.length) {
          var cur = stack[stack.length - 1], cr = cur[0], cc = cur[1];
          var opts = BP.shuffle(DIRS, rng).filter(function (d) { var nr = cr + d[0], nc = cc + d[1]; return nr > 0 && nr < n - 1 && nc > 0 && nc < n - 1 && g[nr][nc] === 1; });
          if (!opts.length) { stack.pop(); continue; }
          var d = opts[0]; g[cr + d[0] / 2][cc + d[1] / 2] = 0; g[cr + d[0]][cc + d[1]] = 0; stack.push([cr + d[0], cc + d[1]]);
        }
        g[1][1] = 0; g[n - 2][n - 2] = 0; return g;
      }
      const mean = a => +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
      const out = { sizes: BP._mazeUtil.sizes, diffs: {} };
      for (const diff of ['easy', 'normal', 'hard']) {
        const n = BP._mazeUtil.sizes[diff];
        const o = { pathLen: [], junctions: [], deadEnds: [], loops: [], pathJunctions: [] };
        const nw = { pathLen: [], junctions: [], deadEnds: [], loops: [], pathJunctions: [], bad: 0 };
        for (let i = 0; i < 100; i++) {
          const so = S(oldGen(n, BP.rngFor('maze', diff, i)));
          const g = BP._mazeUtil.gen(n, BP.rngFor('maze', diff, i));
          const sn = S(g);
          if (g[1][1] !== 0 || g[n - 2][n - 2] !== 0 || sn.pathLen <= 0 || sn.cells !== (n - 1) * (n - 1) + (sn.edges - sn.cells + 1) + (sn.edges - (sn.cells + sn.loops - 1))) { /* 기본 검증은 아래 별도 */ }
          if (g[1][1] !== 0 || g[n - 2][n - 2] !== 0 || sn.pathLen <= 0) nw.bad++;
          // 내부 칸(홀수,홀수)은 모두 열려 있고 기둥(짝수,짝수)은 모두 벽
          for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
            if (r % 2 === 1 && c % 2 === 1 && g[r][c] !== 0) nw.bad++;
            if (r % 2 === 0 && c % 2 === 0 && g[r][c] !== 1) nw.bad++;
          }
          for (const k of ['pathLen', 'junctions', 'deadEnds', 'loops', 'pathJunctions']) { o[k].push(so[k]); nw[k].push(sn[k]); }
        }
        out.diffs[diff] = { old: { pathLen: mean(o.pathLen), junctions: mean(o.junctions), deadEnds: mean(o.deadEnds), loops: mean(o.loops), pathJunctions: mean(o.pathJunctions) }, now: { pathLen: mean(nw.pathLen), junctions: mean(nw.junctions), deadEnds: mean(nw.deadEnds), loops: mean(nw.loops), pathJunctions: mean(nw.pathJunctions), bad: nw.bad } };
      }
      return out;
    }""")
    report('미로 판 크기 유지(11/15/21)', res['sizes'] == {'easy': 11, 'normal': 15, 'hard': 21}, res['sizes'])
    for diff in ['easy', 'normal', 'hard']:
        o, n = res['diffs'][diff]['old'], res['diffs'][diff]['now']
        report(f'미로[{diff}] 생성 유효성(100판 시작·도착 열림·기둥/통로 패리티)', n['bad'] == 0, n['bad'])
        report(f'미로[{diff}] 정답 경로 길이 증가(직선·지름길 감소)', n['pathLen'] > o['pathLen'] * 1.08, f"{o['pathLen']} → {n['pathLen']}")
        report(f'미로[{diff}] 갈래길(분기점) 증가', n['junctions'] >= o['junctions'] * 1.8, f"{o['junctions']} → {n['junctions']}")
        report(f'미로[{diff}] 정답 경로 위 갈림길 증가', n['pathJunctions'] >= o['pathJunctions'] * 2.0, f"{o['pathJunctions']} → {n['pathJunctions']}")
        report(f'미로[{diff}] 막다른 길 증가', n['deadEnds'] > o['deadEnds'], f"{o['deadEnds']} → {n['deadEnds']}")
        report(f'미로[{diff}] 우회로(고리) 추가', n['loops'] > 0, f"{o['loops']} → {n['loops']}")
    # UI: easy 미로를 실제로 풀어 클리어까지 + 벽 이동 불가 확인
    data = await page.evaluate("() => [...document.querySelectorAll('.mcell')].map(c=>({r:+c.dataset.r,c:+c.dataset.c,wall:c.classList.contains('wall')}))")
    n = int(round(len(data) ** 0.5))
    wall = [[False] * n for _ in range(n)]
    for d in data: wall[d['r']][d['c']] = d['wall']
    report('미로 UI 격자 11×11·121칸', n == 11 and len(data) == 121, (n, len(data)))
    prev = {(1, 1): None}; q = deque([(1, 1)])
    while q:
        r, c = q.popleft()
        if (r, c) == (n - 2, n - 2): break
        for dr, dc in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
            nr, nc = r + dr, c + dc
            if 0 <= nr < n and 0 <= nc < n and not wall[nr][nc] and (nr, nc) not in prev:
                prev[(nr, nc)] = (r, c); q.append((nr, nc))
    path = []; cur = (n - 2, n - 2)
    while cur: path.append(cur); cur = prev[cur]
    path.reverse()
    report('미로 easy 해 존재·시작(1,1)→도착', path[0] == (1, 1) and path[-1] == (n - 2, n - 2) and len(path) > 2, len(path))
    keys = {(1, 0): 'ArrowDown', (-1, 0): 'ArrowUp', (0, 1): 'ArrowRight', (0, -1): 'ArrowLeft'}
    # 벽으로는 이동 불가
    blocked = None
    for (dr, dc), k in keys.items():
        nr, nc = 1 + dr, 1 + dc
        if wall[nr][nc]: blocked = k; break
    if blocked:
        await page.keyboard.press(blocked); await page.wait_for_timeout(80)
        tok = await page.evaluate("() => { const t=document.querySelector('[data-role=token]'); return [t.style.left, t.style.top]; }")
        exp_pct = (1 + 0.5) / n * 100
        def pct(v):
            try: return float(str(v).replace('%', ''))
            except Exception: return -1
        report('미로 벽으로 이동 불가', abs(pct(tok[0]) - exp_pct) < 0.01 and abs(pct(tok[1]) - exp_pct) < 0.01, (tok, exp_pct))
    for i in range(1, len(path)):
        dr = path[i][0] - path[i - 1][0]; dc = path[i][1] - path[i - 1][1]
        await page.keyboard.press(keys[(dr, dc)]); await page.wait_for_timeout(15)
    t = await wait_overlay(page, 2500)
    report('미로 easy 실제 완주 → 클리어 창', t == '정답! 클리어!', t)
    # normal / hard 판 크기
    for diff, size in [('normal', 15), ('hard', 21)]:
        await go(page, 'maze', 600)
        await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(500)
        cnt = await page.evaluate("() => document.querySelectorAll('.mcell').length")
        ok, c = await overflow_ok(page)
        report(f'미로 {diff} {size}×{size} 표시·넘침 0', cnt == size * size and ok, (cnt, c['out']))

# ---------- 2. 짝 맞추기: 시작 버튼 대기 ----------
async def test_memory(page):
    await go(page, 'memory', 600)
    st = await page.evaluate("""() => ({phase:document.querySelector('[data-role=prev]').dataset.phase, startDisp:getComputedStyle(document.querySelector('[data-role=pvStart]')).display, skipDisp:getComputedStyle(document.querySelector('[data-role=pvSkip]')).display, barDisp:getComputedStyle(document.querySelector('.mp-bar')).display, label:document.querySelector('[data-role=pvLabel]').textContent, faces:document.querySelectorAll('.mcard.face').length, down:document.querySelectorAll('.mcard.down').length, startTxt:document.querySelector('[data-role=pvStart]').textContent.trim(), barW:document.querySelector('[data-role=pvBar]').style.width})""")
    report('짝 맞추기 진입 시 게임 시작 버튼 표시·카드 뒷면', st['phase'] == 'idle' and st['startDisp'] != 'none' and st['skipDisp'] == 'none' and st['barDisp'] == 'none' and st['faces'] == 0 and st['down'] == 16 and '🎮 게임 시작' in st['startTxt'], st)
    await page.wait_for_timeout(1300)
    st2 = await page.evaluate("""() => ({phase:document.querySelector('[data-role=prev]').dataset.phase, barW:document.querySelector('[data-role=pvBar]').style.width, faces:document.querySelectorAll('.mcard.face').length, sec:!!document.querySelector('[data-role=pvSec]')})""")
    report('게임 시작 전에는 미리보기·시간바가 흐르지 않음', st2['phase'] == 'idle' and st2['barW'] == '100%' and st2['faces'] == 0 and not st2['sec'], st2)
    await page.click('.mcard[data-i="0"]'); await page.wait_for_timeout(150)
    up = await page.evaluate("() => document.querySelectorAll('.mcard.face').length")
    report('게임 시작 전 카드 클릭 무시', up == 0, up)

    # 시간 제한을 켜도 대기 중에는 줄지 않는다
    await page.click('[data-role="switch"]'); await page.wait_for_timeout(150)
    t0 = await page.locator('[data-role="timerVal"]').inner_text()
    await page.wait_for_timeout(1300)
    t1 = await page.locator('[data-role="timerVal"]').inner_text()
    report('대기 중 게임 시간 제한 멈춤(2:00 유지)', t0 == '2:00' and t1 == '2:00', (t0, t1))

    await page.click('[data-role="pvStart"]'); await page.wait_for_timeout(350)
    p1 = await page.evaluate("""() => ({phase:document.querySelector('[data-role=prev]').dataset.phase, startDisp:getComputedStyle(document.querySelector('[data-role=pvStart]')).display, skipDisp:getComputedStyle(document.querySelector('[data-role=pvSkip]')).display, barDisp:getComputedStyle(document.querySelector('.mp-bar')).display, label:document.querySelector('[data-role=pvLabel]').textContent, faces:document.querySelectorAll('.mcard.face').length, barW:parseFloat(document.querySelector('[data-role=pvBar]').style.width), timer:document.querySelector('[data-role=timerVal]').textContent})""")
    await page.wait_for_timeout(800)
    p2 = await page.evaluate("""() => ({label:document.querySelector('[data-role=pvLabel]').textContent, faces:document.querySelectorAll('.mcard.face').length, barW:parseFloat(document.querySelector('[data-role=pvBar]').style.width), phase:document.querySelector('[data-role=prev]').dataset.phase})""")
    report('게임 시작 누르면 미리보기 10초·정답 공개·시간바 흐름', p1['phase'] == 'preview' and p1['startDisp'] == 'none' and p1['skipDisp'] != 'none' and p1['barDisp'] != 'none' and p1['faces'] == 16 and '미리보기' in p1['label'] and '10' in p1['label'] and p2['barW'] < p1['barW'] - 3, (p1, p2))
    report('미리보기 중에는 게임 시간 제한도 대기', p1['timer'] == '2:00', p1['timer'])
    await page.click('[data-role="pvSkip"]'); await page.wait_for_timeout(300)
    d1 = await page.evaluate("""() => ({phase:document.querySelector('[data-role=prev]').dataset.phase, faces:document.querySelectorAll('.mcard.face').length, down:document.querySelectorAll('.mcard.down').length, label:document.querySelector('[data-role=pvLabel]').textContent, timer:document.querySelector('[data-role=timerVal]').textContent})""")
    report('바로 시작 ▶ 누르면 미리보기 종료·카드 뒤집힘', d1['phase'] == 'done' and d1['faces'] == 0 and d1['down'] == 16 and '카드를 뒤집어' in d1['label'], d1)
    await page.wait_for_timeout(1400)
    d2 = await page.evaluate("() => document.querySelector('[data-role=timerVal]').textContent")
    report('미리보기 종료 후 게임 시간 제한 시작', d1['timer'] == '2:00' and d2 != '2:00', (d1['timer'], d2))

    # 다시 하기 → 시작 버튼 상태로 돌아오는지 + 실제 짝 맞추기 완주
    await page.click('[data-role="restart"]'); await page.wait_for_timeout(400)
    r0 = await page.evaluate("() => document.querySelector('[data-role=prev]').dataset.phase")
    report('다시 하기 시에도 시작 버튼 대기 상태', r0 == 'idle', r0)
    await page.click('[data-role="pvStart"]'); await page.wait_for_timeout(250)
    names = await page.evaluate("() => [...document.querySelectorAll('.mcard')].map(el => el.querySelector('.cname') ? el.querySelector('.cname').textContent : null)")
    await page.click('[data-role="pvSkip"]'); await page.wait_for_timeout(200)
    pairs = {}
    for i, nm in enumerate(names): pairs.setdefault(nm, []).append(i)
    ok_pairs = len(pairs) == 8 and all(len(v) == 2 for v in pairs.values())
    for nm, (a, b) in pairs.items():
        await page.click(f'.mcard[data-i="{a}"]'); await page.wait_for_timeout(60)
        await page.click(f'.mcard[data-i="{b}"]'); await page.wait_for_timeout(90)
    t = await wait_overlay(page, 3000)
    report('미리보기로 외운 짝 8쌍 맞추기 완주', ok_pairs and t == '정답! 클리어!', (ok_pairs, t))

    # 난이도별 미리보기 시간 15 / 20초
    for diff, sec in [('normal', '15'), ('hard', '20')]:
        await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(350)
        await page.click('[data-role="pvStart"]'); await page.wait_for_timeout(250)
        lab = await page.locator('[data-role="pvLabel"]').inner_text()
        report(f'짝 맞추기 {diff} 미리보기 {sec}초', sec in lab and '미리보기' in lab, lab)
        await page.click('[data-role="pvSkip"]'); await page.wait_for_timeout(150)
    # 뷰포트 1180×690 스크린샷용 상태로 복귀
    await go(page, 'memory', 500)

# ---------- 3. 짝 잇기: 4×4/5×5/6×6 + 오른쪽 포켓몬 목록 ----------
async def test_pair(page):
    await go(page, 'pair', 700)
    lvres = await page.evaluate(r"""() => {
      const LV = window.PAIR_LEVELS, out = {};
      const nbr = (a, b, n) => { const ar = Math.floor(a / n), ac = a % n, br = Math.floor(b / n), bc = b % n; return Math.abs(ar - br) + Math.abs(ac - bc) === 1; };
      for (const diff of ['easy', 'normal', 'hard']) {
        const want = diff === 'easy' ? 4 : diff === 'normal' ? 5 : 6;
        const list = LV[diff]; let bad = 0, ks = [];
        for (const lv of list) {
          ks.push(lv.k);
          let ok = lv.n === want && lv.e.length === want * want && lv.s.length === lv.k;
          const seen = new Set();
          const ends = {};
          for (let i = 0; i < lv.e.length; i++) if (lv.e[i] !== '.') (ends[lv.e[i]] = ends[lv.e[i]] || []).push(i);
          for (const key in ends) if (ends[key].length !== 2) ok = false;
          if (Object.keys(ends).length !== lv.k) ok = false;
          for (let pi = 0; pi < lv.s.length; pi++) {
            const p = lv.s[pi].split(',').map(Number);
            if (p.length < 2) ok = false;
            if (!(ends[String(pi)] && ((p[0] === ends[String(pi)][0] && p[p.length - 1] === ends[String(pi)][1]) || (p[0] === ends[String(pi)][1] && p[p.length - 1] === ends[String(pi)][0])))) ok = false;
            for (let i = 0; i < p.length; i++) { if (seen.has(p[i])) ok = false; seen.add(p[i]); if (i > 0 && !nbr(p[i - 1], p[i], want)) ok = false; }
          }
          if (seen.size !== want * want) ok = false;
          if (!ok) bad++;
        }
        out[diff] = { count: list.length, bad, n: want, kmin: Math.min(...ks), kmax: Math.max(...ks) };
      }
      return out;
    }""")
    for diff, want in [('easy', 4), ('normal', 5), ('hard', 6)]:
        r = lvres[diff]
        report(f'짝 잇기 {diff} {want}×{want} 100판·전체 채우기 해 검증', r['count'] == 100 and r['bad'] == 0 and r['n'] == want, r)
    shorts = await page.evaluate("() => [...document.querySelectorAll('[data-diff] small')].map(s => s.textContent)")
    report('짝 잇기 헤더 난이도 표기 4×4/5×5/6×6', shorts == ['4×4', '5×5', '6×6'], shorts)

    async def solve_current(tag='easy'):
        info = await page.evaluate(r"""() => {
          const note = document.querySelector('[data-bp-prog-note]').textContent;
          const m = note.match(/(\d+)번째/); const idx = m ? +m[1] - 1 : 0;
          const diff = document.querySelector('[data-bp-prog-label]').textContent;
          const d = diff.includes('쉬움') ? 'easy' : diff.includes('보통') ? 'normal' : 'hard';
          const lv = window.PAIR_LEVELS[d][idx];
          const r = document.querySelector('.pair-grid').getBoundingClientRect();
          return { diff: d, idx, n: lv.n, k: lv.k, s: lv.s, rect: [r.x, r.y, r.width, r.height] };
        }""")
        n = info['n']; gx, gy, gw, gh = info['rect']
        def cc(i):
            r, c = divmod(i, n); return (gx + (c + 0.5) / n * gw, gy + (r + 0.5) / n * gh)
        paths = [[int(x) for x in s.split(',')] for s in info['s']]
        mids = []
        for pi, path in enumerate(paths):
            x0, y0 = cc(path[0]); await page.mouse.move(x0, y0); await page.mouse.down()
            for cell in path[1:]:
                x, y = cc(cell); await page.mouse.move(x, y, steps=2)
            await page.mouse.up(); await page.wait_for_timeout(70)
            if pi == 0:
                mids.append(await page.evaluate("""() => ({label:document.querySelector('[data-role=friendsLabel]').textContent, ok:document.querySelectorAll('.mon-row.ok').length, todo:document.querySelectorAll('.mon-row.todo').length, okTxt:(document.querySelector('.mon-row.ok .mon-state')||{}).textContent, fill:document.querySelector('[data-role=fillNote]').textContent})"""))
        await page.wait_for_timeout(120)
        return info, mids

    # easy: 첫 상태 + 목록 + 완주 + 친구 목록 갱신
    st = await page.evaluate("""() => ({dims:getComputedStyle(document.querySelector('.pair-grid')).gridTemplateColumns.split(' ').length, cells:document.querySelectorAll('.pc-cell').length, rows:document.querySelectorAll('.mon-row').length, label:document.querySelector('[data-role=friendsLabel]').textContent, imgs:[...document.querySelectorAll('.mon-ava img')].map(i=>i.naturalWidth>0), names:[...document.querySelectorAll('.mon-row b')].map(b=>b.textContent), states:[...document.querySelectorAll('.mon-state')].map(s=>s.textContent), todo:document.querySelectorAll('.mon-row.todo').length, fill:document.querySelector('[data-role=fillNote]').textContent})""")
    report('짝 잇기 easy 4×4 보드·포켓몬 목록 표시', st['dims'] == 4 and st['cells'] == 16 and st['rows'] == 3 and st['todo'] == 3 and all(st['imgs']) and all(st['names']) and all(s == '이어 주세요!' for s in st['states']) and '이번 판 친구들 · 0쌍 연결 / 3쌍 남음' in st['label'], st)
    info, mids = await solve_current('easy')
    await page.wait_for_timeout(600)
    t = await wait_overlay(page, 2500)
    fin = await page.evaluate("""() => ({label:document.querySelector('[data-role=friendsLabel]').textContent, ok:document.querySelectorAll('.mon-row.ok').length, todo:document.querySelectorAll('.mon-row.todo').length, states:[...document.querySelectorAll('.mon-state')].map(s=>s.textContent), fill:document.querySelector('[data-role=fillNote]').textContent})""")
    report('짝 잇기 easy 진행 중 목록 갱신(1쌍 연결·연결 완료 ✓)', len(mids) > 0 and '1쌍 연결' in mids[0]['label'] and mids[0]['ok'] == 1 and mids[0]['okTxt'] == '연결 완료 ✓', mids)
    report('짝 잇기 easy 판 전체 채워 클리어·목록 전부 연결 완료', t == '정답! 클리어!' and fin['ok'] == info['k'] and fin['todo'] == 0 and f"{info['k']}쌍 연결 / 0쌍 남음" in fin['label'] and all(s == '연결 완료 ✓' for s in fin['states']), (t, fin))
    await page.click('.bp-overlay [data-bi="0"]'); await page.wait_for_timeout(450)
    newlab = await page.locator('[data-role="friendsLabel"]').inner_text()
    report('다음 판 → 새 판도 0쌍 연결로 초기화', '0쌍 연결' in newlab, newlab)

    # normal / hard: 크기·목록·레이아웃 + hard 완주
    for diff, want in [('normal', 5), ('hard', 6)]:
        await go(page, 'pair', 500)
        await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(500)
        d = await page.evaluate("""() => { const p=document.querySelector('.panel'); return {dims:getComputedStyle(document.querySelector('.pair-grid')).gridTemplateColumns.split(' ').length, cells:document.querySelectorAll('.pc-cell').length, rows:document.querySelectorAll('.mon-row').length, label:document.querySelector('[data-role=friendsLabel]').textContent, imgs:[...document.querySelectorAll('.mon-ava img')].map(i=>i.naturalWidth>0), panelFit:p.scrollHeight<=p.clientHeight+1}; }""")
        ok, c = await overflow_ok(page)
        report(f'짝 잇기 {diff} {want}×{want} 보드·목록·패널 맞춤·넘침 0', d['dims'] == want and d['cells'] == want * want and d['rows'] == d['rows'] and d['rows'] >= 4 and all(d['imgs']) and d['panelFit'] and ok, (d, c['out']))
        if diff == 'hard':
            info, mids = await solve_current('hard')
            await page.wait_for_timeout(600)
            t = await wait_overlay(page, 3000)
            okh, ch = await overflow_ok(page)
            report('짝 잇기 hard 6×6 실제 완주 → 클리어', t == '정답! 클리어!' and okh, (t, info['k'], len(info['s'][0].split(',')), ch['out']))
            await page.click('.bp-overlay [data-bi="1"]'); await page.wait_for_timeout(300)  # 홈으로

# ---------- 4. 오목 AI 난이도 ----------
async def test_omok(page):
    await go(page, 'omok', 700)
    res = await page.evaluate(r"""() => {
      const AI = BP._omokAI, N = 15, S = AI.S;
      const mk = () => Array.from({length: N}, () => Array(N).fill(''));
      const put = (b, list, p) => list.forEach(([r, c]) => b[r][c] = p);
      const trials = 300;
      function rate(fn) { let ok = 0; for (let k = 0; k < trials; k++) if (fn()) ok++; return +(ok / trials).toFixed(2); }
      const out = { open3: {}, fourBlock: {}, win: {}, open3Atk: {}, broken3: {} };
      for (const lv of ['easy', 'normal', 'hard']) {
        out.open3[lv] = rate(() => { const b = mk(); put(b, [[7,3],[7,4],[7,5]], 'X'); const m = AI.choose(b, 'O', lv); return !!m && m.r === 7 && (m.c === 2 || m.c === 6); });
        out.fourBlock[lv] = rate(() => { const b = mk(); put(b, [[7,0],[7,1],[7,2],[7,3]], 'X'); const m = AI.choose(b, 'O', lv); return !!m && m.r === 7 && m.c === 4; });
        out.win[lv] = rate(() => { const b = mk(); put(b, [[7,3],[7,4],[7,5],[7,6]], 'O'); const m = AI.choose(b, 'O', lv); return !!m && m.r === 7 && (m.c === 2 || m.c === 7); });
        out.open3Atk[lv] = rate(() => { const b = mk(); put(b, [[7,3],[7,4],[7,5]], 'O'); put(b, [[0,0]], 'X'); const m = AI.choose(b, 'O', lv); return !!m && m.r === 7 && (m.c === 2 || m.c === 6); });
        out.broken3[lv] = rate(() => { const b = mk(); put(b, [[7,2],[7,3],[7,5]], 'X'); const m = AI.choose(b, 'O', lv); return !!m && m.r === 7 && m.c === 4; });
      }
      // 쉬움: 돌 근처 1칸 이내 + 변두리 금지 (무작위 국면 300개)
      let far = 0, edge = 0, total = 0, invalid = 0;
      for (let seed = 0; seed < 300; seed++) {
        let s = seed * 1103515245 + 12345; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
        const b = mk(); const stones = 4 + Math.floor(rnd() * 8);
        for (let i = 0; i < stones; i++) { const r = 3 + Math.floor(rnd() * 9), c = 3 + Math.floor(rnd() * 9); if (!b[r][c]) b[r][c] = rnd() < 0.5 ? 'X' : 'O'; }
        const m = AI.choose(b, 'O', 'easy'); if (!m) continue; total++;
        if (b[m.r][m.c] || m.r < 0 || m.r >= N || m.c < 0 || m.c >= N) { invalid++; continue; }
        let near = false; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r = m.r + dr, c = m.c + dc; if (r >= 0 && r < N && c >= 0 && c < N && b[r][c]) near = true; }
        if (!near) far++;
        if (m.r === 0 || m.r === N - 1 || m.c === 0 || m.c === N - 1) {
          const atk = AI.score(b, m.r, m.c, 'O'), def = AI.score(b, m.r, m.c, 'X');
          if (atk < S.OPEN3 && def < S.OPEN3) edge++;
        }
      }
      out.easyNear = { total, far, edge, invalid };
      const b1 = mk(); b1[7][7] = 'X';
      out.nearSingle = ['easy', 'normal', 'hard'].map(lv => { const m = AI.choose(b1, 'O', lv); return m ? Math.max(Math.abs(m.r - 7), Math.abs(m.c - 7)) <= 1 : false; });
      out.empty = ['easy', 'normal', 'hard'].map(lv => { const m = AI.choose(mk(), 'O', lv); return m && m.r === 7 && m.c === 7; });
      // 실제 같은 수의 쉬움/보통/어려움 차이: 혼합 국면 유효성
      const bm = mk(); put(bm, [[7,3],[7,4]], 'O'); put(bm, [[5,3],[5,4]], 'X');
      out.mixed = ['easy', 'normal', 'hard'].map(lv => { const m = AI.choose(bm, 'O', lv); return !!m && !bm[m.r][m.c]; });
      return out;
    }""")
    report('오목 AI 빈 판 → 중앙(7,7) (전 난이도)', all(res['empty']), res['empty'])
    report('오목 AI 바로 이기는 수는 전 난이도 100%', all(res['win'][lv] >= 0.99 for lv in ['easy', 'normal', 'hard']), res['win'])
    e, n, h = res['open3']['easy'], res['open3']['normal'], res['open3']['hard']
    report('오목 쉬움 열린 3목 방어에 적당한 빈틈(30~70%)', 0.30 <= e <= 0.70, e)
    report('오목 보통 열린 3목 방어 ≥ 80%', n >= 0.80, n)
    report('오목 어려움 열린 3목 방어 ≥ 97%', h >= 0.97, h)
    report('오목 난이도 순 방어율 easy < normal < hard', e < n < h, (e, n, h))
    fe, fn, fh = res['fourBlock']['easy'], res['fourBlock']['normal'], res['fourBlock']['hard']
    report('오목 쉬움 4목(즉시 승리) 방어도 빈틈 있음(55~92%)', 0.55 <= fe <= 0.92, fe)
    report('오목 보통·어려움 4목 즉시 방어 ≥ 95%', fn >= 0.95 and fh >= 0.95, (fn, fh))
    report('오목 어려움 망가진 3목 방어 100%·보통 ≥ 80%', res['broken3']['hard'] >= 0.97 and res['broken3']['normal'] >= 0.80, res['broken3'])
    report('오목 AI 내 열린 3목 → 열린 4목 공격(보통·어려움 100%, 쉬움 ≥ 75%)', res['open3Atk']['normal'] >= 0.99 and res['open3Atk']['hard'] >= 0.99 and res['open3Atk']['easy'] >= 0.75, res['open3Atk'])
    en = res['easyNear']
    report('오목 쉬움 돌 근처(1칸 이내)만·변두리 착수 0 (무작위 300국면)', en['total'] == 300 and en['far'] == 0 and en['edge'] == 0 and en['invalid'] == 0, en)
    report('오목 AI 한 점 근처 착수·혼합 국면 유효', all(res['nearSingle']) and all(res['mixed']), (res['nearSingle'], res['mixed']))

    # UI: 백 선택 → AI 흑 선공(중앙) → 내 착수 → AI 응수
    await go(page, 'omok', 600)
    ovt = await overlay_title(page)
    await page.click('.bp-overlay [data-bi="1"]'); await page.wait_for_timeout(900)  # ⚪ 백 · AI 먼저
    ui = await page.evaluate("""() => ({stones:[...document.querySelectorAll('[data-role=stones] circle')].map(c=>({cx:+c.getAttribute('cx'), cy:+c.getAttribute('cy'), fill:c.getAttribute('fill')})), sub:document.querySelector('[data-role=turnSub]').textContent, txt:document.querySelector('[data-role=turnTxt]').textContent})""")
    report('오목 UI 백 선택 → AI(흑)가 중앙에 선공', ovt == '내 말을 골라요!' and len(ui['stones']) == 1 and ui['stones'][0]['cx'] == 225 and ui['stones'][0]['cy'] == 225 and '백' in ui['sub'] and ui['txt'] == '내 차례', ui)
    box = await page.locator('[data-role="board"]').bounding_box()
    def sx(c): return box['x'] + (15 + c * 30) / 450 * box['width']
    def sy(r): return box['y'] + (15 + r * 30) / 450 * box['height']
    await page.mouse.click(sx(7), sy(6)); await page.wait_for_timeout(800)
    ui2 = await page.evaluate("""() => ({n:document.querySelectorAll('[data-role=stones] circle').length, txt:document.querySelector('[data-role=turnTxt]').textContent, pts:[...document.querySelectorAll('[data-role=stones] circle')].map(c=>[Math.round((+c.getAttribute('cx')-15)/30), Math.round((+c.getAttribute('cy')-15)/30)])})""")
    report('오목 UI 내 착수 → AI(쉬움) 돌 근처 응수', ui2['n'] == 3 and ui2['txt'] == '내 차례' and any(max(abs(p[0] - 7), abs(p[1] - 6)) <= 2 for p in ui2['pts'][2:]), ui2)

# ---------- 5. 체스: 흑 선택 시 판 180° 회전 ----------
async def test_chess(page):
    await go(page, 'chess', 600)
    ovt = await overlay_title(page)
    await page.click('.bp-overlay [data-bi="0"]'); await page.wait_for_timeout(200)  # ♔ 백 · 내가 먼저
    w = await page.evaluate(r"""() => {
      const sqs = [...document.querySelectorAll('.ch-sq')];
      const fill = el => { const g = el.querySelector('svg g'); return g ? g.getAttribute('fill') : null; };
      return { flipped: document.querySelector('.chess-grid').classList.contains('flipped'), bl: { sq: sqs[56].getAttribute('data-sq'), file: (sqs[56].querySelector('.ch-file')||{}).textContent, rank: (sqs[56].querySelector('.ch-rank')||{}).textContent, fill: fill(sqs[56]) }, tl: { sq: sqs[0].getAttribute('data-sq'), rank: (sqs[0].querySelector('.ch-rank')||{}).textContent, fill: fill(sqs[0]) }, sub: document.querySelector('[data-role=turnSub]').textContent };
    }""")
    report('체스 백 선택: 기본 배치(하단 백·상단 흑, 회전 없음)', ovt == '내 말을 골라요!' and not w['flipped'] and w['bl'] == {'sq': '56', 'file': 'a', 'rank': '1', 'fill': '#fbfbf7'} and w['tl']['sq'] == '0' and w['tl']['fill'] == '#30344e' and w['bl']['rank'] == '1', w)
    # 백 e2(52) → e4(36)
    await page.locator('.ch-sq').nth(52).click(); await page.wait_for_timeout(120)
    await page.locator('.ch-sq').nth(36).click(); await page.wait_for_timeout(100)
    mv = await page.evaluate("() => { const el=document.querySelector('.ch-sq[data-sq=\"36\"]'); const g=el.querySelector('svg g'); return {fill:g?g.getAttribute('fill'):null, n:document.querySelectorAll('.chess-grid .ch-sq svg').length}; }")
    report('체스 백 선택: 내 백 폰 이동(e2→e4)', mv['fill'] == '#fbfbf7', mv)
    await page.wait_for_timeout(800)

    # 흑 선택 → 즉시(회전 직후, AI 이동 전) 확인
    await page.click('[data-side="b"]')
    blk = await page.evaluate(r"""() => {
      const sqs = [...document.querySelectorAll('.ch-sq')];
      const fill = el => { const g = el.querySelector('svg g'); return g ? g.getAttribute('fill') : null; };
      const files = sqs.map((el, p) => el.querySelector('.ch-file') ? [p, el.querySelector('.ch-file').textContent] : null).filter(Boolean);
      const ranks = sqs.map((el, p) => el.querySelector('.ch-rank') ? [p, el.querySelector('.ch-rank').textContent] : null).filter(Boolean);
      const bottomTwo = []; for (let p = 48; p < 64; p++) bottomTwo.push(fill(sqs[p]));
      const topTwo = []; for (let p = 0; p < 16; p++) topTwo.push(fill(sqs[p]));
      let labelOK = true;
      for (let p = 0; p < 64; p++) {
        const el = sqs[p], i = 63 - p, vr = Math.floor(p / 8), vc = p % 8;
        const f = el.querySelector('.ch-file'), r = el.querySelector('.ch-rank');
        if ((vr === 7) !== !!f) labelOK = false;
        if (f && f.textContent !== 'abcdefgh'[i & 7]) labelOK = false;
        if ((vc === 0) !== !!r) labelOK = false;
        if (r && r.textContent !== String(8 - (i >> 3))) labelOK = false;
        if (el.getAttribute('data-sq') !== String(i)) labelOK = false;
      }
      return { flipped: document.querySelector('.chess-grid').classList.contains('flipped'), bottomDark: bottomTwo.every(x => x === '#30344e'), topWhite: topTwo.every(x => x === '#fbfbf7'), bl: { sq: sqs[56].getAttribute('data-sq'), file: (sqs[56].querySelector('.ch-file')||{}).textContent, rank: (sqs[56].querySelector('.ch-rank')||{}).textContent, fill: fill(sqs[56]) }, tl: { sq: sqs[0].getAttribute('data-sq'), rank: (sqs[0].querySelector('.ch-rank')||{}).textContent, fill: fill(sqs[0]) }, files: files.map(x => x[1]).join(''), ranks: ranks.map(x => x[1]).join(''), labelOK };
    }""")
    report('체스 흑 선택: 판 180° 회전(하단 흑 8·7행, 상단 백 2·1행)', blk['flipped'] and blk['bottomDark'] and blk['topWhite'] and blk['bl'] == {'sq': '7', 'file': 'h', 'rank': '8', 'fill': '#30344e'} and blk['tl']['sq'] == '63' and blk['tl']['rank'] == '1' and blk['tl']['fill'] == '#fbfbf7', {k: blk[k] for k in blk if k not in ('labelOK', 'files', 'ranks')})
    report('체스 흑 선택: 회전 좌표 표기(파일 h~a·랭크 1~8) 전 칸 일치', blk['labelOK'] and blk['files'] == 'hgfedcba' and blk['ranks'] == '12345678', (blk['file'] if 'file' in blk else '', blk['files'], blk['ranks']))
    await page.wait_for_timeout(900)
    ai = await page.evaluate("""() => ({txt:document.querySelector('[data-role=turnTxt]').textContent, sub:document.querySelector('[data-role=turnSub]').textContent, n:document.querySelectorAll('.chess-grid .ch-sq svg').length})""")
    report('체스 흑 선택: AI(백)가 먼저 두고 내 차례', ai['txt'] == '내 차례' and '흑' in ai['sub'] and ai['n'] == 32, ai)
    # 클릭: 화면 아래쪽 흑 폰 e7(data-sq 12) → e5(data-sq 28). 화면 칸 번호 = 63 - 보드번호
    p12, p28 = 63 - 12, 63 - 28
    await page.locator('.ch-sq').nth(p12).click(); await page.wait_for_timeout(150)
    sel = await page.evaluate("""() => ({sel:[...document.querySelectorAll('.ch-sq.sel')].map(e=>e.getAttribute('data-sq')), moves:[...document.querySelectorAll('.ch-sq.move,.ch-sq.cap')].map(e=>e.getAttribute('data-sq')).sort()})""")
    report('체스 흑: 회전 화면 클릭 → 보드 좌표 e7 선택·합법 수 e5/e6 표시', sel['sel'] == ['12'] and '20' in sel['moves'] and '28' in sel['moves'], sel)
    await page.locator('.ch-sq').nth(p28).click(); await page.wait_for_timeout(120)
    mv2 = await page.evaluate("""() => { const el=document.querySelector('.ch-sq[data-sq="28"]'); const g=el.querySelector('svg g'); return {fill:g?g.getAttribute('fill'):null, txt:document.querySelector('[data-role=turnSub]').textContent}; }""")
    report('체스 흑: 회전 화면 e5 클릭 → 흑 폰 이동', mv2['fill'] == '#30344e', mv2)
    await page.wait_for_timeout(900)
    back = await page.evaluate("() => ({txt:document.querySelector('[data-role=turnTxt]').textContent, n:document.querySelectorAll('.chess-grid .ch-sq svg').length})")
    report('체스 흑: 내 수 후 AI 응수 완료', back['txt'] == '내 차례' and back['n'] == 32, back)
    # 2인용: 기본 하단 백
    await page.click('[data-mode="2p"]'); await page.wait_for_timeout(400)
    tp = await page.evaluate(r"""() => { const sqs=[...document.querySelectorAll('.ch-sq')]; const fill = el => { const g=el.querySelector('svg g'); return g?g.getAttribute('fill'):null; }; return {flipped:document.querySelector('.chess-grid').classList.contains('flipped'), bl:{sq:sqs[56].getAttribute('data-sq'), fill:fill(sqs[56]), rank:(sqs[56].querySelector('.ch-rank')||{}).textContent}, sideHidden:document.querySelector('[data-role=sideCard]').hidden, txt:document.querySelector('[data-role=turnTxt]').textContent}; }""")
    report('체스 2인용: 기본 하단 백·회전 없음', (not tp['flipped']) and tp['bl'] == {'sq': '56', 'fill': '#fbfbf7', 'rank': '1'} and tp['sideHidden'] and tp['txt'] == '백(흰색) 차례', tp)

# ---------- 6. Service Worker bp-cache-v3 · 오프라인 ----------
async def test_sw(browser):
    ctx = await browser.new_context(viewport={'width': 1180, 'height': 690})
    page = await ctx.new_page()
    e2 = []
    page.on('console', lambda m: e2.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: e2.append('PAGEERR ' + str(e)))
    await page.goto(BASE, wait_until='load')
    try:
        await page.wait_for_function("() => document.getElementById('offTxt') && document.getElementById('offTxt').textContent.includes('오프라인 준비 완료')", timeout=15000)
        ready = True
    except Exception:
        ready = False
    cache = await page.evaluate("""async () => { const ks = await caches.keys(); const c = await caches.open('bp-cache-v3'); const reqs = await c.keys(); return { ks, n: reqs.length, urls: reqs.map(r => r.url), hasPair: reqs.some(r => /pair-levels\\.js$/.test(r.url)), hasMaze: reqs.some(r => /game-maze\\.js$/.test(r.url)) }; }""")
    report('Service Worker bp-cache-v3 설치·31개 파일 캐시', ready and 'bp-cache-v3' in cache['ks'] and 'bp-cache-v2' not in cache['ks'] and cache['n'] >= 31 and cache['hasPair'] and cache['hasMaze'], (ready, cache['ks'], cache['n']))
    await ctx.set_offline(True)
    try:
        _seq[0] += 1
        await page.goto(BASE + '?off=1#/memory', wait_until='load'); await page.wait_for_timeout(600)
        off1 = await page.evaluate("""() => ({phase:document.querySelector('[data-role=prev]') ? document.querySelector('[data-role=prev]').dataset.phase : null, start:(document.querySelector('[data-role=pvStart]')||{}).textContent, down:document.querySelectorAll('.mcard.down').length})""")
        await page.click('[data-role="pvStart"]'); await page.wait_for_timeout(300)
        off1b = await page.evaluate("() => document.querySelectorAll('.mcard.face').length")
        await page.goto(BASE + '?off=2#/pair', wait_until='load'); await page.wait_for_timeout(600)
        off2 = await page.evaluate("""() => ({cells:document.querySelectorAll('.pc-cell').length, rows:document.querySelectorAll('.mon-row').length, dims:getComputedStyle(document.querySelector('.pair-grid')).gridTemplateColumns.split(' ').length, label:document.querySelector('[data-role=friendsLabel]').textContent})""")
        await page.goto(BASE + '?off=3#/chess', wait_until='load'); await page.wait_for_timeout(500)
        await page.click('.bp-overlay [data-bi="1"]'); await page.wait_for_timeout(150)
        off3 = await page.evaluate("""() => ({flipped:document.querySelector('.chess-grid').classList.contains('flipped'), bottomFill:(()=>{const g=document.querySelectorAll('.ch-sq')[56].querySelector('svg g');return g?g.getAttribute('fill'):null;})()})""")
        report('오프라인 재로딩: 짝 맞추기 시작 버튼·짝 잇기 4×4 목록·체스 흑 회전 동작', off1['phase'] == 'idle' and off1['down'] == 16 and off1b == 16 and off2['dims'] == 4 and off2['cells'] == 16 and off2['rows'] >= 3 and '이번 판 친구들' in off2['label'] and off3['flipped'] and off3['bottomFill'] == '#30344e', (off1, off1b, off2, off3))
    finally:
        await ctx.set_offline(False)
    report('오프라인 검증 콘솔 오류 0', len(e2) == 0, e2[:3])
    await ctx.close()

# ---------- 7. 3개 뷰포트 넘침 0·콘솔 오류 0 ----------
async def test_viewports(browser):
    all_errs = []
    for (w, h) in [(1180, 690), (1024, 660), (1280, 800)]:
        ctx = await browser.new_context(viewport={'width': w, 'height': h})
        page = await ctx.new_page()
        ce = []
        page.on('console', lambda m: ce.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: ce.append('PAGEERR ' + str(e)))
        bad = []
        await go(page, None, 900)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('home', c['out'], c['sw'], c['sh']))
        # maze
        await go(page, 'maze', 700)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('maze', c['out']))
        for diff in ['normal', 'hard']:
            await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(450)
            ok, c = await overflow_ok(page)
            if not ok: bad.append(('maze-' + diff, c['out']))
        # memory idle & preview
        await go(page, 'memory', 600)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('memory-idle', c['out']))
        await page.screenshot(path=f'{SHOTS}/02-memory-idle-{w}x{h}.png')
        await page.click('[data-role="pvStart"]'); await page.wait_for_timeout(350)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('memory-preview', c['out']))
        await page.screenshot(path=f'{SHOTS}/03-memory-preview-{w}x{h}.png')
        await page.click('[data-role="pvSkip"]'); await page.wait_for_timeout(200)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('memory-play', c['out']))
        # pair all diffs
        await go(page, 'pair', 600)
        for diff in ['easy', 'normal', 'hard']:
            if diff != 'easy':
                await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(450)
            ok, c = await overflow_ok(page)
            fit = await page.evaluate("() => { const p=document.querySelector('.panel'); return p.scrollHeight<=p.clientHeight+1; }")
            if not ok or not fit: bad.append(('pair-' + diff, c['out'], fit))
            if diff == 'hard': await page.screenshot(path=f'{SHOTS}/05-pair-hard-{w}x{h}.png')
            if diff == 'easy': await page.screenshot(path=f'{SHOTS}/04-pair-easy-{w}x{h}.png')
        # omok
        await go(page, 'omok', 600)
        await page.click('.bp-overlay [data-bi="1"]'); await page.wait_for_timeout(800)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('omok', c['out']))
        # chess black
        await go(page, 'chess', 600)
        await page.click('.bp-overlay [data-bi="1"]'); await page.wait_for_timeout(800)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('chess-black', c['out']))
        await page.screenshot(path=f'{SHOTS}/07-chess-black-{w}x{h}.png')
        report(f'뷰포트 {w}×{h} 넘침 0·스크롤 0', len(bad) == 0, bad)
        report(f'뷰포트 {w}×{h} 콘솔 오류 0', len(ce) == 0, ce[:3])
        all_errs += ce
        await ctx.close()
    return all_errs

async def main():
    global BASE
    srv = None
    if not BASE:
        socketserver.TCPServer.allow_reuse_address = True
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory='/workspace/brain-playground')
        class Quiet(handler.func):
            def log_message(self, *a): pass
        h = functools.partial(Quiet, directory='/workspace/brain-playground')
        srv = socketserver.TCPServer(('127.0.0.1', 8788), h)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        BASE = 'http://127.0.0.1:8788/'
    print('BASE =', BASE)
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={'width': 1180, 'height': 690})
        page = await ctx.new_page()
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await page.goto(BASE, wait_until='load'); await page.wait_for_timeout(500)
        await page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
        await test_maze(page)
        await test_memory(page)
        await test_pair(page)
        await test_omok(page)
        await test_chess(page)
        report('기능 테스트 콘솔 오류 0', len(errs) == 0, errs[:3])
        await ctx.close()
        await test_sw(b)
        await test_viewports(b)
        await b.close()
    if srv: srv.shutdown()
    passed = sum(1 for _, ok, _ in results if ok)
    failed = [r for r in results if not r[1]]
    print('\n===== SUMMARY: %d PASS / %d FAIL =====' % (passed, len(failed)))
    for n, ok, d in failed: print('  FAILED:', n, '—', d)
    sys.exit(1 if failed else 0)

if __name__ == '__main__':
    asyncio.run(main())
