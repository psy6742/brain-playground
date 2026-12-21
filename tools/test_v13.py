#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.3 — Playwright 전수 검증
사용: python3 tools/test_v13.py [BASE_URL] [SHOT_DIR]
BASE_URL 생략 시 스크립트 안에서 로컬 서버를 띄워 검증한다.
v1.3: 다른 하나 찾기 난이도 상향(세밀한 1군데 차이 일러스트 + 닮은 글자·숫자 쌍, 300판 유일성·정답 1개)
"""
import asyncio, sys, os, threading, functools, http.server, socketserver
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else None
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/workspace/brain-playground/shots/v13'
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

BOARD_JS = r"""() => {
  const tiles = [...document.querySelectorAll('.od-tile')];
  const html = tiles.map(t => t.querySelector('svg').innerHTML);
  const cnt = {}; html.forEach(h => cnt[h] = (cnt[h] || 0) + 1);
  const uniq = Object.keys(cnt).filter(h => cnt[h] === 1).map(h => html.indexOf(h));
  const kind = (document.querySelector('[data-role=kind]') || {}).textContent;
  const note = ((document.querySelector('[data-bp-prog-note]') || {}).textContent || '');
  const m = note.match(/(\d+)번째/);
  const rect = document.querySelector('.odd-grid').getBoundingClientRect();
  const tr = tiles.map(t => { const r = t.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  return { n: tiles.length, kinds: Object.keys(cnt).length, uniq, kind, idx: m ? +m[1] - 1 : null, grid: [rect.x, rect.y, rect.width, rect.height], tiles: tr, html };
}"""

# ---------- 1. 시드 생성 300판: 겹침 0 · 정답 1개 · 세밀한 1군데 · 닮은 글자 ----------
async def test_generation(page):
    await go(page, 'odd', 700)
    res = await page.evaluate(r"""() => {
      const U = BP._oddUtil;
      const out = { sizes: U.SIZES, perDiff: {}, allSigs: [], problems: [], sampleDesc: null };
      const allPairs = new Set(), allDetails = new Set(), allTemplates = new Set();
      for (const diff of ['easy', 'normal', 'hard']) {
        const n = U.SIZES[diff], total = n * n;
        const o = { count: 0, badLen: 0, badOdd: 0, badDup: 0, badKind: 0, kindI: 0, kindP: 0, levels: { 1: 0, 2: 0, 3: 0 }, templates: new Set(), details: new Set(), pairs: new Set(), sigs: new Set(), badSig: 0, badColor: 0, badRerender: 0, badDiff: 0, badOld: 0, badPair: 0 };
        for (let i = 0; i < 100; i++) {
          const d = U.build(diff, i);
          o.count++;
          if (d.n !== n || d.total !== total) o.badLen++;
          if (!(d.oddIdx >= 0 && d.oddIdx < total)) o.badOdd++;
          const tiles = U.tilesOf(d);
          if (tiles.length !== total) o.badLen++;
          const cnt = {};
          tiles.forEach(t => cnt[t] = (cnt[t] || 0) + 1);
          const base = d.baseBody, odd = d.oddBody;
          if (base === odd) o.badDiff++;
          const baseCnt = cnt[base] || 0, oddCnt = cnt[odd] || 0;
          if (!(baseCnt === total - 1 && oddCnt === 1 && tiles[d.oddIdx] === odd)) o.badOdd++;
          for (let k = 0; k < total; k++) if ((k === d.oddIdx) !== (tiles[k] === odd)) o.badOdd++;
          if (d.sig.indexOf('|' + d.oddIdx) < 0) o.badSig++;
          if (o.sigs.has(d.sig)) o.badSig++;
          o.sigs.add(d.sig);
          out.allSigs.push(diff + '|' + d.sig);
          // 이전 v1.2의 쉬운 단서(확대 1.3배·거대 별 마크·다른 색)가 남아 있지 않은지
          if (/scale\(/.test(base + odd) || /M26 -26 l3 7/.test(base + odd)) o.badOld++;
          if (d.kind === 'i') {
            o.kindI++;
            const T = U.ILLUS.find(t => t.name === d.name);
            if (!T) { o.badKind++; continue; }
            o.templates.add(d.name); allTemplates.add(d.name);
            const D = T.details.find(x => x.key === d.detailKey);
            if (!D) { o.badKind++; continue; }
            o.details.add(d.name + ':' + d.detailKey); allDetails.add(d.name + ':' + d.detailKey);
            o.levels[d.level]++;
            // 같은 색·같은 크기: 두 그림 모두 같은 색 문자열을 쓰고, 다시 그려도 동일해야 한다
            if (base.indexOf(d.color) < 0 || odd.indexOf(d.color) < 0) o.badColor++;
            const bv = {}, ov = {}; bv[d.detailKey] = d.baseVal; ov[d.detailKey] = 1 - d.baseVal;
            if (U.illusSvg(U.ILLUS.indexOf(T), d.color, bv) !== base || U.illusSvg(U.ILLUS.indexOf(T), d.color, ov) !== odd) o.badRerender++;
            if (d.level !== D.level) o.badKind++;
          } else {
            o.kindP++;
            const cb = (base.match(/>([^<]+)<\/text>/) || [])[1], co = (odd.match(/>([^<]+)<\/text>/) || [])[1];
            const pr = U.PAIRS.find(p => (p.a === cb && p.b === co) || (p.a === co && p.b === cb));
            if (!pr || cb === co || !pr) { o.badPair++; continue; }
            o.pairs.add(pr.id); allPairs.add(pr.id);
            o.levels[pr.level]++;
            if (base.indexOf(d.color) < 0 || odd.indexOf(d.color) < 0) o.badColor++;
            if (/scale\(/.test(base + odd)) o.badOld++;
          }
        }
        out.perDiff[diff] = { count: o.count, badLen: o.badLen, badOdd: o.badOdd, badDiff: o.badDiff, kindI: o.kindI, kindP: o.kindP, levels: o.levels, templates: o.templates.size, details: o.details.size, pairs: o.pairs.size, sigs: o.sigs.size, badSig: o.badSig, badColor: o.badColor, badRerender: o.badRerender, badKind: o.badKind, badOld: o.badOld, badPair: o.badPair };
      }
      out.allUnique = new Set(out.allSigs).size;
      out.allCount = out.allSigs.length;
      out.coverage = { pairs: [...allPairs].sort(), details: allDetails.size, templates: allTemplates.size };
      return out;
    }""")
    report('판 크기 쉬움 4×4 · 보통 5×5 · 어려움 6×6 유지', res['sizes'] == {'easy': 4, 'normal': 5, 'hard': 6}, res['sizes'])
    report('300판(100×3) 시그니처 전부 겹침 0', res['allUnique'] == 300 and res['allCount'] == 300, (res['allUnique'], res['allCount']))
    for diff in ['easy', 'normal', 'hard']:
        p = res['perDiff'][diff]
        mix = p['kindP'] / p['count']
        report(f'[{diff}] 100판 생성: 판 크기·정답 1칸·나머지 동일', p['badLen'] == 0 and p['badOdd'] == 0 and p['badDiff'] == 0, (p['badLen'], p['badOdd'], p['badDiff']))
        report(f'[{diff}] 100판 시그니처 겹침 0', p['badSig'] == 0 and p['sigs'] == 100, p['sigs'])
        report(f'[{diff}] 색·크기 동일(색 문자열·재생성 일치·구버전 쉬운 단서 없음)', p['badColor'] == 0 and p['badRerender'] == 0 and p['badOld'] == 0, (p['badColor'], p['badRerender'], p['badOld']))
        report(f'[{diff}] 문제 종류 유효(일러스트 detail 1개 / 닮은 글자 쌍)', p['badKind'] == 0 and p['badPair'] == 0, (p['badKind'], p['badPair']))
        report(f'[{diff}] 일러스트 {p["kindI"]}판 + 닮은 글자 {p["kindP"]}판 (닮은 글자 비율 {mix:.0%})', p['kindI'] > 0 and p['kindP'] > 0 and mix >= 0.15, p['levels'])
    e, n, h = res['perDiff']['easy'], res['perDiff']['normal'], res['perDiff']['hard']
    mean = lambda L: (L['1'] * 1 + L['2'] * 2 + L['3'] * 3) / max(1, L['1'] + L['2'] + L['3'])
    report('난이도 단계 평균 easy < normal < hard', mean(e['levels']) < mean(n['levels']) < mean(h['levels']), (round(mean(e['levels']), 2), round(mean(n['levels']), 2), round(mean(h['levels']), 2)))
    report('쉬움: 어려움(L3) detail 없음', e['levels']['3'] == 0, e['levels'])
    report('보통: L2·L3만 사용', n['levels']['1'] == 0 and n['levels']['2'] > 0 and n['levels']['3'] > 0, n['levels'])
    report('어려움: L3가 과반', h['levels']['3'] > h['levels']['2'], h['levels'])
    report('15종 일러스트 모두 등장', res['coverage']['templates'] == 15, res['coverage']['templates'])
    report('일러스트 세부 차이 57종 모두 300판에 등장', res['coverage']['details'] == 57, res['coverage']['details'])
    need_pairs = sorted(['6-9', 'b-d', 'E-F', '0-O', 'ga-geo', 'ja-cha', 'na-neo', 'u-mu'])
    report('요청한 닮은 쌍 8종 모두 등장(6/9·b/d·E/F·0/O·가/거·자/차·나/너·우/무)', all(x in res['coverage']['pairs'] for x in need_pairs), res['coverage']['pairs'])
    report('닮은 글자·숫자 쌍 18종 모두 300판에 등장', len(res['coverage']['pairs']) == 18, len(res['coverage']['pairs']))

# ---------- 2. 모든 변형이 실제로 보이는지(픽셀 차이) 검증 ----------
async def test_pixel_diffs(page):
    res = await page.evaluate(r"""async () => {
      const U = BP._oddUtil;
      const SZ = 96;
      function draw(s) {
        return new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = SZ; const x = c.getContext('2d'); x.drawImage(img, 0, 0, SZ, SZ); res(x.getImageData(0, 0, SZ, SZ).data); };
          img.onerror = rej;
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="' + SZ + '" height="' + SZ + '">' + s + '</svg>');
        });
      }
      async function diff(a, b) {
        const A = await draw(a), B = await draw(b);
        let cnt = 0, minx = 99, maxx = -1, miny = 99, maxy = -1;
        for (let i = 0; i < A.length; i += 4) {
          const dd = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i+1] - B[i+1]), Math.abs(A[i+2] - B[i+2]));
          if (dd > 24) { const p = i / 4, x = p % SZ, y = (p / SZ) | 0; cnt++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
        }
        return { cnt, box: maxx >= 0 ? [minx, miny, maxx - minx + 1, maxy - miny + 1] : null };
      }
      const out = { illus: [], pairs: [], zero: [] };
      for (let ti = 0; ti < U.ILLUS.length; ti++) {
        const T = U.ILLUS[ti];
        for (const c of [T.colors[0], T.colors[T.colors.length - 1]]) {
          for (const D of T.details) {
            const b0 = {}, b1 = {}; b0[D.key] = 0; b1[D.key] = 1;
            const df = await diff(U.illusSvg(ti, c, b0), U.illusSvg(ti, c, b1));
            out.illus.push({ name: T.name, key: D.key, level: D.level, color: c, cnt: df.cnt, box: df.box });
            if (df.cnt < 8) out.zero.push(T.name + ':' + D.key + '@' + c + '=' + df.cnt);
          }
        }
      }
      for (const P of U.PAIRS) {
        const df = await diff(U.pairSvg(P.a, '#1f2a4d'), U.pairSvg(P.b, '#1f2a4d'));
        out.pairs.push({ id: P.id, level: P.level, cnt: df.cnt, box: df.box });
        if (df.cnt < 8) out.zero.push('pair:' + P.id + '=' + df.cnt);
      }
      return out;
    }""")
    illus = res['illus']; pairs = res['pairs']
    min_i = min(x['cnt'] for x in illus); min_p = min(x['cnt'] for x in pairs)
    report('일러스트 57종 detail 변형 전부 픽셀 차이 확인(96px 타일, 최소 8px↑)', len(res['zero']) == 0 and min_i >= 8, f'min={min_i}px / zero={res["zero"][:5]}')
    report('닮은 글자 18쌍 전부 픽셀 차이 확인(최소 8px↑)', min_p >= 8, f'min={min_p}px / zero={res["zero"][:5]}')
    weak = sorted(illus, key=lambda x: x['cnt'])[:5]
    report('가장 작은 차이 5개(참고)', True, [(w['name'], w['key'], w['level'], w['cnt']) for w in weak])

# ---------- 3. UI: 4×4 / 5×5 / 6×6 플레이·정답 1개·진행률 ----------
async def test_ui(page):
    await go(page, 'odd', 800)
    await page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
    await go(page, 'odd', 800)
    sizes = {'easy': 16, 'normal': 25, 'hard': 36}
    for diff in ['easy', 'normal', 'hard']:
        if diff != 'easy':
            await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(500)
        b = await page.evaluate(BOARD_JS)
        report(f'UI [{diff}] 타일 {sizes[diff]}칸 · 서로 다른 그림 2종 · 정답 후보 정확히 1칸', b['n'] == sizes[diff] and b['kinds'] == 2 and len(b['uniq']) == 1, (b['n'], b['kinds'], b['uniq']))
        # DOM 이 시드 문제와 일치하는지
        sd = await page.evaluate("(args) => { const U=BP._oddUtil; const d=U.build(args[0], args[1]); const norm = s => { const g=document.createElementNS('http://www.w3.org/2000/svg','svg'); g.innerHTML=s; return g.innerHTML; }; return { odd: d.oddIdx, name: d.name, kind: d.kind, base: norm(d.baseBody), oddBody: norm(d.oddBody), level: d.level, detail: d.detailKey }; }", [diff, b['idx']])
        ok_match = b['uniq'] == [sd['odd']] and b['kind'] == sd['name'] and all(h in (sd['base'], sd['oddBody']) for h in b['html']) and sum(1 for h in b['html'] if h == sd['oddBody']) == 1
        report(f'UI [{diff}] 화면 문제 = 시드 {b["idx"]+1}번 문제({sd["name"]})', ok_match, (sd['name'], sd['kind'], sd['detail'], sd['level']))
        # 여백: 타일이 격자 안에 꽉 차고 겹침 없음
        g = b['grid']; tiles = b['tiles']
        inb = all(t[0] >= g[0] - 1 and t[1] >= g[1] - 1 and t[0] + t[2] <= g[0] + g[2] + 1 and t[1] + t[3] <= g[1] + g[3] + 1 for t in tiles)
        squares = all(abs(t[2] - t[3]) < 1.5 for t in tiles) and min(t[2] for t in tiles) > 20
        report(f'UI [{diff}] 타일 정사각형·격자 안에 들어감', inb and squares, (round(min(t[2] for t in tiles), 1), len(tiles)))
        if diff == 'easy':
            # 오답 클릭 → 틀린 횟수 증가, 정답 클릭 → 클리어
            wrong = next(i for i in range(sizes[diff]) if i != b['uniq'][0])
            await page.click(f'.od-tile[data-i="{wrong}"]'); await page.wait_for_timeout(150)
            mist = await page.locator('[data-role="mistakes"]').inner_text()
            report('UI 틀린 칸 클릭 → 틀린 횟수 1', mist.strip() == '1', mist)
            await page.wait_for_timeout(300)
        odd = b['uniq'][0]
        await page.click(f'.od-tile[data-i="{odd}"]')
        t = await wait_overlay(page, 3000)
        report(f'UI [{diff}] 다른 칸 클릭 → 정답! 클리어', t is not None and '정답' in t, t)
        prog = await page.evaluate("(d) => { const s = JSON.parse(localStorage.getItem('bp_v1') || '{}'); return (s.progress && s.progress.odd && s.progress.odd[d]) ? s.progress.odd[d].length : 0; }", diff)
        report(f'UI [{diff}] 진행률 저장(odd:{diff} 1/100)', prog == 1, prog)
        if diff == 'normal':
            await page.screenshot(path=os.path.join(SHOTS, f'ui-odd-{diff}-complete.png'))
        if diff == 'hard':
            await page.screenshot(path=os.path.join(SHOTS, f'ui-odd-{diff}-complete.png'))
        # 닫고 다음 판
        await page.locator('.bp-overlay [data-bi="0"]').click(); await page.wait_for_timeout(500)
        b2 = await page.evaluate(BOARD_JS)
        report(f'UI [{diff}] 다음 판 → 새 문제(정답 1칸 유지)', b2['n'] == sizes[diff] and len(b2['uniq']) == 1 and b2['idx'] != b['idx'], (b['idx'], b2['idx']))

    # 다시 하기: 같은 문제 유지
    await go(page, 'odd', 600)
    await page.click('[data-diff="hard"]'); await page.wait_for_timeout(450)
    b = await page.evaluate(BOARD_JS)
    await page.click('[data-role="restart"]'); await page.wait_for_timeout(350)
    b2 = await page.evaluate(BOARD_JS)
    report('UI 다시 하기 → 같은 문제 그대로', b['idx'] == b2['idx'] and b['html'] == b2['html'] and b['uniq'] == b2['uniq'], (b['idx'], b2['idx']))
    await page.screenshot(path=os.path.join(SHOTS, 'ui-odd-hard-board.png'))
    await page.click('[data-diff="easy"]'); await page.wait_for_timeout(450)
    await page.screenshot(path=os.path.join(SHOTS, 'ui-odd-easy-board.png'))
    await page.click('[data-diff="normal"]'); await page.wait_for_timeout(450)
    await page.screenshot(path=os.path.join(SHOTS, 'ui-odd-normal-board.png'))

# ---------- 4. Service Worker bp-cache-v4 · 오프라인 ----------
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
    cache = await page.evaluate("""async () => { const ks = await caches.keys(); const c = await caches.open('bp-cache-v4'); const reqs = await c.keys(); return { ks, n: reqs.length, urls: reqs.map(r => r.url), hasOdd: reqs.some(r => /game-odd\\.js$/.test(r.url)), hasPair: reqs.some(r => /pair-levels\\.js$/.test(r.url)) }; }""")
    report('Service Worker bp-cache-v4 설치·31개 파일 캐시(v3 없음)', ready and 'bp-cache-v4' in cache['ks'] and 'bp-cache-v3' not in cache['ks'] and cache['n'] >= 31 and cache['hasOdd'] and cache['hasPair'], (ready, cache['ks'], cache['n']))
    txt = await page.evaluate("""async () => { const sw = await (await fetch('sw.js')).text(); const core = await (await fetch('js/core.js')).text(); const odd = await (await fetch('js/game-odd.js')).text(); return { swV4: sw.includes("bp-cache-v4"), swOld: sw.includes("bp-cache-v3"), coreV4: core.includes("bp-cache-v4"), coreOld: core.includes("bp-cache-v3"), hasUtil: odd.includes('_oddUtil') }; }""")
    report('sw.js·js/core.js 캐시 이름 bp-cache-v4 동기화', txt['swV4'] and not txt['swOld'] and txt['coreV4'] and not txt['coreOld'] and txt['hasUtil'], txt)
    await ctx.set_offline(True)
    try:
        _seq[0] += 1
        await page.goto(BASE + '?off=1#/odd', wait_until='load'); await page.wait_for_timeout(700)
        off1 = await page.evaluate(BOARD_JS)
        await page.click('[data-diff="hard"]'); await page.wait_for_timeout(500)
        off2 = await page.evaluate(BOARD_JS)
        await page.click(f'.od-tile[data-i="{off2["uniq"][0]}"]')
        t = await wait_overlay(page, 3000)
        off3 = await page.evaluate("() => ({ name: document.querySelector('[data-role=kind]').textContent, img: !!document.querySelector('.od-tile svg') })")
        report('오프라인 재로딩: 다른 하나 찾기 4×4 → 6×6 → 정답 클리어', off1['n'] == 16 and len(off1['uniq']) == 1 and off2['n'] == 36 and len(off2['uniq']) == 1 and t is not None and '정답' in t, (off1['n'], off2['n'], t, off3))
        await page.screenshot(path=os.path.join(SHOTS, 'offline-odd-hard.png'))
    finally:
        await ctx.set_offline(False)
    report('오프라인 검증 콘솔 오류 0', len(e2) == 0, e2[:3])
    await ctx.close()

# ---------- 5. 3개 뷰포트 넘침 0·콘솔 오류 0 ----------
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
        await go(page, 'odd', 700)
        for diff in ['easy', 'normal', 'hard']:
            if diff != 'easy':
                await page.click(f'[data-diff="{diff}"]'); await page.wait_for_timeout(450)
            ok, c = await overflow_ok(page)
            if not ok: bad.append(('odd-' + diff, c['out'], c['sw'], c['sh']))
            if w in (1180, 1024):
                await page.screenshot(path=os.path.join(SHOTS, f'odd-{diff}-{w}x{h}.png'))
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
        await page.goto(BASE, wait_until='load'); await page.wait_for_timeout(500)
        await test_generation(page)
        await test_pixel_diffs(page)
        await test_ui(page)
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
