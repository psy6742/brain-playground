#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.4 — Playwright 전수 검증
사용: python3 tools/test_v14.py [BASE_URL] [SHOT_DIR]
BASE_URL 생략 시 스크립트 안에서 로컬 서버를 띄워 검증한다.
v1.4: 16종 4×4 홈(틱택토·오델로·오목·체스 한 줄) · 네모네모로직 · 오델로 · 한 붓 그리기 · 영어 워드 서치
      짝 잇기 선 유지(2/3 두께) · Service Worker bp-cache-v5 · 오프라인 100% · 뷰포트 3종
"""
import asyncio, sys, os, threading, functools, http.server, socketserver
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else None
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/workspace/brain-playground/shots/v14'
os.makedirs(SHOTS, exist_ok=True)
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
async def go(page, game=None, wait=700, extra=''):
    _seq[0] += 1
    await page.goto(BASE + '?t=' + str(_seq[0]) + extra + ('#/' + game if game else ''), wait_until='load')
    await page.wait_for_timeout(wait)

async def overlay_text(page):
    loc = page.locator('.bp-overlay .bp-modal')
    if await loc.count() == 0: return None
    return await loc.first.inner_text()

async def wait_overlay(page, timeout=4000):
    try:
        await page.wait_for_selector('.bp-overlay .bp-modal', timeout=timeout)
        return await page.locator('.bp-overlay .bp-modal').first.inner_text()
    except Exception:
        return None

async def clear_storage(page):
    await page.evaluate("() => { try { localStorage.clear(); sessionStorage.clear(); } catch(e){} }")

# ================================================================ 1. 데이터 무결성 (300판씩)
async def test_data(page):
    await go(page, 'nonogram', 800)
    nres = await page.evaluate("""() => {
      const U = BP._nonoUtil, d = U.data();
      const out = {};
      for (const n of ['5','7','10']) {
        let bad = 0, nonUnique = 0, emptyHint = 0, maxHints = 0;
        for (const enc of d[n].rows) {
          const r = enc.split('/');
          if (r.length !== +n || r.some(x => x.length !== +n)) { bad++; continue; }
          const c = U.solveCount(enc, n);
          if (c !== 1) nonUnique++;
          const bits = r.join('').split('').map(ch => ch === 'X' ? 1 : 0);
          const rows = []; for (let i=0;i<+n;i++) rows.push(U.runsOf(bits.slice(i*+n,(i+1)*+n)));
          const cols = []; for (let j=0;j<+n;j++) { const a=[]; for (let i=0;i<+n;i++) a.push(bits[i*+n+j]); cols.push(U.runsOf(a)); }
          if (rows.some(h=>!h.length) || cols.some(h=>!h.length)) emptyHint++;
          maxHints = Math.max(maxHints, ...rows.map(h=>h.length), ...cols.map(h=>h.length));
        }
        out[n] = { count: d[n].rows.length, names: d[n].names.length, uniqNames: new Set(d[n].names).size, uniq: new Set(d[n].rows).size, bad, nonUnique, emptyHint, maxHints };
      }
      return out;
    }""")
    ok = all(v['count'] == 100 and v['names'] == 100 and v['uniq'] == 100 and v['uniqNames'] == 100 and v['bad'] == 0 and v['nonUnique'] == 0 and v['emptyHint'] == 0 and v['maxHints'] <= 3 for v in nres.values())
    report('네모네모로직 300판(5×5·7×7·10×10 각 100) 유일 해·빈 힌트 0·힌트 ≤3', ok, nres)

    await go(page, 'onestroke', 800)
    ores = await page.evaluate("""() => {
      const U = BP._onestrokeUtil, spec = U.spec, out = { bad: 0, euler: 0, odd2: 0, uniq: {}, range: {}, trails: 0 };
      for (const diff of ['easy','normal','hard']) {
        const seen = new Set();
        let mn = 999, mx = 0;
        for (let idx = 0; idx < 100; idx++) {
          const l = U.gen(diff, idx);
          if (!U.isEulerian(l)) out.euler++;
          if (l.odd.length !== 2) out.odd2++;
          if (l.edges.length < spec[diff].minE || l.edges.length > spec[diff].maxE) out.bad++;
          mn = Math.min(mn, l.edges.length); mx = Math.max(mx, l.edges.length);
          seen.add(l.edges.map(e => (e.a < e.b ? e.a + '-' + e.b : e.b + '-' + e.a)).sort().join(','));
          // seq가 만든 판의 모든 선을 정확히 한 번씩 잇는지
          const ek = {}; l.edges.forEach(e => ek[(e.a<e.b?e.a+'-'+e.b:e.b+'-'+e.a)] = true);
          const used = {}; let okTrail = true;
          for (let k = 0; k + 1 < l.seq.length; k++) {
            const a = l.seq[k], b = l.seq[k+1], key = a<b?a+'-'+b:b+'-'+a;
            if (!ek[key] || used[key]) { okTrail = false; break; }
            used[key] = true;
          }
          if (okTrail && Object.keys(used).length === l.edges.length && l.seq[0] === l.start && l.seq[l.seq.length-1] === l.end) out.trails++;
          // 홀수 꼭짓점이 시작·끝과 일치
          if (!(l.odd.indexOf(l.start) >= 0 && l.odd.indexOf(l.end) >= 0)) out.odd2++;
          // 연결성: 모든 선이 한 덩어리
          const adj = {}; l.edges.forEach(e => { (adj[e.a] = adj[e.a] || []).push(e.b); (adj[e.b] = adj[e.b] || []).push(e.a); });
          const vs = Object.keys(adj); const seen2 = {}; const st = [+vs[0]]; seen2[vs[0]] = true;
          while (st.length) { const v = st.pop(); for (const w of adj[v]) if (!seen2[w]) { seen2[w] = true; st.push(w); } }
          if (Object.keys(seen2).length !== vs.length) out.euler++;
        }
        out.uniq[diff] = seen.size; out.range[diff] = [mn, mx];
      }
      return out;
    }""")
    ok = ores['bad'] == 0 and ores['euler'] == 0 and ores['odd2'] == 0 and ores['trails'] == 300 and ores['uniq'] == {'easy': 100, 'normal': 100, 'hard': 100}
    report('한 붓 그리기 300판 연결·홀수 꼭짓점 2개·오일러 경로 검증(전 판 trail 일치·100판씩 서로 다름)', ok, ores)

    await go(page, 'wordsearch', 800)
    wres = await page.evaluate("""() => {
      const U = BP._wordsearchUtil, out = { bad: 0, total: 0, easyDiag: 0, normalDiag: 0, hardDiag: 0, hardBack: 0, hard9: 0, minWords: 9, wordsPer: {} };
      for (let ci = 0; ci < U.cats.length; ci++) {
        const words = new Set(U.cats[ci].words.map(w => w[0]));
        for (const diff of ['easy','normal','hard']) {
          const allowed = U.dirs[diff].map(d => d[0] + ',' + d[1]);
          for (let idx = 0; idx < 10; idx++) {
            const pz = U.build(diff, idx, ci); out.total++;
            out.minWords = Math.min(out.minWords, pz.words.length);
            out.wordsPer[diff] = Math.max(out.wordsPer[diff] || 0, pz.words.length);
            if (pz.words.length !== 6) out.bad++;
            if (pz.grid.length !== 100) out.bad++;
            if (new Set(pz.words.map(w => w.en)).size !== 6) out.bad++;
            for (const w of pz.words) {
              if (!words.has(w.en)) out.bad++;
              if (w.cells.length !== w.en.length) out.bad++;
              if (new Set(w.cells).size !== w.cells.length) out.bad++;
              let got = '';
              for (const c of w.cells) got += pz.grid[c];
              if (got !== w.en) out.bad++;
              const r0 = Math.floor(w.cells[0]/10), c0 = w.cells[0]%10, r1 = Math.floor(w.cells[w.cells.length-1]/10), c1 = w.cells[w.cells.length-1]%10;
              const dr = r1 - r0, dc = c1 - c0;
              const dk = (Math.abs(dr)===Math.abs(dc)||dr===0||dc===0) ? (Math.sign(dr)+','+Math.sign(dc)) : 'miss';
              if (allowed.indexOf(dk) < 0) out.bad++;
              const isDiag = dr !== 0 && dc !== 0;
              if (isDiag) { if (diff === 'easy') out.easyDiag++; if (diff === 'normal') out.normalDiag++; if (diff === 'hard') out.hardDiag++; }
              if (diff === 'hard' && (dr < 0 || dc < 0)) out.hardBack++;
            }
          }
        }
      }
      return out;
    }""")
    ok = wres['bad'] == 0 and wres['total'] == 150 and wres['minWords'] == 6 and wres['easyDiag'] == 0 and wres['hardDiag'] > 0 and wres['hardBack'] > 0
    report('영어 워드 서치 5주제×3난이도×10판: 6단어·글자 일치·난이도 방향 규칙(쉬움 가로·세로만, 어려움 대각선·거꾸로 포함)', ok, wres)

# ================================================================ 2. 홈 16종 4×4 · 보드게임 한 줄
async def test_home(page):
    await go(page, None, 900)
    info = await page.evaluate("""() => {
      const cards = [...document.querySelectorAll('.gcard')];
      return {
        n: cards.length,
        ids: cards.map(c => c.getAttribute('data-game')),
        rects: cards.map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }),
        today: (document.querySelector('[data-bp-today]') || {}).textContent,
        newTags: cards.filter(c => c.querySelector('.new-tag')).map(c => c.getAttribute('data-game')),
        sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
        gamesH: document.querySelector('.games').scrollHeight, gamesC: document.querySelector('.games').clientHeight
      };
    }""")
    order_ok = info['ids'] == ['maze','sudoku','memory','spot','train','pair','odd','pattern','tictactoe','othello','omok','chess','rushhour','nonogram','onestroke','wordsearch']
    rows = {}
    for i, r in enumerate(info['rects']):
        rows.setdefault(r[1], []).append((i, r[0]))
    ys = sorted(rows.keys())
    grid_ok = len(ys) == 4 and all(len(rows[y]) == 4 for y in ys) and len(set(r[0] for r in info['rects'])) == 4
    # 3번째 줄 = 틱택토·오델로·오목·체스 (인덱스 8~11), 4번째 줄 = 러시아워·네모네모로직·한 붓 그리기·영어 워드 서치
    row3 = [i for i, _ in sorted(rows[ys[2]], key=lambda t: t[1])]
    row4 = [i for i, _ in sorted(rows[ys[3]], key=lambda t: t[1])]
    report('홈 16종 4열×4줄 · 순서(3줄 틱택토·오델로·오목·체스 / 4줄 러시아워·네모네모로직·한 붓 그리기·영어 워드 서치)',
           info['n'] == 16 and order_ok and grid_ok and row3 == [8, 9, 10, 11] and row4 == [12, 13, 14, 15], (info['ids'], row3, row4, ys))
    report('홈 1180×690 스크롤 0 · 오늘 놀이 시간 유지 · 신규 4종 NEW 배지',
           info['sw'] <= 1180 and info['sh'] <= 690 and info['gamesH'] <= info['gamesC'] + 1 and info['today'] is not None and sorted(info['newTags']) == ['nonogram','onestroke','othello','wordsearch'],
           (info['sw'], info['sh'], info['today'], info['newTags']))
    ok, c = await overflow_ok(page)
    report('홈 요소 넘침 0', ok, c['out'])

# ================================================================ 3. 네모네모로직
async def test_nonogram(page):
    await clear_storage(page)
    await go(page, 'nonogram', 900)
    lv = await page.evaluate("() => { const l = BP._nonoUtil.level('easy', 0); return {n: l.n, name: l.name, target: l.target, filled: l.filled}; }")
    shapes = await page.evaluate("""() => ({cells: document.querySelectorAll('.nc').length, colHints: document.querySelectorAll('.nono-colhints .nh').length, rowHints: document.querySelectorAll('.nono-rowhints .nh').length, badge: document.querySelector('[data-role=sizeBadge]').textContent})""")
    report('네모네모로직 쉬움 5×5 판·행/열 힌트 5개씩', shapes['cells'] == 25 and shapes['colHints'] == 5 and shapes['rowHints'] == 5 and shapes['badge'] == '5×5', shapes)

    # X 표시 토글 + 되돌리기
    await page.click('[data-nmode="x"]')
    await page.click('.nc[data-r="0"][data-c="2"]')
    cls1 = await page.get_attribute('.nc[data-r="0"][data-c="2"]', 'class')
    xsvg = await page.evaluate("() => !!document.querySelector('.nc[data-r=\"0\"][data-c=\"2\"] svg')")
    await page.click('[data-role="undo"]')
    cls2 = await page.get_attribute('.nc[data-r="0"][data-c="2"]', 'class')
    await page.click('[data-nmode="fill"]')
    report('네모네모로직 ✖ X 표시 · 되돌리기', 'x' in cls1 and xsvg and 'x' not in cls2, (cls1, xsvg, cls2))

    # 첫 줄(하트) 정답 칸만 칠해 완성 → 힌트 초록
    n = lv['n']
    row0 = [c for c in range(n) if lv['target'][c]]
    for c in row0:
        await page.click('.nc[data-r="0"][data-c="%d"]' % c)
    rowDone = await page.get_attribute('.nono-rowhints .nh[data-rh="0"]', 'class')
    colActive = await page.get_attribute('.nono-colhints .nh[data-ch="%d"]' % row0[-1], 'class')
    report('네모네모로직 완성된 줄 힌트 초록(done) · 현재 줄 힌트 노랑(active)', 'done' in rowDone and 'active' in (colActive or ''), (rowDone, colActive))

    # 되돌리기로 마지막 칸 해제(줄 완성 풀림) 후 다시 채워 전체 완성
    await page.click('[data-role="undo"]')
    rowUndone = await page.get_attribute('.nono-rowhints .nh[data-rh="0"]', 'class')
    await page.click('.nc[data-r="0"][data-c="%d"]' % row0[-1])
    rowDone2 = await page.get_attribute('.nono-rowhints .nh[data-rh="0"]', 'class')
    report('네모네모로직 되돌리기 → 줄 힌트 초록 해제 후 다시 완성', 'done' not in rowUndone and 'done' in rowDone2, (rowUndone, rowDone2))
    # 나머지 정답 칸 (이미 채운 줄 0은 건드리지 않음)
    for i, v in enumerate(lv['target']):
        if v and i >= n:
            r, c = divmod(i, n)
            await page.click('.nc[data-r="%d"][data-c="%d"]' % (r, c))
    ov = await wait_overlay(page, 2600)
    reveal = await page.evaluate("() => ({name: (document.querySelector('.nr-name')||{}).textContent || '', art: document.querySelectorAll('.nr-art span.on').length, progress: JSON.parse(localStorage.getItem('bp_v1')).progress.nonogram.easy})")
    report('네모네모로직 완성 → 숨은 그림 이름 「하트」 공개 · 진행률 저장', ov is not None and '하트' in ov and '「하트」' in reveal['name'] and reveal['art'] == lv['filled'] and reveal['progress'] == [0], (ov.replace('\n', ' | ') if ov else None, reveal))
    await page.screenshot(path=os.path.join(SHOTS, 'nonogram-complete.png'))

    # 다음 판 → 다른 문제
    await page.click('.bp-overlay .btn.warm')
    await page.wait_for_timeout(400)
    lv1 = await page.evaluate("() => { const l = BP._nonoUtil.level('easy', 1); return l.name; }")
    label = await page.inner_text('[data-role="progLabel"]')
    report('네모네모로직 다음 판 → 2번째 문제', '2번째 문제' in label, label)

    # 보통 7×7 / 어려움 10×10 전환 + 어려움 10×10 한 판 풀기
    await page.click('[data-diff="normal"]'); await page.wait_for_timeout(450)
    s7 = await page.evaluate("() => ({cells: document.querySelectorAll('.nc').length, badge: document.querySelector('[data-role=sizeBadge]').textContent})")
    await page.click('[data-diff="hard"]'); await page.wait_for_timeout(450)
    s10 = await page.evaluate("() => ({cells: document.querySelectorAll('.nc').length, badge: document.querySelector('[data-role=sizeBadge]').textContent})")
    report('네모네모로직 보통 7×7 · 어려움 10×10 전환', s7['cells'] == 49 and s7['badge'] == '7×7' and s10['cells'] == 100 and s10['badge'] == '10×10', (s7, s10))
    h10 = await page.evaluate("() => { const l = BP._nonoUtil.level('hard', BP.state().progress.nonogram ? 71 : 71); return {name: l.name, target: l.target, n: l.n}; }")
    # 현재 난이도/번호는 헤더 라벨에서 읽는다
    cur = await page.evaluate("() => { const m = document.querySelector('[data-role=progLabel]').textContent.match(/(\\d+)번째/); return m ? +m[1] - 1 : 71; }")
    h10 = await page.evaluate("(i) => { const l = BP._nonoUtil.level('hard', i); return {name: l.name, target: l.target, n: l.n}; }", cur)
    for i, v in enumerate(h10['target']):
        if v:
            r, c = divmod(i, 10)
            await page.click('.nc[data-r="%d"][data-c="%d"]' % (r, c))
    ov = await wait_overlay(page, 2600)
    report('네모네모로직 어려움 10×10 실제 클릭 완성', ov is not None and '「' + h10['name'] + '」' in ov, (cur, h10['name'], ov.replace('\n', ' | ') if ov else None))
    await page.screenshot(path=os.path.join(SHOTS, 'nonogram-hard-complete.png'))
    await page.keyboard.press('Escape')

# ================================================================ 4. 오델로
async def test_othello(page):
    await clear_storage(page)
    await go(page, 'othello', 900)
    init = await page.evaluate("""() => ({discs: document.querySelectorAll('.oc.has').length, b: document.querySelector('[data-role=cntB]').textContent, w: document.querySelector('[data-role=cntW]').textContent, hints: document.querySelectorAll('.oc.hint-cell').length, dots: document.querySelectorAll('.oc .hint').length, turn: document.querySelector('[data-role=turnTxt]').textContent, mode: document.querySelector('[data-mode].on').textContent, side: document.querySelector('[data-side].on').textContent.trim()})""")
    report('오델로 초기: 8×8 판 · 흑 2·백 2 · 흑 선공 · 합법 4곳 은은한 점', init['discs'] == 4 and init['b'] == '2' and init['w'] == '2' and init['hints'] == 4 and init['dots'] == 4 and '흑 차례' in init['turn'] and init['side'] == '흑', init)

    # 흑 두기 → 뒤집힘 + AI(백) 응수
    await page.click('.oc.hint-cell'); await page.wait_for_timeout(1200)
    mid = await page.evaluate("""() => ({discs: document.querySelectorAll('.oc.has').length, b: +document.querySelector('[data-role=cntB]').textContent, w: +document.querySelector('[data-role=cntW]').textContent, turn: document.querySelector('[data-role=turnTxt]').textContent, hints: document.querySelectorAll('.oc.hint-cell').length, barB: document.querySelector('[data-role=barB]').style.width, last: document.querySelectorAll('.oc.last').length})""")
    report('오델로 착수 → 돌 뒤집기·개수/비율 막대 갱신 · AI 응수 후 다시 내 차례', mid['discs'] == 6 and mid['b'] + mid['w'] == 6 and mid['b'] == 3 and mid['w'] == 3 and '흑 차례 · 내 차례' in mid['turn'] and mid['hints'] >= 1 and abs(float(mid['barB'].rstrip('%')) - 50) < 0.1 and mid['last'] == 1, mid)
    await page.screenshot(path=os.path.join(SHOTS, 'othello-midgame.png'))

    # 되돌리기
    await page.click('[data-role="undo"]'); await page.wait_for_timeout(700)
    und = await page.evaluate("() => ({discs: document.querySelectorAll('.oc.has').length, b: +document.querySelector('[data-role=cntB]').textContent, w: +document.querySelector('[data-role=cntW]').textContent, turn: document.querySelector('[data-role=turnTxt]').textContent})")
    report('오델로 되돌리기 → AI 수 + 내 수 모두 취소해 내 차례로 복귀', und['discs'] == 4 and und['b'] == 2 and und['w'] == 2 and '흑 차례 · 내 차례' in und['turn'], und)

    # 처음부터
    await page.click('.oc.hint-cell'); await page.wait_for_timeout(900)
    await page.click('[data-role="restart"]'); await page.wait_for_timeout(500)
    re0 = await page.evaluate("() => ({discs: document.querySelectorAll('.oc.has').length, turn: document.querySelector('[data-role=turnTxt]').textContent})")
    report('오델로 처음부터 → 초기 배치 복귀', re0['discs'] == 4 and '흑 차례' in re0['turn'], re0)

    # 내 말 백 선택 → AI(흑)가 먼저 둠
    await page.click('[data-side="W"]'); await page.wait_for_timeout(1300)
    asw = await page.evaluate("() => ({b: +document.querySelector('[data-role=cntB]').textContent, w: +document.querySelector('[data-role=cntW]').textContent, turn: document.querySelector('[data-role=turnTxt]').textContent, hints: document.querySelectorAll('.oc.hint-cell').length, side: document.querySelector('[data-side].on').textContent.trim()})")
    report('오델로 내 말 백 선택 → 흑(AI)이 먼저 두고 내(백) 차례', asw['b'] == 4 and asw['w'] == 1 and '백 차례 · 내 차례' in asw['turn'] and asw['hints'] == 3 and asw['side'] == '백', asw)

    # AI 어려움 속도(응수 시간)
    await go(page, 'othello', 700)
    await page.click('[data-mode="hard"]'); await page.wait_for_timeout(350)
    await page.click('.oc.hint-cell')
    await page.wait_for_function("() => document.querySelector('[data-role=turnTxt]').textContent.indexOf('내 차례') >= 0 && document.querySelectorAll('.oc.has').length >= 5", timeout=6000)
    hd = await page.evaluate("() => ({discs: document.querySelectorAll('.oc.has').length, b: +document.querySelector('[data-role=cntB]').textContent, w: +document.querySelector('[data-role=cntW]').textContent})")
    report('오델로 AI 어려움 응수 완료(6초 이내)', hd['discs'] >= 6, hd)

    # 2인용 전체 대국 (패스 처리 포함) → 게임 종료·전적 저장
    await page.click('[data-mode="2p"]'); await page.wait_for_timeout(450)
    steps = 0; pass_hint = False
    while steps < 90:
        if await page.locator('.bp-overlay .bp-modal').count() > 0: break
        h = await page.locator('.oc.hint-cell').count()
        if h == 0:
            await page.wait_for_timeout(60); continue
        await page.locator('.oc.hint-cell').first.click(); steps += 1
        await page.wait_for_timeout(35)
    ov = await wait_overlay(page, 3000)
    rec = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1') || '{}').records")
    tot = await page.evaluate("() => [...document.querySelectorAll('.oc')].filter(e=>e.classList.contains('has')).length")
    rec2p = (rec or {}).get('othello', {}).get('2p', {})
    report('오델로 2인용 전체 대국(패스 자동 처리) → 게임 종료 오버레이 + 승/패/무 전적 저장', ov is not None and ('승리' in ov or '무승부' in ov) and (rec2p.get('w', 0) + rec2p.get('l', 0) + rec2p.get('d', 0)) == 1 and tot >= 50,
           (steps, tot, ov.replace('\n', ' | ') if ov else None, rec2p))
    await page.screenshot(path=os.path.join(SHOTS, 'othello-finish.png'))
    # 홈 카드에 전적 반영 확인
    await go(page, None, 700)
    hr = await page.inner_text('[data-hr="othello:2p"] b') if False else await page.evaluate("() => { const e=document.querySelector('[data-hr=\"othello:easy\"]'); return e ? e.textContent : ''; }")
    await go(page, 'othello', 700)
    await page.click('[data-mode="easy"]'); await page.wait_for_timeout(400)
    recui = await page.evaluate("() => ({w: document.querySelector('[data-bp-rec-w]').textContent, l: document.querySelector('[data-bp-rec-l]').textContent, d: document.querySelector('[data-bp-rec-d]').textContent, label: document.querySelector('[data-bp-rec-label]').textContent})")
    report('오델로 전적 카드 표시', recui['label'] == 'AI 쉬움 전적', recui)

# ================================================================ 5. 한 붓 그리기
async def test_onestroke(page):
    await clear_storage(page)
    await go(page, 'onestroke', 900)
    lv = await page.evaluate("() => { const l = BP._onestrokeUtil.gen('easy', 0); return {start: l.start, end: l.end, edges: l.edges.length, seq: l.seq, odd: l.odd, euler: BP._onestrokeUtil.isEulerian(l)}; }")
    st = await page.evaluate("""() => ({verts: document.querySelectorAll('.os-v').length, texts: [...document.querySelectorAll('.os-svg text')].map(t => t.textContent), svg: !!document.querySelector('.os-svg'), passN: document.querySelector('[data-role=passN]').textContent, tot: document.querySelector('[data-role=totN]').textContent})""")
    report('한 붓 그리기 기본 화면: 출발·도착 표시 숨김(글자 0) · 꼭짓점·남은 선 표시', st['svg'] and len(st['texts']) == 0 and st['verts'] >= 5 and ' / ' + str(lv['edges']) + '개 선' == st['tot'] and lv['euler'] and len(lv['odd']) == 2, (st, lv['edges'], lv['odd']))

    # 💡 힌트 → 출발점 1곳만 표시
    await page.click('[data-role="hint"]'); await page.wait_for_timeout(250)
    h = await page.evaluate("""() => ({texts: [...document.querySelectorAll('.os-svg text')].map(t => t.textContent), green: [...document.querySelectorAll('.os-svg circle')].filter(c => c.getAttribute('stroke') === '#2fb36b').length})""")
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-hint.png'))
    await page.click('[data-role="hint"]'); await page.wait_for_timeout(200)
    h2 = await page.evaluate("() => [...document.querySelectorAll('.os-svg text')].map(t => t.textContent)")
    report('한 붓 그리기 💡 힌트 → 출발점 1곳(「출발」 배지)만 표시, 다시 누르면 숨김(도착점은 끝까지 숨김)', h['texts'] == ['출발'] and h['green'] == 1 and len(h2) == 0, (h, h2))

    # 아무 점에서나 시작 가능 (홀수가 아닌 점에서 시작해 보기)
    evenV = await page.evaluate("(l) => { for (let v=0; v<16; v++) if (l.odd.indexOf(v) < 0 && l.seq.indexOf(v) >= 0) return v; return -1; }", lv)
    await page.click('.os-v[data-v="%d"]' % evenV); await page.wait_for_timeout(200)
    started = await page.evaluate("() => ({texts: [...document.querySelectorAll('.os-svg text')].map(t=>t.textContent), ring: document.querySelectorAll('.os-svg circle[stroke-dasharray]').length})")
    await page.click('[data-role="restart"]'); await page.wait_for_timeout(400)
    report('한 붓 그리기: 홀수 꼭짓점이 아닌 점에서도 시작 가능(현재 위치 표식)', evenV >= 0 and started['ring'] == 1, (evenV, started))

    # 드래그로 4개 선 이은 뒤 → 되돌리기
    lv = await page.evaluate("() => { const l = BP._onestrokeUtil.gen('easy', 0); return {seq: l.seq, edges: l.edges.length}; }")
    async def vcenter(v):
        b = await page.locator('.os-v[data-v="%d"]' % v).bounding_box()
        return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    x, y = await vcenter(lv['seq'][0])
    await page.mouse.move(x, y); await page.mouse.down()
    for v in lv['seq'][1:6]:
        x, y = await vcenter(v); await page.mouse.move(x, y, steps=4); await page.wait_for_timeout(30)
    await page.mouse.up(); await page.wait_for_timeout(200)
    after_drag = await page.evaluate("() => ({passN: document.querySelector('[data-role=passN]').textContent, used: [...document.querySelectorAll('.os-svg line')].filter(l=>l.getAttribute('stroke')==='#ff8a4c').length, note: document.querySelector('[data-role=passNote]').textContent})")
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-drag.png'))
    await page.click('[data-role="undo"]'); await page.wait_for_timeout(200)
    after_undo = await page.evaluate("() => document.querySelector('[data-role=passN]').textContent")
    await page.click('[data-role="undo"]'); await page.wait_for_timeout(200)
    after_undo2 = await page.evaluate("() => document.querySelector('[data-role=passN]').textContent")
    report('한 붓 그리기 드래그로 선 잇기(주황 5개) · 되돌리기로 한 개씩 취소', after_drag['passN'] == '5' and after_drag['used'] == 5 and after_undo == '4' and after_undo2 == '3', (after_drag, after_undo, after_undo2))

    # 클릭으로 완주 (지금 3개 지나간 상태에서 이어서)
    for v in lv['seq'][4:]:
        b = await page.locator('.os-v[data-v="%d"]' % v).bounding_box()
        await page.click('.os-v[data-v="%d"]' % v); await page.wait_for_timeout(45)
    ov = await wait_overlay(page, 2600)
    prog = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1') || '{}').progress.onestroke.easy")
    report('한 붓 그리기 모든 선 지나면 클리어 오버레이 + 진행률 저장', ov is not None and '한 붓으로' in ov and prog == [0], (ov.replace('\n', ' | ') if ov else None, prog))
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-complete.png'))
    await page.keyboard.press('Escape')

    # 난이도 전환 (보통 4×3 / 어려움 4×4)
    await go(page, 'onestroke', 700)
    await page.click('[data-diff="normal"]'); await page.wait_for_timeout(450)
    dn = await page.evaluate("() => ({verts: document.querySelectorAll('.os-v').length, tot: document.querySelector('[data-role=totN]').textContent})")
    await page.click('[data-diff="hard"]'); await page.wait_for_timeout(450)
    dh = await page.evaluate("() => ({verts: document.querySelectorAll('.os-v').length, tot: document.querySelector('[data-role=totN]').textContent})")
    lvn = await page.evaluate("() => { const l = BP._onestrokeUtil.gen('normal', 37); return l.edges.length; }")
    lvh = await page.evaluate("() => { const l = BP._onestrokeUtil.gen('hard', 71); return l.edges.length; }")
    report('한 붓 그리기 보통·어려움 판 전환(더 많은 꼭짓점·선)', dn['verts'] >= 8 and dh['verts'] >= 10 and lvn >= 14 and lvh >= 19, (dn, dh, lvn, lvh))
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-hard.png'))

# ================================================================ 6. 영어 워드 서치
GRID_HELPERS = r"""() => {
  const grid = [...document.querySelectorAll('.ws-cell')].map(c => c.textContent).join('');
  const words = [...document.querySelectorAll('.ws-word')].map(r => ({ en: r.querySelector('b').textContent, ko: r.querySelector('small').textContent }));
  const dirs = [[0,1],[1,0],[1,1],[-1,1],[0,-1],[-1,0],[-1,-1],[1,-1]];
  const find = (w) => {
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) for (const [dr, dc] of dirs) {
      let s = '', cells = [];
      for (let k = 0; k < w.length; k++) { const rr = r + dr*k, cc = c + dc*k; if (rr<0||rr>9||cc<0||cc>9) break; s += grid[rr*10+cc]; cells.push(rr*10+cc); }
      if (s === w) return { cells, dr, dc };
    }
    return null;
  };
  return { grid, words, placements: words.map(w => find(w.en)) };
}"""

async def drag_cells(page, cells):
    async def center(i):
        b = await page.locator('.ws-cell').nth(i).bounding_box()
        return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    x, y = await center(cells[0])
    await page.mouse.move(x, y); await page.mouse.down()
    for i in cells[1:]:
        x, y = await center(i); await page.mouse.move(x, y, steps=3); await page.wait_for_timeout(25)
    await page.mouse.up(); await page.wait_for_timeout(220)

async def test_wordsearch(page):
    await clear_storage(page)
    await go(page, 'wordsearch', 900)
    g = await page.evaluate(GRID_HELPERS)
    cats = await page.evaluate("() => [...document.querySelectorAll('.ws-cat')].map(b => b.textContent)")
    report('영어 워드 서치: 주제 탭 5개(동물·과일·탈것·색깔·학교) · 10×10 판 · 찾을 단어 6개(영어+한글 뜻)',
           len(cats) == 5 and all(k in ''.join(cats) for k in ['동물', '과일', '탈것', '색깔', '학교']) and len(g['grid']) == 100 and len(g['words']) == 6 and all(w['ko'] for w in g['words']) and all(p is not None for p in g['placements']),
           (cats, len(g['words']), [p is not None for p in g['placements']]))
    # 쉬움: 대각선 단어 없음
    report('영어 워드 서치 쉬움 → 단어가 가로·세로에만 배치', all(p['dr'] == 0 or p['dc'] == 0 for p in g['placements']), [(p['dr'], p['dc']) for p in g['placements']])

    # 첫 단어 드래그 → 형광펜 + 목록 체크
    p0 = g['placements'][0]
    await drag_cells(page, p0['cells'])
    f1 = await page.evaluate("""() => ({count: document.querySelector('[data-role=foundCount]').textContent, c2: document.querySelector('[data-role=count2]').textContent, hls: document.querySelectorAll('.ws-hl').length, hlBg: (document.querySelector('.ws-hl')||{style:{}}).style.background || '', rows: [...document.querySelectorAll('.ws-word.found')].map(r => ({en: r.querySelector('b').textContent, chk: r.querySelector('.chk').textContent, c: r.getAttribute('data-c')}))})""")
    report('영어 워드 서치 드래그로 단어 찾기 → 형광펜 표시 · 오른쪽 목록 체크·개수 갱신', f1['count'] == '1' and f1['c2'] == '1 / 6' and f1['hls'] == 1 and len(f1['rows']) == 1 and f1['rows'][0]['chk'] == '✓' and f1['rows'][0]['en'] == g['words'][0]['en'], (g['words'][0]['en'], f1))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-found.png'))

    # 나머지 5개 드래그 → 완성
    for w, p in zip(g['words'][1:], g['placements'][1:]):
        await drag_cells(page, p['cells'])
    ov = await wait_overlay(page, 2600)
    st = await page.evaluate("() => ({cnt: document.querySelector('[data-role=foundCount]').textContent, hls: document.querySelectorAll('.ws-hl').length, prog: JSON.parse(localStorage.getItem('bp_v1') || '{}').progress.wordsearch.easy})")
    report('영어 워드 서치 6단어 모두 찾으면 완성 오버레이 + 진행률 저장', ov is not None and '모든 단어를 찾았어요' in ov and st['cnt'] == '6' and st['hls'] == 6 and st['prog'] == [0], (ov.replace('\n', ' | ') if ov else None, st))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-complete.png'))
    await page.keyboard.press('Escape')

    # 새 퍼즐
    await go(page, 'wordsearch', 800)
    gA = await page.evaluate("() => [...document.querySelectorAll('.ws-cell')].map(c => c.textContent).join('')")
    idxA = await page.evaluate(r"() => (document.querySelector('[data-role=allNote]').textContent.match(/(\d+)번째/) || [0,0])[1]")
    await page.click('[data-role="newPuzzle"]'); await page.wait_for_timeout(450)
    gB = await page.evaluate("() => [...document.querySelectorAll('.ws-cell')].map(c => c.textContent).join('')")
    idxB = await page.evaluate(r"() => (document.querySelector('[data-role=allNote]').textContent.match(/(\d+)번째/) || [0,0])[1]")
    report('영어 워드 서치 🔄 새 퍼즐 → 판·번호 바뀜', gA != gB and idxA != idxB, (idxA, idxB))

    # 주제 탭 전환 (지금 주제가 아닌 다른 탭을 골라 바뀌는지 확인)
    cur_cat = await page.get_attribute('.ws-cat.on', 'data-cat')
    nxt_cat = str((int(cur_cat) + 1) % 5)
    cat_labels = {'0': '동물', '1': '과일', '2': '탈것', '3': '색깔', '4': '학교'}
    await page.click('[data-cat="%s"]' % nxt_cat); await page.wait_for_timeout(400)
    g2 = await page.evaluate(GRID_HELPERS)
    catOn = await page.inner_text('.ws-cat.on')
    title = await page.inner_text('[data-role="hintTitle"]')
    want_cat = cat_labels[nxt_cat]
    report('영어 워드 서치 주제 탭 전환 → 그 주제 단어로 새 판', want_cat in catOn and want_cat in title and g2['grid'] != gB and len(g2['words']) == 6, (cur_cat, nxt_cat, catOn, title, g2['words'][:3]))

    # 어려움(대각선 포함) → 대각선 단어를 드래그해 찾기 + 거꾸로 찾기
    await page.click('[data-diff="hard"]'); await page.wait_for_timeout(600)
    g3 = await page.evaluate(GRID_HELPERS)
    diag = [i for i, p in enumerate(g3['placements']) if p and p['dr'] != 0 and p['dc'] != 0]
    rev = [i for i, p in enumerate(g3['placements']) if p and (p['dr'] < 0 or p['dc'] < 0)]
    note = await page.inner_text('[data-role="dirNote"]')
    if diag:
        p = g3['placements'][diag[0]]
        await drag_cells(page, list(reversed(p['cells'])))  # 반대 방향으로 그어도 찾아지게
    f_h = await page.evaluate("() => ({count: document.querySelector('[data-role=foundCount]').textContent, hls: document.querySelectorAll('.ws-hl').length, sel: (() => { const h=document.querySelector('.ws-hl'); return h ? h.style.transform : ''; })()})")
    report('영어 워드 서치 어려움 → 대각선 단어 존재 · 대각선(반대 방향 드래그) 형광펜 찾기', len(diag) >= 1 and '대각선' in note and f_h['count'] == '1' and f_h['hls'] == 1 and 'rotate' in f_h['sel'], (len(diag), len(rev), note, f_h))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-hard-diagonal.png'))

# ================================================================ 7. 짝 잇기 — 선 유지 + 2/3 두께
async def test_pair(page):
    await clear_storage(page)
    await go(page, 'pair', 900)
    cells = await page.evaluate("() => [...document.querySelectorAll('.pc-cell')].map(c => { const r = c.getBoundingClientRect(); const t = c.querySelector('.pc-token'); return [r.x + r.width/2, r.y + r.height/2, t ? +t.dataset.pid : -1, r.width]; })")
    n = 4
    endid = [c[2] for c in cells]
    p0 = [i for i in range(16) if endid[i] == 0]
    from collections import deque
    prev = {p0[0]: None}; q = deque([p0[0]])
    while q:
        u = q.popleft()
        if u == p0[1]: break
        r, c = divmod(u, n)
        for v in (u - n, u + n, u - 1 if c > 0 else -1, u + 1 if c < n - 1 else -1):
            if 0 <= v < 16 and v not in prev and (endid[v] < 0 or v == p0[1]):
                prev[v] = u; q.append(v)
    path = []; cur = p0[1]
    while cur is not None: path.append(cur); cur = prev[cur]
    path.reverse()
    await page.mouse.move(cells[path[0]][0], cells[path[0]][1]); await page.mouse.down()
    for i in path[1:]:
        await page.mouse.move(cells[i][0], cells[i][1], steps=4); await page.wait_for_timeout(40)
    during = await page.evaluate("() => document.querySelectorAll('.pair-lines path').length")
    await page.mouse.up()
    await page.wait_for_timeout(150)
    await page.screenshot(path=os.path.join(SHOTS, 'pair-released-0.2s.png'))
    await page.wait_for_timeout(1300)
    await page.screenshot(path=os.path.join(SHOTS, 'pair-released-1.5s.png'))
    after = await page.evaluate("""() => [...document.querySelectorAll('.pair-lines path')].map(p => ({ sw: +p.getAttribute('stroke-width'), op: getComputedStyle(p).opacity, len: Math.round(p.getTotalLength()) }))""")
    cellBox = cells[0][3]
    # 선 두께(본선 93.75/250 = 0.375칸) 가 기존(0.56칸)의 약 2/3 수준인지
    ratio = after[1]['sw'] / 250 if len(after) > 1 else 0
    old = 0.56
    report('짝 잇기: 손가락을 뗀 1.5초 뒤에도 선(경로 3겹)이 그대로 유지(opacity 1)',
           during == 3 and len(after) == 3 and all(a['op'] == '1' and a['len'] > 100 for a in after), (during, after))
    report('짝 잇기: 선 두께 약 2/3(칸 0.56 → 0.375, 비율 0.667)로 슬림 조정', abs(ratio - 0.375) < 0.005 and abs((ratio / old) - 0.67) < 0.02, (ratio, ratio / old))

    # 한 판 전체 완주 (검증된 해 사용)
    await go(page, 'pair', 800)
    sol = await page.evaluate("() => window.PAIR_LEVELS.easy[0].s.map(s => s.split(',').map(Number))")
    cells = await page.evaluate("() => [...document.querySelectorAll('.pc-cell')].map(c => { const r = c.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })")
    for pth in sol:
        await page.mouse.move(cells[pth[0]][0], cells[pth[0]][1]); await page.mouse.down()
        for i in pth[1:]:
            await page.mouse.move(cells[i][0], cells[i][1], steps=4); await page.wait_for_timeout(35)
        await page.mouse.up(); await page.wait_for_timeout(200)
    ov = await wait_overlay(page, 2600)
    prog = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1') || '{}').progress.pair.easy")
    paths = await page.evaluate("() => document.querySelectorAll('.pair-lines path').length")
    report('짝 잇기 쉬움 1판 전체 완주 → 클리어 오버레이 · 진행률 저장 · 경로 유지', ov is not None and '정답' in ov and prog == [0] and paths == sol.__len__() * 3, (ov.replace('\n', ' | ') if ov else None, prog, paths))
    await page.screenshot(path=os.path.join(SHOTS, 'pair-complete.png'))
    await page.keyboard.press('Escape')

# ================================================================ 8. Service Worker · 오프라인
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
    cache = await page.evaluate("""async () => { const ks = await caches.keys(); const c = await caches.open('bp-cache-v5'); const reqs = await c.keys(); return { ks, n: reqs.length, urls: reqs.map(r => r.url), hasNew: ['game-nonogram','game-othello','game-onestroke','game-wordsearch'].every(f => reqs.some(r => r.url.indexOf(f + '.js') >= 0)), hasCore: reqs.some(r => /core\\.js$/.test(r.url)) }; }""")
    report('Service Worker bp-cache-v5 설치 · 35개 파일 캐시(신규 4개 JS 포함, v4 없음)', ready and 'bp-cache-v5' in cache['ks'] and 'bp-cache-v4' not in cache['ks'] and cache['n'] >= 35 and cache['hasNew'] and cache['hasCore'], (ready, cache['ks'], cache['n'], cache['hasNew']))
    txt = await page.evaluate("""async () => { const sw = await (await fetch('sw.js')).text(); const core = await (await fetch('js/core.js')).text(); return { swV5: sw.includes('bp-cache-v5'), swOld: sw.includes('bp-cache-v4'), coreV5: core.includes('bp-cache-v5'), coreOld: core.includes('bp-cache-v4'), four: ['game-nonogram','game-othello','game-onestroke','game-wordsearch'].every(f => sw.includes(f + '.js')) }; }""")
    report('sw.js · js/core.js 캐시 이름 bp-cache-v5 동기화 · 신규 4파일 pre-cache', txt['swV5'] and not txt['swOld'] and txt['coreV5'] and not txt['coreOld'] and txt['four'], txt)

    await ctx.set_offline(True)
    try:
        # 오프라인 재로딩 → 홈 16종
        _seq[0] += 1
        await page.goto(BASE + '?off=1', wait_until='load'); await page.wait_for_timeout(800)
        cards = await page.locator('.gcard').count()
        report('오프라인 재로딩: 홈 16종 카드 표시(비행기 모드)', cards == 16, cards)
        # 네모네모로직 오프라인
        await page.goto(BASE + '?off=2#/nonogram', wait_until='load'); await page.wait_for_timeout(800)
        await page.click('.nc[data-r="1"][data-c="0"]'); await page.wait_for_timeout(150)
        off_n = await page.evaluate("() => ({cells: document.querySelectorAll('.nc').length, filled: document.querySelectorAll('.nc.filled').length, name: BP._nonoUtil.level('easy', 0).name})")
        report('오프라인: 네모네모로직 열림·칠하기 동작', off_n['cells'] == 25 and off_n['filled'] == 1 and off_n['name'] == '하트', off_n)
        # 오델로 오프라인 — 한 수 두기
        await page.goto(BASE + '?off=3#/othello', wait_until='load'); await page.wait_for_timeout(800)
        await page.click('.oc.hint-cell'); await page.wait_for_timeout(1100)
        off_o = await page.evaluate("() => ({discs: document.querySelectorAll('.oc.has').length, turn: document.querySelector('[data-role=turnTxt]').textContent})")
        report('오프라인: 오델로 열림·착수·AI 응수 동작', off_o['discs'] == 6 and '내 차례' in off_o['turn'], off_o)
        await page.screenshot(path=os.path.join(SHOTS, 'offline-othello.png'))
        # 한 붓 그리기 오프라인
        await page.goto(BASE + '?off=4#/onestroke', wait_until='load'); await page.wait_for_timeout(800)
        off_s = await page.evaluate("() => ({verts: document.querySelectorAll('.os-v').length, texts: document.querySelectorAll('.os-svg text').length})")
        await page.click('.os-v[data-v="' + str(await page.evaluate('() => BP._onestrokeUtil.gen(\"easy\", 0).start')) + '"]'); await page.wait_for_timeout(150)
        off_s2 = await page.evaluate("() => document.querySelectorAll('.os-svg circle[stroke-dasharray]').length")
        report('오프라인: 한 붓 그리기 열림·점 선택 동작', off_s['verts'] >= 5 and off_s['texts'] == 0 and off_s2 == 1, (off_s, off_s2))
        # 영어 워드 서치 오프라인 — 한 단어 찾기
        await page.goto(BASE + '?off=5#/wordsearch', wait_until='load'); await page.wait_for_timeout(800)
        g = await page.evaluate(GRID_HELPERS)
        p = g['placements'][0]
        await drag_cells(page, p['cells'])
        off_w = await page.evaluate("() => ({cnt: document.querySelector('[data-role=foundCount]').textContent, hls: document.querySelectorAll('.ws-hl').length})")
        report('오프라인: 영어 워드 서치 열림·단어 찾기 동작', off_w['cnt'] == '1' and off_w['hls'] == 1, (g['words'][0]['en'], off_w))
        await page.screenshot(path=os.path.join(SHOTS, 'offline-wordsearch.png'))
        # 짝 잇기 오프라인
        await page.goto(BASE + '?off=6#/pair', wait_until='load'); await page.wait_for_timeout(800)
        off_p = await page.evaluate("() => ({cells: document.querySelectorAll('.pc-cell').length, imgs: [...document.querySelectorAll('.pc-token img')].filter(i => i.complete && i.naturalWidth > 0).length, total: document.querySelectorAll('.pc-token img').length})")
        report('오프라인: 짝 잇기 포켓몬 이미지까지 표시', off_p['cells'] == 16 and off_p['imgs'] > 0 and off_p['imgs'] == off_p['total'], off_p)
    finally:
        await ctx.set_offline(False)
    report('오프라인 검증 콘솔 오류 0', len(e2) == 0, e2[:3])
    await ctx.close()

# ================================================================ 9. 3개 뷰포트 넘침 0·콘솔 오류 0
async def test_viewports(browser):
    all_errs = []
    for (w, h) in [(1180, 690), (1024, 660), (1280, 800)]:
        ctx = await browser.new_context(viewport={'width': w, 'height': h})
        page = await ctx.new_page()
        ce = []
        page.on('console', lambda m: ce.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: ce.append('PAGEERR ' + str(e)))
        bad = []
        await go(page, None, 800)
        ok, c = await overflow_ok(page)
        if not ok: bad.append(('home', c['out'], c['sw'], c['sh']))
        if w in (1180, 1024):
            await page.screenshot(path=os.path.join(SHOTS, f'home-{w}x{h}.png'))
        for game, diffs in [('nonogram', ['easy', 'normal', 'hard']), ('othello', None), ('onestroke', ['easy', 'normal', 'hard']), ('wordsearch', ['easy', 'hard']), ('pair', None)]:
            await go(page, game, 650)
            ds = diffs or [None]
            for d in ds:
                if d:
                    await page.click(f'[data-diff="{d}"]'); await page.wait_for_timeout(420)
                ok, c = await overflow_ok(page)
                if not ok: bad.append((game + '-' + (d or 'default'), c['out'], c['sw'], c['sh']))
                if w in (1180, 1024):
                    await page.screenshot(path=os.path.join(SHOTS, f'{game}-{d or "default"}-{w}x{h}.png'))
        report(f'뷰포트 {w}×{h} 넘침 0·스크롤 0 (홈·신규 4종 전 난이도·짝 잇기)', len(bad) == 0, bad)
        report(f'뷰포트 {w}×{h} 콘솔 오류 0', len(ce) == 0, ce[:3])
        all_errs += ce
        await ctx.close()
    return all_errs

async def main():
    global BASE
    srv = None
    if not BASE:
        socketserver.TCPServer.allow_reuse_address = True
        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *a): pass
        h = functools.partial(Quiet, directory='/workspace/brain-playground')
        srv = socketserver.TCPServer(('127.0.0.1', 8789), h)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        BASE = 'http://127.0.0.1:8789/'
    print('BASE =', BASE)
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={'width': 1180, 'height': 690})
        page = await ctx.new_page()
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await go(page, None, 600)
        await test_data(page)
        await test_home(page)
        await test_nonogram(page)
        await test_othello(page)
        await test_onestroke(page)
        await test_wordsearch(page)
        await test_pair(page)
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
