#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.0 — Playwright 스모크 테스트 (로컬 서버)
- 홈 4×3 카드 12개·넘침/스크롤 0 확인, 12종 게임 로딩·콘솔 오류 0 확인
"""
import asyncio, sys, json, os
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
GAMES = ['maze', 'sudoku', 'memory', 'spot', 'train', 'pair', 'odd', 'pattern', 'tictactoe', 'omok', 'chess', 'rushhour']
VIEW = (1180, 690)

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
  return { out: out.slice(0, 15), sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, vw, vh };
}"""

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        ctx = await browser.new_context(viewport={'width': VIEW[0], 'height': VIEW[1]}, device_scale_factor=1)
        page = await ctx.new_page()
        errors = []
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
        await page.goto(BASE, wait_until='load')
        await page.wait_for_timeout(2500)
        cards = await page.locator('.gcard').count()
        print('cards:', cards)
        print('offTxt:', await page.locator('#offTxt').inner_text())
        print('home check:', await page.evaluate(CHECK_JS))
        await page.screenshot(path='/workspace/brain-playground/shots/bp_home.png')
        for g in GAMES:
            await page.goto(BASE + '#/' + g)
            await page.wait_for_timeout(1600)
            chk = await page.evaluate(CHECK_JS)
            title = await page.locator('.bar-title h1').inner_text()
            print(g, title, 'out=', len(chk['out']), chk['out'][:3], 'scroll', chk['sw'], chk['sh'])
            await page.screenshot(path='/workspace/brain-playground/shots/bp_' + g + '.png')
            if g == 'sudoku':
                # 6x6, 9x9 check
                for k in ['normal', 'hard']:
                    await page.locator('[data-diff="%s"]' % k).click()
                    await page.wait_for_timeout(1800)
                    print('  sudoku', k, await page.evaluate(CHECK_JS))
                    await page.screenshot(path='/workspace/brain-playground/shots/bp_sudoku_' + k + '.png')
        print('errors:', len(errors), errors[:10])
        await browser.close()

asyncio.run(main())
