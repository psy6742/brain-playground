#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.6 — Playwright 전수 검증
사용: python3 tools/test_v16.py [BASE_URL] [SHOT_DIR]
BASE_URL 생략 시 스크립트 안에서 로컬 서버를 띄워 검증한다.

v1.6: 20분마다 "우리 쉬었다 하자" 세션 휴식 팝업 (오늘 놀이 시간과 완전히 별개)
  - 앱을 켠 시점(또는 화면을 껐다 포그라운드로 돌아온 시점)부터 20분(1,200,000ms) 뒤 팝업
  - 팝업에는 확인 버튼 하나 — 누르면 직전 화면·상태 그대로, 다음 20분 새로 시작
  - hidden/pagehide/새로 켜기: 이전 세션 시간 누적 금지(15+5=20 X) → 0부터 새로 20분
  - 홈 + 16종 게임 모든 화면 위 · Service Worker bp-cache-v7 · 오프라인 · 뷰포트 3종
"""
import asyncio, sys, os, threading, functools, http.server, socketserver
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else None
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/workspace/brain-playground/shots/v16'
os.makedirs(SHOTS, exist_ok=True)
results = []
errs = []
_seq = [0]


def report(name, ok, detail=''):
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail) if detail else ''), flush=True)


async def open_page(ctx, clock=True, game=None, wait=600, extra=''):
    """새 페이지를 열고 (선택) Playwright clock을 설치한 뒤 이동한다."""
    pg = await ctx.new_page()
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    if clock:
        await pg.clock.install()
    _seq[0] += 1
    await pg.goto(BASE + '?t=' + str(_seq[0]) + extra + ('#/' + game if game else ''), wait_until='load')
    await pg.wait_for_timeout(wait)
    return pg


async def goto(pg, game=None, wait=500, extra=''):
    _seq[0] += 1
    await pg.goto(BASE + '?t=' + str(_seq[0]) + extra + ('#/' + game if game else ''), wait_until='load')
    await pg.wait_for_timeout(wait)


REST_JS = """() => {
  const r = BP.rest();
  const ov = document.querySelector('.bp-rest-overlay');
  let info = null;
  if (ov) {
    const cs = getComputedStyle(ov), m = ov.querySelector('.bp-rest-modal'), mc = m ? getComputedStyle(m) : null;
    const mb = m ? m.getBoundingClientRect() : null;
    const h2 = ov.querySelector('h2'), hc = h2 ? getComputedStyle(h2) : null;
    const btns = [...ov.querySelectorAll('.btn')];
    const mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    info = {
      parent: ov.parentElement === document.body,
      pos: cs.position, z: +cs.zIndex, rect: [Math.round(ov.getBoundingClientRect().width), Math.round(ov.getBoundingClientRect().height)],
      vw: innerWidth, vh: innerHeight,
      title: h2 ? h2.textContent : null, titleFont: hc ? hc.fontFamily : null,
      modalFont: mc ? mc.fontFamily : null, radius: mc ? mc.borderRadius : null,
      text: m ? m.innerText.replace(/\\n+/g, ' | ') : null,
      nBtns: btns.length, btnText: btns.map(b => b.textContent.trim()),
      role: m ? m.getAttribute('role') : null, ariaModal: m ? m.getAttribute('aria-modal') : null,
      labelled: m ? m.getAttribute('aria-labelledby') : null,
      modalBox: mb ? [Math.round(mb.left), Math.round(mb.top), Math.round(mb.right), Math.round(mb.bottom)] : null,
      topIsRest: !!(mid && mid.closest && mid.closest('.bp-rest-overlay')),
      sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      active: document.activeElement && document.activeElement.getAttribute('data-bp-rest-ok') === '1'
    };
  }
  return { ms: r.ms, open: r.open, start: r.start, left: r.left, overlay: info, n: document.querySelectorAll('.bp-rest-overlay').length };
}"""

HIDDEN_JS = """() => {
  window.__hid = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hid });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => window.__hid ? 'hidden' : 'visible' });
  window.__setHidden = (h) => { window.__hid = h; document.dispatchEvent(new Event('visibilitychange')); };
  return true;
}"""

SUDOKU_STATE = """() => ({
  hash: location.hash, title: (document.querySelector('.bar-title h1') || {}).textContent || '',
  cells: [...document.querySelectorAll('.sg-cell')].map(c => c.querySelector('b').textContent).join(','),
  usr: document.querySelectorAll('.sg-cell.usr').length,
  picked: [...document.querySelectorAll('.sg-cell.picked')].map(c => c.getAttribute('data-r') + ':' + c.getAttribute('data-c')).join(','),
  msg: (document.querySelector('[data-role=msg]') || {}).textContent || '',
  wrong: document.querySelectorAll('.sg-cell.wrong').length,
  modal: !!document.querySelector('.bp-overlay .bp-modal')
})"""

OMOK_STATE = """() => ({
  hash: location.hash,
  stones: [...document.querySelectorAll('[data-role=stones] circle')].map(c => [+c.getAttribute('cx'), +c.getAttribute('cy'), c.getAttribute('fill')]),
  turnTxt: (document.querySelector('[data-role=turnTxt]') || {}).textContent || '',
  turnSub: (document.querySelector('[data-role=turnSub]') || {}).textContent || '',
  modal: !!document.querySelector('.bp-overlay .bp-modal')
})"""


async def fill_sudoku_one(pg):
    """빈 칸 하나를 골라 맞는 숫자를 넣는다(틀린 숫자는 wrong 표시만)."""
    blank = await pg.evaluate("""() => {
      const c = [...document.querySelectorAll('.sg-cell')].find(c => !c.querySelector('b').textContent);
      if (!c) return null;
      return [c.getAttribute('data-r'), c.getAttribute('data-c')];
    }""")
    if not blank:
        return False
    await pg.click('.sg-cell[data-r="%s"][data-c="%s"]' % (blank[0], blank[1]))
    for d in range(1, 5):
        await pg.click('.pal-btn[data-d="%d"]' % d)
        await pg.wait_for_timeout(40)
        ok = await pg.evaluate("""() => document.querySelectorAll('.sg-cell.usr').length""")
        if ok >= 1:
            await pg.wait_for_timeout(460)  # wrong 페이드 타이머 정리
            return True
    return False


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
    print('BASE =', BASE, flush=True)

    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True)
        ctx = await br.new_context(viewport={'width': 1180, 'height': 690})

        # ---------- A) 홈 기본 · SW bp-cache-v7 ----------
        pg = await open_page(ctx, clock=False, wait=400)
        r0 = await pg.goto(BASE + '?t=0')
        report('HTTP 200', r0.status == 200, r0.status)
        await pg.wait_for_timeout(300)
        try:
            await pg.wait_for_function("() => document.getElementById('offTxt') && document.getElementById('offTxt').textContent.includes('오프라인 준비 완료')", timeout=15000)
            ready = True
        except Exception:
            ready = False
        home = await pg.evaluate("""() => ({ n: document.querySelectorAll('.gcard').length, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
          off: document.getElementById('offTxt').textContent, rest: BP.rest(), caches: 1 })""")
        ck = await pg.evaluate("""async () => { const ks = await caches.keys(); const c = await caches.open('bp-cache-v7'); const reqs = await c.keys(); return { ks, n: reqs.length }; }""")
        report('홈 16종 · 스크롤 0 · 오프라인 준비 완료', home['n'] == 16 and home['sw'] <= 1180 and home['sh'] <= 690 and '오프라인 준비 완료' in home['off'], (home['n'], home['sw'], home['sh'], home['off']))
        report('Service Worker bp-cache-v7 · pre-cache 35개 이상 · v6 없음', ready and 'bp-cache-v7' in ck['ks'] and 'bp-cache-v6' not in ck['ks'] and ck['n'] >= 35, (ready, ck))
        report('BP.rest 초기값: 20분(1,200,000ms) · 홈에서도 세션 시작됨', home['rest']['ms'] == 1200000 and home['rest']['start'] > 0 and not home['rest']['open'], home['rest'])
        await pg.screenshot(path=SHOTS + '/00-home-1180x690.png')
        await pg.close()

        # ---------- B) 세션 타이머: 20분 경과 → 팝업 → 확인 → 다음 20분 ----------
        pg = await open_page(ctx, clock=True, wait=500)
        b0 = await pg.evaluate(REST_JS)
        await pg.clock.fast_forward(19 * 60 * 1000 + 59 * 1000)
        b1 = await pg.evaluate(REST_JS)
        report('19분 59초 경과: 팝업 없음', b0['overlay'] is None and b1['n'] == 0 and not b1['open'] and '오프라인 준비 완료' in await pg.inner_text('#offTxt'), (b1['left'], b1['n']))
        await pg.clock.fast_forward(2000)
        await pg.wait_for_timeout(420)  # pop 애니메이션
        b2 = await pg.evaluate(REST_JS)
        ov = b2['overlay']
        report('20분 경과: "우리 쉬었다 하자" 팝업 표시 (홈 위)',
               b2['n'] == 1 and b2['open'] and ov is not None and ov['title'] == '우리 쉬었다 하자', (b2['n'], ov and ov['title']))
        report('팝업: body 직속 fixed · z-index 9000 · 화면 전체 덮음 · 화면 가운데를 덮음',
               ov and ov['parent'] and ov['pos'] == 'fixed' and ov['z'] == 9000 and ov['rect'] == [ov['vw'], ov['vh']] and ov['topIsRest'],
               ov and (ov['parent'], ov['pos'], ov['z'], ov['rect'], ov['topIsRest']))
        report('팝업: 확인 버튼 하나뿐 · 둥근 폰트(Jua) · dialog · 포커스 확인 버튼',
               ov and ov['nBtns'] == 1 and ov['btnText'] == ['확인'] and 'Jua' in (ov['titleFont'] or '') and 'TMW' in (ov['modalFont'] or '')
               and ov['role'] == 'dialog' and ov['ariaModal'] == 'true' and ov['labelled'] == 'bpRestTitle' and ov['active'],
               ov and (ov['nBtns'], ov['btnText'], ov['titleFont'], ov['role'], ov['active']))
        await pg.screenshot(path=SHOTS + '/01-rest-popup-home-1180x690.png')

        # 확인 → 상태 그대로 · 다음 20분 새로
        await pg.click('[data-bp-rest-ok]')
        await pg.wait_for_timeout(150)
        b3 = await pg.evaluate(REST_JS)
        report('확인 클릭: 팝업 닫힘 · 화면 홈 그대로 · 다음 20분 새로 시작(left ≈ 20분)',
               b3['n'] == 0 and not b3['open'] and b3['start'] != b2['start'] and 1180000 <= b3['left'] <= 1200000 and await pg.locator('.gcard').count() == 16,
               (b3['n'], b3['left'], b3['start'] - b2['start']))
        await pg.clock.fast_forward(19 * 60 * 1000 + 30 * 1000)
        b4 = await pg.evaluate(REST_JS)
        report('확인 후 19분 30초: 팝업 없음', b4['n'] == 0, b4['left'])
        await pg.clock.fast_forward(31 * 1000 + 500)
        b5 = await pg.evaluate(REST_JS)
        report('확인 후 20분 경과: 다시 팝업', b5['n'] == 1 and b5['overlay']['title'] == '우리 쉬었다 하자', b5['n'])
        await pg.click('[data-bp-rest-ok]')
        await pg.close()

        # ---------- C) 새로 켜기: 이전 세션 시간 누적 없음 + 저장소에 세션 시각 없음 ----------
        pg = await open_page(ctx, clock=True, wait=500)
        await pg.clock.fast_forward(10 * 60 * 1000)   # 10분 경과
        c1 = await pg.evaluate(REST_JS)
        keys_before = await pg.evaluate("() => ({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage) })")
        await goto(pg, None, 500)                      # 새로 켜기(재로드)
        c2 = await pg.evaluate(REST_JS)
        keys_after = await pg.evaluate("() => ({ ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), today: localStorage.getItem('bp_today_v1'), all: JSON.stringify(localStorage) + JSON.stringify(sessionStorage) })")
        report('10분 뒤 새로 켜기: 20분에서 10분을 뺀 게 아니라 0부터 새로(≈20분)',
               c1['left'] < 1200000 - 9 * 60 * 1000 and 1185000 <= c2['left'] <= 1200000, (round(c1['left']), round(c2['left'])))
        report('세션 시각은 메모리에만: localStorage·sessionStorage에 세션/휴식 키 없음 (bp_v1, bp_today_v1 만)',
               all('rest' not in k.lower() and 'session' not in k.lower() for k in keys_after['ls'] + keys_after['ss'])
               and set(keys_after['ls']) <= {'bp_v1', 'bp_today_v1'} and 'bp_today_v1' in keys_after['ls']
               and '1200000' not in keys_after['all'] and set(keys_before['ls']) <= {'bp_v1', 'bp_today_v1'}
               and keys_after['ss'] == ['bp_sw_ready'], (keys_after['ls'], keys_after['ss']))
        await pg.close()

        # ---------- D) visibilitychange: 15분 → hidden → visible → 6분(합 21분) 팝업 없음 → visible+20분 팝업 ----------
        pg = await open_page(ctx, clock=True, wait=500)
        await pg.evaluate(HIDDEN_JS)
        await pg.clock.fast_forward(15 * 60 * 1000)
        d1 = await pg.evaluate(REST_JS)
        await pg.evaluate("() => window.__setHidden(true)")
        d2 = await pg.evaluate(REST_JS)
        await pg.clock.fast_forward(6 * 60 * 1000)     # 숨김 상태에서 21분(부팅 기준)
        d3 = await pg.evaluate(REST_JS)
        report('15분 경과 후 hidden: 타이머 취소·세션 폐기(start 0) · 숨김 중 21분 돼도 팝업 없음',
               d1['n'] == 0 and d2['n'] == 0 and d2['start'] == 0 and d2['left'] is None and d3['n'] == 0, (d1['left'], d2['start'], d3['n']))
        await pg.evaluate("() => window.__setHidden(false)")
        d4 = await pg.evaluate(REST_JS)
        report('visible 복귀: 0부터 새로 20분(left ≈ 20분)', d4['start'] > 0 and 1185000 <= d4['left'] <= 1200000 and d4['n'] == 0, round(d4['left']))
        await pg.clock.fast_forward(6 * 60 * 1000)     # visible 후 6분 = 부팅 후 27분
        d5 = await pg.evaluate(REST_JS)
        report('visible 후 6분(합산 21분+): 팝업 없음 (15분+5분 누적 아님)', d5['n'] == 0 and d5['left'] > 13 * 60 * 1000, round(d5['left']))
        await pg.clock.fast_forward(13 * 60 * 1000 + 59 * 1000)
        d6 = await pg.evaluate(REST_JS)
        report('visible 후 19분 59초: 아직 팝업 없음', d6['n'] == 0, round(d6['left']))
        await pg.clock.fast_forward(2000)
        d7 = await pg.evaluate(REST_JS)
        report('visible 후 20분 경과: 정상 팝업 표시', d7['n'] == 1 and d7['overlay']['title'] == '우리 쉬었다 하자', d7['n'])
        await pg.wait_for_timeout(380)
        await pg.screenshot(path=SHOTS + '/02-rest-popup-after-visibility-reset-1180x690.png')

        # 팝업 표시 중 hidden → 팝업 닫히고 세션 폐기 · visible → 새로 20분
        await pg.evaluate("() => window.__setHidden(true)")
        d8 = await pg.evaluate(REST_JS)
        await pg.evaluate("() => window.__setHidden(false)")
        d9 = await pg.evaluate(REST_JS)
        await pg.clock.fast_forward(19 * 60 * 1000 + 59 * 1000)
        d10 = await pg.evaluate(REST_JS)
        await pg.clock.fast_forward(2000)
        d11 = await pg.evaluate(REST_JS)
        report('팝업 표시 중 hidden: 팝업 닫힘·세션 폐기 → visible: 새 20분 → visible 후 20분에 다시 팝업',
               d8['n'] == 0 and d8['start'] == 0 and d9['start'] > 0 and 1185000 <= d9['left'] <= 1200000
               and d10['n'] == 0 and d11['n'] == 1, (d8['n'], round(d9['left']), d10['n'], d11['n']))
        await pg.click('[data-bp-rest-ok]')
        # pagehide: 세션 폐기
        await pg.evaluate("() => window.dispatchEvent(new Event('pagehide'))")
        d12 = await pg.evaluate(REST_JS)
        report('pagehide(앱 나가기): 타이머 취소·세션 폐기(start 0)', d12['start'] == 0 and d12['left'] is None and d12['n'] == 0, d12['start'])
        await pg.close()

        # ---------- E) 스도쿠 진행 중 팝업 → 확인 → 정확히 그 화면·상태 그대로 + 다음 20분 ----------
        pg = await open_page(ctx, clock=True, game='sudoku', wait=700)
        filled = await fill_sudoku_one(pg)
        e0 = await pg.evaluate(SUDOKU_STATE)
        await pg.clock.fast_forward(20 * 60 * 1000)
        await pg.wait_for_timeout(420)
        e1 = await pg.evaluate(SUDOKU_STATE)
        e1r = await pg.evaluate(REST_JS)
        report('스도쿠 진행 중 20분 경과: 게임 화면 위에 휴식 팝업(확인 버튼 1개) · 게임 모달 없음',
               filled and e0['usr'] >= 1 and e1r['n'] == 1 and e1r['overlay']['title'] == '우리 쉬었다 하자'
               and e1r['overlay']['topIsRest'] and e1['modal'] is False, (filled, e0['usr'], e1r['n'], e1['modal']))
        await pg.screenshot(path=SHOTS + '/03-rest-popup-sudoku-1180x690.png')
        await pg.click('[data-bp-rest-ok]')
        await pg.wait_for_timeout(150)
        e2 = await pg.evaluate(SUDOKU_STATE)
        e2r = await pg.evaluate(REST_JS)
        report('스도쿠: 확인 클릭 → 화면·입력·선택 칸·안내문 그대로 유지 · 팝업만 닫힘 · 다음 20분 새로',
               e2 == e0 and e2r['n'] == 0 and 1180000 <= e2r['left'] <= 1200000 and e2['hash'] == '#/sudoku',
               (e0 == e2, e0['usr'], e0['cells'], e0['picked'], e0['msg'], round(e2r['left'] or 0)))
        await pg.screenshot(path=SHOTS + '/04-sudoku-after-rest-confirm-1180x690.png')
        await pg.clock.fast_forward(19 * 60 * 1000 + 59 * 1000)
        e3 = await pg.evaluate(REST_JS)
        await pg.clock.fast_forward(2000)
        e4 = await pg.evaluate(REST_JS)
        report('스도쿠: 확인 후 19분 59초 없음 → 20분에 다시 팝업', e3['n'] == 0 and e4['n'] == 1, (e3['n'], e4['n']))
        await pg.click('[data-bp-rest-ok]')
        await pg.close()

        # ---------- F) 오목 진행 중(돌 놓고 AI 응수까지) 팝업 → 확인 → 판 그대로 ----------
        pg = await open_page(ctx, clock=True, game='omok', wait=700)
        await pg.click('.bp-overlay [data-bi="1"]')     # ⚪ 백 · AI 먼저
        await pg.wait_for_timeout(900)
        box = await pg.locator('[data-role="board"]').bounding_box()
        await pg.mouse.click(box['x'] + (15 + 7 * 30) / 450 * box['width'], box['y'] + (15 + 6 * 30) / 450 * box['height'])
        await pg.wait_for_timeout(900)
        f0 = await pg.evaluate(OMOK_STATE)
        await pg.clock.fast_forward(20 * 60 * 1000)
        await pg.wait_for_timeout(420)
        f1 = await pg.evaluate(OMOK_STATE)
        f1r = await pg.evaluate(REST_JS)
        report('오목 진행 중(돌 3개·내 차례) 20분 경과: 판 위에 휴식 팝업 · 판 상태 그대로',
               len(f0['stones']) == 3 and f0['turnTxt'] == '내 차례' and f1r['n'] == 1 and f1r['overlay']['title'] == '우리 쉬었다 하자'
               and f1['stones'] == f0['stones'] and f1['turnTxt'] == f0['turnTxt'], (len(f0['stones']), f0['turnTxt'], f1r['n'], f1['stones'] == f0['stones']))
        await pg.screenshot(path=SHOTS + '/05-rest-popup-omok-1180x690.png')
        await pg.click('[data-bp-rest-ok]')
        await pg.wait_for_timeout(150)
        f2 = await pg.evaluate(OMOK_STATE)
        f2r = await pg.evaluate(REST_JS)
        report('오목: 확인 클릭 → 돌·차례 그대로 · 팝업만 닫힘 · 다음 20분 새로',
               f2 == f0 and f2r['n'] == 0 and 1180000 <= f2r['left'] <= 1200000, (f2 == f0, f2['turnTxt'], round(f2r['left'] or 0)))
        await pg.close()

        # ---------- G) 게임 자체 오버레이(오델로 시작 팝업) 위에도 뜨고, 확인 후 게임 팝업 그대로 ----------
        pg = await open_page(ctx, clock=True, game='othello', wait=700)
        g0 = await pg.evaluate("() => ({ game: !!document.querySelector('.bp-overlay .bp-modal'), txt: (document.querySelector('.bp-overlay .bp-modal h2') || {}).textContent || '' })")
        await pg.clock.fast_forward(20 * 60 * 1000)
        await pg.wait_for_timeout(420)
        g1 = await pg.evaluate(REST_JS)
        await pg.click('[data-bp-rest-ok]')
        await pg.wait_for_timeout(150)
        g2 = await pg.evaluate("() => ({ game: !!document.querySelector('.bp-overlay .bp-modal'), txt: (document.querySelector('.bp-overlay .bp-modal h2') || {}).textContent || '', rest: document.querySelectorAll('.bp-rest-overlay').length })")
        report('오델로 내 말 고르기 팝업 위에 휴식 팝업이 뜨고(top) → 확인 후 게임 팝업 그대로 남음',
               g0['game'] and g1['n'] == 1 and g1['overlay']['topIsRest'] and g2['game'] and g2['txt'] == g0['txt'] and g2['rest'] == 0,
               (g0, g1['n'], g1['overlay']['topIsRest'], g2))
        await pg.close()

        # ---------- H) 오늘 놀이 시간(하루 누적) 로직 불변 · 세션 타이머와 별개 ----------
        pg = await open_page(ctx, clock=True, game='sudoku', wait=700)
        h0 = await pg.evaluate("() => BP.today().ms")
        await pg.clock.run_for(60 * 1000)               # 1초 틱을 모두 실제처럼 발화
        h1 = await pg.evaluate("() => BP.today().ms")
        await pg.clock.run_for(19 * 60 * 1000)          # 부팅 후 20분 → 팝업
        await pg.wait_for_timeout(150)
        h2r = await pg.evaluate(REST_JS)
        h2 = await pg.evaluate("() => BP.today().ms")
        await pg.click('[data-bp-rest-ok]')
        await pg.wait_for_timeout(100)
        h3 = await pg.evaluate("() => BP.today().ms")
        await pg.clock.run_for(60 * 1000)
        h4 = await pg.evaluate("() => BP.today().ms")
        await goto(pg, None, 400)                        # 홈: 놀이 시간 누적 안 함(기존 로직)
        hhome0 = await pg.evaluate("() => ({ ms: BP.today().ms, chip: (document.querySelector('[data-bp-today]') || {}).textContent })")
        await pg.clock.run_for(60 * 1000)
        hhome1 = await pg.evaluate("() => BP.today().ms")
        report('오늘 놀이 시간: 게임 화면에서 1초 틱마다 누적(기존 로직 불변) · 휴식 확인 눌러도 초기화/변동 없음',
               h2r['n'] == 1 and 59000 <= h1 - h0 <= 62000 and 19 * 60 * 1000 - 2000 <= h2 - h1 <= 19 * 60 * 1000 + 2000
               and abs(h3 - h2) < 1500 and 59000 <= h4 - h3 <= 62000, (h0, h1, h2, h3, h4, h2r['n']))
        report('홈 화면에서는 오늘 놀이 시간이 늘지 않음(기존 로직 불변) · 세션 타이머와 별개로 계속 누적',
               hhome1 == hhome0['ms'] and hhome0['ms'] >= 20 * 60 * 1000 and '분' in (hhome0['chip'] or ''), (hhome0, hhome1))
        await pg.close()

        # ---------- I) 뷰포트 3종: 팝업이 화면 안에 들어오고 넘침·스크롤 0 ----------
        vp_ok = True; vp_det = []
        for (w, hgt, tag) in [(1180, 690, '1180x690'), (1024, 660, '1024x660'), (1280, 800, '1280x800')]:
            c2 = await br.new_context(viewport={'width': w, 'height': hgt})
            p2 = await c2.new_page()
            p2.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
            await p2.clock.install()
            _seq[0] += 1
            await p2.goto(BASE + '?t=' + str(_seq[0]), wait_until='load')
            await p2.wait_for_timeout(600)
            await p2.clock.fast_forward(20 * 60 * 1000)
            await p2.wait_for_timeout(420)
            v = await p2.evaluate(REST_JS)
            o = v['overlay']
            box = o['modalBox'] if o else None
            inb = bool(box and box[0] >= 0 and box[1] >= 0 and box[2] <= w and box[3] <= hgt and o['sw'] <= w and o['sh'] <= hgt)
            if not inb:
                vp_ok = False
            vp_det.append((tag, box, o and o['rect'], o and (o['sw'], o['sh'])))
            if tag == '1180x690':
                await p2.screenshot(path=SHOTS + '/06-rest-popup-1180x690.png')
            await p2.screenshot(path=SHOTS + '/07-rest-popup-' + tag + '.png')
            await c2.close()
        report('뷰포트 1180×690 · 1024×660 · 1280×800: 팝업이 화면 안 · 스크롤 0', vp_ok, vp_det)

        # ---------- J) 오프라인에서도 20분 휴식 팝업 ----------
        op = await open_page(ctx, clock=False, wait=1200)
        try:
            await op.wait_for_function("() => document.getElementById('offTxt') && document.getElementById('offTxt').textContent.includes('오프라인 준비 완료')", timeout=15000)
        except Exception:
            pass
        op2 = None
        await ctx.set_offline(True)
        try:
            await goto(op, None, 600, extra='off=1')
            cards = await op.locator('.gcard').count()
            await goto(op, 'sudoku', 700, extra='off=2')
            off_ok = await op.locator('.sg-board').count() == 1
            op2 = await ctx.new_page()
            op2.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
            await op2.clock.install()
            _seq[0] += 1
            await op2.goto(BASE + '?t=' + str(_seq[0]) + 'off=3#/sudoku', wait_until='load')
            await op2.wait_for_timeout(700)
            await op2.clock.fast_forward(20 * 60 * 1000)
            await op2.wait_for_timeout(420)
            oj = await op2.evaluate(REST_JS)
            report('오프라인 재로딩: 홈 16종 · 스도쿠 열림 · 20분 뒤 휴식 팝업 동작', cards == 16 and off_ok and oj['n'] == 1 and oj['overlay']['title'] == '우리 쉬었다 하자', (cards, off_ok, oj['n']))
            await op2.screenshot(path=SHOTS + '/08-offline-rest-popup-1180x690.png')
        finally:
            await ctx.set_offline(False)
        if op2:
            await op2.close()
        await op.close()

        report('콘솔 오류 0', len(errs) == 0, errs[:4])
        await br.close()

    passed = sum(1 for _, ok, _ in results if ok)
    failed = [r for r in results if not r[1]]
    print('\n===== SUMMARY: %d PASS / %d FAIL =====' % (passed, len(failed)))
    for n, ok, d in failed:
        print('  FAILED:', n, '—', d)
    if srv:
        srv.shutdown()
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    asyncio.run(main())
