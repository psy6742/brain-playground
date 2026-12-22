#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""네모네모로직(노노그램) 300판 생성기 — 5×5 / 7×7 / 10×10 각 100판.
- 앞부분: 이름이 있는 픽셀 그림(하트·별·집·고양이 …)
- 나머지: 좌우 대칭 랜덤 그림 중 '정답이 딱 1개(유일 해)'인 것만 뽑아 채운다.
- 결과는 js/game-nonogram.js 의 LEVEL DATA 블록에 써 넣는다.
사용: python3 tools/gen_nonogram.py [--dry]
"""
import sys, os, random, json

HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(HERE, '..', 'js', 'game-nonogram.js')

# ------------------------------------------------------------------ 퍼즐 해석/유일성
_pat_cache = {}


def hints_of(bits):
    runs, n = [], 0
    for b in bits:
        if b:
            n += 1
        elif n:
            runs.append(n); n = 0
    if n:
        runs.append(n)
    return tuple(runs)


def line_patterns(n, hints):
    key = (n, tuple(hints))
    if key in _pat_cache:
        return _pat_cache[key]
    out = []
    if not hints:
        out = [(0,) * n]
    else:
        def rec(hi, start, bits):
            if hi == len(hints):
                out.append(tuple(bits) + (0,) * (n - len(bits)))
                return
            need = sum(hints[hi:]) + (len(hints) - hi - 1)
            max_start = n - need
            for s in range(start, max_start + 1):
                nb = list(bits) + [0] * (s - len(bits)) + [1] * hints[hi]
                if hi < len(hints) - 1:
                    nb.append(0)
                rec(hi + 1, len(nb), nb)
        rec(0, 0, [])
    _pat_cache[key] = out
    return out


def count_solutions(n, rows_h, cols_h, limit=2):
    rp = [list(line_patterns(n, h)) for h in rows_h]
    cp = [list(line_patterns(n, h)) for h in cols_h]
    if any(len(p) == 0 for p in rp) or any(len(p) == 0 for p in cp):
        return 0

    def propagate(rp, cp):
        changed = True
        while changed:
            changed = False
            # rows -> cols
            for r in range(n):
                if not rp[r]:
                    return False
                for c in range(n):
                    first = rp[r][0][c]
                    same = True
                    for p in rp[r][1:]:
                        if p[c] != first:
                            same = False; break
                    if same:
                        nc = [p for p in cp[c] if p[r] == first]
                        if len(nc) != len(cp[c]):
                            cp[c] = nc; changed = True
                            if not nc:
                                return False
            # cols -> rows
            for c in range(n):
                if not cp[c]:
                    return False
                for r in range(n):
                    first = cp[c][0][r]
                    same = True
                    for p in cp[c][1:]:
                        if p[r] != first:
                            same = False; break
                    if same:
                        nr = [p for p in rp[r] if p[c] == first]
                        if len(nr) != len(rp[r]):
                            rp[r] = nr; changed = True
                            if not nr:
                                return False
        return True

    count = [0]

    def dfs(rp, cp):
        if count[0] >= limit:
            return
        # 모두 확정?
        done = True
        for r in range(n):
            if len(rp[r]) > 1:
                done = False; break
        if done:
            count[0] += 1
            return
        if not propagate(rp, cp):
            return
        # 가장 후보가 적은 줄 고르기 (행)
        best_r, best_len = -1, 10 ** 9
        for r in range(n):
            if 1 < len(rp[r]) < best_len:
                best_len = len(rp[r]); best_r = r
        best_c, bc_len = -1, 10 ** 9
        for c in range(n):
            if 1 < len(cp[c]) < bc_len:
                bc_len = len(cp[c]); best_c = c
        if best_r >= 0 and (best_c < 0 or best_len <= bc_len):
            cand = rp[best_r]
            for pat in cand:
                nrp = list(rp); nrp[best_r] = [pat]
                dfs(nrp, cp)
                if count[0] >= limit:
                    return
        elif best_c >= 0:
            cand = cp[best_c]
            for pat in cand:
                ncp = list(cp); ncp[best_c] = [pat]
                dfs(rp, ncp)
                if count[0] >= limit:
                    return

    if not propagate(rp, cp):
        return 0
    dfs(rp, cp)
    return count[0]


def parse_art(rows):
    n = len(rows)
    assert all(len(r) == n for r in rows), rows
    return [1 if ch == 'X' else 0 for r in rows for ch in r]


def encode(bits, n):
    return '/'.join(''.join('X' if bits[r * n + c] else '.' for c in range(n)) for r in range(n))


def hints_from_bits(bits, n):
    rows = [hints_of(bits[r * n:(r + 1) * n]) for r in range(n)]
    cols = [hints_of([bits[r * n + c] for r in range(n)]) for c in range(n)]
    return rows, cols


# ------------------------------------------------------------------ 이름 있는 그림 (앞부분)
NAMED = {
    5: [
        ('하트', ["XX.XX", "XXXXX", "XXXXX", ".XXX.", "..X.."]),
        ('별', ["..X..", ".XXX.", "XXXXX", ".XXX.", "..X.."]),
        ('집', ["..X..", ".XXX.", "XXXXX", "XX.XX", "XX.XX"]),
        ('십자가', ["..X..", "..X..", "XXXXX", "..X..", "..X.."]),
        ('아이스크림', ["X...X", "X...X", "XXXXX", ".XXX.", "..X.."]),
        ('나비', ["X.X.X", "XXXXX", ".XXX.", "XXXXX", "X.X.X"]),
        ('고양이', ["X.X.X", "XXXXX", "XXXXX", ".XXX.", ".X.X."]),
        ('우산', [".XXX.", "XXXXX", "X.X.X", "..X..", "..X.."]),
        ('배', ["..X..", ".XXX.", "XXXXX", ".X.X.", ".XXX."]),
        ('나무', ["..X..", ".XXX.", "XXXXX", "XXXXX", "..X.."]),
        ('잔', [".X.X.", ".X.X.", "XXXXX", ".XXX.", "..X.."]),
        ('열쇠', ["XXXXX", "X.X..", "XXX..", "X.X..", "X.XX."]),
        ('편지', ["XXXXX", "X...X", "X.X.X", "X...X", "XXXXX"]),
        ('단추', [".XXX.", "X.X.X", "X...X", "X.X.X", ".XXX."]),
        ('계단', ["....X", "...XX", "..XXX", ".XXXX", "XXXXX"]),
        ('깃발', ["XXXXX", "XXXXX", "X....", "X....", "X...."]),
    ],
    7: [
        ('하트', [".XX.XX.", "XXXXXXX", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."]),
        ('고양이', ["X.....X", "XX...XX", "XXXXXXX", "X.XXX.X", "XXXXXXX", ".XX.XX.", ".XXXXX."]),
        ('집', ["...X...", "..XXX..", ".XXXXX.", "XXXXXXX", ".X...X.", ".X.X.X.", ".XXXXX."]),
        ('나무', ["...X...", "..XXX..", ".XXXXX.", "XXXXXXX", "..XXX..", "...X...", "...X..."]),
        ('물고기', ["..X....", ".XXXX..", "XXXXXX.", "X.XXXXX", "XXXXXX.", ".XXXX..", "..X...."]),
        ('배', ["...X...", "..XXX..", ".XXXXX.", "XXXXXXX", ".X...X.", ".XXXXX.", "XXXXXXX"]),
        ('꽃', ["..XXX..", ".XXXXX.", "XXXXXXX", ".XXXXX.", "..XXX..", "...X...", "..XXX.."]),
        ('로켓', ["..XXX..", ".XXXXX.", ".XXXXX.", ".XXXXX.", ".XXXXX.", "XX...XX", "XX...XX"]),
        ('버섯', [".XXXXX.", "XXXXXXX", "XXXXXXX", "..XXX..", "..XXX..", "..XXX..", "..XXX.."]),
        ('별', ["...X...", "..XXX..", "XXXXXXX", ".XXXXX.", "..XXX..", ".XX.XX.", ".X...X."]),
        ('왕관', ["X..X..X", "XX.X.XX", "XXXXXXX", "XXXXXXX", ".XXXXX.", ".XXXXX.", "XXXXXXX"]),
        ('우산', ["..XXX..", ".XXXXX.", "XXXXXXX", "XXXXXXX", "...X...", "...X...", "...X..."]),
        ('잠금', [".XXXXX.", ".X...X.", "XXXXXXX", "XX.X.XX", "XXXXXXX", "XXXXXXX", "XXXXXXX"]),
        ('음표', ["..XXXXX", "..X...X", "..X...X", "..X...X", "XXX.XX.", "XXX.XX.", "XXX.XX."]),
        ('사과', ["...X...", "..XXX..", ".XXXXX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX.."]),
    ],
    10: [
        ('하트', ["..XXX.XXX.", ".XXXXXXXX.", "XXXXXXXXXX", "XXXXXXXXXX", "XXXXXXXXXX",
                "XXXXXXXXXX", ".XXXXXXXX.", "..XXXXXX..", "...XXXX...", "....XX...."]),
        ('고양이', ["X........X", "XX......XX", "XXX....XXX", "XXXXXXXXXX", "X.XXXXXX.X",
                 "X.XXXXXX.X", "XXXXXXXXXX", "X.XXXXXX.X", ".XXXXXXXX.", "..XX..XX.."]),
        ('집', ["....XX....", "...XXXX...", "..XXXXXX..", ".XXXXXXXX.", "XXXXXXXXXX",
              "XXXXXXXXXX", "..X....X..", "..X.XX.X..", "..X.XX.X..", "..XXXXXX.."]),
        ('나무', ["....XX....", "...XXXX...", "..XXXXXX..", ".XXXXXXXX.", "XXXXXXXXXX",
               "...XXXX...", "....XX....", "....XX....", "...XXXX...", "..XXXXXX.."]),
        ('로켓', ["...XXXX...", "..XXXXXX..", ".XXX..XXX.", ".XXXXXXXX.", ".XXXXXXXX.",
                ".XXXXXXXX.", ".XXX..XXX.", "..XXXXXX..", ".XX....XX.", "XXX....XXX"]),
        ('꽃', ["...XXXX...", "..XXXXXX..", ".XX.XX.XX.", "..XXXXXX..", "...XXXX...",
              "....XX....", "XX.XX.XX..", "XXXXXXXXXX", "XX.XX.XX..", "...XXXX..."]),
        ('물고기', ["....XX....", "...XXXX...", "XXXXXXXX..", "XX.XXXXXXX", "XXXXXXXXXX",
                 "XX.XXXXXXX", "XXXXXXXX..", "...XXXX...", "....XX....", "...XXXX..."]),
        ('왕관', ["X...XX...X", "XX.XXXX.XX", "XXXXXXXXXX", "XXXXXXXXXX", "XXXXXXXXXX",
                "XXXXXXXXXX", ".XXXXXXXX.", ".XXXXXXXX.", "XXXXXXXXXX", "XXXXXXXXXX"]),
        ('별', ["....XX....", "...XXXX...", "XXXXXXXXXX", ".XXXXXXXX.", "..XXXXXX..",
              "..XXXXXX..", ".XXX..XXX.", ".XX....XX.", ".XX....XX.", "..X....X.."]),
        ('사과', ["....XX....", "...XXXX...", "..XXXXXX..", ".XXXXXXXX.", "XXXXXXXXXX",
                "XXXXXXXXXX", "XXXXXXXXXX", ".XXXXXXXX.", "..XXXXXX..", "...XXXX..."]),
        ('버섯', ["..XXXXXX..", ".XXXXXXXX.", "XXXXXXXXXX", "XX.XXXX.XX", ".XXXXXXXX.",
                "...XXXX...", "...XXXX...", "...XXXX...", "...XXXX...", "..XXXXXX.."]),
        ('우산', ["...XXXX...", "..XXXXXX..", ".XXXXXXXX.", "XXXXXXXXXX", "XX.XXXX.XX",
                "....XX....", "....XX....", "....XX....", "....XX....", "....XX...."]),
    ],
}

CREATURE_A = ['반짝', '동글', '몽글', '보송', '말랑', '뽀송', '달콤', '구름', '별빛', '무지개',
              '초코', '딸기', '레몬', '민트', '하늘', '노을', '바다', '숲속', '꽃잎', '솜사탕',
              '포근', '씩씩', '용감', '방글', '반달', '새싹', '요술', '아기', '신나는', '반딧불']
CREATURE_B = ['몬스터', '토끼', '고양이', '강아지', '별', '구슬', '젤리', '친구', '요정', '로봇',
              '공룡', '새싹', '구름이', '물방울', '나비', '고슴도치', '펭귄', '다람쥐', '부엉이', '거북이']


def gen_sym_unique(n, need, seed):
    rng = random.Random(seed)
    half = (n + 1) // 2
    got = []
    seen = set()
    tries = 0
    while len(got) < need and tries < 200000:
        tries += 1
        bits = [0] * (n * n)
        # 좌우 대칭: 왼쪽 절반+가운데를 랜덤으로
        for r in range(n):
            for c in range(half):
                v = 1 if rng.random() < 0.5 else 0
                bits[r * n + c] = v
                bits[r * n + (n - 1 - c)] = v
        total = sum(bits)
        if total < n * 1.4 or total > n * n * 0.72:
            continue
        # 빈 줄·빈 칸 금지
        if any(sum(bits[r * n:(r + 1) * n]) == 0 for r in range(n)):
            continue
        if any(sum(bits[r * n + c] for r in range(n)) == 0 for c in range(n)):
            continue
        rows_h, cols_h = hints_from_bits(bits, n)
        # 힌트가 너무 단조롭지 않게(한 줄에 숫자 최대 3개까지)
        if any(len(h) > 3 for h in rows_h) or any(len(h) > 3 for h in cols_h):
            continue
        enc = encode(bits, n)
        if enc in seen:
            continue
        if count_solutions(n, rows_h, cols_h, 2) == 1:
            seen.add(enc)
            got.append(bits)
    return got


def build_level(n, count=100):
    rng = random.Random(20261222 + n)
    names, encs = [], []
    used = set()
    # 1) 이름 있는 그림
    for nm, art in NAMED[n]:
        bits = parse_art(art)
        rows_h, cols_h = hints_from_bits(bits, n)
        # 빈 줄·빈 칸·힌트 3개 초과는 건너뛴다
        if any(len(h) == 0 for h in rows_h) or any(len(h) == 0 for h in cols_h):
            print('  [skip named]', n, nm, 'empty line')
            continue
        if any(len(h) > 3 for h in rows_h) or any(len(h) > 3 for h in cols_h):
            print('  [skip named]', n, nm, 'too many hints')
            continue
        c = count_solutions(n, rows_h, cols_h, 2)
        if c != 1:
            print('  [skip named]', n, nm, 'solutions=', c)
            continue
        enc = encode(bits, n)
        if enc in used:
            continue
        used.add(enc); names.append(nm); encs.append(enc)
    # 2) 랜덤 대칭 유일 해
    need = count - len(encs)
    extra = gen_sym_unique(n, need, 9000 + n)
    print('  size', n, 'named', len(encs), 'random', len(extra), 'total', len(encs) + len(extra))
    assert len(extra) == need, ('not enough', n, len(extra), need)
    # 이름: 조합 풀에서 겹치지 않게
    pool = [a + ' ' + b for a in CREATURE_A for b in CREATURE_B]
    rng.shuffle(pool)
    for i, bits in enumerate(extra):
        names.append(pool[i])
        encs.append(encode(bits, n))
    return names, encs


def main():
    dry = '--dry' in sys.argv
    out = {}
    for n in (5, 7, 10):
        names, encs = build_level(n, 100)
        out[str(n)] = {'names': names, 'rows': encs}
    js = 'var NONO_SIZES = ' + json.dumps({str(n): [len(out[str(n)]['rows'])] for n in (5, 7, 10)}) + ';\n'
    blob = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    print('data bytes', len(blob.encode('utf-8')))
    if dry:
        print(blob[:400])
        return
    if not os.path.exists(JS):
        print('JS 파일이 아직 없습니다:', JS)
        return
    src = open(JS, encoding='utf-8').read()
    a = src.index('/* ==== LEVEL DATA START ==== */')
    b = src.index('/* ==== LEVEL DATA END ==== */')
    block = ('/* ==== LEVEL DATA START ==== */\n'
             '/* tools/gen_nonogram.py 가 생성 — 5×5 / 7×7 / 10×10 각 100판 (전 판 유일 해 검증) */\n'
             'var NONO_DATA = ' + blob + ';\n'
             '/* ==== LEVEL DATA END ==== */')
    src = src[:a] + block + src[b + len('/* ==== LEVEL DATA END ==== */'):]
    open(JS, 'w', encoding='utf-8').write(src)
    print('written', JS)


if __name__ == '__main__':
    main()
