#!/usr/bin/env python3
"""추가 검증: 난이도 전환(7×7·9×9 등) 로딩/해결가능, AI 어려움 응수, 체스 캐슬링, 힌트"""
import asyncio, math, sys
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/'
res = []
def rep(name, ok, detail=''):
    res.append((name, ok, detail)); print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail) if detail else ''), flush=True)

src = open('/workspace/brain-playground/tools/test_func.py').read()
a = src.index('DIRV = {'); b = src.index('async def test_train')
ns = {}; exec(src[a:b], ns); solve_train = ns['solve_train']
a = src.index('def solve_rush(level):'); b = src.index('async def test_rush')
ns2 = {'deque': __import__('collections').deque}; exec(src[a:b], ns2); solve_rush = ns2['solve_rush']

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True)
        ctx = await br.new_context(viewport={'width': 1180, 'height': 690})
        pg = await ctx.new_page()
        errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        async def go(g):
            await pg.goto(BASE + '#/' + g + '?x=' + str(id(g) % 9999)); await pg.wait_for_timeout(900)

        # ---- train 7x7 / 9x9 solve ----
        for diff in ['normal', 'hard']:
            await pg.goto(BASE + '?tr=' + diff + '#/train'); await pg.wait_for_timeout(900)
            await pg.locator('[data-diff="%s"]' % diff).click(); await pg.wait_for_timeout(900)
            tiles = await pg.evaluate("""() => [...document.querySelectorAll('.tile')].map(el => {
               const inn = el.querySelector('.tile-in');
               const m = (inn.style.transform||'').match(/rotate\\((-?\\d+)deg\\)/);
               const deg = m ? ((parseInt(m[1])%360)+360)%360 : 0;
               const html = inn.innerHTML;
               const kind = el.classList.contains('station') ? 'station' : el.classList.contains('tunnel') ? 'tunnel' : (html.includes('Q50 50 100 50') ? 'c' : 's');
               return {kind, rot: deg/90};
            })""")
            n = int(round(math.sqrt(len(tiles))))
            sol = solve_train(tiles, n)
            ok = sol is not None
            if ok:
                for idx, add in sol.items():
                    for _ in range(add % 4):
                        await pg.locator('.tile').nth(idx).click(); await pg.wait_for_timeout(40)
            await pg.wait_for_timeout(1100)
            title = await pg.locator('.bp-overlay h2').inner_text() if await pg.locator('.bp-overlay h2').count() else None
            rep('train %s (%dx%d) 해결 가능·완주' % (diff, n, n), ok and title is not None and '정답' in title, (title, len(sol) if sol else None))

        # ---- pair 6x6 / 7x7 filled ----
        await pg.goto(BASE + '?pair=1#/pair'); await pg.wait_for_timeout(800)
        for diff, exp in [('normal', 36), ('hard', 49)]:
            await pg.locator('[data-diff="%s"]' % diff).click(); await pg.wait_for_timeout(900)
            cnt = await pg.evaluate("() => [document.querySelectorAll('.pc-token img').length, document.querySelectorAll('.pc-cell').length]")
            left = await pg.locator('[data-role="leftN"]').inner_text()
            rep('pair %s 꽉 찬 판' % diff, cnt[0] + (1 if diff == 'hard' else 0) == exp and cnt[1] == exp, (cnt, left))

        # ---- rushhour normal/hard level load + BFS match ----
        await pg.goto(BASE + '?rh=1#/rushhour'); await pg.wait_for_timeout(800)
        for diff in ['normal', 'hard']:
            await pg.locator('[data-diff="%s"]' % diff).click(); await pg.wait_for_timeout(700)
            lvl = await pg.evaluate("(d) => window.RUSH_LEVELS[d][0]", diff)
            mv = solve_rush(lvl)
            rep('rushhour %s 1번 판 최소수 일치' % diff, mv is not None and len(mv) == lvl['m'], (len(mv) if mv else None, lvl['m']))

        # ---- sudoku 6x6 hint button ----
        await pg.goto(BASE + '?su=1#/sudoku'); await pg.wait_for_timeout(800)
        await pg.locator('[data-diff="normal"]').click(); await pg.wait_for_timeout(900)
        before = await pg.evaluate("() => [...document.querySelectorAll('.sg-cell.usr')].length")
        await pg.locator('[data-role="hint"]').click(); await pg.wait_for_timeout(200)
        after = await pg.evaluate("() => [...document.querySelectorAll('.sg-cell.usr')].length")
        rep('sudoku 힌트(6×6) 칸 채움', after == before + 1, (before, after))

        # ---- chess castling (2p) ----
        await pg.goto(BASE + '?ch=1#/chess'); await pg.wait_for_timeout(900)
        await pg.locator('[data-mode="2p"]').click(); await pg.wait_for_timeout(200)
        seq = [(52, 36), (8, 16), (61, 34), (16, 24), (62, 45), (24, 32), (60, 62)]  # e4 a6 Bc4 a5 Nf3 a4 O-O
        for a1, b1 in seq:
            await pg.locator('.ch-sq[data-sq="%d"]' % a1).click(); await pg.wait_for_timeout(70)
            await pg.locator('.ch-sq[data-sq="%d"]' % b1).click(); await pg.wait_for_timeout(120)
        after = await pg.evaluate("""() => { const f1 = document.querySelector('.ch-sq[data-sq="61"]').innerHTML; const g1 = document.querySelector('.ch-sq[data-sq="62"]').innerHTML; return {rookAtF1: f1.includes('M26 22'), kingAtG1: g1.includes('M45 6'), err: !!(document.querySelector('.bp-overlay'))}; }""")
        rep('chess 캐슬링(O-O) 동작', after['rookAtF1'] and after['kingAtG1'], after)

        # ---- AI hard levels respond ----
        import time
        await pg.goto(BASE + '?ttt=1#/tictactoe'); await pg.wait_for_timeout(700)
        await pg.locator('[data-mode="hard"]').click(); await pg.wait_for_timeout(200)
        await pg.locator('.ttt-cell[data-i="4"]').click(); await pg.wait_for_timeout(900)
        cnt = await pg.evaluate("() => [...document.querySelectorAll('.ttt-cell')].filter(c=>c.innerHTML).length")
        rep('tictactoe AI 어려움 응수', cnt == 2, cnt)

        await pg.goto(BASE + '?ok=1#/omok'); await pg.wait_for_timeout(700)
        await pg.locator('[data-mode="hard"]').click(); await pg.wait_for_timeout(200)
        box = await pg.locator('[data-role="board"]').bounding_box()
        await pg.mouse.click(box['x'] + 15 + 7*30, box['y'] + 15 + 7*30)  # (7,7) center
        await pg.wait_for_timeout(1400)
        cnt = await pg.evaluate("() => document.querySelectorAll('[data-role=\"stones\"] circle').length")
        rep('omok AI 어려움 응수', cnt == 2, cnt)

        await pg.goto(BASE + '?cs=1#/chess'); await pg.wait_for_timeout(700)
        await pg.locator('[data-mode="hard"]').click(); await pg.wait_for_timeout(200)
        t0 = time.time()
        await pg.locator('.ch-sq[data-sq="52"]').click(); await pg.locator('.ch-sq[data-sq="36"]').click()
        await pg.wait_for_function("() => document.querySelectorAll('.ch-sq svg').length === 32 && document.querySelector('.ch-sq[data-sq=\"36\"] svg') !== null", timeout=6000)
        await pg.wait_for_timeout(2500)
        moved = await pg.evaluate("() => { const b=document.querySelectorAll('.ch-sq'); let black=0; b.forEach((s,i)=>{ if(i<16 && s.querySelector('svg')) black++; }); return black; }")
        rep('chess AI 어려움 응수(1.2초 내외)', moved <= 15, moved)

        # ---- other sizes load ----
        await pg.goto(BASE + '?mz=1#/maze'); await pg.wait_for_timeout(600)
        await pg.locator('[data-diff="hard"]').click(); await pg.wait_for_timeout(500)
        mc = await pg.evaluate("() => document.querySelectorAll('.mcell').length")
        rep('maze 어려움 21×21', mc == 441, mc)
        await pg.goto(BASE + '?me=1#/memory'); await pg.wait_for_timeout(600)
        await pg.locator('[data-diff="hard"]').click(); await pg.wait_for_timeout(500)
        mc = await pg.evaluate("() => document.querySelectorAll('.mcard').length")
        rep('memory 어려움 6×6', mc == 36, mc)
        await pg.goto(BASE + '?od=1#/odd'); await pg.wait_for_timeout(600)
        await pg.locator('[data-diff="hard"]').click(); await pg.wait_for_timeout(500)
        mc = await pg.evaluate("() => document.querySelectorAll('.od-tile').length")
        rep('odd 어려움 6×6', mc == 36, mc)
        await pg.goto(BASE + '?sp=1#/spot'); await pg.wait_for_timeout(600)
        await pg.locator('[data-diff="hard"]').click(); await pg.wait_for_timeout(700)
        tot = await pg.locator('[data-role="totalN"]').inner_text()
        rep('spot 어려움 5곳', tot == '5', tot)
        await pg.goto(BASE + '?pt=1#/pattern'); await pg.wait_for_timeout(600)
        await pg.locator('[data-diff="hard"]').click(); await pg.wait_for_timeout(600)
        opts = await pg.locator('.pat-opt').count()
        rep('pattern 어려움 로드', opts == 4, opts)

        rep('콘솔 오류 0건', len(errs) == 0, errs[:5])
        await br.close()
    fails = [r for r in res if not r[1]]
    print('\n=== %d/%d PASS ===' % (len(res) - len(fails), len(res)))
    for f in fails: print('FAILED:', f[0], f[2])

asyncio.run(main())
