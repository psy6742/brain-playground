#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.1 — Playwright 검증 (로컬 서버 또는 라이브 URL)
사용: python3 tools/test_v11.py [BASE_URL] [SHOT_DIR]
"""
import asyncio, sys, json, math, time
from collections import deque
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/workspace/brain-playground/shots/v11'
results = []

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

async def overlay_title(page):
    loc = page.locator('.bp-overlay .bp-modal h2')
    if await loc.count() == 0: return None
    return await loc.first.inner_text()

_seq = [0]
async def go(page, game=None, wait=800):
    _seq[0] += 1
    await page.goto(BASE + '?t=' + str(_seq[0]) + ('#/' + game if game else ''))
    await page.wait_for_timeout(wait)

async def wait_overlay(page, timeout=3000):
    try:
        await page.wait_for_selector('.bp-overlay .bp-modal h2', timeout=timeout)
        return await page.locator('.bp-overlay .bp-modal h2').first.inner_text()
    except Exception:
        return None

# ---------- 1. home texts / cards / art ----------
async def test_home(page):
    await page.goto(BASE, wait_until='load'); await page.wait_for_timeout(400)
    await page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")
    await go(page, None, 1200)
    txt = await page.locator('body').inner_text()
    removed = ['인터넷 없이도 언제든 켜지는 12가지 두뇌 놀이', '기록은 이 기기에만 저장', '게임 카드를 누르면 바로 시작해요', '인터넷이 없어도 게임과 기록은 이 기기에만 저장돼요']
    report('홈 문구 4곳 삭제', all(s not in txt for s in removed), [s for s in removed if s in txt])
    report('홈 게임 카드 12개', await page.locator('.gcard').count() == 12, await page.locator('.gcard').count())
    # 오목 카드 바둑알 아이콘
    omok_emj = page.locator('.g-omok .g-emj')
    report('오목 카드 바둑알 SVG(🪵 제거)', await omok_emj.locator('svg.stones-ic').count() == 1 and '🪵' not in (await omok_emj.inner_text()), await omok_emj.inner_html())
    # 틱택토 카드 O/X가 칸 안에 (stroke 포함)
    ttt = await page.evaluate("""() => {
      const svg = document.querySelector('.g-ttt .g-art svg');
      const lines = [...svg.querySelectorAll('line[stroke="#ff5c6c"]')];
      const circles = [...svg.querySelectorAll('circle[stroke="#3d8bfd"]')];
      const cellOf = (x,y) => {
        // 경계선: x=66,114 y=46,84; 보드 x24..156 y6..126
        const col = x < 66 ? 0 : (x < 114 ? 1 : 2); const row = y < 46 ? 0 : (y < 84 ? 1 : 2);
        const cx = [45,90,135][col], cy = [26,65,105][row]; const hw = (col===1?24:21), hh = (row===1?19:20);
        return {cx, cy, hw: hw - 3.5, hh: hh - 3.5};
      };
      let ok = true, detail = [];
      lines.forEach(l => {
        const x1=+l.getAttribute('x1'), y1=+l.getAttribute('y1'), x2=+l.getAttribute('x2'), y2=+l.getAttribute('y2'), sw=+l.getAttribute('stroke-width');
        const cx=(x1+x2)/2, cy=(y1+y2)/2, half=Math.abs(x2-x1)/2 + sw/2, halfY=Math.abs(y2-y1)/2 + sw/2;
        const c = cellOf(cx, cy); const inside = half < c.hw && halfY < c.hh;
        if (!inside) { ok = false; detail.push(['X', cx, cy, half, halfY, c]); }
      });
      circles.forEach(ci => {
        const cx=+ci.getAttribute('cx'), cy=+ci.getAttribute('cy'), r=+ci.getAttribute('r'), sw=+ci.getAttribute('stroke-width');
        const c = cellOf(cx, cy); const outside = r + sw/2;
        if (outside >= c.hw || outside >= c.hh) { ok = false; detail.push(['O', cx, cy, outside, c]); }
      });
      return {ok, detail};
    }""")
    report('틱택토 카드 O/X가 칸 경계에 안 닿음', ttt['ok'] and len(ttt['detail']) == 0, ttt['detail'])
    # 체스 카드 기물이 네모칸 안에
    chess = await page.evaluate("""() => {
      const svg = document.querySelector('.g-chess .g-art svg');
      const outer = svg.querySelector('g[transform^="translate(30 8)"]');
      const pieces = [...outer.querySelectorAll(':scope > g[transform*="scale"]')];
      const cells = [[58,29,87,58],[29,58,58,87],[58,87,87,116]];
      const rootInv = svg.getScreenCTM().inverse();
      const out = [];
      pieces.forEach((g,i) => {
        const b = g.getBBox(); const m = rootInv.multiply(g.getScreenCTM());
        let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
        [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].forEach(p => {
          const pt = svg.createSVGPoint(); pt.x=p[0]; pt.y=p[1]; const q = pt.matrixTransform(m);
          x0=Math.min(x0,q.x); y0=Math.min(y0,q.y); x1=Math.max(x1,q.x); y1=Math.max(y1,q.y);
        });
        // viewBox 좌표(180x132)에서 판 로컬(origin 30,8)로
        const lx0=x0-30, ly0=y0-8, lx1=x1-30, ly1=y1-8;
        const pad=1.2; // stroke 여유
        const c = cells[i] || [0,0,29,29];
        out.push({i, box:[lx0,ly0,lx1,ly1].map(v=>+v.toFixed(1)), cell:c, ok: lx0>=c[0]-pad && ly0>=c[1]-pad && lx1<=c[2]+pad && ly1<=c[3]+pad});
      });
      return out;
    }""")
    report('체스 카드 기물이 칸 안에', len(chess) == 3 and all(c['ok'] for c in chess), chess)

# ---------- 2. maze ----------
async def test_maze(page):
    await go(page, 'maze', 800)
    # DOM 순서 = 행 우선
    order = await page.evaluate("() => [...document.querySelectorAll('.mcell')].slice(0,13).map(e=>e.dataset.r+','+e.dataset.c)")
    report('미로 DOM 순서=행 우선', order[:4] == ['0,0', '0,1', '0,2', '0,3'] and order[11] == '1,0', order[:5])
    # 셀 위치/시각-데이터 일치: 셀 (1,1) 중심 = 토큰 중심
    align = await page.evaluate("""() => {
      const t = document.querySelector('.maze-token').getBoundingClientRect();
      const c = document.querySelector('.mcell[data-r="1"][data-c="1"]').getBoundingClientRect();
      const cx = t.left + t.width/2, cy = t.top + t.height/2, ccx = c.left + c.width/2, ccy = c.top + c.height/2;
      const el = document.elementFromPoint(ccx, ccy);
      return {dx: Math.abs(cx-ccx), dy: Math.abs(cy-ccy), hit: el && el.dataset ? el.dataset.r + ',' + el.dataset.c : null};
    }""")
    report('미로 토큰-칸 시각 위치 일치', align['dx'] < 2.5 and align['dy'] < 2.5 and align['hit'] == '1,1', align)
    data = await page.evaluate("""() => [...document.querySelectorAll('.mcell')].map(c => ({r:+c.dataset.r, c:+c.dataset.c, wall:c.classList.contains('wall')}))""")
    n = int(round(math.sqrt(len(data))))
    wall = [[False]*n for _ in range(n)]
    for d in data: wall[d['r']][d['c']] = d['wall']
    # 벽으로 이동 시도 (키보드) → 이동 불가
    async def token_cell():
        return await page.evaluate("""() => {
          const t=document.querySelector('.maze-token').getBoundingClientRect(); const cx=t.left+t.width/2, cy=t.top+t.height/2;
          const g=document.querySelector('.maze-grid').getBoundingClientRect(); const n=Math.round(Math.sqrt(document.querySelectorAll('.mcell').length));
          return [Math.floor((cy-g.top)/g.height*n), Math.floor((cx-g.left)/g.width*n)];
        }""")
    pos = await token_cell()
    wall_tests = 0; wall_ok = True
    for dr,dc,key in [(-1,0,'ArrowUp'),(0,-1,'ArrowLeft'),(1,0,'ArrowDown'),(0,1,'ArrowRight')]:
        nr,nc = pos[0]+dr,pos[1]+dc
        if nr<0 or nr>=n or nc<0 or nc>=n: continue
        if wall[nr][nc]:
            wall_tests += 1
            await page.keyboard.press(key); await page.wait_for_timeout(60)
            if await token_cell() != pos: wall_ok = False
    report('미로 벽(키보드) 통과 불가', wall_ok and wall_tests >= 1, 'wall_tests=' + str(wall_tests))
    # 벽 쪽으로 드래그해도 불가
    gridbox = await page.locator('.maze-grid').bounding_box()
    cellw = gridbox['width']/n
    def center(r, c): return (gridbox['x'] + (c+0.5)*cellw, gridbox['y'] + (r+0.5)*cellw)
    drag_ok = True
    for dr,dc in [(-1,0),(0,-1),(1,0),(0,1)]:
        nr,nc = pos[0]+dr,pos[1]+dc
        if nr<0 or nr>=n or nc<0 or nc>=n: continue
        if wall[nr][nc]:
            x0,y0 = center(*pos); x1,y1 = center(nr,nc)
            await page.mouse.move(x0,y0); await page.mouse.down()
            for k in range(1,9):
                await page.mouse.move(x0+(x1-x0)*k/8, y0+(y1-y0)*k/8)
            await page.mouse.up(); await page.wait_for_timeout(80)
            if await token_cell() != pos: drag_ok = False
            await page.mouse.move(x0,y0); await page.mouse.down(); await page.mouse.up()
    report('미로 벽(드래그) 통과 불가', drag_ok)
    # 벽 탭(클릭) 불가
    tap_ok = True
    for dr,dc in [(-1,0),(0,-1),(1,0),(0,1)]:
        nr,nc = pos[0]+dr,pos[1]+dc
        if nr<0 or nr>=n or nc<0 or nc>=n: continue
        if wall[nr][nc]:
            x1,y1 = center(nr,nc)
            await page.mouse.click(x1,y1); await page.wait_for_timeout(60)
            if await token_cell() != pos: tap_ok = False
    report('미로 벽(탭) 통과 불가', tap_ok)
    # 인접한 열린 칸으로 탭 이동 + 드래그 이동
    open_nb = None
    for dr,dc in [(1,0),(0,1),(0,-1),(-1,0)]:
        nr,nc = pos[0]+dr,pos[1]+dc
        if 0<=nr<n and 0<=nc<n and not wall[nr][nc]: open_nb = (dr,dc,nr,nc); break
    if open_nb:
        dr,dc,nr,nc = open_nb
        tx,ty = center(nr,nc)
        await page.mouse.click(tx,ty); await page.wait_for_timeout(120)
        moved = await token_cell()
        report('미로 인접 열린 칸 탭 이동', moved == [nr,nc], (pos, moved, (nr,nc)))
        # 다시 탭으로 되돌아오기
        bx,by = center(*pos); await page.mouse.click(bx,by); await page.wait_for_timeout(120)
        back = await token_cell()
        report('미로 탭 되돌아가기', back == pos, (back, pos))
        # 드래그로 이동
        x0,y0 = center(*pos); await page.mouse.move(x0,y0); await page.mouse.down()
        for k in range(1,7): await page.mouse.move(x0+(tx-x0)*k/6, y0+(ty-y0)*k/6)
        await page.mouse.up(); await page.wait_for_timeout(120)
        dragged = await token_cell()
        report('미로 드래그 이동', dragged == [nr,nc], (dragged, (nr,nc)))
        # 원위치
        await page.mouse.move(tx,ty); await page.mouse.down()
        for k in range(1,7): await page.mouse.move(tx+(x0-tx)*k/6, ty+(y0-ty)*k/6)
        await page.mouse.up(); await page.wait_for_timeout(120)
    # 시각-데이터 일치: 토큰이 올라가 있는 칸이 wall이 아님
    cur = await token_cell()
    report('미로 현재 칸이 열린 칸과 일치', not wall[cur[0]][cur[1]], cur)
    # BFS 풀이 → 키보드 완주
    prev = {(1,1): None}; q = deque([(1,1)])
    while q:
        r,c = q.popleft()
        if (r,c) == (n-2,n-2): break
        for dr,dc in [(1,0),(-1,0),(0,1),(0,-1)]:
            nr,nc = r+dr,c+dc
            if 0<=nr<n and 0<=nc<n and not wall[nr][nc] and (nr,nc) not in prev:
                prev[(nr,nc)] = (r,c); q.append((nr,nc))
    path = []; cur2 = (n-2,n-2)
    while cur2: path.append(cur2); cur2 = prev[cur2]
    path.reverse()
    keys = {(1,0):'ArrowDown',(-1,0):'ArrowUp',(0,1):'ArrowRight',(0,-1):'ArrowLeft'}
    # 먼저 시작점으로 돌아가기: 다시 하기
    await page.locator('[data-role="restart"]').click(); await page.wait_for_timeout(300)
    for i in range(1, len(path)):
        dr = path[i][0]-path[i-1][0]; dc = path[i][1]-path[i-1][1]
        await page.keyboard.press(keys[(dr,dc)])
    t = await wait_overlay(page)
    report('미로 완주·클리어', t is not None and '정답' in t, t)
    if await page.locator('.bp-overlay .btn.warm').count():
        await page.locator('.bp-overlay .btn.warm').click(); await page.wait_for_timeout(300)
    prog = await page.locator('[data-bp-prog-nums]').inner_text()
    report('미로 진행률 1/100', prog == '1', prog)
    await go(page, 'maze', 700)
    await page.screenshot(path=SHOTS + '/03-maze-1180x690.png')

# ---------- 3. memory preview ----------
async def test_memory(page, shot_cb=None):
    await go(page, 'memory', 300)
    faces = await page.locator('.mcard.face.preview').count()
    down = await page.locator('.mcard.down').count()
    report('짝맞추기 시작 전 전 카드 앞면 미리보기', faces == 16 and down == 0, (faces, down))
    lab = await page.locator('[data-role="pvLabel"]').inner_text()
    w1 = await page.evaluate("() => parseFloat(document.querySelector('[data-role=pvBar]').style.width)")
    await page.wait_for_timeout(1300)
    w2 = await page.evaluate("() => parseFloat(document.querySelector('[data-role=pvBar]').style.width)")
    report('짝맞추기 미리보기 시간바 흐름', w1 > w2 and w2 < 100 and '미리보기' in lab, (lab, w1, w2))
    # 미리보기 중 카드 클릭해도 안 뒤집힘
    await page.locator('.mcard').first.click(); await page.wait_for_timeout(150)
    still = await page.locator('.mcard.face.preview').count()
    report('짝맞추기 미리보기 중 입력 잠금', still == 16, still)
    if shot_cb: await shot_cb()
    await page.locator('[data-role="pvSkip"]').click(); await page.wait_for_timeout(250)
    report('짝맞추기 바로 시작 버튼 → 뒤집힘', await page.locator('.mcard.down').count() == 16 and await page.locator('[data-role="prev"]').get_attribute('class') == 'mem-prev done')
    # 난이도별 미리보기 시간
    for diff, sec in [('normal', '15'), ('hard', '20')]:
        await page.locator('[data-diff="%s"]' % diff).click(); await page.wait_for_timeout(250)
        s = await page.locator('[data-role="pvSec"]').inner_text()
        report('짝맞추기 %s 미리보기 %s초' % (diff, sec), s == sec, s)
        await page.locator('[data-role="pvSkip"]').click(); await page.wait_for_timeout(150)
    # 쉬움으로 돌아가 자동 종료 (10초)
    await page.locator('[data-diff="easy"]').click(); await page.wait_for_timeout(200)
    await page.wait_for_timeout(10400)
    down2 = await page.locator('.mcard.down').count()
    done_cls = await page.locator('[data-role="prev"]').get_attribute('class')
    report('짝맞추기 10초 후 자동으로 카드 뒤집기', down2 == 16 and done_cls == 'mem-prev done', (down2, done_cls))

# ---------- 4. train ----------
def solve_train(n, tiles):
    # tiles: 2D [{kind, masks:[4 possible open masks], rot}]
    dirmap = {1: (-1,0), 2: (0,1), 4: (1,0), 8: (0,-1)}
    opp = {1:4, 4:1, 2:8, 8:2}
    def openmask(t, rot):
        return t['m'][rot % 4]
    # start rot fixed (station), find path from (0,0) to (n-1,n-1) choosing rotations
    visited = set()
    def dfs(r, c, rots):
        key = '%d,%d' % (r, c)
        t = tiles[r][c]
        if key in rots:
            rot_list = [rots[key]]
        else:
            rot_list = [t['rot']] if t['fixed'] else [0, 1, 2, 3]
        if (r,c) == (n-1, n-1):
            return dict(rots, **{key: rot_list[0]})
        visited.add((r,c))
        for rot in rot_list:
            m = openmask(t, rot)
            for bit, (dr,dc) in dirmap.items():
                if not (m & bit): continue
                nr,nc = r+dr,c+dc
                if not (0<=nr<n and 0<=nc<n) or (nr,nc) in visited: continue
                nt = tiles[nr][nc]
                nkey = '%d,%d' % (nr, nc)
                nrot_list = [nt['rot']] if nt['fixed'] else [0, 1, 2, 3]
                for nrot in nrot_list:
                    if not (openmask(nt, nrot) & opp[bit]): continue
                    nr2 = dict(rots); nr2[key] = rot; nr2[nkey] = nrot
                    res = dfs(nr, nc, nr2)
                    if res is not None: return res
        visited.discard((r,c))
        return None
    return dfs(0, 0, {})

async def test_train(page):
    await go(page, 'train', 700)
    for diff, size in [('easy','4×4'),('normal','5×5'),('hard','6×6')]:
        txt = await page.locator('[data-diff="%s"]' % diff).inner_text()
        report('길 이어주기 난이도 ' + size, size in txt, txt)
    # easy 4×4
    tiles = await page.evaluate("""() => {
      const n=Math.sqrt(document.querySelectorAll('.tile').length);
      const out=[];
      document.querySelectorAll('.tile').forEach(el=>{
        const r=+el.dataset.r, c=+el.dataset.c;
        const inn=el.querySelector('.tile-in');
        const rot=Math.round((parseFloat((inn.style.transform.match(/rotate\\((-?\\d+)deg/)||[0,0])[1])||0)/90)%4;
        const isS = inn.innerHTML.includes('<rect') && !inn.innerHTML.includes('<path d="M50 0 Q');
        const isStation = el.classList.contains('station'), isTunnel = el.classList.contains('tunnel');
        out.push({r,c,rot,fixed: el.classList.contains('fixed')||isStation||isTunnel, station:isStation, tunnel:isTunnel, shapeS:isS});
      });
      return out;
    }""")
    n = 4
    grid = [[None]*n for _ in range(n)]
    for t in tiles:
        # open masks by rot: station base E=rot0; tunnel base W=rot0; straight s: rot even NS, odd EW; curve c: rot0 NE,1 ES,2 SW,3 WN
        m = []
        for rot in range(4):
            if t['station']:
                base = {0:2, 1:4, 2:8, 3:1}[rot]  # E,S,W,N
                m.append(base)
            elif t['tunnel']:
                base = {0:8, 1:1, 2:2, 3:4}[rot]  # W,N,E,S
                m.append(base)
            elif t['shapeS']:
                m.append(1+4 if rot%2==0 else 2+8)  # N|S : E|W
            else:
                m.append([1+2, 2+4, 4+8, 8+1][rot])
        grid[t['r']][t['c']] = {'m': m, 'rot': t['rot'], 'fixed': t['fixed']}
    # station/tunnel rotation check
    st = next(t for t in tiles if t['station']); tu = next(t for t in tiles if t['tunnel'])
    report('길 이어주기 출발역 방향(→/↓)', st['rot'] in (0,1) and st['r']==0 and st['c']==0, (st['r'],st['c'],st['rot']))
    report('길 이어주기 터널 방향(←/↑)', tu['rot'] in (0,1) and tu['r']==n-1 and tu['c']==n-1, (tu['r'],tu['c'],tu['rot']))
    sol = solve_train(n, grid)
    report('길 이어주기 4×4 해 찾기', sol is not None)
    if sol:
        for t in tiles:
            if t['fixed']: continue
            key = '%d,%d' % (t['r'], t['c'])
            want = sol.get(key)
            if want is None: continue
            clicks = (want - t['rot']) % 4
            for _ in range(clicks):
                await page.locator('.tile[data-r="%d"][data-c="%d"]' % (t['r'], t['c'])).click()
                await page.wait_for_timeout(40)
        ttl = await wait_overlay(page, 2500)
        report('길 이어주기 4×4 완주', ttl is not None and '정답' in ttl, ttl)
        if await page.locator('.bp-overlay .btn.warm').count():
            await page.locator('.bp-overlay .btn.warm').click(); await page.wait_for_timeout(300)
    # 다른 난이도 크기 확인
    await page.locator('[data-diff="normal"]').click(); await page.wait_for_timeout(400)
    report('길 이어주기 보통 5×5 칸 25개', await page.locator('.tile').count() == 25, await page.locator('.tile').count())
    await page.locator('[data-diff="hard"]').click(); await page.wait_for_timeout(400)
    report('길 이어주기 어려움 6×6 칸 36개', await page.locator('.tile').count() == 36, await page.locator('.tile').count())
    await go(page, 'train', 700)
    await page.screenshot(path=SHOTS + '/05-train-4x4-1180x690.png')

# ---------- 5. pair (Flow Free) ----------
async def test_pair(page):
    # 전체 300판 구조/해 검증 (브라우저 안에서)
    v = await page.evaluate("""() => {
      const L = window.PAIR_LEVELS; if (!L) return {ok:false, msg:'no PAIR_LEVELS'};
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      let total=0, bad=0, sizes={};
      for (const diff of ['easy','normal','hard']) {
        const arr = L[diff]||[]; sizes[diff]=arr.length;
        for (let li=0; li<arr.length; li++) {
          total++;
          const lv = arr[li], n = lv.n;
          if (lv.e.length !== n*n || lv.s.length !== lv.k) { bad++; continue; }
          const ends = {}; for (let i=0;i<lv.e.length;i++) if (lv.e[i] !== '.') { const p=+lv.e[i]; (ends[p]=ends[p]||[]).push(i); }
          if (Object.keys(ends).length !== lv.k) { bad++; continue; }
          let ok = true; const used = new Set();
          for (let p=0;p<lv.k;p++) {
            if (!ends[p] || ends[p].length!==2) { ok=false; break; }
            const path = lv.s[p].split(',').map(Number);
            if (path.length<2) { ok=false; break; }
            if (!((path[0]===ends[p][0] && path[path.length-1]===ends[p][1]) || (path[0]===ends[p][1] && path[path.length-1]===ends[p][0]))) { ok=false; break; }
            for (let i=0;i<path.length;i++) {
              if (path[i]<0 || path[i]>=n*n || used.has(path[i])) { ok=false; break; }
              if (lv.e[path[i]] !== '.' && +lv.e[path[i]] !== p) { ok=false; break; }
              used.add(path[i]);
              if (i>0) { const a=path[i-1], b=path[i]; const ar=Math.floor(a/n), ac=a%n, br=Math.floor(b/n), bc=b%n; if (Math.abs(ar-br)+Math.abs(ac-bc)!==1) { ok=false; break; } }
            }
            if (!ok) break;
          }
          if (!ok || used.size !== n*n) bad++;
        }
      }
      return {total, bad, sizes};
    }""")
    report('짝 잇기 300판 구조·전체 채우기 해 검증', v.get('total') == 300 and v.get('bad') == 0 and v.get('sizes') == {'easy':100,'normal':100,'hard':100}, v)
    for diff in ['easy','normal','hard']:
        await go(page, 'pair', 700)
        if diff != 'easy':
            await page.locator('[data-diff="%s"]' % diff).click(); await page.wait_for_timeout(500)
        n_lv = await page.evaluate("() => { const note=document.querySelector('[data-bp-prog-note]').textContent; const m=note.match(/(\\d+)번째/); return m?+m[1]-1:-1; }")
        info = await page.evaluate("""() => { const L=window.PAIR_LEVELS; const note=document.querySelector('[data-bp-prog-note]').textContent; const m=note.match(/(\\d+)번째/); const idx=m?+m[1]-1:-1;
          const g=document.querySelector('.pair-grid').getBoundingClientRect();
          if(!window.__curDiff) {}
          const diff = document.querySelector('[data-diff].on').dataset.diff;
          const lv = L[diff][idx];
          return {idx, n:lv.n, k:lv.k, e:lv.e, s:lv.s, rect:[g.x,g.y,g.width,g.height], note}; }""")
        n = info['n']; idx = info['idx']
        report('짝 잇기 %s %d×%d·빈칸 띠 없음' % (diff, n, n), await page.locator('.pr-pool').count() == 0 and '인기 포켓몬 100종' not in await page.locator('body').inner_text() and await page.locator('.pc-cell').count() == n*n and await page.locator('.pc-token.end').count() == 2*info['k'], info['note'])
        # 포켓몬 100종 랜덤 유지: 토큰 img data URI
        imgs = await page.locator('.pc-token.end img').count()
        report('짝 잇기 %s 포켓몬 스프라이트 표시' % diff, imgs == 2*info['k'], imgs)
        gx, gy, gw, gh = info['rect']
        def cc(i):
            r, c = divmod(i, n)
            return (gx + (c+0.5)/n*gw, gy + (r+0.5)/n*gh)
        paths = [[int(x) for x in s.split(',')] for s in info['s']]
        # 한 쌍 먼저 그리고 아직 미완성인지 확인
        for pi, path in enumerate(paths):
            x0,y0 = cc(path[0]); await page.mouse.move(x0,y0); await page.mouse.down()
            for cell in path[1:]:
                x,y = cc(cell); await page.mouse.move(x, y, steps=2)
            await page.mouse.up(); await page.wait_for_timeout(60)
            if pi == 0:
                cov = await page.locator('.pc-cell.covered').count()
                ov = await overlay_title(page)
                report('짝 잇기 %s 부분 연결은 클리어 아님(전체 채움 필요)' % diff, ov is None and cov < n*n, (cov, ov))
        await page.wait_for_timeout(700)
        ttl = await wait_overlay(page, 2000)
        cov = await page.locator('.pc-cell.covered').count()
        done_txt = await page.locator('[data-role="doneN"]').inner_text()
        fill_txt = await page.locator('[data-role="fillN"]').inner_text()
        report('짝 잇기 %s(%d×%d) 빈 칸 없이 전체 채워 완주' % (diff, n, n), ttl is not None and '정답' in ttl and cov == n*n and fill_txt == '%d/%d' % (n*n, n*n) and done_txt == '%d/%d' % (info['k'], info['k']), (ttl, cov, done_txt, fill_txt))
        if diff == 'easy': await page.screenshot(path=SHOTS + '/07-pair-complete-1180x690.png')
        if await page.locator('.bp-overlay .btn.warm').count():
            await page.locator('.bp-overlay .btn.warm').click(); await page.wait_for_timeout(300)
        await go(page, 'pair', 500)
        if diff != 'easy':
            await page.locator('[data-diff="%s"]' % diff).click(); await page.wait_for_timeout(500)
        await page.screenshot(path=SHOTS + '/06-pair-' + diff + '-1180x690.png')

# ---------- 6. side selection & first mover ----------
async def test_side(page):
    # TTT
    await go(page, 'tictactoe', 600)
    t = await overlay_title(page)
    report('틱택토 내 말 chooser 표시', t is not None and '내 말' in t, t)
    await page.screenshot(path=SHOTS + '/08-tictactoe-chooser-1180x690.png')
    # O 선택 → AI X 선공
    await page.locator('.bp-overlay .btn', has_text='O · AI 먼저').click(); await page.wait_for_timeout(800)
    cells = await page.locator('.ttt-cell').count()
    ai_first = await page.evaluate("() => [...document.querySelectorAll('.ttt-cell')].map((c,i)=>c.innerHTML.includes('<line')?'X':(c.innerHTML.includes('<circle')?'O':'')).join('')")
    sub = await page.locator('[data-role="turnSub"]').inner_text()
    report('틱택토 O 선택 시 AI(X) 선공', 'X' in ai_first and sub.startswith('O') and '나' in sub, (ai_first, sub))
    # 패널에서 X로 변경 → 내가 선공(빈 판)
    await page.locator('[data-role="sideSeg"] [data-side="X"]').click(); await page.wait_for_timeout(300)
    state = await page.evaluate("() => [...document.querySelectorAll('.ttt-cell')].map(c=>c.innerHTML).filter(Boolean).length")
    sub2 = await page.locator('[data-role="turnSub"]').inner_text()
    report('틱택토 X 선택 시 내가 선공', state == 0 and sub2.startswith('X') and '나' in sub2, (state, sub2))
    # 2인용에서는 내 말 선택 카드 숨김
    await page.locator('[data-mode="2p"]').click(); await page.wait_for_timeout(300)
    report('틱택토 2인용에서는 내 말 선택 숨김', await page.locator('[data-role="sideCard"]').is_hidden())

    # Omok
    await go(page, 'omok', 600)
    await page.locator('.bp-overlay .btn', has_text='백 · AI 먼저').click(); await page.wait_for_timeout(900)
    stones = await page.evaluate("() => [...document.querySelectorAll('[data-role=stones] circle')].map(c=>c.getAttribute('fill'))")
    sub = await page.locator('[data-role="turnSub"]').inner_text()
    report('오목 백 선택 시 AI(흑) 선공', len(stones) == 1 and 'okBlack' in stones[0] and sub.startswith('백') and '나' in sub, (len(stones), stones, sub))
    await page.locator('[data-role="sideSeg"] [data-side="X"]').click(); await page.wait_for_timeout(300)
    st0 = await page.locator('[data-role="stones"] circle').count()
    sub2 = await page.locator('[data-role="turnSub"]').inner_text()
    report('오목 흑 선택 시 내가 선공', st0 == 0 and sub2.startswith('흑') and '나' in sub2, (st0, sub2))
    # 센터에 흑 두면 AI가 백으로 응수
    box = await page.locator('svg[data-role="board"]').bounding_box()
    cx = box['x'] + box['width'] * (15 + 7*30) / 450; cy = box['y'] + box['height'] * (15 + 7*30) / 450
    await page.mouse.click(cx, cy); await page.wait_for_timeout(1200)
    st = await page.evaluate("""() => [...document.querySelectorAll('[data-role=stones] circle')].map(c=>({x:+c.getAttribute('cx'), y:+c.getAttribute('cy'), fill:c.getAttribute('fill')}))""")
    black = [s for s in st if 'okBlack' in s['fill']]; white = [s for s in st if 'okWhite' in s['fill']]
    ok_reply = len(st) == 2 and len(black) == 1 and len(white) == 1
    if ok_reply:
        bc, br = (black[0]['x']-15)/30, (black[0]['y']-15)/30
        c2, r2 = (white[0]['x']-15)/30, (white[0]['y']-15)/30
        near = max(abs(c2-bc), abs(r2-br)) <= 2.01
        ok_reply = ok_reply and bc == 7 and br == 7 and near
    report('오목 내 흑 착수 후 AI 백 응수(가까운 자리)', ok_reply, [(round((s['x']-15)/30,1), round((s['y']-15)/30,1), 'B' if 'okBlack' in s['fill'] else 'W') for s in st])
    await page.screenshot(path=SHOTS + '/09-omok-game-1180x690.png')

    # Chess
    await go(page, 'chess', 600)
    await page.locator('.bp-overlay .btn', has_text='흑 · AI 먼저').click(); await page.wait_for_timeout(1800)
    last = await page.locator('.ch-sq.last').count()
    sub = await page.locator('[data-role="turnSub"]').inner_text()
    report('체스 흑 선택 시 AI(백) 선공', last == 2 and sub.startswith('흑') and '나' in sub, (last, sub))
    await page.locator('[data-role="sideSeg"] [data-side="w"]').click(); await page.wait_for_timeout(400)
    last0 = await page.locator('.ch-sq.last').count()
    sub2 = await page.locator('[data-role="turnSub"]').inner_text()
    report('체스 백 선택 시 내가 선공', last0 == 0 and sub2.startswith('백') and '나' in sub2, (last0, sub2))
    await page.locator('.ch-sq[data-sq="52"]').click(); await page.wait_for_timeout(150)
    await page.locator('.ch-sq[data-sq="36"]').click(); await page.wait_for_timeout(1800)
    last2 = await page.locator('.ch-sq.last').count()
    report('체스 내 백 착수 후 AI 응수', last2 == 2, last2)
    await page.screenshot(path=SHOTS + '/10-chess-game-1180x690.png')

# ---------- 7. omok AI ----------
async def test_omok_ai(page):
    await go(page, 'omok', 700)
    res = await page.evaluate("""() => {
      const AI = BP._omokAI; const N=15;
      const mk = () => Array.from({length:N}, ()=>Array(N).fill(''));
      const put = (b, list, p) => list.forEach(([r,c]) => b[r][c] = p);
      const at = (mv) => mv ? [mv.r, mv.c] : null;
      const out = {};
      // 0 empty
      out.empty = ['easy','normal','hard'].map(lv => at(AI.choose(mk(), 'O', lv)));
      // 1 X four open ends
      let b = mk(); put(b, [[7,3],[7,4],[7,5],[7,6]], 'X');
      out.fourBlock = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      // 2 X four edge (only block 7,4)
      b = mk(); put(b, [[7,0],[7,1],[7,2],[7,3]], 'X');
      out.edgeBlock = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      // 3 X open three
      b = mk(); put(b, [[7,3],[7,4],[7,5]], 'X');
      out.open3Block = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      // 4 X broken three X X _ X
      b = mk(); put(b, [[7,2],[7,3],[7,5]], 'X');
      out.broken3Block = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      // 5 O four → win
      b = mk(); put(b, [[7,3],[7,4],[7,5],[7,6]], 'O');
      out.win = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      // 6 O open three with X far
      b = mk(); put(b, [[7,3],[7,4],[7,5]], 'O'); put(b, [[0,0]], 'X');
      out.open3Atk = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      // 7 random noise test easy 40 trials near center
      const badMoves = [];
      for (let k=0;k<60;k++) {
        b = mk(); b[7][7] = 'X';
        const mv = AI.choose(b, 'O', 'easy');
        if (!mv || Math.max(Math.abs(mv.r-7), Math.abs(mv.c-7)) > 2) badMoves.push(at(mv));
      }
      out.easyNonsense = badMoves.slice(0,5);
      // 8 easy open three 25 trials must block ends
      const missed = [];
      for (let k=0;k<30;k++) {
        b = mk(); put(b, [[7,3],[7,4],[7,5]], 'X');
        const mv = AI.choose(b, 'O', 'easy');
        if (!mv || !((mv.r===7&&mv.c===2)||(mv.r===7&&mv.c===6))) missed.push(at(mv));
      }
      out.easyMissOpen3 = missed.slice(0,5);
      // 9 easy four block 30 trials
      const missed4 = [];
      for (let k=0;k<30;k++) {
        b = mk(); put(b, [[7,0],[7,1],[7,2],[7,3]], 'X');
        const mv = AI.choose(b, 'O', 'easy');
        if (!mv || !(mv.r===7&&mv.c===4)) missed4.push(at(mv));
      }
      out.easyMissEdgeFour = missed4.slice(0,5);
      // 10 double own open three? O has open three on col 3 and X has open two? hard should create open four
      b = mk(); put(b, [[7,3],[7,4]], 'O'); put(b, [[5,3],[5,4]], 'X');
      out.mixed = ['easy','normal','hard'].map(lv => at(AI.choose(b, 'O', lv)));
      return out;
    }""")
    def chk(name, cond, detail=''): report(name, cond, detail)
    chk('오목 AI 빈 판 → 중앙(7,7)', all(m == [7,7] for m in res['empty']), res['empty'])
    chk('오목 AI 4목 즉시 승리', all(m in ([7,2],[7,7]) for m in res['win']), res['win'])
    chk('오목 AI 4목 방어(열린 끝)', all(m in ([7,2],[7,7]) for m in res['fourBlock']), res['fourBlock'])
    chk('오목 AI 4목 방어(한쪽 끝)', all(m == [7,4] for m in res['edgeBlock']), res['edgeBlock'])
    chk('오목 AI 열린 3목 방어(전 난이도)', all(m in ([7,2],[7,6]) for m in res['open3Block']), res['open3Block'])
    chk('오목 AI 망가진 3목(X X _ X) 방어', all(m == [7,4] for m in res['broken3Block']), res['broken3Block'])
    chk('오목 AI 내 열린 3목 → 열린 4목 공격', all(m in ([7,2],[7,6]) for m in res['open3Atk']), res['open3Atk'])
    chk('오목 AI 쉬움 엉뚱한 착수 없음(60회)', len(res['easyNonsense']) == 0, res['easyNonsense'])
    chk('오목 AI 쉬움 열린 3목 방어 30회 누락 0', len(res['easyMissOpen3']) == 0, res['easyMissOpen3'])
    chk('오목 AI 쉬움 4목 방어 30회 누락 0', len(res['easyMissEdgeFour']) == 0, res['easyMissEdgeFour'])
    chk('오목 AI 혼합 국면 정상 착수', all(m is not None for m in res['mixed']), res['mixed'])

# ---------- 8. rushhour ----------
async def test_rushhour(page):
    await go(page, 'rushhour', 700)
    r = await page.evaluate("""() => {
      const red=document.querySelector('.rush-car.red');
      const svg=red && red.querySelector('svg.red-car-svg');
      if(!svg) return {ok:false};
      // 헤드라이트(노란 원)가 차체 중앙보다 오른쪽인지
      const head=[...svg.querySelectorAll('circle')].find(c=>c.getAttribute('fill')==='#ffe066');
      const vb=svg.getAttribute('viewBox').split(' ').map(Number);
      const box=svg.getBoundingClientRect(); const rb=red.getBoundingClientRect();
      return {ok:true, headX: head ? +head.getAttribute('cx') : null, mid: vb[2]/2, hasEmoji: red.innerText.includes('🚗'), svgInside: box.left>=rb.left-1 && box.right<=rb.right+1 && box.top>=rb.top-1 && box.bottom<=rb.bottom+1};
    }""")
    report('러시아워 빨간 차 오른쪽(→) 방향 SVG', r.get('ok') and r.get('headX',0) > r.get('mid',0) and not r.get('hasEmoji') and r.get('svgInside'), r)
    # 홈 카드에도 확인? 게임 내 출구 오른쪽
    ex = await page.locator('.rush-exit').bounding_box(); lot = await page.locator('.rush-lot').bounding_box()
    report('러시아워 출구가 오른쪽', ex and ex['x'] > lot['x'] + lot['width'] - 5, (ex, lot))
    await page.screenshot(path=SHOTS + '/11-rushhour-1180x690.png')

# ---------- 9. reset all ----------
async def test_reset(page):
    # 테스트용 기록 심기(여러 게임 진행률/전적 + 오늘 놀이 2분) — 페이지 스크립트보다 먼저 심어야 pagehide에 덮어쓰이지 않음
    await page.context.add_init_script("""(() => {
      const st = { v:1, progress: { maze:{ easy:[0,1,2] }, pair:{ easy:[0] }, train:{ normal:[0,1] } }, records: { tictactoe:{ easy:{w:2,l:1,d:0}, normal:{w:1,l:0,d:0} }, omok:{ hard:{w:3,l:2,d:1} }, chess:{ easy:{w:1,l:1,d:0} } } };
      localStorage.setItem('bp_v1', JSON.stringify(st));
      const d = new Date(); const pad = n => (n<10?'0':'')+n;
      localStorage.setItem('bp_today_v1', JSON.stringify({ todayISO: d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()), ms: 125000 }));
    })();""")
    await go(page, None, 900)
    before_card = await page.locator('.gcard[data-game="maze"] .pg[data-hp="maze:easy"] b').inner_text()
    before_today = await page.locator('[data-bp-today]').inner_text()
    report('초기화 전 기록 표시', '3' in before_card and '2분' in before_today, (before_card, before_today))
    # 취소
    await page.locator('[data-role="resetAll"]').click(); await page.wait_for_timeout(250)
    modal = await overlay_title(page)
    await page.screenshot(path=SHOTS + '/12-reset-confirm-1180x690.png')
    report('전체 기록 초기화 확인 창', modal is not None and '초기화' in modal, modal)
    await page.locator('.bp-overlay .btn.ghost').click(); await page.wait_for_timeout(200)
    after_cancel = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1')).progress.maze.easy.length")
    report('초기화 취소 시 기록 유지', after_cancel == 3, after_cancel)
    # 확인
    await page.locator('[data-role="resetAll"]').click(); await page.wait_for_timeout(250)
    await page.locator('.bp-overlay .btn.warm').click(); await page.wait_for_timeout(500)
    after = await page.evaluate("""() => { const s=JSON.parse(localStorage.getItem('bp_v1')||'{}'); const t=JSON.parse(localStorage.getItem('bp_today_v1')||'{}');
      const nonzero=[...document.querySelectorAll('.gcard .pg b')].filter(b=>!/^0/.test(b.textContent)).length;
      const rec=[...document.querySelectorAll('.gcard .om b')].filter(b=>/[1-9]/.test(b.textContent)).length;
      return { prog: s.progress, rec: s.records, todayMs: t.ms, cardNonzero: nonzero, recNonzero: rec, todayTxt: document.querySelector('[data-bp-today]').textContent }; }""")
    report('전체 기록 초기화 후 진행률·전적·오늘 시간 0', all(len(v)==0 for g in after['prog'].values() for v in g.values()) and all(len(v)==0 for g in after['rec'].values() for v in g.values()) and after['todayMs'] == 0 and after['cardNonzero'] == 0 and after['recNonzero'] == 0 and after['todayTxt'] == '0분', after)

# ---------- 10. offline SW ----------
async def test_offline(page, browser):
    # 새 컨텍스트(캐시 비어 있음)로 SW 설치 → 오프라인 재로딩
    ctx = await browser.new_context(viewport={'width':1180,'height':690})
    p2 = await ctx.new_page(); errs = []
    p2.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    p2.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
    await p2.goto(BASE, wait_until='load')
    try:
        await p2.wait_for_function("() => document.getElementById('offTxt') && document.getElementById('offTxt').textContent.indexOf('오프라인 준비 완료') >= 0", timeout=15000)
        ready = True
    except Exception:
        ready = False
    keys = await p2.evaluate("async () => { const ks = await caches.keys(); const c = await caches.open('bp-cache-v2'); const reqs = await c.keys(); return {ks, urls: reqs.map(r=>r.url), hasPair: reqs.some(r=>/pair-levels\\.js$/.test(r.url))}; }")
    report('Service Worker bp-cache-v2 설치·필수 파일 캐시', ready and 'bp-cache-v2' in keys['ks'] and 'bp-cache-v1' not in keys['ks'] and keys['hasPair'], (ready, keys['ks'], len(keys['urls']), keys['hasPair']))
    await ctx.set_offline(True)
    try:
        await p2.reload(wait_until='load'); await p2.wait_for_timeout(1200)
        cards = await p2.locator('.gcard').count()
        title = await p2.title()
        await p2.goto(BASE + '#/pair'); await p2.wait_for_timeout(700)
        pair_cells = await p2.locator('.pc-cell').count()
        await p2.goto(BASE + '#/memory'); await p2.wait_for_timeout(500)
        mem_prev = await p2.locator('.mcard.face.preview').count()
        report('오프라인 재로딩 후 홈·짝잇기·짝맞추기 동작', cards == 12 and '두뇌' in title and pair_cells == 25 and mem_prev == 16 and len(errs) == 0, (cards, pair_cells, mem_prev, errs[:3]))
    except Exception as e:
        report('오프라인 재로딩 후 동작', False, str(e))
    await ctx.set_offline(False)
    await ctx.close()

# ---------- 11. viewports ----------
async def test_viewports(browser):
    games = ['maze','sudoku','memory','spot','train','pair','odd','pattern','tictactoe','omok','chess','rushhour']
    allok = True; details = []
    for (w,h) in [(1180,690),(1024,660),(1280,800)]:
        ctx = await browser.new_context(viewport={'width':w,'height':h})
        p = await ctx.new_page(); errs = []
        p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        p.on('pageerror', lambda e: errs.append('PAGEERR ' + str(e)))
        await p.goto(BASE, wait_until='load'); await p.wait_for_timeout(900)
        chk = await p.evaluate(CHECK_JS)
        if chk['out'] or chk['sw'] > w or chk['sh'] > h: allok = False; details.append((w,h,'home',chk['out'][:2],chk['sw'],chk['sh']))
        for g in games:
            await p.goto(BASE + '#/' + g); await p.wait_for_timeout(550)
            chk = await p.evaluate(CHECK_JS)
            if chk['out'] or chk['sw'] > w or chk['sh'] > h: allok = False; details.append((w,h,g,chk['out'][:2],chk['sw'],chk['sh']))
        # 6x6 memory, 7x7 pair, 6x6 train, 1280 etc
        await p.goto(BASE + '#/memory'); await p.wait_for_timeout(300); await p.locator('[data-diff="hard"]').click(); await p.wait_for_timeout(350)
        chk = await p.evaluate(CHECK_JS)
        if chk['out'] or chk['sw'] > w or chk['sh'] > h: allok = False; details.append((w,h,'memory-hard',chk['out'][:2]))
        await p.goto(BASE + '#/pair'); await p.wait_for_timeout(300); await p.locator('[data-diff="hard"]').click(); await p.wait_for_timeout(350)
        chk = await p.evaluate(CHECK_JS)
        if chk['out'] or chk['sw'] > w or chk['sh'] > h: allok = False; details.append((w,h,'pair-hard',chk['out'][:2]))
        await p.goto(BASE + '#/train'); await p.wait_for_timeout(300); await p.locator('[data-diff="hard"]').click(); await p.wait_for_timeout(350)
        chk = await p.evaluate(CHECK_JS)
        if chk['out'] or chk['sw'] > w or chk['sh'] > h: allok = False; details.append((w,h,'train-hard',chk['out'][:2]))
        if errs: allok = False; details.append((w,h,'errors',errs[:3]))
        if (w,h) == (1180,690): await p.screenshot(path=SHOTS + '/01-home-1180x690.png')
        if (w,h) == (1024,660): await p.screenshot(path=SHOTS + '/02-home-1024x660.png')
        if (w,h) == (1280,800): await p.screenshot(path=SHOTS + '/02b-home-1280x800.png')
        await ctx.close()
    report('3개 뷰포트(1180×690·1024×660·1280×800) 넘침 0·콘솔 오류 0', allok, details[:8])

async def main():
    import os
    os.makedirs(SHOTS, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        ctx = await b.new_context(viewport={'width':1180,'height':690})
        page = await ctx.new_page()
        errs = []
        page.on('console', lambda m: errs.append('CONSOLE: ' + m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('PAGEERROR: ' + str(e)))
        await test_home(page)
        await test_maze(page)
        await test_memory(page)
        await test_train(page)
        await test_pair(page)
        await test_side(page)
        await test_omok_ai(page)
        await test_rushhour(page)
        await test_reset(page)
        report('기능 테스트 콘솔 오류 0', len(errs) == 0, errs[:5])
        await test_offline(page, b)
        await test_viewports(b)
        await b.close()
    fails = [r for r in results if not r[1]]
    print('\n===== SUMMARY: %d PASS / %d FAIL =====' % (len(results) - len(fails), len(fails)))
    for r in fails: print('FAIL:', r[0], r[2])
    sys.exit(0 if not fails else 1)

if __name__ == '__main__':
    asyncio.run(main())
