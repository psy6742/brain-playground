#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.5 — Playwright 전수 검증
사용: python3 tools/test_v15.py [BASE_URL] [SHOT_DIR]
BASE_URL 생략 시 스크립트 안에서 로컬 서버를 띄워 검증한다.
v1.5: 신규 4종 NEW 배지 제거 · 오델로 시작 팝업(오목 스타일)·흑 선공·패스 확인 팝업·AI 1초 간격·방금 둔 돌 표시
      한 붓 그리기 난이도 하향(5~7 / 8~11 / 12~16선, 300판 오일러 경로 검증)
      영어 워드 서치 정방향만(→·↓·↘·↗)·8×8 5단어 / 10×10 7단어 / 12×12 9단어 · Service Worker bp-cache-v6 · 오프라인 ·
      뷰포트 3종(1180×690 · 1024×660 · 1280×800) 넘침 0
"""
import asyncio, sys, os, threading, functools, http.server, socketserver
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else None
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/workspace/brain-playground/shots/v15'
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

async def modal_signature(page):
    return await page.evaluate("""() => {
      const m = document.querySelector('.bp-overlay .bp-modal'); if (!m) return null;
      return {
        cls: m.className, emoji: (m.querySelector('.bp-emoji')||{}).textContent || '',
        h2: (m.querySelector('h2')||{}).textContent || '', p: (m.querySelector('p')||{}).textContent || '',
        btns: [...m.querySelectorAll('.btn')].map(b => ({ cls: b.className, label: b.textContent }))
      };
    }""")

# ================================================================ 1. 홈 — NEW 배지 제거
async def test_home(page):
    await clear_storage(page)
    await go(page, None, 800)
    info = await page.evaluate("""() => {
      const cards = [...document.querySelectorAll('.gcard')];
      const rows = {};
      cards.forEach(c => { const r = c.getBoundingClientRect(); const y = Math.round(r.y); (rows[y] = rows[y] || []).push(c.getAttribute('data-game')); });
      const ys = Object.keys(rows).map(Number).sort((a,b)=>a-b);
      return {
        n: cards.length, rows: ys.length, perRow: ys.map(y => rows[y].length),
        newTags: document.querySelectorAll('.new-tag').length,
        newText: [...document.querySelectorAll('.gcard .g-head')].filter(h => /NEW/.test(h.textContent)).length,
        badgeLeft: [...document.querySelectorAll('.gcard .g-head')].map(h => h.children.length).filter(x => x > 2).length,
        sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
        ids: ys.map(y => rows[y])
      };
    }""")
    report('홈: 16종 4×4 · NEW 배지 0건(요소·문구 모두) · 스크롤 0',
           info['n'] == 16 and info['rows'] == 4 and all(x == 4 for x in info['perRow']) and info['newTags'] == 0 and info['newText'] == 0 and info['badgeLeft'] == 0 and info['sw'] <= 1180 and info['sh'] <= 690,
           info)
    row4 = info['ids'][3] if len(info['ids']) > 3 else []
    report('홈 4번째 줄 [러시아워 · 네모네모로직 · 한 붓 그리기 · 영어 워드 서치] 이름표만 표시', row4 == ['rushhour', 'nonogram', 'onestroke', 'wordsearch'], row4)
    await page.screenshot(path=os.path.join(SHOTS, 'home-1180x690-no-new.png'))

# ================================================================ 2. 오델로
OTHELLO_STATE = """() => {
  const l = document.querySelector('.oc.last'); const d = l ? l.querySelector('.disc') : null;
  const af = l ? getComputedStyle(l, '::after') : null; const cs = d ? getComputedStyle(d) : null;
  return {
    discs: document.querySelectorAll('.oc.has').length, lastN: document.querySelectorAll('.oc.last').length,
    lastHas: l ? l.classList.contains('has') : false, lastIdx: l ? l.getAttribute('data-i') : null,
    ringShadow: cs ? cs.boxShadow : '', afterW: af ? af.width : '', afterBg: af ? af.backgroundColor : '',
    b: +document.querySelector('[data-role=cntB]').textContent, w: +document.querySelector('[data-role=cntW]').textContent,
    hints: document.querySelectorAll('.oc.hint-cell').length,
    turn: document.querySelector('[data-role=turnTxt]').textContent,
    note: document.querySelector('[data-role=turnNote]').textContent,
    side: (document.querySelector('[data-side].on') || {}).textContent ? document.querySelector('[data-side].on').textContent.trim() : ''
  };
}"""

async def poll_disc_change(page, prev_n, timeout_ms=2500, step=20):
    """prev_n 에서 .oc.has 개수가 바뀔 때까지 폴링 → (경과ms, 새 개수)"""
    t0 = await page.evaluate("() => performance.now()")
    waited = 0
    while waited < timeout_ms:
        await page.wait_for_timeout(step); waited += step
        n = await page.locator('.oc.has').count()
        if n != prev_n:
            t1 = await page.evaluate("() => performance.now()")
            return t1 - t0, n
    return None, prev_n

async def poll_disc_target(page, target, timeout_ms=3000, step=20, auto_confirm=True):
    """.oc.has 개수가 target 이상이 될 때까지 폴링(패스 확인 팝업이 뜨면 auto_confirm). (경과ms, 개수)"""
    t0 = await page.evaluate("() => performance.now()")
    waited = 0
    while waited < timeout_ms:
        await page.wait_for_timeout(step); waited += step
        if auto_confirm and await page.locator('.bp-overlay .bp-modal').count() > 0:
            txt = await page.locator('.bp-overlay .bp-modal').inner_text()
            if '확인' in txt:
                await page.click('.bp-overlay .btn')
        n = await page.locator('.oc.has').count()
        if n >= target:
            t1 = await page.evaluate("() => performance.now()")
            return t1 - t0, n
    return None, await page.locator('.oc.has').count()

async def test_othello(page):
    await clear_storage(page)
    # 오목 시작 팝업 기록 → 오델로 시작 팝업과 스타일 비교
    await go(page, 'omok', 800)
    omok_sig = await modal_signature(page)
    report('오목 시작 팝업 확인(비교 기준)', omok_sig is not None and omok_sig['h2'] == '내 말을 골라요!', omok_sig)

    await go(page, 'othello', 800)
    ot_sig = await modal_signature(page)
    report('오델로 진입 팝업 = 오목 시작 팝업과 똑같은 스타일(문구·이모지·버튼 클래스·버튼 이름 모두 일치)',
           ot_sig is not None and omok_sig is not None and ot_sig == omok_sig, (ot_sig, omok_sig))
    pre = await page.evaluate(OTHELLO_STATE)
    report('오델로 시작 팝업 대기 중: 판 4돌(흑 2·백 2) · 합법 점 0(아직 시작 전) · 안내 문구',
           pre['discs'] == 4 and pre['b'] == 2 and pre['w'] == 2 and pre['hints'] == 0 and '골라' in pre['turn'], pre)
    await page.screenshot(path=os.path.join(SHOTS, 'othello-chooser-1180x690.png'))

    # ⚫ 흑 선택 → 내가 먼저 (흑 선공)
    await page.click('.bp-overlay .btn.warm'); await page.wait_for_timeout(250)
    after_b = await page.evaluate(OTHELLO_STATE)
    report('오델로 ⚫ 흑 선택 → 흑 선공(내 차례 · 합법 점 4곳 · 팝업 닫힘)',
           after_b['hints'] == 4 and '흑 차례 · 내 차례' in after_b['turn'] and after_b['side'] == '흑' and await page.locator('.bp-overlay').count() == 0, after_b)

    # 내 착수(4→5돌) → AI 1초 간격 응수(5→6돌) + 방금 둔 돌 표시
    await page.click('.oc.hint-cell')
    dt, n = await poll_disc_target(page, 6, 2800)
    await page.wait_for_timeout(60)
    mid = await page.evaluate(OTHELLO_STATE)
    report('오델로 흑 착수 → AI(백) 응수까지 약 0.9~1.1초 간격', dt is not None and 860 <= dt <= 1180 and n == 6, (round(dt) if dt else dt, n))
    report('오델로 방금 둔 돌 표시: .oc.last 1곳 · 노란 테두리(box-shadow #ffe066) · 점(::after 12px #ffe066)',
           mid['lastN'] == 1 and mid['lastHas'] and 'rgb(255, 224, 102)' in mid['ringShadow'] and mid['afterW'] == '12px' and mid['afterBg'] == 'rgb(255, 224, 102)', mid)
    report('오델로 착수·뒤집기: 흑 3·백 3 · 다시 내 차례 · 합법 점 표시', mid['b'] == 3 and mid['w'] == 3 and '흑 차례 · 내 차례' in mid['turn'] and mid['hints'] >= 1, mid)
    await page.screenshot(path=os.path.join(SHOTS, 'othello-last-marker-1180x690.png'))

    # AI 간격 샘플 4회 (쉬움) — 내 착수 직후부터 AI 응수(prev+2돌)까지
    await page.wait_for_function("() => document.querySelectorAll('.oc.hint-cell').length > 0", timeout=3000)
    deltas = []
    ok_cycle = True
    for _ in range(4):
        try:
            await page.wait_for_function("() => document.querySelectorAll('.oc.hint-cell').length > 0", timeout=3000)
        except Exception:
            ok_cycle = False; break
        prev = await page.locator('.oc.has').count()
        await page.locator('.oc.hint-cell').first.click()
        d, nn = await poll_disc_target(page, prev + 2, 2800)
        if d is None: ok_cycle = False; break
        deltas.append(round(d)); await page.wait_for_timeout(60)
    report('오델로 AI 응수 간격 샘플 4회 모두 0.9~1.1초 범위', ok_cycle and len(deltas) == 4 and all(860 <= d <= 1180 for d in deltas), deltas)

    # 되돌리기 (초기화 후 내 착수 → AI 응수 → 되돌리기)
    await go(page, 'othello', 700)
    await page.click('.bp-overlay .btn.warm'); await page.wait_for_timeout(200)
    await page.click('.oc.hint-cell')
    d, _ = await poll_disc_target(page, 6, 2800); await page.wait_for_timeout(80)
    await page.click('[data-role="undo"]'); await page.wait_for_timeout(400)
    und = await page.evaluate(OTHELLO_STATE)
    report('오델로 되돌리기 → AI 수+내 수 취소해 내 차례 복귀', und['discs'] == 4 and '흑 차례 · 내 차례' in und['turn'], und)

    # ⚪ 백 선택 → AI 흑이 먼저 둠 (약 1초 뒤)
    await go(page, 'othello', 700)
    await page.click('.bp-overlay .btn.ghost')
    dt0, n0 = await poll_disc_target(page, 5, 2800)
    await page.wait_for_timeout(80)
    asw = await page.evaluate(OTHELLO_STATE)
    report('오델로 ⚪ 백 선택 → AI(흑)가 먼저 두고(~1초) 내(백) 차례 · 흑 4·백 1 · 합법 점 3곳',
           dt0 is not None and 860 <= dt0 <= 1180 and n0 == 5 and asw['b'] == 4 and asw['w'] == 1 and '백 차례 · 내 차례' in asw['turn'] and asw['hints'] == 3 and asw['side'] == '백' and asw['lastN'] == 1,
           (round(dt0) if dt0 else dt0, asw))
    await page.screenshot(path=os.path.join(SHOTS, 'othello-black-ai-first-1180x690.png'))

    # 2인용 전체 대국 — 패스 안내 팝업(확인) + 확인 전 정지 + 전적 저장
    await go(page, 'othello', 700)
    await page.click('.bp-overlay .btn.warm'); await page.wait_for_timeout(150)
    await page.click('[data-mode="2p"]'); await page.wait_for_timeout(350)
    passes = []; gate_ok = None; steps = 0; final = None
    guard = 0
    while steps < 120 and guard < 3000:
        guard += 1
        if await page.locator('.bp-overlay .bp-modal').count() > 0:
            txt = await page.locator('.bp-overlay .bp-modal').inner_text()
            if '확인' in txt:
                passes.append(txt.replace('\n', ' | '))
                if gate_ok is None:
                    before = await page.locator('.oc.has').count()
                    await page.wait_for_timeout(900)
                    still_ov = await page.locator('.bp-overlay .btn').count()
                    after = await page.locator('.oc.has').count()
                    gate_ok = (still_ov == 1 and after == before)
                    await page.screenshot(path=os.path.join(SHOTS, 'othello-pass-popup-2p-1180x690.png'))
                await page.click('.bp-overlay .btn'); await page.wait_for_timeout(60)
                continue
            final = txt; break
        h = await page.locator('.oc.hint-cell').count()
        if h == 0:
            await page.wait_for_timeout(50); continue
        await page.locator('.oc.hint-cell').first.click(); steps += 1
        await page.wait_for_timeout(30)
    tot = await page.evaluate("() => document.querySelectorAll('.oc.has').length")
    rec = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1') || '{}').records")
    rec2p = (rec or {}).get('othello', {}).get('2p', {})
    report('오델로 2인용: 패스 시 안내 팝업(확인 버튼) · 확인 누르기 전에는 진행 멈춤 · 끝까지 대국 → 전적 저장',
           len(passes) >= 1 and gate_ok is True and final is not None and ('승리' in final or '무승부' in final) and tot >= 50 and (rec2p.get('w', 0) + rec2p.get('l', 0) + rec2p.get('d', 0)) == 1,
           (len(passes), gate_ok, steps, tot, final.replace('\n', ' | ') if final else None, rec2p))
    if passes:
        report('오델로 패스 팝업 문구에 「한 번 쉬어요」+ 상대 차례 안내 + 확인 버튼', '한 번 쉬어요' in passes[0] and '한 번 더 둬요' in passes[0] and passes[0].rstrip().endswith('확인'), passes[0])

    # AI 모드 — 사람 패스 팝업(시드 고정·타이머 가속 드라이버로 해당 국면까지 자동 진행)
    ctx = page.context
    await ctx.add_init_script("""(() => {
      const q = new URLSearchParams(location.search);
      if (!q.get('drive')) return;
      let s = (+(q.get('seed') || 1)) >>> 0;
      Math.random = function(){ s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      const st = window.setTimeout; window.__st = st; window.__rawST = st;
      window.setTimeout = function(fn, ms){ const a = Array.prototype.slice.call(arguments, 2); return st.apply(window, [fn, Math.min(30, Math.max(0, Math.round((ms||0) * 0.02)))] .concat(a)); };
    })();""")
    drv = await drive_othello_pass(page, 412, 'W', 'min')   # seed 412 · 백 · 최소 뒤집기 전략 → 사람 패스 국면
    await page.wait_for_timeout(120)
    hp_state = await page.evaluate(OTHELLO_STATE)
    hp_txt = await overlay_text(page)
    await page.screenshot(path=os.path.join(SHOTS, 'othello-pass-popup-human-1180x690.png'))
    # 확인 누르기 전 정지 확인 (200ms 실시간 = 가속 시 수 초 상당)
    before = hp_state['discs']
    await page.wait_for_timeout(250)
    held = await page.evaluate("() => ({n: document.querySelectorAll('.oc.has').length, ov: !!document.querySelector('.bp-overlay .btn')})")
    await page.click('.bp-overlay .btn')
    d_after, n_after = await poll_disc_change(page, before, 1200, 10)
    report('오델로 AI 모드 사람 패스: 「놓을 곳이 없어서 한 번 쉬어요! 상대가 한 번 더 둬요」+ 확인 버튼',
           hp_txt is not None and '놓을 곳이 없어요' in hp_txt and '놓을 곳이 없어서 한 번 쉬어요!' in hp_txt and '상대가 한 번 더 둬요' in hp_txt and hp_txt.rstrip().endswith('확인'),
           hp_txt.replace('\n', ' | ') if hp_txt else None)
    report('오델로 패스 팝업은 확인을 눌러야 진행(대기 중 돌 수 그대로 → 확인 후 AI가 한 번 더 둠)',
           held['ov'] is True and held['n'] == before and n_after == before + 1, (before, held, n_after))

    # AI 모드 — AI 패스 팝업 (백 선택 · 최소 뒤집기 · seed 276)
    await page.goto(BASE + '?drive=1&seed=276#/othello', wait_until='load'); await page.wait_for_timeout(400)
    ap = await drive_othello_pass(page, None, 'B', 'min', already_loaded=True)
    ap_txt = await overlay_text(page)
    report('오델로 AI 모드 AI 패스: 「AI(백)가 놓을 곳이 없어서 한 번 쉬어요! 내가 한 번 더 둬요」+ 확인',
           ap_txt is not None and 'AI(백)가 놓을 곳이 없어서 한 번 쉬어요!' in ap_txt and '내가 한 번 더 둬요' in ap_txt and ap_txt.rstrip().endswith('확인'),
           ap_txt.replace('\n', ' | ') if ap_txt else None)
    if ap_txt:
        await page.click('.bp-overlay .btn'); await page.wait_for_timeout(150)

DRIVE_OTHELLO = """(opt) => {
  if (window.__driving) return; window.__driving = true;
  window.__passes = []; window.__found = null;
  function legal() { return [...document.querySelectorAll('.oc.hint-cell')].map(c => +c.getAttribute('data-i')); }
  function boardFromDom() { return [...document.querySelectorAll('.oc')].map(c => c.classList.contains('has') ? (c.querySelector('.disc.b') ? 1 : 2) : 0); }
  function flips(b, idx, p) { const dr=[-1,-1,-1,0,0,1,1,1], dc=[-1,0,1,-1,1,-1,0,1]; const r=(idx/8)|0, c=idx%8; let n=0;
    for (let d=0; d<8; d++){ let rr=r+dr[d], cc=c+dc[d], k=0; while(rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===3-p){k++; rr+=dr[d]; cc+=dc[d];} if(k&&rr>=0&&rr<8&&cc>=0&&cc<8&&b[rr*8+cc]===p) n+=k; } return n; }
  const tick = () => {
    const ov = document.querySelector('.bp-overlay .bp-modal');
    if (ov) {
      const txt = ov.innerText;
      if (txt.indexOf('확인') >= 0) {
        const flat = txt.replace(/\\n/g, ' | ');
        window.__passes.push(flat);
        window.__found = flat;
        return;   // 확인을 누르지 않고 멈춤 — 테스트가 직접 확인
      }
      window.__found = 'FINAL: ' + txt.replace(/\\n/g, ' | '); return;
    }
    const turn = (document.querySelector('[data-role=turnTxt]')||{}).textContent || '';
    if (turn.indexOf('내 차례') >= 0) {
      const h = legal();
      if (h.length) {
        let pick = h[0];
        const b = boardFromDom(); const my = opt.side === 'W' ? 2 : 1;
        if (opt.policy === 'min') { let best = 99; for (const i of h) { const f = flips(b, i, my); if (f < best) { best = f; pick = i; } } }
        const el = document.querySelector('.oc[data-i="' + pick + '"]'); if (el) el.click();
      }
    }
    window.__rawST(tick, 12);
  };
  const side = opt.side;
  const choose = document.querySelector(side === 'W' ? '.bp-overlay .btn.ghost' : '.bp-overlay .btn.warm');
  if (choose) choose.click();
  window.__rawST(tick, 12);
}"""

async def drive_othello_pass(page, seed, side, policy, already_loaded=False):
    if not already_loaded:
        await page.goto(BASE + '?drive=1&seed=' + str(seed) + '#/othello', wait_until='load'); await page.wait_for_timeout(400)
    await page.evaluate(DRIVE_OTHELLO, {'side': side, 'policy': policy})
    for _ in range(40):
        await page.wait_for_timeout(150)
        f = await page.evaluate("() => window.__found")
        if f: break
    return await page.evaluate("() => window.__passes")

# ================================================================ 3. 한 붓 그리기
async def test_onestroke(page):
    await clear_storage(page)
    await go(page, 'onestroke', 900)
    data = await page.evaluate("""() => {
      const U = BP._onestrokeUtil, out = {};
      for (const d of ['easy', 'normal', 'hard']) {
        const sp = U.spec[d];
        let bad = 0, oddBad = 0, trailBad = 0, connBad = 0, min = 999, max = 0, nulls = 0, dup = 0;
        const keys = {};
        for (let i = 0; i < 100; i++) {
          const l = U.gen(d, i);
          if (!l) { nulls++; continue; }
          const e = l.edges.length;
          min = Math.min(min, e); max = Math.max(max, e);
          if (e < sp.minE || e > sp.maxE || e !== l.edges.length) bad++;
          if (!U.isEulerian(l) || l.odd.length !== 2) oddBad++;
          // seq 가 모든 선을 정확히 한 번씩 잇는 오일러 경로인지
          const seen = {}; let ok = l.seq.length === e + 1;
          for (let k = 0; ok && k < l.seq.length - 1; k++) {
            const a = l.seq[k], b = l.seq[k + 1]; const key = a < b ? a + '-' + b : b + '-' + a;
            if (seen[key]) ok = false; seen[key] = 1;
            if (Math.abs(a % l.cols - b % l.cols) > 1 || Math.abs(Math.floor(a / l.cols) - Math.floor(b / l.cols)) > 1) ok = false;
          }
          if (!ok || Object.keys(seen).length !== e) trailBad++;
          if (seen[Object.keys(seen)[0]] && false) connBad++;
          if (keys[l.key]) dup++; keys[l.key] = 1;
          // 연결성: 선이 있는 꼭짓점이 모두 한 덩어리
          const adj = Array.from({ length: l.cols * l.rows }, () => []);
          l.edges.forEach(ed => { adj[ed.a].push(ed.b); adj[ed.b].push(ed.a); });
          const st = [l.edges[0].a], vis = {}; vis[st[0]] = true;
          while (st.length) { const v = st.pop(); for (const w of adj[v]) if (!vis[w]) { vis[w] = true; st.push(w); } }
          l.edges.forEach(ed => { if (!vis[ed.a] || !vis[ed.b]) connBad++; });
        }
        out[d] = { spec: sp, min, max, bad, oddBad, trailBad, connBad, nulls, dup };
      }
      return out;
    }""")
    ok = True
    for d, rng in [('easy', (5, 7)), ('normal', (8, 11)), ('hard', (12, 16))]:
        r = data[d]
        ok = ok and r['bad'] == 0 and r['oddBad'] == 0 and r['trailBad'] == 0 and r['connBad'] == 0 and r['nulls'] == 0 and r['dup'] == 0 and r['min'] >= rng[0] and r['max'] <= rng[1]
    report('한 붓 그리기 300판: 선 개수 쉬움 5~7 / 보통 8~11 / 어려움 12~16 · 전 판 연결 그래프·홀수 꼭짓점 2개·실제 오일러 경로·100판 고유',
           ok, data)

    # UI — 기본 출발·도착 숨김, 힌트 시 출발점 1곳
    lv = await page.evaluate("() => { const l = BP._onestrokeUtil.gen('easy', 0); return { start: l.start, end: l.end, edges: l.edges.length, seq: l.seq, odd: l.odd }; }")
    st = await page.evaluate("""() => ({ texts: [...document.querySelectorAll('.os-svg text')].map(t => t.textContent), verts: document.querySelectorAll('.os-v').length, tot: document.querySelector('[data-role=totN]').textContent, lines: document.querySelectorAll('.os-svg line').length, svg: !!document.querySelector('.os-svg') })""")
    report('한 붓 그리기 기본 화면: 출발·도착 숨김(글자 0) · 꼭짓점·남은 선 표시 · 5~7선',
           st['svg'] and len(st['texts']) == 0 and st['verts'] >= 3 and st['tot'] == ' / ' + str(lv['edges']) + '개 선' and st['lines'] == lv['edges'] and 5 <= lv['edges'] <= 7 and len(lv['odd']) == 2, (st, lv['edges']))
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-easy-1180x690.png'))
    await page.click('[data-role="hint"]'); await page.wait_for_timeout(200)
    h = await page.evaluate("""() => ({ texts: [...document.querySelectorAll('.os-svg text')].map(t => t.textContent), green: [...document.querySelectorAll('.os-svg circle')].filter(c => c.getAttribute('stroke') === '#2fb36b').length })""")
    await page.click('[data-role="hint"]'); await page.wait_for_timeout(150)
    h2 = await page.evaluate("() => [...document.querySelectorAll('.os-svg text')].map(t => t.textContent)")
    report('한 붓 그리기 💡 힌트 → 출발점 1곳(「출발」)만 표시, 다시 누르면 숨김', h['texts'] == ['출발'] and h['green'] == 1 and len(h2) == 0, (h, h2))

    # 클릭으로 쉬움 판 완주
    for v in lv['seq']:
        await page.click('.os-v[data-v="%d"]' % v); await page.wait_for_timeout(40)
    ov = await wait_overlay(page, 2600)
    prog = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1') || '{}').progress.onestroke.easy")
    report('한 붓 그리기 모든 선 지나면 클리어 오버레이 + 진행률 저장', ov is not None and '한 붓으로' in ov and prog == [0], (ov.replace('\n', ' | ') if ov else None, prog))
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-complete-1180x690.png'))
    await page.keyboard.press('Escape')

    # 난이도 전환 확인 (보통 8~11 / 어려움 12~16)
    await go(page, 'onestroke', 700)
    await page.click('[data-diff="normal"]'); await page.wait_for_timeout(400)
    dn = await page.evaluate("() => ({ verts: document.querySelectorAll('.os-v').length, tot: document.querySelector('[data-role=totN]').textContent, lines: document.querySelectorAll('.os-svg line').length })")
    await page.click('[data-diff="hard"]'); await page.wait_for_timeout(400)
    dh = await page.evaluate("() => ({ verts: document.querySelectorAll('.os-v').length, tot: document.querySelector('[data-role=totN]').textContent, lines: document.querySelectorAll('.os-svg line').length })")
    nN = int(dn['tot'].split('/')[1].split('개')[0]); nH = int(dh['tot'].split('/')[1].split('개')[0])
    report('한 붓 그리기 난이도 전환: 보통 8~11선 · 어려움 12~16선 (줄 수 = 선 수)',
           8 <= nN <= 11 and 12 <= nH <= 16 and dn['lines'] == nN and dh['lines'] == nH and dn['verts'] < dh['verts'] + 99, (dn, dh, nN, nH))
    await page.screenshot(path=os.path.join(SHOTS, 'onestroke-hard-1180x690.png'))

# ================================================================ 4. 영어 워드 서치
async def grid_metrics(page, n):
    js = """(n) => {
      const grid = [...document.querySelectorAll('.ws-cell')].map(c => c.textContent).join('');
      const words = [...document.querySelectorAll('.ws-word')].map(r => ({ en: r.querySelector('b').textContent, ko: r.querySelector('small').textContent }));
      const fwd = [[0,1],[1,0],[1,1],[-1,1]];
      const rev = [[0,-1],[-1,0],[-1,-1],[1,-1]];
      const find = (w, dirs) => {
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of dirs) {
          let s = '', cells = [];
          for (let k = 0; k < w.length; k++) { const rr = r + dr*k, cc = c + dc*k; if (rr<0||rr>=n||cc<0||cc>=n) break; s += grid[rr*n+cc]; cells.push(rr*n+cc); }
          if (s === w) return { cells, dr, dc };
        }
        return null;
      };
      const el = document.querySelector('.ws-grid'); const gcs = getComputedStyle(el);
      return {
        grid, words, n, cells: document.querySelectorAll('.ws-cell').length,
        cols: gcs.gridTemplateColumns.split(' ').length, rows: gcs.gridTemplateRows.split(' ').length,
        cls: el.className,
        fwd: words.map(w => find(w.en, fwd)), rev: words.map(w => find(w.en, rev)).filter(Boolean).length
      };
    }"""
    return await page.evaluate(js, n)

async def drag_cells(page, cells):
    async def center(i):
        b = await page.locator('.ws-cell').nth(i).bounding_box()
        return b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
    x, y = await center(cells[0])
    await page.mouse.move(x, y); await page.mouse.down()
    for i in cells[1:]:
        x, y = await center(i); await page.mouse.move(x, y, steps=3); await page.wait_for_timeout(20)
    await page.mouse.up(); await page.wait_for_timeout(200)

async def test_wordsearch(page):
    await clear_storage(page)
    await go(page, 'wordsearch', 900)
    # 데이터 검증 100판 × 5주제 × 3난이도
    data = await page.evaluate("""() => {
      const U = BP._wordsearchUtil; const out = {};
      const allowed = (dr, dc) => (dr === 0 && dc === 1) || (dr === 1 && dc === 0) || (dr === 1 && dc === 1) || (dr === -1 && dc === 1);
      for (const d of ['easy', 'normal', 'hard']) {
        const sp = U.specs[d]; let badN = 0, badW = 0, rev = 0, badDir = 0, miss = 0, dupWord = 0, dirs = U.dirs.map(x => x.join(',')).join('|');
        for (let i = 0; i < 100; i++) for (let c = 0; c < 5; c++) {
          const p = U.build(d, i, c);
          if (p.n !== sp.n) badN++;
          if (p.words.length !== sp.words) badW++;
          const ws = {};
          for (const wd of p.words) {
            if (ws[wd.en]) dupWord++; ws[wd.en] = 1;
            const a = wd.cells[0], b = wd.cells[wd.cells.length - 1];
            const dr = Math.floor(b / p.n) - Math.floor(a / p.n), dc = (b % p.n) - (a % p.n);
            const len = wd.en.length;
            const sr = dr === 0 ? 0 : dr / Math.abs(dr), sc = dc === 0 ? 0 : dc / Math.abs(dc);
            if (!allowed(sr, sc)) badDir++;
            // 거꾸로 = 왼쪽으로 가거나(←·↖·↙: dc<0) 위로만 가는 경우(↑: dc=0, dr<0). 정방향 →·↓·↘·↗ 는 모두 해당 없음
            if (dc < 0 || (dc === 0 && dr < 0)) rev++;
            let ok = true;
            for (let k = 0; k < len; k++) { const r = Math.floor(a / p.n) + sr*k, cc = (a % p.n) + sc*k; if (p.grid[r*p.n+cc] !== wd.en[k]) ok = false; }
            if (!ok || wd.cells.length !== len) miss++;
          }
        }
        out[d] = { spec: sp, badN, badW, rev, badDir, miss, dupWord, dirs, commonDirs: dirs };
      }
      return out;
    }""")
    ok = all(data[d]['badN'] == 0 and data[d]['badW'] == 0 and data[d]['rev'] == 0 and data[d]['badDir'] == 0 and data[d]['miss'] == 0 and data[d]['dupWord'] == 0 for d in ['easy', 'normal', 'hard'])
    report('영어 워드 서치 데이터 1500판(3난이도×100×5주제): 판 크기 8/10/12 · 단어 수 5/7/9 · 전부 정방향(→·↓·↘·↗)만 · 거꾸로 0건 · 글자 일치',
           ok and data['easy']['dirs'] == data['normal']['dirs'] == data['hard']['dirs'] == '0,1|1,0|1,1|-1,1', data)

    # UI 쉬움 = 8×8 · 5단어
    g8 = await grid_metrics(page, 8)
    ui8 = await page.evaluate("""() => ({ note: document.querySelector('[data-role=dirNote]').textContent, hint: document.querySelector('[data-role=hintText]').textContent.textContent || document.querySelector('[data-role=hintText]').textContent, tot: document.querySelector('[data-role=totWords]').textContent, c2: document.querySelector('[data-role=count2]').textContent, chip: document.querySelector('.ws-chip').textContent.trim() })""")
    ui8['hint'] = await page.evaluate("() => document.querySelector('[data-role=hintText]').textContent")
    report('영어 워드 서치 쉬움: 8×8(64칸·8열×8행) · 5단어 · 사이드바 안내 「가로·세로·대각선(정방향)」',
           g8['cells'] == 64 and g8['cols'] == 8 and g8['rows'] == 8 and len(g8['words']) == 5 and all(p is not None for p in g8['fwd']) and g8['rev'] == 0
           and ui8['note'] == '찾는 방향 · 가로·세로·대각선(정방향)' and '가로·세로·대각선(정방향)' in ui8['hint'] and ui8['tot'] == '5' and ui8['c2'] == '0 / 5',
           (g8['cells'], g8['cols'], g8['rows'], len(g8['words']), ui8))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-easy-8x8-1180x690.png'))

    # 쉬움 5단어 모두 드래그 → 완성
    for p in g8['fwd']:
        await drag_cells(page, p['cells'])
    ov = await wait_overlay(page, 2600)
    st = await page.evaluate("() => ({ cnt: document.querySelector('[data-role=foundCount]').textContent, hls: document.querySelectorAll('.ws-hl').length, prog: JSON.parse(localStorage.getItem('bp_v1') || '{}').progress.wordsearch.easy })")
    report('영어 워드 서치 쉬움 5단어 모두 찾으면 완성 오버레이 + 형광펜 5개 + 진행률 저장',
           ov is not None and '모든 단어를 찾았어요' in ov and st['cnt'] == '5' and st['hls'] == 5 and st['prog'] == [0], (ov.replace('\n', ' | ') if ov else None, st))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-easy-complete-1180x690.png'))
    await page.keyboard.press('Escape')

    # 보통 = 10×10 · 7단어
    await go(page, 'wordsearch', 700)
    await page.click('[data-diff="normal"]'); await page.wait_for_timeout(500)
    g10 = await grid_metrics(page, 10)
    report('영어 워드 서치 보통: 10×10(100칸·10열×10행) · 7단어 · 전부 정방향(거꾸로 0)',
           g10['cells'] == 100 and g10['cols'] == 10 and g10['rows'] == 10 and len(g10['words']) == 7 and all(p is not None for p in g10['fwd']) and g10['rev'] == 0,
           (g10['cells'], g10['cols'], g10['rows'], len(g10['words']), g10['rev']))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-normal-10x10-1180x690.png'))

    # 어려움 = 12×12 · 9단어 · 대각선 단어 드래그
    await page.click('[data-diff="hard"]'); await page.wait_for_timeout(500)
    g12 = await grid_metrics(page, 12)
    diag = [i for i, p in enumerate(g12['fwd']) if p and p['dr'] != 0 and p['dc'] != 0]
    if diag:
        await drag_cells(page, g12['fwd'][diag[0]]['cells'])
    fh = await page.evaluate("() => ({ count: document.querySelector('[data-role=foundCount]').textContent, hls: document.querySelectorAll('.ws-hl').length, sel: (() => { const h=document.querySelector('.ws-hl'); return h ? h.style.transform : ''; })(), c2: document.querySelector('[data-role=count2]').textContent })")
    report('영어 워드 서치 어려움: 12×12(144칸·12열×12행) · 9단어 · 전부 정방향 · 대각선 단어 형광펜 찾기',
           g12['cells'] == 144 and g12['cols'] == 12 and g12['rows'] == 12 and len(g12['words']) == 9 and all(p is not None for p in g12['fwd']) and g12['rev'] == 0
           and len(diag) >= 1 and fh['count'] == '1' and fh['hls'] == 1 and 'rotate' in fh['sel'] and fh['c2'] == '1 / 9',
           (g12['cells'], g12['cols'], g12['rows'], len(g12['words']), len(diag), g12['rev'], fh))
    await page.screenshot(path=os.path.join(SHOTS, 'wordsearch-hard-12x12-1180x690.png'))

    # 새 퍼즐 · 주제 탭
    gA = await page.evaluate("() => [...document.querySelectorAll('.ws-cell')].map(c => c.textContent).join('')")
    await page.click('[data-role="newPuzzle"]'); await page.wait_for_timeout(400)
    gB = await page.evaluate("() => [...document.querySelectorAll('.ws-cell')].map(c => c.textContent).join('')")
    report('영어 워드 서치 🔄 새 퍼즐 → 판 바뀜(난이도 유지 12×12)', gA != gB and await page.locator('.ws-cell').count() == 144, (len(gA), len(gB)))

# ================================================================ 5. Service Worker · 오프라인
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
    cache = await page.evaluate("""async () => { const ks = await caches.keys(); const c = await caches.open('bp-cache-v6'); const reqs = await c.keys(); return { ks, n: reqs.length, hasOth: reqs.some(r => r.url.indexOf('game-othello.js') >= 0), hasOne: reqs.some(r => r.url.indexOf('game-onestroke.js') >= 0), hasWord: reqs.some(r => r.url.indexOf('game-wordsearch.js') >= 0), hasCore: reqs.some(r => /core\\.js$/.test(r.url)) }; }""")
    report('Service Worker bp-cache-v6 설치 · 35개 파일 캐시 · v5 없음 · 오델로/한 붓/워드 서치 포함',
           ready and 'bp-cache-v6' in cache['ks'] and 'bp-cache-v5' not in cache['ks'] and cache['n'] >= 35 and cache['hasOth'] and cache['hasOne'] and cache['hasWord'] and cache['hasCore'],
           (ready, cache['ks'], cache['n']))
    txt = await page.evaluate("""async () => { const sw = await (await fetch('sw.js')).text(); const core = await (await fetch('js/core.js')).text(); return { swV6: sw.includes('bp-cache-v6'), swOld: sw.includes('bp-cache-v5'), coreV6: core.includes('bp-cache-v6'), coreOld: core.includes('bp-cache-v5') }; }""")
    report('sw.js · js/core.js 캐시 이름 bp-cache-v6 동기화', txt['swV6'] and not txt['swOld'] and txt['coreV6'] and not txt['coreOld'], txt)

    await ctx.set_offline(True)
    try:
        _seq[0] += 1
        await page.goto(BASE + '?off=1', wait_until='load'); await page.wait_for_timeout(800)
        cards = await page.locator('.gcard').count()
        report('오프라인 재로딩: 홈 16종 카드 표시(비행기 모드)', cards == 16, cards)
        # 오델로 오프라인 — 시작 팝업 → 흑 선택 → 착수 → AI 응수
        await page.goto(BASE + '?off=2#/othello', wait_until='load'); await page.wait_for_timeout(800)
        ov_off = await overlay_text(page)
        await page.click('.bp-overlay .btn.warm'); await page.wait_for_timeout(200)
        await page.click('.oc.hint-cell')
        d, nn = await poll_disc_target(page, 6, 2800); await page.wait_for_timeout(80)
        off_o = await page.evaluate(OTHELLO_STATE)
        report('오프라인: 오델로 열림 → 시작 팝업 → 흑 선택 → 착수 → AI 응수(약 1초) → 방금 둔 돌 표시',
               ov_off is not None and '내 말을 골라요' in ov_off and d is not None and 860 <= d <= 1180 and nn == 6 and '내 차례' in off_o['turn'] and off_o['lastN'] == 1,
               (d, nn, off_o['turn'], off_o['lastN']))
        # 한 붓 그리기 오프라인
        await page.goto(BASE + '?off=3#/onestroke', wait_until='load'); await page.wait_for_timeout(800)
        off_s = await page.evaluate("() => ({ verts: document.querySelectorAll('.os-v').length, texts: document.querySelectorAll('.os-svg text').length, tot: document.querySelector('[data-role=totN]').textContent })")
        await page.click('.os-v[data-v="' + str(await page.evaluate("() => BP._onestrokeUtil.gen('easy', 0).seq[0]")) + '"]'); await page.wait_for_timeout(150)
        off_s2 = await page.evaluate("() => document.querySelectorAll('.os-svg circle[stroke-dasharray]').length")
        report('오프라인: 한 붓 그리기 열림(5~7선)·점 선택 동작', off_s['verts'] >= 3 and off_s['texts'] == 0 and off_s2 == 1, (off_s, off_s2))
        # 영어 워드 서치 오프라인 — 한 단어 찾기 (8×8)
        await page.goto(BASE + '?off=4#/wordsearch', wait_until='load'); await page.wait_for_timeout(800)
        g = await grid_metrics(page, 8)
        await drag_cells(page, g['fwd'][0]['cells'])
        off_w = await page.evaluate("() => ({ cnt: document.querySelector('[data-role=foundCount]').textContent, hls: document.querySelectorAll('.ws-hl').length })")
        report('오프라인: 영어 워드 서치 열림(8×8·5단어)·단어 찾기 동작', g['cells'] == 64 and len(g['words']) == 5 and off_w['cnt'] == '1' and off_w['hls'] == 1, (g['words'][0]['en'], off_w))
        await page.screenshot(path=os.path.join(SHOTS, 'offline-wordsearch-1180x690.png'))
    finally:
        await ctx.set_offline(False)
    report('오프라인 검증 콘솔 오류 0', len(e2) == 0, e2[:3])
    await ctx.close()

# ================================================================ 6. 3개 뷰포트 넘침 0·콘솔 오류 0
async def test_viewports(browser):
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
        for game, diffs in [('othello', [None]), ('onestroke', ['easy', 'normal', 'hard']), ('wordsearch', ['easy', 'normal', 'hard']), ('nonogram', ['easy']), ('pair', [None])]:
            await go(page, game, 650)
            for d in diffs:
                if d:
                    await page.click('[data-diff="%s"]' % d); await page.wait_for_timeout(420)
                ok, c = await overflow_ok(page)
                if not ok: bad.append((game + '-' + (d or 'default'), c['out'], c['sw'], c['sh']))
                if w in (1180, 1024):
                    await page.screenshot(path=os.path.join(SHOTS, f'{game}-{d or "default"}-{w}x{h}.png'))
        report(f'뷰포트 {w}×{h} 넘침 0·스크롤 0 (홈·오델로 팝업·한 붓 3난이도·워드 서치 3난이도·네모네모로직·짝 잇기)', len(bad) == 0, bad)
        report(f'뷰포트 {w}×{h} 콘솔 오류 0', len(ce) == 0, ce[:3])
        await ctx.close()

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
        await test_home(page)
        await test_othello(page)
        await test_onestroke(page)
        await test_wordsearch(page)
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
