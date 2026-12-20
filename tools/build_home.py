#!/usr/bin/env python3
"""홈 화면(index.html) 생성 — 시안의 카드 아트를 재사용하고 4×3(12칸)으로 재구성."""
import re, json

preview = open('/workspace/downloads/offline-games-preview/index.html').read()
arts = {}
for m in re.finditer(r'<a class="gcard ([^"]+)" href="([^"]+)">(.*?)</a>', preview, re.S):
    cls, href, body = m.groups()
    am = re.search(r'<div class="g-art[^"]*">(.*?)</div>\s*<div class="g-prog', body, re.S)
    art = am.group(1).strip() if am else ''
    key = href.replace('.html', '')
    if key == 'pair':
        art = art.replace('<div class="g-art pair-home-art">', '').strip()
        # pair art div keeps class pair-home-art
        art_div = '<div class="g-art pair-home-art">' + art + '</div>'
    else:
        art_div = '<div class="g-art">' + art + '</div>'
    arts[key] = art_div

assert all(arts.get(k) for k in ['maze', 'sudoku', 'memory', 'spot', 'train', 'pair', 'odd', 'pattern']), list(arts.keys())

extra_arts = {
'tictactoe': '''<div class="g-art"><svg viewBox="0 0 180 132" aria-hidden="true">
  <rect x="24" y="6" width="132" height="120" rx="18" fill="#fff7ec" stroke="#ffc79e" stroke-width="4"/>
  <g stroke="#e0a273" stroke-width="5" stroke-linecap="round">
    <line x1="66" y1="16" x2="66" y2="116"/><line x1="114" y1="16" x2="114" y2="116"/>
    <line x1="34" y1="46" x2="146" y2="46"/><line x1="34" y1="84" x2="146" y2="84"/>
  </g>
  <g stroke="#ff5c6c" stroke-width="7" stroke-linecap="round">
    <line x1="40" y1="20" x2="58" y2="40"/><line x1="58" y1="20" x2="40" y2="40"/>
    <line x1="124" y1="88" x2="140" y2="110"/><line x1="140" y1="88" x2="124" y2="110"/>
  </g>
  <g fill="none" stroke="#3d8bfd" stroke-width="6.5">
    <circle cx="90" cy="30" r="12"/><circle cx="48" cy="100" r="12"/>
  </g>
  <g fill="none" stroke="#ff5c6c" stroke-width="6.5"><circle cx="90" cy="100" r="12"/></g>
  <path d="M150 18 l2.2 5 5 2.2 -5 2.2 -2.2 5 -2.2 -5 -5 -2.2 5 -2.2z" fill="#ffc93c"/>
</svg></div>''',
'chess': '''<div class="g-art"><svg viewBox="0 0 180 132" aria-hidden="true">
  <g transform="translate(26 10)">
    <rect width="104" height="104" rx="12" fill="#f1e6d2" stroke="#8797d0" stroke-width="4"/>
    <g fill="#b28963">
      <rect x="12" y="12" width="20" height="20"/><rect x="52" y="12" width="20" height="20"/><rect x="92" y="12" width="20" height="20"/>
      <rect x="32" y="32" width="20" height="20"/><rect x="72" y="32" width="20" height="20"/>
      <rect x="12" y="52" width="20" height="20"/><rect x="52" y="52" width="20" height="20"/><rect x="92" y="52" width="20" height="20"/>
      <rect x="32" y="72" width="20" height="20"/><rect x="72" y="72" width="20" height="20"/>
      <rect x="12" y="92" width="20" height="20"/><rect x="52" y="92" width="20" height="20"/><rect x="92" y="92" width="20" height="20"/>
    </g>
    <!-- white king -->
    <g transform="translate(62 16)">
      <circle cx="0" cy="8" r="7" fill="#fff" stroke="#4f5f99" stroke-width="3"/>
      <path d="M-12 30 C-12 18 12 18 12 30 L14 40 H-14Z" fill="#fff" stroke="#4f5f99" stroke-width="3"/>
      <rect x="-16" y="39" width="32" height="7" rx="3" fill="#fff" stroke="#4f5f99" stroke-width="3"/>
      <path d="M0 -4 V8 M-5 1 H5" stroke="#4f5f99" stroke-width="3" stroke-linecap="round"/>
    </g>
    <!-- black knight -->
    <g transform="translate(40 70)">
      <path d="M-15 44 C-14 27 -10 8 2 -2 L8 -10 L12 -3 L18 2 L10 10 C22 20 22 34 16 44Z" fill="#2f3350" stroke="#1c1f36" stroke-width="2.5"/>
      <circle cx="4" cy="8" r="2" fill="#fff"/>
      <rect x="-18" y="43" width="38" height="7" rx="3" fill="#2f3350"/>
    </g>
    <!-- black pawn -->
    <g transform="translate(90 84)">
      <circle cx="0" cy="2" r="7" fill="#2f3350"/>
      <path d="M-11 32 C-10 18 10 18 11 32Z" fill="#2f3350"/>
      <rect x="-14" y="31" width="28" height="7" rx="3" fill="#2f3350"/>
    </g>
  </g>
  <path d="M148 24 l2.6 6 6 2.6 -6 2.6 -2.6 6 -2.6 -6 -6 -2.6 6 -2.6z" fill="#5568c8"/>
  <circle cx="150" cy="96" r="7" fill="#ffd84d" opacity=".85"/>
</svg></div>''',
'rushhour': '''<div class="g-art"><svg viewBox="0 0 180 132" aria-hidden="true">
  <rect x="22" y="8" width="136" height="116" rx="16" fill="#cfd9ea" stroke="#8ea2c8" stroke-width="4"/>
  <g fill="rgba(255,255,255,.35)">
    <rect x="32" y="18" width="14" height="14" rx="3"/><rect x="58" y="18" width="14" height="14" rx="3"/><rect x="84" y="18" width="14" height="14" rx="3"/><rect x="110" y="18" width="14" height="14" rx="3"/><rect x="132" y="18" width="14" height="14" rx="3"/>
    <rect x="32" y="46" width="14" height="14" rx="3"/><rect x="84" y="46" width="14" height="14" rx="3"/><rect x="132" y="46" width="14" height="14" rx="3"/>
    <rect x="32" y="74" width="14" height="14" rx="3"/><rect x="58" y="74" width="14" height="14" rx="3"/><rect x="84" y="74" width="14" height="14" rx="3"/><rect x="132" y="74" width="14" height="14" rx="3"/>
    <rect x="32" y="102" width="14" height="14" rx="3"/><rect x="58" y="102" width="14" height="14" rx="3"/><rect x="110" y="102" width="14" height="14" rx="3"/>
  </g>
  <rect x="24" y="44" width="60" height="19" rx="7" fill="#e53935" stroke="#fff" stroke-width="2"/>
  <path d="M92 53 H130" stroke="#ffd84d" stroke-width="5" stroke-dasharray="6 5" stroke-linecap="round"/>
  <rect x="84" y="20" width="19" height="46" rx="7" fill="#2f7de1" stroke="#fff" stroke-width="2"/>
  <rect x="108" y="72" width="19" height="44" rx="7" fill="#2fa85a" stroke="#fff" stroke-width="2"/>
  <rect x="58" y="72" width="44" height="19" rx="7" fill="#f2b100" stroke="#fff" stroke-width="2"/>
  <rect x="34" y="96" width="19" height="20" rx="7" fill="#8e5cf0" stroke="#fff" stroke-width="2"/>
  <path d="M158 54 l9 0 m-4 -5 l5 5 -5 5" stroke="#f0722f" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</svg></div>'''
}

