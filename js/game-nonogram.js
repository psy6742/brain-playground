/* ⑬ 네모네모로직 (노노그램) — 🧩 픽셀 그림 퍼즐
   쉬움 5×5 / 보통 7×7 / 어려움 10×10 · 각 100판 내장(전 판 정답 1개 유일 해 검증 · 100% 오프라인)
   행·열 숫자 힌트(완성 힌트 초록 · 현재 줄 노랑) · 🖌️ 칠하기 / ✖ X 표시 토글 · 되돌리기 / 처음부터
   완성하면 숨은 픽셀 그림의 이름을 공개! */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZE = { easy: 5, normal: 7, hard: 10 };

/* ==== LEVEL DATA START ==== */
/* tools/gen_nonogram.py 가 생성 — 5×5 / 7×7 / 10×10 각 100판 (전 판 유일 해 검증) */
var NONO_DATA = {"5":{"names":["하트","별","집","십자가","아이스크림","나비","고양이","우산","배","나무","잔","열쇠","편지","단추","계단","깃발","말랑 로봇","바다 고슴도치","노을 구슬","민트 몬스터","레몬 강아지","숲속 구름이","보송 고양이","반딧불 고양이","숲속 새싹","달콤 고슴도치","보송 부엉이","숲속 별","별빛 요정","달콤 구슬","새싹 로봇","초코 강아지","요술 거북이","뽀송 요정","반달 몬스터","반짝 공룡","새싹 나비","몽글 요정","신나는 고슴도치","뽀송 물방울","무지개 고양이","씩씩 젤리","방글 새싹","요술 물방울","바다 구름이","숲속 로봇","숲속 공룡","뽀송 젤리","아기 나비","딸기 로봇","별빛 고슴도치","바다 펭귄","꽃잎 요정","신나는 강아지","꽃잎 친구","보송 요정","레몬 펭귄","포근 요정","말랑 고슴도치","용감 젤리","포근 나비","무지개 새싹","별빛 친구","레몬 젤리","동글 구름이","숲속 나비","딸기 강아지","뽀송 공룡","달콤 토끼","몽글 강아지","반딧불 펭귄","아기 공룡","숲속 거북이","바다 부엉이","포근 새싹","딸기 몬스터","포근 토끼","새싹 강아지","무지개 다람쥐","아기 펭귄","요술 젤리","요술 고양이","노을 강아지","아기 친구","아기 부엉이","요술 구름이","반달 강아지","반짝 토끼","초코 토끼","민트 구슬","아기 거북이","반짝 부엉이","무지개 부엉이","신나는 나비","용감 고양이","무지개 친구","별빛 몬스터","노을 몬스터","신나는 로봇","반딧불 요정"],"rows":["XX.XX/XXXXX/XXXXX/.XXX./..X..","..X../.XXX./XXXXX/.XXX./..X..","..X../.XXX./XXXXX/XX.XX/XX.XX","..X../..X../XXXXX/..X../..X..","X...X/X...X/XXXXX/.XXX./..X..","X.X.X/XXXXX/.XXX./XXXXX/X.X.X","X.X.X/XXXXX/XXXXX/.XXX./.X.X.",".XXX./XXXXX/X.X.X/..X../..X..","..X../.XXX./XXXXX/.X.X./.XXX.","..X../.XXX./XXXXX/XXXXX/..X..",".X.X./.X.X./XXXXX/.XXX./..X..","XXXXX/X.X../XXX../X.X../X.XX.","XXXXX/X...X/X.X.X/X...X/XXXXX",".XXX./X.X.X/X...X/X.X.X/.XXX.","....X/...XX/..XXX/.XXXX/XXXXX","XXXXX/XXXXX/X..../X..../X....","X.X.X/.XXX./.X.X./X.X.X/X...X",".X.X./.X.X./XXXXX/..X../.X.X.","XX.XX/.XXX./X.X.X/..X../X.X.X","X.X.X/XXXXX/XX.XX/X...X/X.X.X","X.X.X/XXXXX/XXXXX/..X../.X.X.","XXXXX/XX.XX/.X.X./.X.X./XX.XX",".XXX./XX.XX/X.X.X/XX.XX/XX.XX","XXXXX/X.X.X/X...X/..X../.X.X.","X...X/XXXXX/X.X.X/.XXX./X...X","XX.XX/X.X.X/XX.XX/.X.X./.XXX.",".X.X./XXXXX/..X../..X../X...X",".X.X./XXXXX/XX.XX/X.X.X/X.X.X","XX.XX/X...X/X.X.X/XXXXX/.X.X.","X.X.X/XX.XX/X.X.X/X.X.X/..X..","X...X/XXXXX/XX.XX/XX.XX/.XXX.","XX.XX/X.X.X/X.X.X/.X.X./.XXX.","XX.XX/X...X/X...X/XXXXX/X...X","XXXXX/XX.XX/X.X.X/..X../..X..",".X.X./X.X.X/X.X.X/.XXX./.X.X.","XXXXX/..X../.X.X./..X../..X..","..X../..X../XX.XX/.XXX./XX.XX","XX.XX/..X../XX.XX/.X.X./.XXX.","X.X.X/..X../XX.XX/XX.XX/XX.XX",".X.X./..X../XX.XX/X.X.X/XXXXX",".XXX./XX.XX/XX.XX/.XXX./X.X.X","X.X.X/XXXXX/X...X/.XXX./.XXX.","X...X/XX.XX/X...X/XXXXX/.XXX.","XX.XX/..X../XX.XX/X.X.X/..X..","XXXXX/.X.X./XX.XX/.XXX./XX.XX","XXXXX/X.X.X/.XXX./XX.XX/..X..",".X.X./XX.XX/X.X.X/.XXX./.XXX.","XXXXX/X...X/.XXX./.X.X./XX.XX","XX.XX/.XXX./X...X/X.X.X/.X.X.",".XXX./XXXXX/XX.XX/X.X.X/.XXX.","XX.XX/..X../.XXX./.X.X./X.X.X",".XXX./X.X.X/.XXX./.XXX./..X..",".XXX./XXXXX/..X../XXXXX/X...X","X.X.X/XX.XX/.XXX./X.X.X/XX.XX","X.X.X/.X.X./..X../XX.XX/..X..","X.X.X/.XXX./.X.X./.X.X./X.X.X","X.X.X/.X.X./.XXX./X...X/..X..","X.X.X/.XXX./XX.XX/.X.X./XXXXX","X.X.X/XX.XX/..X../XXXXX/.XXX.","XX.XX/X...X/X...X/XX.XX/..X..","X...X/XX.XX/.X.X./XX.XX/XXXXX","XX.XX/.XXX./XXXXX/..X../.XXX.","XX.XX/XX.XX/.X.X./.XXX./X...X","XX.XX/XX.XX/X.X.X/X.X.X/XX.XX",".X.X./XX.XX/XXXXX/.XXX./.XXX.",".XXX./XX.XX/X.X.X/XX.XX/.XXX.",".X.X./XXXXX/XX.XX/..X../XXXXX","XXXXX/X...X/XX.XX/.X.X./..X..","X...X/XX.XX/..X../.XXX./XXXXX","X.X.X/.X.X./.X.X./.X.X./X...X","X.X.X/X.X.X/..X../.X.X./XX.XX",".X.X./XX.XX/XXXXX/.XXX./..X..","XXXXX/.XXX./.XXX./XXXXX/X...X","X...X/.XXX./X...X/X.X.X/XXXXX","XX.XX/.XXX./XXXXX/..X../X.X.X","XX.XX/.X.X./XX.XX/X...X/XXXXX","X...X/X.X.X/XXXXX/X.X.X/.XXX.",".XXX./X.X.X/X.X.X/XXXXX/..X..","X...X/XX.XX/.XXX./..X../X.X.X","X.X.X/XX.XX/..X../.X.X./XX.XX",".X.X./..X../.X.X./XXXXX/XX.XX","X.X.X/.XXX./XX.XX/.X.X./.X.X.","X...X/X.X.X/X.X.X/X.X.X/XXXXX","XX.XX/XX.XX/X.X.X/XX.XX/X...X","XX.XX/X.X.X/.XXX./.XXX./XXXXX","X...X/XXXXX/.X.X./.XXX./XX.XX","..X../XXXXX/XX.XX/X...X/XX.XX","X...X/X...X/X...X/.XXX./X...X","X.X.X/.XXX./XX.XX/XX.XX/XX.XX","X...X/XX.XX/X...X/..X../XX.XX",".X.X./XX.XX/.X.X./.X.X./X.X.X","X.X.X/X.X.X/XX.XX/X...X/XXXXX","XXXXX/XXXXX/X.X.X/X...X/X...X","X.X.X/.XXX./.XXX./XX.XX/X.X.X","..X../X...X/X...X/XXXXX/.X.X.","..X../.X.X./XX.XX/..X../.XXX.","..X../XX.XX/..X../.X.X./..X..","XX.XX/X.X.X/..X../.XXX./..X..","XX.XX/XX.XX/XX.XX/..X../XX.XX",".XXX./XXXXX/..X../XX.XX/XX.XX"]},"7":{"names":["하트","고양이","집","나무","물고기","배","꽃","로켓","버섯","별","왕관","우산","잠금","음표","사과","아기 젤리","몽글 강아지","반짝 공룡","반달 구름이","민트 로봇","말랑 공룡","반달 구슬","노을 나비","솜사탕 고양이","반딧불 강아지","보송 나비","딸기 구름이","반딧불 부엉이","하늘 물방울","포근 나비","딸기 고양이","노을 강아지","보송 부엉이","꽃잎 다람쥐","꽃잎 나비","노을 다람쥐","무지개 친구","방글 로봇","구름 구슬","씩씩 구슬","뽀송 공룡","바다 젤리","딸기 거북이","뽀송 거북이","무지개 펭귄","노을 부엉이","씩씩 별","바다 토끼","방글 공룡","말랑 고슴도치","구름 친구","달콤 로봇","신나는 고양이","숲속 몬스터","별빛 물방울","아기 나비","반짝 구슬","새싹 로봇","솜사탕 나비","딸기 공룡","보송 고양이","포근 고슴도치","용감 다람쥐","레몬 친구","용감 로봇","말랑 고양이","꽃잎 공룡","숲속 부엉이","민트 새싹","레몬 물방울","뽀송 몬스터","뽀송 구슬","무지개 부엉이","보송 구름이","딸기 구슬","레몬 고슴도치","레몬 공룡","동글 로봇","초코 나비","구름 나비","새싹 나비","새싹 구슬","씩씩 거북이","아기 몬스터","새싹 요정","딸기 다람쥐","아기 구름이","말랑 구슬","씩씩 친구","신나는 강아지","무지개 강아지","민트 토끼","아기 고슴도치","포근 강아지","노을 요정","포근 토끼","말랑 다람쥐","용감 젤리","바다 새싹","포근 별"],"rows":[".XX.XX./XXXXXXX/XXXXXXX/XXXXXXX/.XXXXX./..XXX../...X...","X.....X/XX...XX/XXXXXXX/X.XXX.X/XXXXXXX/.XX.XX./.XXXXX.","...X.../..XXX../.XXXXX./XXXXXXX/.X...X./.X.X.X./.XXXXX.","...X.../..XXX../.XXXXX./XXXXXXX/..XXX../...X.../...X...","..X..../.XXXX../XXXXXX./X.XXXXX/XXXXXX./.XXXX../..X....","...X.../..XXX../.XXXXX./XXXXXXX/.X...X./.XXXXX./XXXXXXX","..XXX../.XXXXX./XXXXXXX/.XXXXX./..XXX../...X.../..XXX..","..XXX../.XXXXX./.XXXXX./.XXXXX./.XXXXX./XX...XX/XX...XX",".XXXXX./XXXXXXX/XXXXXXX/..XXX../..XXX../..XXX../..XXX..","...X.../..XXX../XXXXXXX/.XXXXX./..XXX../.XX.XX./.X...X.","X..X..X/XX.X.XX/XXXXXXX/XXXXXXX/.XXXXX./.XXXXX./XXXXXXX","..XXX../.XXXXX./XXXXXXX/XXXXXXX/...X.../...X.../...X...",".XXXXX./.X...X./XXXXXXX/XX.X.XX/XXXXXXX/XXXXXXX/XXXXXXX","..XXXXX/..X...X/..X...X/..X...X/XXX.XX./XXX.XX./XXX.XX.","...X.../..XXX../.XXXXX./XXXXXXX/XXXXXXX/.XXXXX./..XXX..",".XX.XX./..XXX../.X...X./XXX.XXX/X.....X/X..X..X/..XXX..","XXXXXXX/X.XXX.X/X.XXX.X/...X.../X.XXX.X/.XX.XX./.XXXXX.",".XX.XX./XXXXXXX/X.....X/XXX.XXX/XXXXXXX/.X...X./.XX.XX.","XXX.XXX/XXXXXXX/.X.X.X./XX...XX/.XXXXX./..XXX../X.....X","XXX.XXX/XX.X.XX/..X.X../X..X..X/X.....X/.XX.XX./.XX.XX.",".X.X.X./..XXX../..XXX../X.....X/XXXXXXX/XXXXXXX/X.XXX.X",".XX.XX./XX.X.XX/X.XXX.X/XXXXXXX/.X...X./X.....X/X..X..X","..X.X../..X.X../.XXXXX./.X.X.X./.XXXXX./.X.X.X./XXXXXXX","X..X..X/XX...XX/X..X..X/XX...XX/XXX.XXX/X..X..X/X.....X","XXX.XXX/XXXXXXX/XX.X.XX/X.XXX.X/.XXXXX./..XXX../X..X..X","XXXXXXX/..X.X../X.....X/.X.X.X./.X.X.X./.XXXXX./X.XXX.X",".X...X./XXXXXXX/.XXXXX./X..X..X/XXX.XXX/XXX.XXX/.X.X.X.",".X...X./XX...XX/X.XXX.X/.XXXXX./..XXX../.X.X.X./.XXXXX.","XXXXXXX/.X...X./.XX.XX./X..X..X/.X.X.X./X.XXX.X/XX...XX","X.XXX.X/XXX.XXX/..X.X../...X.../.X.X.X./XXXXXXX/XX...XX","X.XXX.X/..X.X../XX...XX/X..X..X/..X.X../..XXX../XXX.XXX","XX.X.XX/X..X..X/...X.../X.XXX.X/X..X..X/.X.X.X./XXXXXXX","X.XXX.X/XX.X.XX/...X.../.X...X./..XXX../XXXXXXX/..X.X..","...X.../...X.../XXXXXXX/.XX.XX./..XXX../.XX.XX./.XX.XX.","XX.X.XX/..XXX../X.XXX.X/XXXXXXX/XX...XX/XXXXXXX/.X...X.","X.XXX.X/X.XXX.X/.XX.XX./XXX.XXX/X.....X/XX...XX/.XX.XX.","XXX.XXX/XX...XX/.XXXXX./..X.X../..XXX../XXXXXXX/.XXXXX.",".XXXXX./..XXX../..X.X../XXX.XXX/.XX.XX./X..X..X/.XXXXX.","X..X..X/XX.X.XX/..X.X../.X.X.X./..XXX../X.XXX.X/..X.X..","XXX.XXX/XXXXXXX/..X.X../.XXXXX./XX.X.XX/.XX.XX./.XXXXX.","X..X..X/XXXXXXX/XX.X.XX/XXX.XXX/X..X..X/XXXXXXX/X.....X","XXXXXXX/X.XXX.X/..XXX../.X...X./.X.X.X./.XX.XX./.X.X.X.","X.XXX.X/.X...X./XXX.XXX/XXX.XXX/X.XXX.X/..XXX../X.XXX.X","X.XXX.X/XX.X.XX/XX...XX/XX...XX/XXX.XXX/X.XXX.X/XX.X.XX",".X...X./XX.X.XX/...X.../X..X..X/.XX.XX./..X.X../XXXXXXX","XX.X.XX/XX...XX/XXXXXXX/XX.X.XX/..X.X../X.XXX.X/X..X..X","XXX.XXX/XXXXXXX/..X.X../X.....X/XX.X.XX/XX.X.XX/XXX.XXX",".X...X./XX...XX/XX...XX/..X.X../XXXXXXX/..X.X../X..X..X","...X.../..X.X../.X...X./XXX.XXX/..X.X../.X.X.X./XXXXXXX","XXXXXXX/.XX.XX./XX...XX/XX.X.XX/.X.X.X./.XXXXX./.XX.XX.","XXXXXXX/XX...XX/..XXX../X.XXX.X/.XX.XX./...X.../XXXXXXX","..XXX../XX.X.XX/XXX.XXX/X.XXX.X/.XXXXX./XX...XX/.X...X.","..X.X../.X.X.X./XXX.XXX/.X...X./X.....X/X.XXX.X/X..X..X","XX...XX/.XX.XX./X.XXX.X/XX...XX/.X...X./XXX.XXX/XX...XX","XX.X.XX/XXXXXXX/XXXXXXX/...X.../...X.../X.XXX.X/.X.X.X.","XX.X.XX/..X.X../...X.../XX.X.XX/.XX.XX./XXX.XXX/.XX.XX.","XX.X.XX/X.XXX.X/X..X..X/X..X..X/...X.../X.XXX.X/XXX.XXX","..XXX../.XX.XX./.X...X./.XX.XX./X.XXX.X/XX.X.XX/..X.X..","X.....X/X.XXX.X/XXX.XXX/X..X..X/XXXXXXX/..X.X../X.....X",".XX.XX./XXX.XXX/XXX.XXX/.XX.XX./.XX.XX./.XXXXX./X.XXX.X","XX.X.XX/.X...X./XXXXXXX/X..X..X/XX.X.XX/XXXXXXX/X..X..X","..XXX../.X.X.X./XX...XX/..X.X../XX...XX/.X...X./.X...X.","X.....X/X.....X/.XXXXX./XXXXXXX/..X.X../.XXXXX./XX.X.XX","X..X..X/XX...XX/..XXX../XXX.XXX/..XXX../.XXXXX./XXX.XXX","XX...XX/XX.X.XX/.X...X./XX.X.XX/X..X..X/...X.../XXX.XXX",".X.X.X./.XXXXX./.XX.XX./X.....X/XXX.XXX/XXX.XXX/XXX.XXX","XX...XX/X.XXX.X/.XXXXX./.XXXXX./.XX.XX./.XXXXX./X..X..X","XXX.XXX/X.XXX.X/XXXXXXX/...X.../XXX.XXX/.X...X./..XXX..",".XXXXX./.X...X./X.....X/XXX.XXX/..XXX../XX...XX/X.....X","XX...XX/.X.X.X./XXXXXXX/XXXXXXX/...X.../..X.X../X..X..X","..XXX../..XXX../..XXX../XXX.XXX/.X...X./.XXXXX./..X.X..","XX...XX/.XX.XX./.XXXXX./X..X..X/.X.X.X./.X...X./XXXXXXX","..X.X../XX...XX/.XXXXX./.X.X.X./XX.X.XX/..XXX../X.XXX.X","XX...XX/.XX.XX./X.....X/X..X..X/XXX.XXX/.XXXXX./.X...X.","X.XXX.X/X..X..X/.XX.XX./..XXX../..X.X../..XXX../X.....X","..X.X../X.XXX.X/..X.X../XX...XX/X.....X/X.....X/..XXX..","..XXX../XX...XX/X..X..X/..X.X../..XXX../X.XXX.X/X..X..X",".XXXXX./XXXXXXX/.XX.XX./.X.X.X./..XXX../X..X..X/XX.X.XX","XXXXXXX/.X...X./X..X..X/..X.X../X.....X/X..X..X/..XXX..","...X.../.X.X.X./..XXX../XX.X.XX/..XXX../.X.X.X./XX...XX","...X.../XXXXXXX/XXXXXXX/XX.X.XX/..X.X../XXXXXXX/XX.X.XX","XX.X.XX/..X.X../X.....X/.XX.XX./.X.X.X./X.XXX.X/XXXXXXX","X.XXX.X/X..X..X/.XX.XX./...X.../X.XXX.X/..XXX../...X...","X.XXX.X/.X...X./.XXXXX./XX...XX/X.....X/XXX.XXX/.X...X.","XX.X.XX/X..X..X/X..X..X/..X.X../...X.../.X...X./.XX.XX.","XX...XX/.XXXXX./XXXXXXX/XXXXXXX/X.XXX.X/X..X..X/...X...",".XX.XX./.XXXXX./XX.X.XX/XXX.XXX/...X.../.X...X./..XXX..","..XXX../.XXXXX./X.....X/X.XXX.X/XXX.XXX/...X.../.X...X.","XXX.XXX/.X.X.X./.XXXXX./X..X..X/XXXXXXX/.XX.XX./.XX.XX.","XX.X.XX/.XXXXX./X.XXX.X/XX.X.XX/..XXX../..XXX../.XXXXX.",".X...X./..XXX../XX.X.XX/X.....X/.X...X./.XX.XX./.XXXXX.","XXX.XXX/XX.X.XX/.X...X./.XX.XX./..XXX../.XXXXX./XXX.XXX","...X.../XX.X.XX/XX.X.XX/...X.../XXX.XXX/.XXXXX./...X...","XXX.XXX/XX...XX/XXXXXXX/..X.X../X.....X/..X.X../X.....X","X..X..X/.XX.XX./..X.X../..XXX../XX.X.XX/..XXX../..X.X..","XX.X.XX/.XX.XX./.XXXXX./XXXXXXX/X.....X/...X.../.XX.XX.",".X...X./XX...XX/.X.X.X./..XXX../.XXXXX./X.XXX.X/..X.X..","..XXX../X..X..X/XXX.XXX/XX...XX/...X.../XXX.XXX/..X.X..","XXX.XXX/.X.X.X./.X...X./XX.X.XX/.XX.XX./..X.X../.XXXXX.","X.....X/XXX.XXX/.X...X./XXXXXXX/X.....X/.X.X.X./XXX.XXX"]},"10":{"names":["하트","고양이","집","나무","로켓","꽃","물고기","왕관","별","사과","버섯","우산","몽글 공룡","아기 구름이","포근 구슬","솜사탕 새싹","숲속 부엉이","뽀송 나비","반달 토끼","씩씩 물방울","신나는 나비","반딧불 친구","뽀송 강아지","말랑 강아지","하늘 나비","레몬 별","반짝 구슬","솜사탕 로봇","보송 로봇","딸기 요정","하늘 친구","용감 요정","뽀송 요정","무지개 토끼","아기 고슴도치","아기 로봇","반짝 펭귄","용감 부엉이","말랑 공룡","신나는 구름이","포근 다람쥐","바다 로봇","몽글 나비","반딧불 젤리","뽀송 별","무지개 젤리","새싹 나비","민트 고슴도치","딸기 별","뽀송 새싹","하늘 젤리","숲속 펭귄","별빛 다람쥐","초코 토끼","숲속 고슴도치","별빛 펭귄","동글 몬스터","몽글 펭귄","말랑 구름이","반딧불 부엉이","보송 강아지","솜사탕 별","딸기 친구","딸기 물방울","노을 공룡","보송 구슬","신나는 고슴도치","용감 펭귄","아기 구슬","신나는 젤리","요술 별","방글 요정","구름 거북이","반달 젤리","숲속 새싹","달콤 강아지","초코 몬스터","씩씩 몬스터","민트 젤리","새싹 구슬","아기 공룡","보송 구름이","반달 친구","무지개 고양이","숲속 친구","씩씩 친구","뽀송 거북이","동글 물방울","딸기 젤리","바다 펭귄","꽃잎 토끼","딸기 거북이","말랑 나비","방글 구슬","포근 젤리","아기 나비","반딧불 거북이","노을 새싹","달콤 구름이","딸기 구슬"],"rows":["..XXX.XXX./.XXXXXXXX./XXXXXXXXXX/XXXXXXXXXX/XXXXXXXXXX/XXXXXXXXXX/.XXXXXXXX./..XXXXXX../...XXXX.../....XX....","X........X/XX......XX/XXX....XXX/XXXXXXXXXX/X.XXXXXX.X/X.XXXXXX.X/XXXXXXXXXX/X.XXXXXX.X/.XXXXXXXX./..XX..XX..","....XX..../...XXXX.../..XXXXXX../.XXXXXXXX./XXXXXXXXXX/XXXXXXXXXX/..X....X../..X.XX.X../..X.XX.X../..XXXXXX..","....XX..../...XXXX.../..XXXXXX../.XXXXXXXX./XXXXXXXXXX/...XXXX.../....XX..../....XX..../...XXXX.../..XXXXXX..","...XXXX.../..XXXXXX../.XXX..XXX./.XXXXXXXX./.XXXXXXXX./.XXXXXXXX./.XXX..XXX./..XXXXXX../.XX....XX./XXX....XXX","...XXXX.../..XXXXXX../.XX.XX.XX./..XXXXXX../...XXXX.../....XX..../XX.XX.XX../XXXXXXXXXX/XX.XX.XX../...XXXX...","....XX..../...XXXX.../XXXXXXXX../XX.XXXXXXX/XXXXXXXXXX/XX.XXXXXXX/XXXXXXXX../...XXXX.../....XX..../...XXXX...","X...XX...X/XX.XXXX.XX/XXXXXXXXXX/XXXXXXXXXX/XXXXXXXXXX/XXXXXXXXXX/.XXXXXXXX./.XXXXXXXX./XXXXXXXXXX/XXXXXXXXXX","....XX..../...XXXX.../XXXXXXXXXX/.XXXXXXXX./..XXXXXX../..XXXXXX../.XXX..XXX./.XX....XX./.XX....XX./..X....X..","....XX..../...XXXX.../..XXXXXX../.XXXXXXXX./XXXXXXXXXX/XXXXXXXXXX/XXXXXXXXXX/.XXXXXXXX./..XXXXXX../...XXXX...","..XXXXXX../.XXXXXXXX./XXXXXXXXXX/XX.XXXX.XX/.XXXXXXXX./...XXXX.../...XXXX.../...XXXX.../...XXXX.../..XXXXXX..","...XXXX.../..XXXXXX../.XXXXXXXX./XXXXXXXXXX/XX.XXXX.XX/....XX..../....XX..../....XX..../....XX..../....XX....",".XXX..XXX./XX.XXXX.XX/.X......X./X..XXXX..X/X........X/XXX.XX.XXX/.X.XXXX.X./.X.XXXX.X./.XXXXXXXX./X........X","X........X/...X..X.../..XX..XX../.XX.XX.XX./...XXXX.../.XX.XX.XX./....XX..../.XX....XX./..XX..XX../X.XXXXXX.X",".XX.XX.XX./XXX.XX.XXX/X...XX...X/X........X/X........X/.XXX..XXX./X...XX...X/.X.XXXX.X./XX......XX/XX..XX..XX","XX......XX/.X......X./.XX.XX.XX./XXXX..XXXX/X........X/.XX....XX./..XXXXXX../XXXX..XXXX/XX.XXXX.XX/XX..XX..XX","..X.XX.X../..X.XX.X../..X....X../.XX....XX./.X..XX..X./X.XXXXXX.X/XX......XX/..XX..XX../.XX.XX.XX./..X.XX.X..",".XX....XX./..X.XX.X../....XX..../XXXXXXXXXX/.XXXXXXXX./.X......X./.X.XXXX.X./.XX.XX.XX./XXX....XXX/.X.XXXX.X.","XXX....XXX/X..XXXX..X/..XXXXXX../..XX..XX../.X.XXXX.X./X........X/XXXX..XXXX/.XX....XX./.XXX..XXX./.X..XX..X.","X........X/XXX....XXX/XXX....XXX/..XXXXXX../...XXXX.../XXX....XXX/.X..XX..X./....XX..../XX.XXXX.XX/..XXXXXX..","XXXX..XXXX/.XX.XX.XX./.XX.XX.XX./.X......X./.XXX..XXX./XXX.XX.XXX/.XX.XX.XX./X...XX...X/.XXXXXXXX./..X....X..","...XXXX.../.X..XX..X./XXXXXXXXXX/...XXXX.../XXX....XXX/.XXX..XXX./..XX..XX../..XXXXXX../XXX.XX.XXX/XX..XX..XX","..X....X../XXXXXXXXXX/XXXXXXXXXX/..XX..XX../...X..X.../....XX..../XX......XX/..XX..XX../XXX.XX.XXX/X.XXXXXX.X",".XXX..XXX./.X..XX..X./XX......XX/X........X/X.XXXXXX.X/X.XXXXXX.X/..XXXXXX../XXX.XX.XXX/X...XX...X/.XXXXXXXX.","X........X/.X..XX..X./XXX....XXX/.X......X./..X.XX.X../..X....X../..XX..XX../..XXXXXX../.XX.XX.XX./....XX....","....XX..../XXXX..XXXX/XXXX..XXXX/XXX.XX.XXX/.X.XXXX.X./X...XX...X/..XXXXXX../X..XXXX..X/...X..X.../.XXX..XXX.","..XX..XX../.XX.XX.XX./X........X/..XX..XX../X.XXXXXX.X/XXXXXXXXXX/.XXXXXXXX./XX......XX/..XX..XX../.X......X.",".X.XXXX.X./.X..XX..X./.X.XXXX.X./.X.XXXX.X./...XXXX.../.X......X./XXXXXXXXXX/...XXXX.../XXX....XXX/....XX....","...XXXX.../..XXXXXX../.XXXXXXXX./..XX..XX../XXXX..XXXX/X...XX...X/..XXXXXX../XX......XX/..X....X../...XXXX...","X........X/XXXX..XXXX/..X....X../X.XXXXXX.X/XX.XXXX.XX/XX..XX..XX/..X.XX.X../X...XX...X/.XX.XX.XX./.XX.XX.XX.","XXX....XXX/..X.XX.X../X.XXXXXX.X/XXX.XX.XXX/..X.XX.X../..XXXXXX../.XXXXXXXX./XXX....XXX/X..XXXX..X/X..XXXX..X","..X....X../XX.XXXX.XX/.XX.XX.XX./XXX....XXX/....XX..../...XXXX.../.XXX..XXX./XXX.XX.XXX/..XXXXXX../....XX....","...XXXX.../X.XXXXXX.X/X.XXXXXX.X/XXXX..XXXX/.X..XX..X./.X..XX..X./.X..XX..X./.XXX..XXX./....XX..../.X......X.","X...XX...X/X........X/.XXXXXXXX./....XX..../XXXXXXXXXX/XXXXXXXXXX/..XX..XX../XXXXXXXXXX/.X.XXXX.X./..X.XX.X..",".XXXXXXXX./.XX....XX./XX......XX/X...XX...X/X...XX...X/..X.XX.X../XXXX..XXXX/XXX.XX.XXX/..X.XX.X../XXX....XXX",".X......X./XXX....XXX/.XX....XX./XX..XX..XX/X.XXXXXX.X/..X.XX.X../.XX....XX./.XX....XX./XX......XX/XXXX..XXXX",".XXX..XXX./XXX.XX.XXX/.X..XX..X./X........X/.X......X./XX.XXXX.XX/..XX..XX../..XX..XX../.X.XXXX.X./.XXXXXXXX.",".X.XXXX.X./X..XXXX..X/.XX.XX.XX./XXX....XXX/XX.XXXX.XX/..XXXXXX../.XXXXXXXX./.XX.XX.XX./X...XX...X/X........X","XX......XX/.XXX..XXX./.XXX..XXX./X...XX...X/XXXXXXXXXX/XXXX..XXXX/...X..X.../...X..X.../XX......XX/XXXXXXXXXX","..XX..XX../X.XXXXXX.X/X..XXXX..X/XXX....XXX/X.XXXXXX.X/.X.XXXX.X./.XX....XX./.XXXXXXXX./XXX....XXX/XXX....XXX",".XX....XX./..X....X../X.XXXXXX.X/..XX..XX../..X.XX.X../.XX.XX.XX./X..XXXX..X/.X..XX..X./..XXXXXX../X.XXXXXX.X","X...XX...X/X........X/X........X/X...XX...X/X.XXXXXX.X/XXXXXXXXXX/X...XX...X/...XXXX.../.X......X./XX.XXXX.XX","XX..XX..XX/..XXXXXX../.XXXXXXXX./.XXX..XXX./...X..X.../..XXXXXX../.X.XXXX.X./XX......XX/.X..XX..X./XXXX..XXXX",".XXXXXXXX./X.XXXXXX.X/.X......X./XXX.XX.XXX/XXXX..XXXX/XXXX..XXXX/XX..XX..XX/..XXXXXX../XX..XX..XX/.X..XX..X.","X.XXXXXX.X/XXXXXXXXXX/.XX.XX.XX./..X.XX.X../...X..X.../...X..X.../...X..X.../XX.XXXX.XX/....XX..../..X....X..","XXXXXXXXXX/XXXX..XXXX/X..XXXX..X/X...XX...X/X...XX...X/XX..XX..XX/XX......XX/XXX.XX.XXX/XX..XX..XX/.X.XXXX.X.","XXXXXXXXXX/X.XXXXXX.X/...XXXX.../XXXXXXXXXX/XXX.XX.XXX/..XXXXXX../..XX..XX../XX......XX/.X..XX..X./..X.XX.X..",".XX....XX./.XXX..XXX./..X.XX.X../XXXXXXXXXX/XXXXXXXXXX/.XXXXXXXX./.XX.XX.XX./.XXX..XXX./...XXXX.../.XX.XX.XX.",".XXX..XXX./XXXX..XXXX/XXXXXXXXXX/...XXXX.../X...XX...X/XXX.XX.XXX/XXXXXXXXXX/XX..XX..XX/..X.XX.X../X...XX...X",".XXXXXXXX./X.XXXXXX.X/X.XXXXXX.X/XXXXXXXXXX/XX.XXXX.XX/XX..XX..XX/.XX....XX./X........X/XXX....XXX/..XX..XX..","XXXXXXXXXX/XX.XXXX.XX/..X.XX.X../X..XXXX..X/X..XXXX..X/X........X/.XX....XX./....XX..../X..XXXX..X/...X..X...","....XX..../XXX....XXX/X........X/.XXXXXXXX./XXXXXXXXXX/.X.XXXX.X./...XXXX.../..XX..XX../..X....X../XX.XXXX.XX","...X..X.../.XX.XX.XX./.X.XXXX.X./XXX.XX.XXX/XX..XX..XX/XX..XX..XX/X........X/XX.XXXX.XX/..X....X../..X....X..",".XXX..XXX./XXXX..XXXX/.XXXXXXXX./..XXXXXX../XXXX..XXXX/XXX....XXX/XXXXXXXXXX/.X......X./..X.XX.X../..X.XX.X..",".XXX..XXX./XX......XX/...XXXX.../...XXXX.../..XXXXXX../..X.XX.X../XXX....XXX/X.XXXXXX.X/XXXXXXXXXX/XX..XX..XX","X.XXXXXX.X/.XXX..XXX./XXX....XXX/XXXXXXXXXX/....XX..../.XX....XX./.X..XX..X./XXX....XXX/XXXX..XXXX/.X......X.",".XX....XX./..X....X../X..XXXX..X/..XX..XX../X...XX...X/X..XXXX..X/X..XXXX..X/X.XXXXXX.X/XX..XX..XX/.X.XXXX.X.","XXX.XX.XXX/XXX.XX.XXX/XX.XXXX.XX/.X.XXXX.X./.X.XXXX.X./...XXXX.../X..XXXX..X/.XXXXXXXX./.X..XX..X./XXXX..XXXX",".XXXXXXXX./XXX.XX.XXX/...XXXX.../..XX..XX../.XX....XX./XX......XX/.X......X./XXX.XX.XXX/XXX....XXX/XXXXXXXXXX","XX.XXXX.XX/.XX....XX./XXX....XXX/XXX....XXX/XX......XX/..X.XX.X../.XXXXXXXX./XXXXXXXXXX/XX..XX..XX/.X.XXXX.X.","....XX..../X.XXXXXX.X/XXXX..XXXX/..XXXXXX../.XX.XX.XX./.X.XXXX.X./.XX....XX./XX......XX/..XXXXXX../..X.XX.X..","X...XX...X/X........X/.XX.XX.XX./X.XXXXXX.X/XX.XXXX.XX/X...XX...X/XXX....XXX/.X.XXXX.X./XX.XXXX.XX/....XX....",".X..XX..X./.X..XX..X./X..XXXX..X/XXX.XX.XXX/XX......XX/.XX....XX./.X......X./.XX.XX.XX./X..XXXX..X/.X.XXXX.X.",".X......X./..XXXXXX../X........X/.XXX..XXX./XX.XXXX.XX/..XX..XX../..X....X../X.XXXXXX.X/XXX.XX.XXX/XX..XX..XX","...X..X.../X........X/XX......XX/XX.XXXX.XX/...XXXX.../XX.XXXX.XX/..X.XX.X../X..XXXX..X/..X.XX.X../..X.XX.X..","..XXXXXX../..XXXXXX../XX.XXXX.XX/.XX.XX.XX./X.XXXXXX.X/....XX..../XX......XX/..XX..XX../.XXX..XXX./...X..X...","XXXXXXXXXX/.XXXXXXXX./.X..XX..X./.X......X./.XXXXXXXX./X..XXXX..X/.X.XXXX.X./..X....X../..X....X../...X..X...","X...XX...X/.X.XXXX.X./.X.XXXX.X./XXX.XX.XXX/.X.XXXX.X./...X..X.../...XXXX.../...XXXX.../XX.XXXX.XX/X..XXXX..X","XX..XX..XX/XXXX..XXXX/.XX.XX.XX./XXX.XX.XXX/.X..XX..X./.X......X./..X....X../XX.XXXX.XX/.XX....XX./.XXX..XXX.","..X.XX.X../..X.XX.X../.X......X./..X....X../.XXX..XXX./XXX....XXX/XXXX..XXXX/.XXXXXXXX./..X....X../X.XXXXXX.X","XXXXXXXXXX/XX..XX..XX/..XX..XX../XX.XXXX.XX/.X.XXXX.X./..XXXXXX../.XXX..XXX./.XX....XX./XXXXXXXXXX/..XX..XX..",".X......X./XX..XX..XX/.XX.XX.XX./XX.XXXX.XX/XX..XX..XX/..XXXXXX../XXXXXXXXXX/XXX.XX.XXX/XX......XX/...XXXX...","...X..X.../X..XXXX..X/..XXXXXX../XX......XX/XX..XX..XX/X..XXXX..X/.XXXXXXXX./XXX....XXX/XXX.XX.XXX/..X.XX.X..",".XXX..XXX./XXX....XXX/X...XX...X/XX......XX/.X......X./....XX..../XXX....XXX/.XXX..XXX./XXXXXXXXXX/.XXXXXXXX.","XXXX..XXXX/.X..XX..X./XX.XXXX.XX/XXX....XXX/..X....X../X.XXXXXX.X/X..XXXX..X/XXXX..XXXX/XXX.XX.XXX/X...XX...X","X..XXXX..X/...X..X.../X.XXXXXX.X/XX..XX..XX/..XX..XX../.XX.XX.XX./..XXXXXX../X...XX...X/XXX....XXX/XXX....XXX","....XX..../XX..XX..XX/X...XX...X/X...XX...X/XX..XX..XX/XXXX..XXXX/..X....X../.XX.XX.XX./.XX.XX.XX./XX..XX..XX",".XXX..XXX./..XX..XX../...X..X.../XX......XX/X..XXXX..X/...XXXX.../XX..XX..XX/XXXXXXXXXX/XXX....XXX/X........X","..X....X../X.XXXXXX.X/.X.XXXX.X./.X......X./....XX..../XX.XXXX.XX/XXX.XX.XXX/X........X/XXXXXXXXXX/X..XXXX..X","..X.XX.X../X.XXXXXX.X/XXX....XXX/.X..XX..X./..XXXXXX../XX.XXXX.XX/...XXXX.../....XX..../XXXX..XXXX/.X.XXXX.X.","..XX..XX../.X......X./.X..XX..X./.XXXXXXXX./XXXX..XXXX/...XXXX.../XXXX..XXXX/..XX..XX../XXXXXXXXXX/XXX.XX.XXX","..X.XX.X../X..XXXX..X/XX.XXXX.XX/....XX..../.XXX..XXX./.XX....XX./X..XXXX..X/..XXXXXX../XXX....XXX/.XX....XX.","..X.XX.X../.XXXXXXXX./X........X/XXXX..XXXX/XXX.XX.XXX/.XXX..XXX./XXXX..XXXX/.XXX..XXX./XXXXXXXXXX/XXX.XX.XXX","..X....X../..XX..XX../...XXXX.../..X....X../XX......XX/...XXXX.../XX..XX..XX/.XXX..XXX./.XXX..XXX./XXXXXXXXXX",".XX.XX.XX./.XXXXXXXX./X.XXXXXX.X/X........X/.XX....XX./XXXX..XXXX/.XX.XX.XX./XXX.XX.XXX/.X.XXXX.X./.XX.XX.XX.","XXXXXXXXXX/.XXX..XXX./.XX....XX./XXX.XX.XXX/X.XXXXXX.X/XXX.XX.XXX/.X.XXXX.X./XX..XX..XX/X........X/X...XX...X","XXXX..XXXX/X...XX...X/...XXXX.../X..XXXX..X/XXXX..XXXX/XXXX..XXXX/..XX..XX../..XXXXXX../XXX....XXX/.X.XXXX.X.","XXX.XX.XXX/XX......XX/.X..XX..X./.XXX..XXX./.XXX..XXX./..XX..XX../..X....X../.XX....XX./XXXX..XXXX/XXXXXXXXXX","....XX..../X..XXXX..X/X........X/....XX..../.XX.XX.XX./...XXXX.../XXXXXXXXXX/.XX.XX.XX./XX.XXXX.XX/XXX....XXX",".XXX..XXX./.X.XXXX.X./.X.XXXX.X./X..XXXX..X/.X......X./.XXX..XXX./.XXX..XXX./....XX..../..XXXXXX../XXX.XX.XXX","X........X/...XXXX.../..XX..XX../..XX..XX../.XXXXXXXX./XXX.XX.XXX/XXX....XXX/XX.XXXX.XX/..XXXXXX../X...XX...X","..X.XX.X../XXX.XX.XXX/.X......X./XX......XX/.XXXXXXXX./...X..X.../..XX..XX../X.XXXXXX.X/.XXXXXXXX./.X......X.","XX..XX..XX/X.XXXXXX.X/XX......XX/..XX..XX../...XXXX.../..XX..XX../.XX....XX./XXXXXXXXXX/.XXX..XXX./.X......X.","XXX.XX.XXX/XXXXXXXXXX/XXXXXXXXXX/..X.XX.X../....XX..../...X..X.../.X.XXXX.X./.X......X./.X......X./..XX..XX..","..X....X../X...XX...X/XX.XXXX.XX/XXX....XXX/XXX....XXX/XXXX..XXXX/XXXX..XXXX/.X..XX..X./.XX.XX.XX./.X......X.","XXXX..XXXX/XX......XX/.X.XXXX.X./XXXXXXXXXX/XX..XX..XX/.X.XXXX.X./XX..XX..XX/XX..XX..XX/....XX..../..X.XX.X..","..X....X../X.XXXXXX.X/..X....X../X...XX...X/X..XXXX..X/...XXXX.../XXXXXXXXXX/...XXXX.../...XXXX.../....XX....","....XX..../XX..XX..XX/...XXXX.../..XXXXXX../.XXX..XXX./...XXXX.../...XXXX.../XXX.XX.XXX/X.XXXXXX.X/..XXXXXX..","XXX.XX.XXX/XXXX..XXXX/XX.XXXX.XX/XX......XX/XX..XX..XX/..XXXXXX../XXX.XX.XXX/....XX..../XXXX..XXXX/XXX....XXX","XX......XX/XX..XX..XX/XX......XX/X...XX...X/XXX.XX.XXX/.X.XXXX.X./.XXX..XXX./.X.XXXX.X./.XX.XX.XX./XXX.XX.XXX"]}};
/* ==== LEVEL DATA END ==== */

  /* ---------- 규칙 계산 도우미 ---------- */
  function runsOf(arr) {
    var out = [], n = 0;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i]) n++;
      else if (n) { out.push(n); n = 0; }
    }
    if (n) out.push(n);
    return out;
  }
  function sameArr(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function parseEnc(enc, n) {
    var rows = enc.split('/'), bits = [];
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) bits.push(rows[r].charAt(c) === 'X' ? 1 : 0);
    }
    return bits;
  }
  function hintsOf(bits, n) {
    var rows = [], cols = [], r, c, line;
    for (r = 0; r < n; r++) { line = []; for (c = 0; c < n; c++) line.push(bits[r * n + c]); rows.push(runsOf(line)); }
    for (c = 0; c < n; c++) { line = []; for (r = 0; r < n; r++) line.push(bits[r * n + c]); cols.push(runsOf(line)); }
    return { rows: rows, cols: cols };
  }
  function levelOf(diff, idx) {
    var n = SIZE[diff] || 5;
    var d = (NONO_DATA && NONO_DATA[String(n)]) || { names: ['하트'], rows: ['XX.XX/XXXXX/XXXXX/.XXX./..X..'] };
    var i = ((idx % d.rows.length) + d.rows.length) % d.rows.length;
    var enc = d.rows[i], bits = parseEnc(enc, n), h = hintsOf(bits, n);
    var filled = 0; for (var k = 0; k < bits.length; k++) if (bits[k]) filled++;
    return { n: n, idx: i, name: d.names[i] || '숨은 그림', enc: enc, target: bits, rowHints: h.rows, colHints: h.cols, filled: filled };
  }

  /* ---------- 유일 해 검사기 (검증용 · BP._nonoUtil) ---------- */
  var patCache = {};
  function linePatterns(n, hints) {
    var key = n + '|' + hints.join(',');
    if (patCache[key]) return patCache[key];
    var out = [];
    if (!hints.length) { var z = []; for (var i = 0; i < n; i++) z.push(0); out.push(z); }
    else {
      (function rec(hi, start, bits) {
        if (hi === hints.length) {
          var b = bits.slice(); while (b.length < n) b.push(0); out.push(b); return;
        }
        var need = 0; for (var j = hi; j < hints.length; j++) need += hints[j];
        need += hints.length - hi - 1;
        var maxStart = n - need;
        for (var s = start; s <= maxStart; s++) {
          var nb = bits.slice(); while (nb.length < s) nb.push(0);
          for (var k = 0; k < hints[hi]; k++) nb.push(1);
          if (hi < hints.length - 1) nb.push(0);
          rec(hi + 1, nb.length, nb);
        }
      })(0, 0, []);
    }
    patCache[key] = out;
    return out;
  }
  function countSolutions(n, rowHints, colHints, limit) {
    limit = limit || 2;
    var rp = [], cp = [], i, j, k;
    for (i = 0; i < n; i++) { rp.push(linePatterns(n, rowHints[i]).slice()); cp.push(linePatterns(n, colHints[i]).slice()); }
    function propagate(rp, cp) {
      var changed = true;
      while (changed) {
        changed = false;
        for (var r = 0; r < n; r++) {
          if (!rp[r].length) return false;
          for (var c = 0; c < n; c++) {
            var first = rp[r][0][c], same = true;
            for (var p = 1; p < rp[r].length; p++) if (rp[r][p][c] !== first) { same = false; break; }
            if (!same) continue;
            var nc = [];
            for (k = 0; k < cp[c].length; k++) if (cp[c][k][r] === first) nc.push(cp[c][k]);
            if (nc.length !== cp[c].length) { cp[c] = nc; changed = true; if (!nc.length) return false; }
          }
        }
        for (var c2 = 0; c2 < n; c2++) {
          if (!cp[c2].length) return false;
          for (var r2 = 0; r2 < n; r2++) {
            var f2 = cp[c2][0][r2], same2 = true;
            for (var q = 1; q < cp[c2].length; q++) if (cp[c2][q][r2] !== f2) { same2 = false; break; }
            if (!same2) continue;
            var nr = [];
            for (k = 0; k < rp[r2].length; k++) if (rp[r2][k][c2] === f2) nr.push(rp[r2][k]);
            if (nr.length !== rp[r2].length) { rp[r2] = nr; changed = true; if (!nr.length) return false; }
          }
        }
      }
      return true;
    }
    var count = 0;
    function dfs(rp, cp) {
      if (count >= limit) return;
      var allDone = true;
      for (var r = 0; r < n; r++) if (rp[r].length > 1) { allDone = false; break; }
      if (allDone) { count++; return; }
      if (!propagate(rp, cp)) return;
      var br = -1, bl = 1e9, bc = -1, bcl = 1e9;
      for (var r3 = 0; r3 < n; r3++) if (rp[r3].length > 1 && rp[r3].length < bl) { bl = rp[r3].length; br = r3; }
      for (var c3 = 0; c3 < n; c3++) if (cp[c3].length > 1 && cp[c3].length < bcl) { bcl = cp[c3].length; bc = c3; }
      if (br >= 0 && (bc < 0 || bl <= bcl)) {
        for (var a = 0; a < rp[br].length && count < limit; a++) {
          var nrp = rp.slice(); nrp[br] = [rp[br][a]];
          dfs(nrp, cp);
        }
      } else if (bc >= 0) {
        for (var b = 0; b < cp[bc].length && count < limit; b++) {
          var ncp = cp.slice(); ncp[bc] = [cp[bc][b]];
          dfs(rp, ncp);
        }
      }
    }
    if (!propagate(rp, cp)) return 0;
    dfs(rp, cp);
    return count;
  }

  var X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 L19 19 M19 5 L5 19" stroke="#c9a9bb" stroke-width="3.6" stroke-linecap="round"/></svg>';
  var NONO_ICON = '<svg class="ic-svg" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5.5" fill="#ff6f91"/><g fill="#fff"><rect x="6" y="7" width="4" height="4" rx="1.1"/><rect x="14" y="7" width="4" height="4" rx="1.1"/><rect x="6" y="11" width="12" height="4" rx="1.1"/><rect x="9" y="15" width="6" height="3.2" rx="1.1"/></g></svg>';

  BP.register('nonogram', {
    emoji: NONO_ICON, title: '네모네모로직', theme: '픽셀 그림 퍼즐', bodyClass: 'nono-page', kind: 'puzzle', timeLimit: 150,
    diffShort: { easy: '5×5', normal: '7×7', hard: '10×10' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<section class="nono-wrap">' +
        '  <div class="nono-card n5" data-role="card">' +
        '    <div class="nono-board">' +
        '      <div class="nono-corner"><span data-role="sizeBadge">5×5</span></div>' +
        '      <div class="nono-colhints" data-role="colhints"></div>' +
        '      <div class="nono-rowhints" data-role="rowhints"></div>' +
        '      <div class="nono-grid" data-role="grid"></div>' +
        '    </div>' +
        '  </div>' +
        '</section>' +
        '<aside class="panel">' +
        '  <section class="p-card"><div class="p-title">🎯 행과 열 숫자를 맞춰 칠해요!</div>' +
        '    <p class="p-text">각 줄의 숫자는 칠해야 하는 칸 수예요.<br><span data-role="sizeText">5×5</span> 판을 다 칠하면 숨은 그림이 나타나요!</p></section>' +
        '  <section class="p-card">' +
        '    <div class="p-label">칠하기 방식</div>' +
        '    <div class="nono-mode">' +
        '      <button class="nm-btn on" type="button" data-nmode="fill">🖌️ 칠하기</button>' +
        '      <button class="nm-btn" type="button" data-nmode="x">✖ X 표시</button>' +
        '    </div>' +
        '    <div class="tiny-note">X 표시는 "비어 있어요" 표시예요</div>' +
        '  </section>' +
        '  <section class="p-card">' +
        '    <div class="p-label" data-role="progLabel">쉬움 진행률 · 1번째 문제</div>' +
        '    <div class="progress-big"><div class="nums"><span data-role="fillN">0</span><small data-role="fillTot"> / 0칸</small></div>' +
        '      <div class="bar"><i data-role="fillBar" style="width:0%"></i></div></div>' +
        '    <div class="tiny-note" data-role="fillNote">완성까지 0칸 남았어요 · X 표시 0칸</div>' +
        '    <div class="tiny-note" data-role="allNote"></div>' +
        '  </section>' +
        '  <div class="btn-row">' +
        '    <button class="btn ghost btn-sm" type="button" data-role="undo">↩ 되돌리기</button>' +
        '    <button class="btn btn-sm" type="button" data-role="restart">🔄 처음부터</button>' +
        '  </div>' +
        '</aside>';

      var card = stage.querySelector('[data-role="card"]');
      var badge = stage.querySelector('[data-role="sizeBadge"]');
      var sizeText = stage.querySelector('[data-role="sizeText"]');
      var colHintsEl = stage.querySelector('[data-role="colhints"]');
      var rowHintsEl = stage.querySelector('[data-role="rowhints"]');
      var gridEl = stage.querySelector('[data-role="grid"]');
      var progLabel = stage.querySelector('[data-role="progLabel"]');
      var fillN = stage.querySelector('[data-role="fillN"]');
      var fillTot = stage.querySelector('[data-role="fillTot"]');
      var fillBar = stage.querySelector('[data-role="fillBar"]');
      var fillNote = stage.querySelector('[data-role="fillNote"]');
      var allNote = stage.querySelector('[data-role="allNote"]');

      var lv = null, n = 5, grid = [], done = false, paintMode = 'fill', sel = null;
      var undoStack = [], drag = null, timers = [];

      function resetState() {
        grid = [];
        for (var i = 0; i < n * n; i++) grid.push(0);
        undoStack = []; sel = null; done = false; drag = null;
      }

      function buildBoard() {
        card.className = 'nono-card n' + n;
        badge.textContent = n + '×' + n;
        sizeText.textContent = n + '×' + n;
        var html = '', r, c;
        for (c = 0; c < n; c++) {
          var ch = '<div class="nh" data-ch="' + c + '">';
          for (var k = 0; k < lv.colHints[c].length; k++) ch += '<span>' + lv.colHints[c][k] + '</span>';
          html += ch + '</div>';
        }
        colHintsEl.innerHTML = html;
        html = '';
        for (r = 0; r < n; r++) {
          var rh = '<div class="nh" data-rh="' + r + '">';
          for (var j = 0; j < lv.rowHints[r].length; j++) rh += '<span>' + lv.rowHints[r][j] + '</span>';
          html += rh + '</div>';
        }
        rowHintsEl.innerHTML = html;
        html = '';
        for (r = 0; r < n; r++) {
          for (c = 0; c < n; c++) html += '<div class="nc" data-r="' + r + '" data-c="' + c + '"></div>';
        }
        gridEl.innerHTML = html;
      }

      function lineDone(vals, hint) { return sameArr(runsOf(vals), hint); }

      function render() {
        var r, c, i, k;
        // 칸
        var cells = gridEl.children;
        for (r = 0; r < n; r++) {
          for (c = 0; c < n; c++) {
            i = r * n + c;
            var el = cells[i], v = grid[i];
            el.className = 'nc' + (v === 1 ? ' filled' : v === 2 ? ' x' : '') + (sel && sel.r === r && sel.c === c ? ' sel' : '');
            var wantX = v === 2;
            var hasSvg = el.firstChild;
            if (wantX && !hasSvg) el.innerHTML = X_SVG;
            else if (!wantX && hasSvg) el.innerHTML = '';
          }
        }
        // 힌트: 완성(초록) / 현재 줄(노랑)
        var rowHs = rowHintsEl.children, colHs = colHintsEl.children;
        for (r = 0; r < n; r++) {
          var rowVals = []; for (c = 0; c < n; c++) rowVals.push(grid[r * n + c] === 1);
          var rd = lv.rowHints[r].length > 0 && lineDone(rowVals, lv.rowHints[r]);
          var re = rowHs[r];
          re.className = 'nh' + (rd ? ' done' : (sel && sel.r === r ? ' active' : ''));
        }
        for (c = 0; c < n; c++) {
          var colVals = []; for (r = 0; r < n; r++) colVals.push(grid[r * n + c] === 1);
          var cd = lv.colHints[c].length > 0 && lineDone(colVals, lv.colHints[c]);
          var ce = colHs[c];
          ce.className = 'nh' + (cd ? ' done' : (sel && sel.c === c ? ' active' : ''));
        }
        // 진행률
        var filledNow = 0, xNow = 0;
        for (k = 0; k < n * n; k++) { if (grid[k] === 1) filledNow++; else if (grid[k] === 2) xNow++; }
        fillN.textContent = filledNow;
        fillTot.textContent = ' / ' + lv.filled + '칸';
        fillBar.style.width = Math.min(100, Math.round(filledNow / Math.max(1, lv.filled) * 100)) + '%';
        var left = Math.max(0, lv.filled - filledNow);
        fillNote.textContent = (done || left === 0) ? '모든 칸을 맞췄어요!' : ('완성까지 ' + left + '칸 남았어요 · X 표시 ' + xNow + '칸');
        allNote.textContent = api.diffLabel(api.diff) + ' 진행률 ' + BP.progressOf('nonogram', api.diff) + ' / 100';
      }

      function isComplete() {
        var arr = [], r, c;
        for (r = 0; r < n; r++) {
          arr = []; for (c = 0; c < n; c++) arr.push(grid[r * n + c] === 1);
          if (!lineDone(arr, lv.rowHints[r])) return false;
        }
        for (c = 0; c < n; c++) {
          arr = []; for (r = 0; r < n; r++) arr.push(grid[r * n + c] === 1);
          if (!lineDone(arr, lv.colHints[c])) return false;
        }
        return true;
      }

      function miniArtHtml() {
        var html = '';
        for (var i = 0; i < n * n; i++) html += '<span class="' + (lv.target[i] ? 'on' : '') + '"></span>';
        return '<div class="nr-art" style="grid-template-columns:repeat(' + n + ',1fr)">' + html + '</div>';
      }

      function finish() {
        if (done) return;
        done = true; sel = null; drag = null;
        render();
        timers.push(setTimeout(function () {
          api.complete();
          var modal = stage.querySelector('.bp-overlay .bp-modal');
          if (!modal) return;
          var h2 = modal.querySelector('h2'), p = modal.querySelector('p');
          var box = document.createElement('div');
          box.className = 'nono-reveal';
          box.innerHTML = miniArtHtml() + '<div class="nr-name">「' + BP.esc(lv.name) + '」</div>';
          if (p) modal.insertBefore(box, p); else modal.appendChild(box);
          if (h2 && h2.textContent.indexOf('100판') < 0) h2.textContent = '짠! 숨은 그림을 찾았어요!';
        }, 320));
      }

      function snapshot() { return grid.slice(); }

      function apply(cellIdx, val) {
        if (cellIdx < 0 || cellIdx >= n * n) return;
        if (grid[cellIdx] === val) return;
        grid[cellIdx] = val;
      }

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        lv = levelOf(diff, idx);
        n = lv.n;
        resetState();
        buildBoard();
        progLabel.textContent = api.diffLabel(diff) + ' 진행률 · ' + (lv.idx + 1) + '번째 문제';
        render();
        if (isComplete()) finish(); // 빈 판이 정답인 예외는 없음(안전장치)
      }

      function cellAt(target) {
        var el = target && target.closest ? target.closest('.nc') : null;
        if (!el || !gridEl.contains(el)) return -1;
        return (+el.getAttribute('data-r')) * n + (+el.getAttribute('data-c'));
      }

      function onDown(ev) {
        if (done) return;
        var i = cellAt(ev.target);
        if (i < 0) return;
        ev.preventDefault();
        var val;
        if (paintMode === 'fill') val = grid[i] === 1 ? 0 : 1;
        else val = grid[i] === 2 ? 0 : 2;
        undoStack.push(snapshot());
        if (undoStack.length > 200) undoStack.shift();
        apply(i, val);
        drag = { val: val, last: i };
        sel = { r: Math.floor(i / n), c: i % n };
        try { gridEl.setPointerCapture(ev.pointerId); } catch (e) { }
        render();
      }
      function onMove(ev) {
        if (!drag || done) return;
        var el = document.elementFromPoint(ev.clientX, ev.clientY);
        var i = cellAt(el);
        if (i < 0 || i === drag.last) return;
        drag.last = i;
        apply(i, drag.val);
        sel = { r: Math.floor(i / n), c: i % n };
        render();
      }
      function onUp() {
        if (!drag) return;
        drag = null;
        if (isComplete()) finish();
      }
      gridEl.addEventListener('pointerdown', onDown);
      gridEl.addEventListener('pointermove', onMove);
      gridEl.addEventListener('pointerup', onUp);
      gridEl.addEventListener('pointercancel', onUp);

      stage.querySelectorAll('[data-nmode]').forEach(function (b) {
        b.addEventListener('click', function () {
          paintMode = b.getAttribute('data-nmode');
          stage.querySelectorAll('[data-nmode]').forEach(function (x) { x.classList.toggle('on', x === b); });
        });
      });
      stage.querySelector('[data-role="undo"]').addEventListener('click', function () {
        if (done || !undoStack.length) { if (!done) api.toast('되돌릴 칸이 없어요', 1100); return; }
        grid = undoStack.pop();
        render();
      });
      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });

      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });

  /* 검증용 유틸 (테스트에서만 사용) */
  BP._nonoUtil = {
    level: levelOf,
    data: function () { return NONO_DATA; },
    solveCount: function (enc, n) {
      var bits = parseEnc(enc, n), h = hintsOf(bits, n);
      return countSolutions(n, h.rows, h.cols, 2);
    },
    runsOf: runsOf
  };
})();
