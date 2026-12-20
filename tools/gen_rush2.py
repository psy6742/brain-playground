#!/usr/bin/env python3
"""러시아워 6x6 퍼즐 생성기 v2 — 비트마스크 + 정수 상태 BFS(빠름) + 병렬.
출력: js/rush-levels.js  window.RUSH_LEVELS = { easy:[{c,m}], normal, hard } 각 100판
"""
import random, json, time, sys
from multiprocessing import Pool

RED = (2, 0, 2, 0)

def precompute(cars):
    n = len(cars)
    ncells = []; masks = []; moves = []
    for r, c, l, d in cars:
        ps = []
        for p in range(0, 7 - l):
            if d == 0:
                m = 0
                for k in range(l): m |= 1 << (r * 6 + p + k)
            else:
                m = 0
                for k in range(l): m |= 1 << ((p + k) * 6 + c)
            ps.append(m)
        ncells.append(len(ps)); masks.append(ps)
        mv = []
        for a in range(len(ps)):
            lst = []
            for b in range(len(ps)):
                if a == b: continue
                lo, hi = (a, b) if a < b else (b, a)
                span = 0
                for k in range(lo, hi + 1): span |= ps[k]
                lst.append((b, span, ps[b]))
            mv.append(lst)
        moves.append(mv)
    return ncells, masks, moves

def min_moves(cars, limit=200000, maxd=70):
    n = len(cars)
    ncells, masks, moves = precompute(cars)
    start = 0; occ0 = 0
    for i, car in enumerate(cars):
        p = car[1] if car[3] == 0 else car[0]
        start |= p << (3 * i); occ0 |= masks[i][p]
    if (start & 7) == 4: return 0
    sh = [3 * i for i in range(n)]
    qst = [start]; qocc = [occ0]; qd = [0]
    head = 0; seen = {start}
    while head < len(qst):
        st = qst[head]; occ = qocc[head]; dist = qd[head]; head += 1
        if dist >= maxd: continue
        for i in range(n):
            p = (st >> sh[i]) & 7
            base = occ ^ masks[i][p]
            si = sh[i]
            for (pos, span, mq) in moves[i][p]:
                if span & base: continue
                if i == 0 and pos == 4: return dist + 1
                nst = st + ((pos - p) << si)
                if nst in seen: continue
                seen.add(nst)
                if len(seen) > limit: return None
                qst.append(nst); qocc.append(base | mq); qd.append(dist + 1)
    return None

def random_puzzle(rng, hard_bias=False):
    if hard_bias:
        n_other = rng.randint(12, 14)
    else:
        n_other = rng.randint(9, 12)
    cars = [RED]
    occ = {(2, 0), (2, 1)}
    nblock = 0
    tries = 0; placed = 0
    while placed < nblock and tries < 80:
        tries += 1
        l = rng.choice((2, 2, 3))
        c = rng.randrange(2, 6)
        r = rng.randrange(0, 4)
        if r > 2 or r + l - 1 < 2: r = 2 - rng.randrange(0, min(l, 3))
        if r < 0 or r + l > 6: continue
        cells = [(r + k, c) for k in range(l)]
        if any(x in occ for x in cells): continue
        cars.append((r, c, l, 1)); occ.update(cells); placed += 1
    tries = 0
    while len(cars) < n_other + 1 and tries < 600:
        tries += 1
        l = 2 if rng.random() < (0.55 if hard_bias else 0.62) else 3
        d = 1 if rng.random() < (0.55 if hard_bias else 0.48) else 0
        if d == 0:
            r = rng.randrange(6); c = rng.randrange(0, 7 - l)
            if r == 2: continue
        else:
            c = rng.randrange(6); r = rng.randrange(0, 7 - l)
        cells = [(r + (k if d == 1 else 0), c + (k if d == 0 else 0)) for k in range(l)]
        if any(x in occ for x in cells): continue
        cars.append((r, c, l, d)); occ.update(cells)
    return cars

def worker(job):
    name, lo, hi, seed, need = job
    rng = random.Random(seed)
    levels = []; seen = set(); tries = 0
    t0 = time.time()
    while len(levels) < need and tries < 400000:
        tries += 1
        cars = random_puzzle(rng, hard_bias=(name != 'easy'))
        if name == 'hard' and len(cars) < 14: continue
        if name == 'normal' and len(cars) < 13: continue
        key = tuple(sorted(cars[1:])) + (len(cars),)
        if key in seen: continue
        mm = min_moves(cars, limit=600000)
        if mm is None or not (lo <= mm <= hi): continue
        seen.add(key)
        levels.append({'c': [[int(x) for x in car] for car in cars], 'm': int(mm)})
        if len(levels) % 5 == 0:
            print(name, len(levels), 'tries', tries, 'last', mm, 'elapsed %.1fs' % (time.time() - t0), flush=True)
    return name, levels

def main():
    bands = [('easy', 3, 8), ('normal', 9, 15), ('hard', 16, 80)]
    jobs = []
    for i, n in enumerate(['easy', 'normal', 'hard']):
        lo, hi = {'easy': (3, 8), 'normal': (9, 15), 'hard': (16, 80)}[n]
        split = {'easy': 2, 'normal': 2, 'hard': 4}[n]
        for k in range(split):
            jobs.append((n, lo, hi, 3000 + i * 101 + k * 37, 100 // split))
    t0 = time.time()
    with Pool(min(4, len(jobs))) as pool:
        results = pool.map(worker, jobs)
    merged = {}
    for name, lv in results:
        merged.setdefault(name, []).extend(lv)
    for n in ('easy', 'normal', 'hard'):
        # dedupe across workers, keep first 100
        seen = set(); out = []
        for lv in merged.get(n, []):
            key = tuple(sorted(tuple(c) for c in lv['c'][1:])) + (len(lv['c']),)
            if key in seen: continue
            seen.add(key); out.append(lv)
            if len(out) >= 100: break
        merged[n] = out
    out_s = "/* 두뇌 팡팡 놀이터 — 러시아워 6×6 퍼즐 (쉬움/보통/어려움 각 100판, BFS 최소수 검증) */\n"
    out_s += "window.RUSH_LEVELS = " + json.dumps(merged, separators=(',', ':')) + ";\n"
    open('/workspace/brain-playground/js/rush-levels.js', 'w').write(out_s)
    print('written', len(out_s), 'bytes in %.1fs' % (time.time() - t0), flush=True)
    for n in ('easy', 'normal', 'hard'):
        ms = [lv['m'] for lv in merged.get(n, [])]
        print(n, len(ms), min(ms) if ms else None, max(ms) if ms else None, flush=True)

if __name__ == '__main__':
    main()