GAMES = [
    # id, cls, emoji, title, kind
    ('maze', 'g-maze', '🚀', '미로찾기', 'prog'),
    ('sudoku', 'g-sudoku', '🧱', '스도쿠', 'prog'),
    ('memory', 'g-memory', '🐳', '짝 맞추기', 'prog'),
    ('spot', 'g-spot', '🌈', '틀린 그림 찾기', 'prog'),
    ('train', 'g-train', '🚂', '길 이어주기', 'prog'),
    ('pair', 'g-pair', '⚡', '짝 잇기', 'prog'),
    ('odd', 'g-odd', '🔍', '다른 하나 찾기', 'prog'),
    ('pattern', 'g-pattern', '🔢', '규칙 찾기', 'prog'),
    ('tictactoe', 'g-ttt', '⭕', '틱택토', 'rec'),
    ('omok', 'g-omok', '🪵', '오목', 'rec'),
    ('chess', 'g-chess', '♟️', '체스', 'rec'),
    ('rushhour', 'g-rush', '🚗', '러시아워', 'prog'),
]

def card_html(gid, cls, emoji, title, kind):
    art = arts.get(gid) or extra_arts[gid]
    if kind == 'prog':
        prog = '<div class="g-prog">' + ''.join(
            f'<div class="pg" data-hp="{gid}:{k}"><div class="pg-t"><span>{lab}</span><b>0<small>/100</small></b></div><div class="pg-bar"><i style="width:0%"></i></div></div>'
            for k, lab in [('easy', '쉬움'), ('normal', '보통'), ('hard', '어려움')]) + '</div>'
    else:
        prog = '<div class="g-prog omok-prog">' + ''.join(
            f'<div class="om" data-hr="{gid}:{k}"><span>{lab}</span><b>0<i>승</i>0<i>패</i>0<i>무</i></b></div>'
            for k, lab in [('easy', 'AI 쉬움'), ('normal', 'AI 보통'), ('hard', 'AI 어려움')]) + '</div>'
    return (f'<a class="gcard {cls}" href="#/{gid}" data-game="{gid}">'
            f'<div class="g-head"><span class="g-emj">{emoji}</span><h2>{title}</h2></div>'
            f'{art}{prog}</a>')

