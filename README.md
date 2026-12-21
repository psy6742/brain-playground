# 🎮 두뇌 팡팡 놀이터 (brain-playground)

인터넷 없이도(비행기 모드에서도) 열리고 동작하는 **100% 오프라인 12종 두뇌·미니 게임 PWA**입니다.
아이패드 가로(`1180×690` · `1024×660`)와 갤럭시탭 가로(`1280×800`)에서 스크롤 없이 한 화면으로 씁니다.

- 라이브: https://psy6742.github.io/brain-playground/
- 기록은 모두 이 기기의 `localStorage`에만 저장됩니다(지인 기기와 완전 분리, 서버 없음).
- 외부 요청 0건 — HTML/CSS/JS/폰트/포켓몬 100종 스프라이트/아이콘 모두 Service Worker가 pre-cache.

## 게임 12종 (홈 4열 × 3줄)

| # | 게임 | 테마 | 난이도 | 저장 |
|---|---|---|---|---|
| ① | 미로찾기 | 🚀 우주 탐험 | 쉬움 11×11 / 보통 15×15 / 어려움 21×21 각 100판(시드 생성) | 진행률 N/100 |
| ② | 스도쿠 | 🧱 블록 숫자판 | 4×4 / 6×6 / 9×9 각 100판 · 굵은 구역 경계 · 힌트 · 색블록/숫자 보기 | 진행률 N/100 |
| ③ | 짝 맞추기 | 🐳 바닷속 모험 | 4×4 / 6×4 / 6×6 각 100판 · 시작 전 미리보기(쉬움 10초/보통 15초/어려움 20초) 시간바 + 바로 시작 | 진행률 N/100 |
| ④ | 틀린 그림 찾기 | 🌈 다양한 장면 | 3곳 / 4곳 / 5곳 각 100판 · 5종 장면 조합 · 실제 다른 곳 터치 판정 | 진행률 N/100 |
| ⑤ | 길 이어주기 | 🚂 기차 선로 | 4×4 / 5×5 / 6×6 각 100판 · 출발역은 →/↓, 터널은 ←/↑ 방향 · 출발역→터널 연결 판정 | 진행률 N/100 |
| ⑥ | 짝 잇기 | ⚡ 포켓몬 친구들 | Flow Free(Numberlink) 5×5 / 6×6 / 7×7 각 100판 · 실제 포켓몬 100종 중 매 판 랜덤 · 빈 칸을 지나 선을 그어 연결, 판 전체를 100% 채우면 클리어(전 판 전체 채우기 해 검증) | 진행률 N/100 |
| ⑦ | 다른 하나 찾기 | 🔍 캐릭터·숫자·그림 | 4×4 / 5×5 / 6×6 각 100판 | 진행률 N/100 |
| ⑧ | 규칙 찾기 | 🔢 패턴 퍼즐 | 쉬움/보통/어려움 각 100판 | 진행률 N/100 |
| ⑨ | 틱택토 | 3×3 삼목 | AI(내 말 X/O 선택 · X 선공) 쉬움/보통/어려움 + 2인용 · 생각 시간 제한 없음/30초/1분 | 승/패/무 전적 |
| ⑩ | 오목 | ⚫⚪ 고전 나무 바둑판 15×15 | AI(내 말 흑/백 선택 · 흑 선공) 쉬움/보통/어려움 + 2인용 · 생각 시간 · 무르기 · 4목/열린 3목 공방 AI | 승/패/무 전적 |
| ⑪ | 체스 | 왕과 폰의 대결 | AI(내 말 백/흑 선택 · 백 선공) 쉬움/보통/어려움 + 2인용 · 생각 시간 · 합법 수 표시·캐슬링·폰 프로모션 | 승/패/무 전적 |
| ⑫ | 러시아워 | 🚗 빨간 차 탈출 (6×6) | 쉬움(3~8수) / 보통(9~15수) / 어려움(16~30수) 각 100판 — 전 판 BFS 최소 이동 수 검증 · 오른쪽(→) 출구를 향하는 빨간 차 · 드래그/터치 · 되돌리기 | 진행률 N/100 |

난이도 문제 게임 8종은 헤더의 `⏱ 시간 제한` 스위치(켜면 60~180초 카운트다운, 초과 시 같은 판 다시 도전/다음 판)를 지원합니다.
홈 상단에는 `⏱️ 오늘 놀이 N분`(1시간 이상 `N시간 M분`)이 표시되고, 날짜가 바뀌면 0분으로 초기화됩니다.
`🧹 전체 기록 초기화` 버튼(확인 창 후)으로 오늘 놀이 시간과 12종 게임의 진행률·전적을 모두 지울 수 있습니다.

