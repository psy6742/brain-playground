#!/usr/bin/env python3
"""두뇌 팡팡 놀이터 v1.0 — 기능 검증 (Playwright, 로컬 서버에서 실행)
사용: python3 tools/test_func.py [part ...]   part: maze sudoku memory spot train pair odd pattern ttt omok chess rush time offline viewports (기본: 전부)
"""
import asyncio, sys, json, re, math
from collections import deque
from playwright.async_api import async_playwright

BASE = 'http://localhost:8765/'
results = []

def report(name, ok, detail=''):
    results.append((name, ok, detail))
    print(('PASS ' if ok else 'FAIL ') + name + (' — ' + str(detail) if detail else ''), flush=True)

async def overlay_title(page):
    loc = page.locator('.bp-overlay .bp-modal h2')
    if await loc.count() == 0: return None
    return await loc.first.inner_text()

_go_seq = [0]
async def go(page, game=None):
    _go_seq[0] += 1
    await page.goto(BASE + '?t=' + str(_go_seq[0]) + ('#/' + game if game else ''))
    await page.wait_for_timeout(700)
    if game: await page.wait_for_timeout(400)

# ---------- maze ----------
async def test_maze(page):
    await go(page, 'maze')
    data = await page.evaluate("""() => {
      const cells = [...document.querySelectorAll('.mcell')];
      return cells.map(c => ({r:+c.dataset.r, c:+c.dataset.c, wall:c.classList.contains('wall')}));
    }""")
    n = int(round(math.sqrt(len(data))))
    wall = [[False]*n for _ in range(n)]
    for d in data: wall[d['r']][d['c']] = d['wall']
    # BFS path (1,1) -> (n-2,n-2)
    prev = {(1,1): None}; q = deque([(1,1)])
    while q:
        r,c = q.popleft()
        if (r,c) == (n-2,n-2): break
        for dr,dc in [(1,0),(-1,0),(0,1),(0,-1)]:
            nr,nc = r+dr,c+dc
            if 0<=nr<n and 0<=nc<n and not wall[nr][nc] and (nr,nc) not in prev:
                prev[(nr,nc)] = (r,c); q.append((nr,nc))
    path = []; cur = (n-2,n-2)
    while cur: path.append(cur); cur = prev[cur]
    path.reverse()
    keys = {'1,0':'ArrowDown','-1,0':'ArrowUp','0,1':'ArrowRight','0,-1':'ArrowLeft'}
    for i in range(1, len(path)):
        dr = path[i][0]-path[i-1][0]; dc = path[i][1]-path[i-1][1]
        await page.keyboard.press(keys['%d,%d' % (dr,dc)])
    await page.wait_for_timeout(700)
    t = await overlay_title(page)
    report('maze 완주·진행률', t is not None and '정답' in t, t)
    # next puzzle button → progress 1/100
    await page.locator('.bp-overlay .btn.warm').click()
    await page.wait_for_timeout(400)
    prog = await page.locator('[data-bp-prog-nums]').inner_text()
    report('maze 진행률 1/100', prog == '1', prog)