cards = '\n'.join(card_html(*g) for g in GAMES)

home = f'''  <div class="app">
    <header class="home-top">
      <div class="brand">
        <div class="brand-logo" aria-hidden="true">
          <svg viewBox="0 0 40 40">
            <rect x="4" y="4" width="15" height="15" rx="4.5" fill="#ffe066"/>
            <rect x="21" y="4" width="15" height="15" rx="4.5" fill="#ff8fa3"/>
            <rect x="4" y="21" width="15" height="15" rx="4.5" fill="#7be7ff"/>
            <rect x="21" y="21" width="15" height="15" rx="4.5" fill="#9be36b"/>
            <circle cx="11.5" cy="11.5" r="2.6" fill="#fff"/>
            <path d="M22.5 11.5 l1.5 -3.4 1.5 3.4 3.4 1.5 -3.4 1.5 -1.5 3.4 -1.5 -3.4 -3.4 -1.5z" fill="#fff" transform="translate(0 -1)"/>
            <path d="M5 28.5 h13 M11.5 22 v13" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>
            <circle cx="28.5" cy="28.5" r="4.6" fill="#fff"/>
          </svg>
        </div>
        <div class="brand-txt">
          <h1>두뇌 팡팡 놀이터 <span class="dot d1"></span><span class="dot d2"></span><span class="dot d3"></span></h1>
          <p>인터넷 없이도 언제든 켜지는 12가지 두뇌 놀이</p>
        </div>
      </div>
      <div class="home-chips">
        <span class="chip chip-play">⏱️ 오늘 놀이 <b data-bp-today>0분</b></span>
        <span class="chip chip-blue">💾 기록은 이 기기에만 저장</span>
        <span class="chip chip-off" id="offChip"><span class="live-dot"></span><span id="offTxt">오프라인 준비 중…</span></span>
      </div>
    </header>

    <main class="games">
{cards}
    </main>

    <footer class="home-foot">
      <span>👆 게임 카드를 누르면 바로 시작해요</span>
      <span>📶 인터넷이 없어도 게임과 기록은 이 기기에만 저장돼요</span>
    </footer>
  </div>'''

index = f'''<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="두뇌 팡팡 놀이터">
<meta name="theme-color" content="#eaf2ff">
<meta name="description" content="두뇌 팡팡 놀이터 — 100% 오프라인 12종 두뇌·미니 게임">
<title>두뇌 팡팡 놀이터</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/favicon-32.png" sizes="32x32">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="preload" href="fonts/Jua-Regular.ttf" as="font" type="font/ttf" crossorigin>
<link rel="preload" href="fonts/TmoneyRoundWindExtraBold.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="css/style.css">
</head>
<body class="home">
<div id="app"></div>
<template id="homeTpl">
{home}
</template>
<script src="js/poke-sprites.js"></script>
<script src="js/chess-engine.js"></script>
<script src="js/rush-levels.js"></script>
<script src="js/core.js"></script>
<script src="js/game-maze.js"></script>
<script src="js/game-sudoku.js"></script>
<script src="js/game-memory.js"></script>
<script src="js/game-spot.js"></script>
<script src="js/game-train.js"></script>
<script src="js/game-pair.js"></script>
<script src="js/game-odd.js"></script>
<script src="js/game-pattern.js"></script>
<script src="js/game-tictactoe.js"></script>
<script src="js/game-omok.js"></script>
<script src="js/game-chess.js"></script>
<script src="js/game-rushhour.js"></script>
</body>
</html>
'''
open('/workspace/brain-playground/index.html', 'w').write(index)
print('index.html written', len(index), 'bytes; cards:', len(GAMES))