## 폴더 구조

```
index.html              홈(12칸 카드) + 앱 셸(해시 라우팅: #/maze, #/sudoku …)
manifest.webmanifest    PWA 매니페스트
sw.js                   Service Worker — bp-cache-v2, pre-cache 31개 파일, cache-first + 내비게이션 폴백
css/style.css           화면 스타일 전체
js/core.js              라우터 · localStorage 상태 · 오늘 놀이 시간 · 게임 공통 API · 전체 기록 초기화 · PWA 상태
js/game-*.js            게임 12종 (각각 BP.register(id, …)로 등록)
js/poke-sprites.js      실제 포켓몬 100종 WebP data URI (686KB)
js/chess-engine.js      체스 규칙·탐색 엔진 (chess-kids에서 재사용)
js/rush-levels.js       러시아워 300판 (BFS 검증, tools/gen_rush2.py로 생성)
js/pair-levels.js       짝 잇기 Flow Free 300판 (5×5/6×6/7×7 각 100판, 전체 채우기 해 검증, tools/gen_pair.py로 생성)
fonts/                  Jua · Tmoney Round Wind · Bithumb Gothic Original (오프라인 번들)
icons/                  icon-192/512 · maskable-512 · apple-touch-icon 180 · favicon
tools/                  아이콘/홈/퍼즐 생성 스크립트와 Playwright 검증 스크립트
```

## 저장 키 (`localStorage`)

- `bp_v1` — `{ v:1, progress: { 게임: { easy|normal|hard: [푼 문제 번호…] } }, records: { 틱택토|오목|체스: { easy|normal|hard|2p: { w, l, d } } } }`
- `bp_today_v1` — `{ todayISO: 'YYYY-MM-DD', ms }` (오늘 게임 화면에 머문 시간, 화면 비가시 시 일시정지)

## 업데이트할 때

1. 파일을 고친 뒤 `sw.js`의 `CACHE` 이름을 올립니다(예: `bp-cache-v3`). 새 파일을 추가하면 `PRECACHE` 목록에도 넣습니다.(`js/core.js`의 준비 확인 캐시 이름도 함께 맞춥니다)
2. `main`에 푸시하고, 배포는 `gh-pages` 브랜치에서 이뤄집니다:

```bash
git push origin main
git checkout gh-pages && git merge main && git push origin gh-pages && git checkout main
```

## 도구 (개발용)

```bash
python3 tools/gen_rush2.py        # 러시아워 300판 재생성 (BFS 최소 수 검증)
python3 tools/gen_pair.py         # 짝 잇기 Flow Free 300판 재생성 (전체 채우기 해 검증)
python3 tools/build_home.py       # 홈 카드(index.html) 다시 만들기
# 로컬 서버: python3 -m http.server 8765 --directory .
python3 tools/test_smoke.py       # 12종 로딩·넘침 0
python3 tools/test_func.py        # 12종 실제 완주·전적·진행률·오늘 시간·오프라인·뷰포트
python3 tools/test_extra.py       # 난이도 확장·AI 어려움·캐슬링·힌트
python3 tools/test_v11.py http://localhost:8765/   # v1.1 전체 기능·뷰포트·오프라인 검증
```

## 두뇌 팡팡 놀이터 v1.1
- 2026-12-21: 홈 문구 정리·카드 그림(틱택토/체스/오목 바둑알) 다듬기 · 미로 격자 순서 버그 수정(벽 통과 불가) · 짝 맞추기 미리보기 시간바(10/15/20초) · 길 이어주기 4×4/5×5/6×6·역/터널 방향 · 짝 잇기 Flow Free 전면 개편(300판 전체 채우기 검증) · 틱택토/오목/체스 내 말 선택+전통 선공 · 오목 AI 전 단계 3목/4목 공방 개선 · 러시아워 빨간 차 오른쪽 방향 · 전체 기록 초기화 · Service Worker `bp-cache-v2`
- 진행률 저장 키(`train:easy` 등)는 그대로라 기존 진행률은 유지되고 새 판 크기로 이어집니다.

## 두뇌 팡팡 놀이터 v1.0
- 2026-12-21 첫 배포: 12종 게임 · 오프라인 PWA · 300판 러시아워 BFS 검증