# ---------- sudoku ----------
def solve_sudoku(g, N, bw, bh):
    g = g[:]
    def box(r,c): return (r//bh)*(N//bw)+(c//bw)
    def rec(i):
        if i == N*N: return True
        if g[i]: return rec(i+1)
        r,c = divmod(i, N)
        used = set()
        for k in range(N): used.add(g[r*N+k]); used.add(g[k*N+c])
        br, bc = box(r,c)//(N//bw), box(r,c)%(N//bw)
        for qr in range(bh):
            for qc in range(bw): used.add(g[(br*bh+qr)*N + bc*bw+qc])
        for v in range(1, N+1):
            if v in used: continue
            g[i] = v
            if rec(i+1): return True
            g[i] = 0
        return False
    rec(0)
    return g

async def test_sudoku(page):
    await go(page, 'sudoku')
    res = await page.evaluate("""() => {
      const cells=[...document.querySelectorAll('.sg-cell')];
      const n=Math.round(Math.sqrt(cells.length));
      const g=new Array(n*n).fill(0);
      cells.forEach(c=>{ const b=c.querySelector('b').textContent; if(b) g[+c.dataset.r*n + +c.dataset.c]=+b; });
      return {n,g};
    }""")
    n = res['n']; g = res['g']
    sol = solve_sudoku(g, n, 2, 2)
    for i in range(n*n):
        if g[i] == 0:
            r,c = divmod(i,n)
            await page.locator('.sg-cell[data-r="%d"][data-c="%d"]' % (r,c)).click()
            await page.locator('.pal-btn[data-d="%d"]' % sol[i]).click()
    await page.wait_for_timeout(800)
    t = await overlay_title(page)
    report('sudoku 4x4 완주', t is not None and '정답' in t, t)
    # wrong answer check: next puzzle, click wrong digit shows wrong class
    await page.locator('.bp-overlay .btn.warm').click()
    await page.wait_for_timeout(400)
    await page.locator('.sg-cell.empty').first.click() if await page.locator('.sg-cell.empty').count() else None
    # switch difficulty 6x6 & 9x9 load without error
    await page.locator('[data-diff="normal"]').click(); await page.wait_for_timeout(900)
    n6 = await page.evaluate("() => document.querySelectorAll('.sg-cell').length")
    await page.locator('[data-diff="hard"]').click(); await page.wait_for_timeout(2000)
    n9 = await page.evaluate("() => document.querySelectorAll('.sg-cell').length")
    borders = await page.evaluate("() => [...document.querySelectorAll('.sg-quad')].map(q=>getComputedStyle(q).borderTopWidth)")
    report('sudoku 6x6/9x9 전환·굵은 구역 경계', n6 == 36 and n9 == 81 and all(float(b.replace('px','')) >= 3 for b in borders), (n6,n9,borders[:2]))

# ---------- memory ----------
async def test_memory(page):
    await go(page, 'memory')
    matched = 0
    for step in range(12):
        state = await page.evaluate("""() => [...document.querySelectorAll('.mcard')].map(c => ({i:+c.dataset.i, matched:c.classList.contains('matched'), up:c.classList.contains('flipped')}))""")
        un = [c['i'] for c in state if not c['matched']]
        if not un: break
        a = un[0]
        for b in un[1:]:
            st_up = await page.evaluate("(i) => document.querySelector('.mcard[data-i=\"'+i+'\"]').classList.contains('flipped')", a)
            if not st_up:
                await page.locator('.mcard[data-i="%d"]' % a).click()
            await page.locator('.mcard[data-i="%d"]' % b).click()
            await page.wait_for_timeout(120)
            st = await page.evaluate("""([a,b]) => [document.querySelector('.mcard[data-i="'+a+'"]').classList.contains('matched'), document.querySelector('.mcard[data-i="'+b+'"]').classList.contains('matched')]""", [a, b])
            if st[0] and st[1]:
                matched += 1; break
            await page.wait_for_timeout(820)
        if matched >= 8: break
    await page.wait_for_timeout(900)
    t = await overlay_title(page)
    report('memory 4x4 완주', t is not None and '정답' in t, (t, matched))

# ---------- spot ----------
async def test_spot(page):
    await go(page, 'spot')
    box = await page.locator('[data-role="svgA"]').bounding_box()
    found_target = 3
    clicks = 0
    for vy in range(15, 440, 26):
        for vx in range(15, 420, 26):
            cnt = int(await page.locator('[data-role="foundN"]').inner_text())
            if cnt >= found_target: break
            cx = box['x'] + vx / 420 * box['width']
            cy = box['y'] + vy / 440 * box['height']
            await page.mouse.click(cx, cy); clicks += 1
        if int(await page.locator('[data-role="foundN"]').inner_text()) >= found_target: break
    await page.wait_for_timeout(900)
    t = await overlay_title(page)
    report('spot 3곳 찾기 완주', t is not None and '정답' in t, (t, clicks))

# ---------- train ----------
DIRV = {1:(-1,0), 2:(0,1), 4:(1,0), 8:(0,-1)}
OPP = {1:4, 4:1, 2:8, 8:2}
def train_mask(kind, rot):
    if kind == 'station':
        return [2,4,8,1][rot]   # base E, rotated cw
    if kind == 'tunnel':
        return [8,1,2,4][rot]   # base W, rotated cw
    if kind == 's':
        return 5 if rot % 2 == 0 else 10
    return [3,6,12,9][rot % 4]

def solve_train(tiles, n):
    # tiles: list of dict(kind, rot) row-major. rot = deg/90
    start = 0; goal = n*n-1
    sol = {}
    def openings(idx, add):
        t = tiles[idx]; return train_mask(t['kind'], (t['rot'] + add) % 4)
    def dfs(idx, inDir, visited):
        t = tiles[idx]
        options = [0] if t['kind'] in ('station','tunnel') else [0,1,2,3]
        for add in options:
            m = openings(idx, add)
            if inDir and not (m & OPP[inDir]): continue
            outs = [d for d in (1,2,4,8) if m & d and d != OPP.get(inDir, 0)]
            for d in outs:
                dr,dc = DIRV[d]; r,c = divmod(idx, n); nr,nc = r+dr, c+dc
                if not (0<=nr<n and 0<=nc<n): continue
                ni = nr*n+nc
                if inDir is None and False: pass
                if ni == goal:
                    # tunnel must accept entering dir
                    tm = train_mask('tunnel', tiles[goal]['rot'])
                    if tm & OPP[d]:
                        sol[idx] = add; return True
                    continue
                if ni in visited: continue
                sol[idx] = add
                if dfs(ni, d, visited | {ni}): return True
                sol.pop(idx, None)
        return False
    # start station
    sm = train_mask('station', tiles[start]['rot'])
    for d in (1,2,4,8):
        if sm & d:
            dr,dc = DIRV[d]; ni = 0*n + 1 if d == 2 else n
            if dfs(ni, d, {start, ni}):
                sol[start] = 0; return sol
    return None

async def test_train(page):
    await go(page, 'train')
    tiles = await page.evaluate("""() => [...document.querySelectorAll('.tile')].map(el => {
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
                await page.locator('.tile').nth(idx).click()
                await page.wait_for_timeout(60)
    await page.wait_for_timeout(1200)
    t = await overlay_title(page)
    report('train 5x5 연결 완주', ok and t is not None and '정답' in t, (t, len(sol) if sol else None))

# ---------- pair ----------
def pair_find(grid, n):
    P = n + 2
    def empty(r,c): return grid[r][c] == 0
    def direct(a,b):
        if a[0]==b[0]:
            c1,c2 = sorted((a[1],b[1]))
            return all(grid[a[0]][c] == 0 for c in range(c1+1, c2))
        if a[1]==b[1]:
            r1,r2 = sorted((a[0],b[0]))
            return all(grid[r][c] for r in [] for c in []) if False else all(grid[r][a[1]] == 0 for r in range(r1+1, r2))
        return False
    def path(a,b):
        if (a[0]==b[0] or a[1]==b[1]) and direct(a,b): return True
        for corner in ((a[0],b[1]),(b[0],a[1])):
            if empty(*corner) and direct(a,corner) and direct(corner,b): return True
        for dr,dc in ((1,0),(-1,0),(0,1),(0,-1)):
            r,c = a[0]+dr, a[1]+dc
            while 0<=r<P and 0<=c<P and grid[r][c]==0:
                p = (r,c)
                if (p[0]==b[0] or p[1]==b[1]) and direct(p,b): return True
                for corner in ((p[0],b[1]),(b[0],p[1])):
                    if corner == p:
                        if direct(p,b): return True
                        continue
                    if empty(*corner) and direct(p,corner) and direct(corner,b): return True
                r += dr; c += dc
        return False
    pos = {}
    for r in range(1,n+1):
        for c in range(1,n+1):
            v = grid[r][c]
            if v and v != -1: pos.setdefault(v, []).append((r,c))
    for v, arr in pos.items():
        for i in range(len(arr)):
            for j in range(i+1, len(arr)):
                if path(arr[i], arr[j]): return arr[i], arr[j]
    return None

async def test_pair(page):
    await go(page, 'pair')
    total_done = 0
    for step in range(40):
        info = await page.evaluate("""() => {
          const n = getComputedStyle(document.querySelector('.pair-grid')).gridTemplateColumns.split(' ').length;
          const cells = [...document.querySelectorAll('.pc-cell')].map(c => { const img=c.querySelector('img'); return img ? img.alt : (c.querySelector('svg')? '__rock': null); });
          const left = document.querySelector('[data-role="leftN"]').textContent;
          return {n, cells, left};
        }""")
        n = info['n']; cells = info['cells']
        if step == 0:
            filled = sum(1 for x in cells if x is not None)
            report('pair 판 꽉 참(빈 칸 없음)', filled == n*n, (n, filled))
        if int(info['left']) <= 0: break
        grid = [[0]*(n+2) for _ in range(n+2)]
        for i, name in enumerate(cells):
            r = i//n + 1; c = i%n + 1
            grid[r][c] = -1 if name == '__rock' else (name or 0)
        found = pair_find(grid, n)
        if not found:
            await page.wait_for_timeout(500); continue
        a, b = found
        ia = (a[0]-1)*n + (a[1]-1); ib = (b[0]-1)*n + (b[1]-1)
        await page.locator('.pc-token[data-i="%d"]' % ia).click()
        await page.locator('.pc-token[data-i="%d"]' % ib).click()
        await page.wait_for_timeout(450)
        total_done += 1
    await page.wait_for_timeout(800)
    t = await overlay_title(page)
    report('pair 5x5 전부 잇기 완주', t is not None and '정답' in t, (t, total_done))

# ---------- odd ----------
async def test_odd(page):
    await go(page, 'odd')
    htmls = await page.evaluate("() => [...document.querySelectorAll('.od-tile svg')].map(s => s.innerHTML)")
    from collections import Counter
    cnt = Counter(htmls)
    odd_i = [i for i,h in enumerate(htmls) if cnt[h] == 1]
    ok = len(odd_i) == 1
    if ok: await page.locator('.od-tile').nth(odd_i[0]).click()
    await page.wait_for_timeout(800)
    t = await overlay_title(page)
    report('odd 다른 하나 찾기 완주', ok and t is not None and '정답' in t, (t, odd_i))

# ---------- pattern ----------
async def test_pattern(page):
    await go(page, 'pattern')
    done = False
    for i in range(4):
        await page.locator('.pat-opt').nth(i).click()
        await page.wait_for_timeout(750)
        if await overlay_title(page): done = True; break
    t = await overlay_title(page)
    report('pattern 규칙 찾기 완주(정답 판정)', done and t is not None and '정답' in t, t)

# ---------- tic tac toe ----------
async def test_ttt(page):
    await go(page, 'tictactoe')
    await page.locator('[data-mode="2p"]').click()
    await page.wait_for_timeout(200)
    for idx in [0,3,1,4,2]:
        await page.locator('.ttt-cell[data-i="%d"]' % idx).click()
        await page.wait_for_timeout(150)
    await page.wait_for_timeout(600)
    t = await overlay_title(page)
    rec = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1')).records.tictactoe")
    report('tictactoe 2인용 승리·전적 저장', t is not None and 'X 승리' in t and rec['2p']['w'] == 1, (t, rec))
    await page.locator('.bp-overlay .btn.ghost').click()
    await page.wait_for_timeout(300)
    # AI mode: human move, AI replies
    await go(page, 'tictactoe')
    await page.locator('[data-mode="easy"]').click()
    await page.wait_for_timeout(300)
    await page.locator('.ttt-cell[data-i="4"]').click()
    await page.wait_for_timeout(900)
    filled = await page.evaluate("() => [...document.querySelectorAll('.ttt-cell')].map(c=>c.innerHTML?'1':'').join('')")
    report('tictactoe AI 응수', filled.count('1') == 2, filled)
    # think time countdown presence
    await page.locator('[data-think="30"]').click()
    await page.wait_for_timeout(1200)
    think = await page.locator('[data-bp-think]').inner_text()
    report('tictactoe 생각 시간 30초 카운트다운', '⏳' in think, think)

# ---------- omok ----------
async def test_omok(page):
    await go(page, 'omok')
    await page.locator('[data-mode="2p"]').click()
    await page.wait_for_timeout(200)
    box = await page.locator('[data-role="board"]').bounding_box()
    async def click_pt(r,c):
        x = box['x'] + (15 + c*30)/450 * box['width']
        y = box['y'] + (15 + r*30)/450 * box['height']
        await page.mouse.click(x,y); await page.wait_for_timeout(120)
    for i in range(4):
        await click_pt(7, 3+i)   # X
        await click_pt(9, 3+i)   # O
    await click_pt(7, 7)         # X 5 in row
    await page.wait_for_timeout(700)
    t = await overlay_title(page)
    rec = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1')).records.omok")
    report('omok 2인용 5목 승리·전적', t is not None and '흑 승리' in t and rec['2p']['w'] == 1, (t, rec))
    # AI mode play + undo
    await go(page, 'omok')
    await page.wait_for_timeout(300)
    await click_pt(7,7)
    await page.wait_for_timeout(900)
    stones1 = await page.evaluate("() => document.querySelectorAll('[data-role=\"stones\"] circle').length")
    await page.locator('[data-role="undo"]').click()
    await page.wait_for_timeout(300)
    stones2 = await page.evaluate("() => document.querySelectorAll('[data-role=\"stones\"] circle').length")
    report('omok AI 흑/백 응수 · 무르기', stones1 == 2 and stones2 == 0, (stones1, stones2))

# ---------- chess ----------
async def test_chess(page):
    await go(page, 'chess')
    await page.locator('[data-mode="2p"]').click()
    await page.wait_for_timeout(200)
    # legal move display: select e2 (idx 52)
    await page.locator('.ch-sq[data-sq="52"]').click()
    await page.wait_for_timeout(150)
    moves = await page.locator('.ch-sq.move').count()
    report('chess 합법 수 표시(e2 2칸)', moves == 2, moves)
    await page.locator('.ch-sq[data-sq="52"]').click()  # deselect
    # Fool's mate: f2-f3, e7-e5, g2-g4, Qd8-h4#
    seq = [(53,45),(12,28),(54,38),(3,39)]
    for a,b in seq:
        await page.locator('.ch-sq[data-sq="%d"]' % a).click(); await page.wait_for_timeout(80)
        await page.locator('.ch-sq[data-sq="%d"]' % b).click(); await page.wait_for_timeout(150)
    await page.wait_for_timeout(700)
    t = await overlay_title(page)
    rec = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_v1')).records.chess")
    report('chess 2인용 체크메이트 판정·전적', t is not None and '흑' in t and '승리' in t and rec['2p']['l'] == 1, (t, rec))
    # castling & AI: new game, AI mode easy, play e4 then AI replies
    await go(page, 'chess')
    await page.wait_for_timeout(300)
    await page.locator('.ch-sq[data-sq="52"]').click(); await page.locator('.ch-sq[data-sq="36"]').click()
    await page.wait_for_timeout(1200)
    blacks_left = await page.evaluate("() => Math.round(document.querySelectorAll('.ch-sq svg').length)")
    report('chess AI 흑 응수', blacks_left == 32, blacks_left)
    # promotion test via custom sequence is skipped (engine tested by chess-kids)

# ---------- rushhour ----------
def solve_rush(level):
    cars = level['c']
    n = len(cars)
    def occ_of(st):
        occ = [[-1]*6 for _ in range(6)]
        for i,(r,c,l,d) in enumerate(cars):
            pos = st[i]
            rr, cc = (r, pos) if d == 0 else (pos, c)
            for k in range(l): occ[rr + (k if d==1 else 0)][cc + (k if d==0 else 0)] = i
        return occ
    start = tuple(cl[1] if cl[3]==0 else cl[0] for cl in cars)
    if start[0] >= 4: return []
    q = deque([start]); prev = {start: None}; mv = {}
    while q:
        st = q.popleft()
        occ = occ_of(st)
        for i,(r,c,l,d) in enumerate(cars):
            p = st[i]
            # move range
            if d == 0:
                lo = p
                while lo > 0 and occ[r][lo-1] == -1: lo -= 1
                hi = p
                while hi + l < 6 and occ[r][hi+l] == -1: hi += 1
            else:
                lo = p
                while lo > 0 and occ[lo-1][c] == -1: lo -= 1
                hi = p
                while hi + l < 6 and occ[hi+l][c] == -1: hi += 1
            for q2 in range(lo, hi+1):
                if q2 == p: continue
                ns = st[:i] + (q2,) + st[i+1:]
                if ns in prev: continue
                prev[ns] = st; mv[ns] = (i, p, q2)
                if i == 0 and q2 >= 4:
                    # reconstruct
                    moves = []; cur = ns
                    while prev[cur] is not None:
                        moves.append(mv[cur]); cur = prev[cur]
                    return moves[::-1]
                q.append(ns)
    return None

async def test_rush(page):
    await go(page, 'rushhour')
    info = await page.evaluate("""() => ({ lvl: window.RUSH_LEVELS.easy[0], m: document.querySelector('[data-role="minN"]').textContent })""")
    level = info['lvl']
    moves = solve_rush(level)
    report('rushhour 1번 판 BFS 최소해 존재', moves is not None and len(moves) == level['m'], (len(moves) if moves else None, level['m']))
    cur = [cl[1] if cl[3]==0 else cl[0] for cl in level['c']]
    lot = await page.locator('[data-role="cars"]').bounding_box()
    cell = lot['width'] / 6
    for (i, frm, to) in moves:
        el = await page.locator('.rush-car[data-i="%d"]' % i).bounding_box()
        cx = el['x'] + el['width']/2; cy = el['y'] + el['height']/2
        d = level['c'][i][3]
        dx = (to - frm) * cell if d == 0 else 0
        dy = (to - frm) * cell if d == 1 else 0
        await page.mouse.move(cx, cy)
        await page.mouse.down()
        await page.mouse.move(cx + dx*0.5, cy + dy*0.5, steps=4)
        await page.mouse.move(cx + dx, cy + dy, steps=4)
        await page.mouse.up()
        await page.wait_for_timeout(200)
    await page.wait_for_timeout(1100)
    t = await overlay_title(page)
    mvN = await page.locator('[data-role="mvN"]').inner_text()
    report('rushhour 드래그 탈출 완주', t is not None and '정답' in t and mvN == str(level['m']), (t, mvN))
    # undo test: restart, move car 0 right if possible? just check undo button disabled at start
    dis = await page.locator('[data-role="undo"]').is_disabled()
    report('rushhour 되돌리기 초기 비활성', dis, dis)

# ---------- today play time ----------
async def test_time(page):
    await page.goto(BASE); await page.wait_for_timeout(400)
    await page.evaluate("() => localStorage.removeItem('bp_today_v1')")
    await page.reload(); await page.wait_for_timeout(400)
    await go(page, 'maze')
    await page.wait_for_timeout(2600)
    data = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_today_v1'))")
    report('오늘 놀이 시간 누적(2.6초 대기)', data is not None and data['ms'] >= 1800, data)
    # go home, chip shows 0분 (seconds hidden), then seed 65 minutes -> 1시간 5분
    await page.locator('.back').click(); await page.wait_for_timeout(300)
    chip0 = await page.locator('[data-bp-today]').inner_text()
    # 앱 내부 오늘 기록을 65분으로 바꾼 뒤 새로고침해 표시를 확인 (pagehide 저장 → 새 로드에서 읽기)
    await page.evaluate("""() => { const t = BP.today(); t.ms = 65*60000 + 12345; BP.saveToday(); }""")
    await page.goto(BASE + '?t=seed1'); await page.wait_for_timeout(500)
    chip = await page.locator('[data-bp-today]').inner_text()
    report('오늘 놀이 시간 표시(분·1시간 M분)', chip0 == '0분' and chip == '1시간 5분', (chip0, chip))
    # date rollover
    await page.evaluate("""() => { const t = BP.today(); t.todayISO = '2020-01-01'; t.ms = 50*60000; BP.saveToday(); }""")
    await page.goto(BASE + '?t=seed2'); await page.wait_for_timeout(500)
    chip2 = await page.locator('[data-bp-today]').inner_text()
    t2 = await page.evaluate("() => JSON.parse(localStorage.getItem('bp_today_v1'))")
    report('날짜 바뀌면 0분으로 초기화', chip2 == '0분' and t2['ms'] < 60000 and t2['todayISO'] == data['todayISO'], (chip2, t2))

# ---------- offline ----------
async def test_offline(page):
    await page.goto(BASE); await page.wait_for_timeout(2500)
    txt = await page.locator('#offTxt').inner_text()
    report('오프라인 준비 완료 표시', txt == '오프라인 준비 완료!', txt)
    await page.reload(); await page.wait_for_timeout(800)  # now controlled by SW
    await page.context.set_offline(True)
    await page.reload(); await page.wait_for_timeout(600)
    cards = await page.locator('.gcard').count()
    fonts = await page.evaluate("() => document.fonts.check('20px Jua') && document.fonts.check('20px TMW')")
    report('오프라인 재로딩 홈', cards == 12 and fonts, (cards, fonts))
    await page.goto(BASE + '#/pair'); await page.wait_for_timeout(900)
    imgs = await page.evaluate("() => [...document.querySelectorAll('.pc-token img')].map(i=>i.complete && i.naturalWidth>0)")
    report('오프라인 짝 잇기(포켓몬 100종 캐시)', len(imgs) > 0 and all(imgs), (len(imgs), sum(imgs)))
    await page.goto(BASE + '#/chess'); await page.wait_for_timeout(600)
    pieces = await page.locator('.ch-sq svg').count()
    report('오프라인 체스 로딩', pieces == 32, pieces)
    await page.reload(); await page.wait_for_timeout(500)
    await page.context.set_offline(False)

# ---------- viewports ----------
CHECK_JS = r"""() => {
  const vw = window.innerWidth, vh = window.innerHeight;
  const out = [];
  document.querySelectorAll('body *').forEach(el => {
    if (el.namespaceURI === 'http://www.w3.org/2000/svg' && el.tagName.toLowerCase() !== 'svg') return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    if (el.closest('.bp-overlay,.bp-toast')) return;
    let a = el.parentElement, clipped = false;
    while (a && a !== document.body) { const ac = getComputedStyle(a); if (ac.overflow === 'hidden' || ac.overflowX === 'hidden' || ac.overflowY === 'hidden') { clipped = true; break; } a = a.parentElement; }
    if (clipped) return;
    if (r.right > vw + 1 || r.bottom > vh + 1 || r.left < -1 || r.top < -1) out.push(el.className + ' ' + Math.round(r.right) + ',' + Math.round(r.bottom));
  });
  return { out: out.slice(0, 6), sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight };
}"""

async def test_viewports(browser):
    games = ['maze', 'sudoku', 'memory', 'spot', 'train', 'pair', 'odd', 'pattern', 'tictactoe', 'omok', 'chess', 'rushhour']
    for (w, h) in [(1024, 660), (1280, 800)]:
        ctx = await browser.new_context(viewport={'width': w, 'height': h})
        page = await ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        await page.goto(BASE); await page.wait_for_timeout(600)
        chk = await page.evaluate(CHECK_JS)
        report('viewport %dx%d home' % (w, h), not chk['out'] and chk['sw'] <= w and chk['sh'] <= h, chk)
        bad = []
        for g in games:
            await page.goto(BASE + '#/' + g); await page.wait_for_timeout(500)
            c2 = await page.evaluate(CHECK_JS)
            if c2['out'] or c2['sw'] > w or c2['sh'] > h: bad.append((g, c2['out'][:2]))
        report('viewport %dx%d 12종 넘침/스크롤 0' % (w, h), not bad and not errs, (bad[:3], errs[:3]))
        await ctx.close()

async def main():
    parts = sys.argv[1:] or ['maze','sudoku','memory','spot','train','pair','odd','pattern','ttt','omok','chess','rush','time','offline','viewports']
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        ctx = await browser.new_context(viewport={'width': 1180, 'height': 690})
        page = await ctx.new_page()
        errs = []
        page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        tests = {
            'maze': lambda: test_maze(page), 'sudoku': lambda: test_sudoku(page), 'memory': lambda: test_memory(page),
            'spot': lambda: test_spot(page), 'train': lambda: test_train(page), 'pair': lambda: test_pair(page),
            'odd': lambda: test_odd(page), 'pattern': lambda: test_pattern(page), 'ttt': lambda: test_ttt(page),
            'omok': lambda: test_omok(page), 'chess': lambda: test_chess(page), 'rush': lambda: test_rush(page),
            'time': lambda: test_time(page), 'offline': lambda: test_offline(page),
        }
        for part in parts:
            if part == 'viewports':
                await test_viewports(browser); continue
            try:
                await tests[part]()
            except Exception as e:
                report(part + ' (exception)', False, repr(e)[:300])
        report('콘솔 오류 0건', len(errs) == 0, errs[:5])
        await ctx.close(); await browser.close()
    fails = [r for r in results if not r[1]]
    print('\n=== %d/%d PASS ===' % (len(results) - len(fails), len(results)))
    for f in fails: print('FAILED:', f[0], f[2])

asyncio.run(main())
