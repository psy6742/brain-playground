#!/usr/bin/env python3
"""짝 잇기(Flow Free) 300판 생성기 — 쉬움 4×4 / 보통 5×5 / 어려움 6×6 각 100판.

판 전체(모든 칸)를 겹치지 않는 길(경로) 여러 개로 나눈 뒤, 각 길의 양 끝을
같은 포켓몬 짝으로 삼는다. 따라서 모든 판은 "빈 칸 없이 판 전체를 채우는 해"가
반드시 존재한다. 저장 전에 해 검증(칸 겹침 없음·모든 칸 덮음·인접 이동·끝점 일치)을
전 판에 대해 다시 수행한다.

출력: js/pair-levels.js
  window.PAIR_LEVELS = { easy: [...], normal: [...], hard: [...] }
  level = { n, k, e: '<n*n 글자: . 빈칸 / 0..k-1 끝점>', s: ['칸번호,칸번호,...', ...] }
"""
import random, json, sys, os

DIRS = [(1, 0), (-1, 0), (0, 1), (0, -1)]
SIZES = {'easy': (4, 3, 4), 'normal': (5, 4, 5), 'hard': (6, 5, 6)}


def nbrs(idx, n):
    r, c = divmod(idx, n)
    out = []
    for dr, dc in DIRS:
        nr, nc = r + dr, c + dc
        if 0 <= nr < n and 0 <= nc < n:
            out.append(nr * n + nc)
    return out


def grow_partition(n, k, rng):
    """칸 전체를 k개의 경로로 분할. 실패하면 None."""
    total = n * n
    seeds = rng.sample(range(total), k)
    paths = [[s] for s in seeds]
    owner = [-1] * total
    for i, s in enumerate(seeds):
        owner[s] = i
    unassigned = set(range(total)) - set(seeds)
    while unassigned:
        opts = []
        for i, p in enumerate(paths):
            for end_i in (0, -1):
                idx = p[end_i]
                for nb in nbrs(idx, n):
                    if nb in unassigned:
                        # Warnsdorff: 다음에 갈 곳이 적은 칸을 먼저 (고립 방지)
                        deg = sum(1 for q in nbrs(nb, n) if q in unassigned)
                        # 짧은 경로 우선 + 약간 무작위
                        w = (1.0 / (len(p) + 0.5)) * (1.0 / (deg + 0.35)) * (0.6 + rng.random())
                        opts.append((w, i, end_i, nb))
        if not opts:
            return None
        opts.sort(key=lambda x: -x[0])
        # 상위 후보 중 하나를 가중 무작위로
        top = opts[:min(len(opts), 4)]
        tot = sum(o[0] for o in top)
        r = rng.random() * tot
        chosen = top[0]
        for o in top:
            r -= o[0]
            if r <= 0:
                chosen = o
                break
        _, pi, end_i, nb = chosen
        if end_i == 0:
            paths[pi].insert(0, nb)
        else:
            paths[pi].append(nb)
        owner[nb] = pi
        unassigned.remove(nb)

    # 모든 경로가 2칸 이상이어야 짝이 된다. 1칸 경로가 있으면 이웃 경로 끝에 붙여 흡수.
    changed = True
    while changed:
        changed = False
        for i, p in enumerate(paths):
            if p is None or len(p) >= 2:
                continue
            cell = p[0]
            merged = False
            for j, q in enumerate(paths):
                if j == i or q is None:
                    continue
                if q[0] in nbrs(cell, n):
                    paths[j] = [cell] + q
                    merged = True
                    break
                if q[-1] in nbrs(cell, n):
                    paths[j] = q + [cell]
                    merged = True
                    break
            if merged:
                paths[i] = None
                changed = True
    paths = [p for p in paths if p is not None]
    if len(paths) < 3:
        return None
    # 끝점끼리 바로 이웃하면 너무 쉬운 짝이므로 제외
    for p in paths:
        if len(p) < 3:
            return None
        if p[-1] in nbrs(p[0], n):
            return None
    return paths


def validate_level(n, paths):
    total = n * n
    seen = [0] * total
    for p in paths:
        if len(p) < 2:
            return False
        # 연속 칸 인접 검사
        for a, b in zip(p, p[1:]):
            if b not in nbrs(a, n):
                return False
        for idx in p:
            if not (0 <= idx < total) or seen[idx]:
                return False
            seen[idx] = 1
    return all(seen) and sum(1 for x in seen if x == 1) == total


def make_level(n, k_rng, seed):
    for attempt in range(5000):
        rng = random.Random(seed * 100003 + attempt * 7919 + n * 131)
        k = rng.randint(k_rng[0], k_rng[1])
        paths = grow_partition(n, k, rng)
        if paths and k_rng[0] <= len(paths) <= k_rng[1] and validate_level(n, paths):
            # 끝점 문자열
            e = ['.'] * (n * n)
            for pi, p in enumerate(paths):
                e[p[0]] = str(pi)
                e[p[-1]] = str(pi)
            return {
                'n': n,
                'k': len(paths),
                'e': ''.join(e),
                's': [','.join(str(x) for x in p) for p in paths],
            }
    raise RuntimeError('failed to generate level n=%d seed=%d' % (n, seed))


def parse_level(lv):
    n = lv['n']
    ends = {}
    for i, ch in enumerate(lv['e']):
        if ch != '.':
            ends.setdefault(int(ch), []).append(i)
    for ch, arr in ends.items():
        assert len(arr) == 2, (ch, arr)
    assert len(ends) == lv['k'], (len(ends), lv['k'])
    paths = [[int(x) for x in s.split(',')] for s in lv['s']]
    assert len(paths) == lv['k']
    for pi, p in enumerate(paths):
        assert set([p[0], p[-1]]) == set(ends[pi]), (pi, p, ends[pi])
    assert validate_level(n, paths)
    # 끝점 칸은 다시 겹치지 않고, 내부 칸은 끝점이 아님
    for pi, p in enumerate(paths):
        for idx in p:
            if lv['e'][idx] != '.':
                assert int(lv['e'][idx]) == pi
    return True


def main():
    out = {}
    total = 0
    for diff, (n, kmin, kmax) in SIZES.items():
        levels = []
        for i in range(100):
            lv = make_level(n, (kmin, kmax), i + 1)
            parse_level(lv)
            levels.append(lv)
        out[diff] = levels
        total += len(levels)
        ks = [lv['k'] for lv in levels]
        lens = [sum(1 for ch in lv['e'] if ch == '.') for lv in levels]
        print('%-6s n=%d  100판  pairs %d~%d (avg %.2f)  empty-cells %d~%d' % (
            diff, n, min(ks), max(ks), sum(ks) / len(ks), min(lens), max(lens)))

    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'js', 'pair-levels.js')
    lines = ['/* 두뇌 팡팡 놀이터 — 짝 잇기(Flow Free) 300판 (tools/gen_pair.py 생성)',
             '   easy 5×5 / normal 6×6 / hard 7×7 · 각 100판 · 모든 판 "빈 칸 없이 판 전체 채우기" 해 검증 완료',
             '   e: 칸 문자열(. 빈칸, 0~k-1 짝 번호) · s: 검증된 해(칸 번호 경로) */',
             'window.PAIR_LEVELS = {']
    for diff in ['easy', 'normal', 'hard']:
        lines.append('  %s: [' % diff)
        for lv in out[diff]:
            lines.append('    ' + json.dumps(lv, separators=(',', ':')) + ',')
        lines.append('  ],')
    lines.append('};')
    with open(path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print('wrote', os.path.abspath(path), os.path.getsize(path), 'bytes', total, 'levels')


if __name__ == '__main__':
    main()
