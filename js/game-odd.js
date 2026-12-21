/* ⑦ 다른 하나 찾기 — 🔍 세밀한 1군데 차이 · 닮은 글자·숫자 (4×4 / 5×5 / 6×6 · 각 100판)
   v1.3: 색깔·크기·큰 별 마크 같은 쉬운 차이를 없애고, 같은 색·같은 크기에서
         아주 작은 부분 1곳만 다른 일러스트 + 모양이 비슷한 글자·숫자 쌍만 사용한다. */
(function () {
  'use strict';
  var BP = window.BP;
  var SIZES = { easy: 4, normal: 5, hard: 6 };

  /* variant helper: v = { detailKey: 0 | 1 } */
  function V(v, key) { return (v && v[key]) ? 1 : 0; }

  /* =========================================================
     일러스트 15종 — details: level 1(쉬움) / 2(보통) / 3(어려움)
     모든 문제는 색·크기가 똑같고, details 중 딱 1개의 값만 달라진다.
     ========================================================= */
  var ILLUS = [
    {
      name: '병아리', colors: ['#ffd43b', '#ffb347', '#ff8fab', '#74c0fc'],
      details: [
        { key: 'beak', label: '부리 모양', level: 1 },
        { key: 'eye', label: '눈 (동그란 눈 ↔ 윙크)', level: 2 },
        { key: 'tuft', label: '머리 깃 2줄 ↔ 3줄', level: 2 },
        { key: 'wing', label: '날개 깃선', level: 2 }
      ],
      draw: function (c, v) {
        var eye = V(v, 'eye')
          ? '<path d="M9 -15 L16 -10.5 L9 -6" fill="none" stroke="#3a2a00" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="13" cy="-10" r="3.2" fill="#3a2a00"/><circle cx="12" cy="-11" r="1.1" fill="#fff"/>';
        var beak = V(v, 'beak')
          ? '<path d="M24 -9 l12 3.5 l-12 2.5z" fill="#ff8a3d"/><path d="M24 0 l9 5.5 l-9 1.5z" fill="#e0702a"/>'
          : '<path d="M24 -7 l13 4.5 l-13 4.5z" fill="#ff8a3d"/>';
        var tuft = V(v, 'tuft')
          ? '<path d="M4 -22 q4 -9 9 -3 M-4 -20 q0 -9 5 -8 M10 -21 q6 -8 10 -2" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>'
          : '<path d="M4 -22 q4 -9 9 -3 M-4 -20 q0 -9 5 -8" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>';
        var wing = V(v, 'wing')
          ? '<ellipse cx="-8" cy="8" rx="12" ry="9" fill="#fff" opacity=".45"/><path d="M-15 6 q5 4 9 2 M-13 11 q4 3 8 2" fill="none" stroke="#e0b020" stroke-width="1.8" stroke-linecap="round"/>'
          : '<ellipse cx="-8" cy="8" rx="12" ry="9" fill="#fff" opacity=".45"/>';
        return '<circle cx="-2" cy="4" r="25" fill="' + c + '"/>' + wing +
          '<circle cx="10" cy="-6" r="16" fill="' + c + '"/>' + beak + eye +
          '<path d="M-10 28 l-6 8 M6 28 l4 8" fill="none" stroke="#ff8a3d" stroke-width="4" stroke-linecap="round"/>' + tuft;
      }
    },
    {
      name: '토끼', colors: ['#ffffff', '#ffd6e0', '#c9e7ff', '#fff0b3'],
      details: [
        { key: 'teeth', label: '앞니', level: 1 },
        { key: 'mouth', label: '입 모양', level: 2 },
        { key: 'eye', label: '윙크', level: 2 },
        { key: 'earFold', label: '귀 접힘', level: 3 }
      ],
      draw: function (c, v) {
        var st = 'stroke="#c9b9d6" stroke-width="2.5"';
        var earR = V(v, 'earFold')
          ? '<path d="M4 -12 C4 -28 8 -42 22 -43 C26 -36 20 -22 16 -10 Z" fill="' + c + '" ' + st + ' stroke-linejoin="round"/><path d="M9 -17 C9 -28 12 -36 19 -38 C20 -30 16 -21 14 -14 Z" fill="#ffb3c8"/>'
          : '<ellipse cx="10" cy="-26" rx="8" ry="19" fill="' + c + '" ' + st + '/><ellipse cx="10" cy="-25" rx="3.5" ry="12" fill="#ffb3c8"/>';
        var eyeR = V(v, 'eye')
          ? '<path d="M5 2 L12 6 L5 10" fill="none" stroke="#3a2a4a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="9" cy="6" r="3.4" fill="#3a2a4a"/>';
        var mouth = V(v, 'mouth')
          ? '<path d="M-4 18 q4 -4 8 0" stroke="#ff7b9d" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
          : '<path d="M-4 15 q4 4 8 0" stroke="#ff7b9d" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
        var teeth = V(v, 'teeth')
          ? '<rect x="-2.6" y="15.5" width="5.2" height="5.6" rx="1.4" fill="#fff" stroke="#c9b9d6" stroke-width="1.4"/>'
          : '';
        return '<ellipse cx="-10" cy="-26" rx="8" ry="19" fill="' + c + '" ' + st + '/><ellipse cx="-10" cy="-25" rx="3.5" ry="12" fill="#ffb3c8"/>' + earR +
          '<circle cx="0" cy="10" r="24" fill="' + c + '" ' + st + '/><circle cx="-9" cy="6" r="3.4" fill="#3a2a4a"/>' + eyeR + mouth + teeth;
      }
    },
    {
      name: '물고기', colors: ['#ff9f43', '#4dabf7', '#ff6b9d', '#51cf66'],
      details: [
        { key: 'fin', label: '등지느러미', level: 1 },
        { key: 'eye', label: '윙크', level: 2 },
        { key: 'mouth', label: '입 모양', level: 2 },
        { key: 'tailDir', label: '꼬리 방향', level: 3 },
        { key: 'bubble', label: '물방울 1개 ↔ 2개', level: 3 }
      ],
      draw: function (c, v) {
        var tail = V(v, 'tailDir')
          ? '<path d="M20 0 l16 -13 v26z" fill="' + c + '" transform="rotate(-18 20 0)"/>'
          : '<path d="M20 0 l16 -13 v26z" fill="' + c + '"/>';
        var fin = V(v, 'fin') ? '' : '<path d="M-4 -15 q4 -10 12 -4" fill="' + c + '"/>';
        var eye = V(v, 'eye')
          ? '<path d="M-19 -8 L-12 -4 L-19 0" fill="none" stroke="#20304f" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="-15" cy="-4" r="3.6" fill="#20304f"/><circle cx="-16" cy="-5" r="1.2" fill="#fff"/>';
        var mouth = V(v, 'mouth')
          ? '<circle cx="-20" cy="7" r="3.2" fill="#20304f"/><circle cx="-21" cy="6" r="1" fill="#fff"/>'
          : '<path d="M-22 6 q6 3 12 0" stroke="#20304f" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
        var bubbles = V(v, 'bubble')
          ? '<circle cx="-31" cy="-15" r="3" fill="none" stroke="#74c0fc" stroke-width="1.8"/><circle cx="-36" cy="-23" r="2.2" fill="none" stroke="#74c0fc" stroke-width="1.6"/>'
          : '<circle cx="-31" cy="-15" r="3" fill="none" stroke="#74c0fc" stroke-width="1.8"/>';
        return '<ellipse cx="-4" cy="0" rx="24" ry="15" fill="' + c + '"/>' + tail + fin + eye + mouth + bubbles;
      }
    },
    {
      name: '사과', colors: ['#e53935', '#2fa85a', '#ffd43b', '#8e5cf0'],
      details: [
        { key: 'highlight', label: '반짝 하이라이트', level: 1 },
        { key: 'speckle', label: '점 3개', level: 2 },
        { key: 'leafDir', label: '잎 방향', level: 3 }
      ],
      draw: function (c, v) {
        var leaf = V(v, 'leafDir')
          ? '<path d="M4 -28 q-12 -10 -18 0 q10 8 18 0z" fill="#51cf66"/>'
          : '<path d="M6 -30 q12 -10 18 0 q-10 8 -18 0z" fill="#51cf66"/>';
        var hl = V(v, 'highlight') ? '' : '<ellipse cx="-13" cy="-6" rx="5" ry="8" fill="#fff" opacity=".45" transform="rotate(25 -13 -6)"/>';
        var sp = V(v, 'speckle')
          ? '<circle cx="14" cy="6" r="2.2" fill="#fff" opacity=".5"/><circle cx="6" cy="16" r="1.8" fill="#fff" opacity=".5"/><circle cx="18" cy="18" r="1.6" fill="#fff" opacity=".5"/>'
          : '';
        return '<path d="M0 -22 C22 -34 38 -10 30 12 C24 28 10 32 0 24 C-10 32 -24 28 -30 12 C-38 -10 -22 -34 0 -22Z" fill="' + c + '"/>' +
          '<path d="M0 -22 q2 -10 8 -14" stroke="#8a5a2b" stroke-width="4" fill="none" stroke-linecap="round"/>' + leaf + hl + sp;
      }
    },
    {
      name: '자동차', colors: ['#e53935', '#2f7de1', '#f2b100', '#2fa85a'],
      details: [
        { key: 'light', label: '전조등', level: 1 },
        { key: 'smoke', label: '매연 1개 ↔ 2개', level: 2 },
        { key: 'window', label: '창문 2개 ↔ 1개', level: 3 },
        { key: 'hub', label: '뒷바퀴 허브', level: 3 }
      ],
      draw: function (c, v) {
        var win = V(v, 'window')
          ? '<rect x="-6" y="-22" width="25" height="10" rx="2" fill="#bfe9ff"/>'
          : '<rect x="-6" y="-22" width="11" height="10" rx="2" fill="#bfe9ff"/><rect x="8" y="-22" width="11" height="10" rx="2" fill="#bfe9ff"/>';
        var hubR = V(v, 'hub') ? '' : '<circle cx="18" cy="12" r="3" fill="#cbd5e1"/>';
        var light = V(v, 'light') ? '' : '<circle cx="28" cy="-2" r="3" fill="#fff7c2"/>';
        var smoke = V(v, 'smoke')
          ? '<circle cx="-37" cy="-1" r="3" fill="#cbd5e1"/><circle cx="-43" cy="-8" r="2.7" fill="#cbd5e1"/>'
          : '<circle cx="-37" cy="-1" r="3" fill="#cbd5e1"/>';
        return '<path d="M-32 6 L-28 -10 L-12 -12 L-4 -26 L16 -26 L24 -12 L32 -8 L32 10 H-32Z" fill="' + c + '"/>' + win +
          '<circle cx="-18" cy="12" r="8" fill="#2b3345"/><circle cx="-18" cy="12" r="3" fill="#cbd5e1"/>' +
          '<circle cx="18" cy="12" r="8" fill="#2b3345"/>' + hubR + light + smoke;
      }
    },
    {
      name: '별', colors: ['#ffd43b', '#b197fc', '#ff8fab', '#74c0fc'],
      details: [
        { key: 'mouth', label: '입 모양', level: 2 },
        { key: 'eye', label: '윙크', level: 2 },
        { key: 'sparkle', label: '반짝별', level: 3 }
      ],
      draw: function (c, v) {
        var eyeR = V(v, 'eye')
          ? '<path d="M4 -7 L11 -2 L4 3" fill="none" stroke="#3a2a00" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="8" cy="-2" r="2.6" fill="#3a2a00"/>';
        var mouth = V(v, 'mouth')
          ? '<path d="M-6 9 q6 -5 12 0" stroke="#3a2a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
          : '<path d="M-6 6 q6 5 12 0" stroke="#3a2a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
        var sp = V(v, 'sparkle')
          ? '<path d="M24 -28 l2.2 5 5 2.2 -5 2.2 -2.2 5 -2.2 -5 -5 -2.2 5 -2.2z" fill="#fff" stroke="#e0a800" stroke-width="1.4"/>'
          : '';
        return '<path d="M0 -32 L9 -10 L33 -8 L15 8 L21 32 L0 19 L-21 32 L-15 8 L-33 -8 L-9 -10Z" fill="' + c + '" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<circle cx="-8" cy="-2" r="2.6" fill="#3a2a00"/>' + eyeR + mouth + sp;
      }
    },
    {
      name: '꽃', colors: ['#ff6b9d', '#6b9dff', '#ffb84d', '#b78cff'],
      details: [
        { key: 'grass', label: '풀잎', level: 1 },
        { key: 'centerDots', label: '꽃가루 3개', level: 2 },
        { key: 'leafDir', label: '잎 방향', level: 3 }
      ],
      draw: function (c, v) {
        var leaf = V(v, 'leafDir')
          ? '<ellipse cx="-10" cy="20" rx="10" ry="6" fill="#2fa85a" transform="rotate(30 -10 20)"/>'
          : '<ellipse cx="10" cy="20" rx="10" ry="6" fill="#2fa85a" transform="rotate(-30 10 20)"/>';
        var grass = V(v, 'grass')
          ? ''
          : '<path d="M-20 34 q-1 -7 -5 -10 M-14 34 q1 -6 5 -8 M18 34 q1 -7 5 -10" fill="none" stroke="#2fa85a" stroke-width="3" stroke-linecap="round"/>';
        var dots = V(v, 'centerDots')
          ? '<circle cx="-3" cy="-2" r="1.7" fill="#c98a00"/><circle cx="3" cy="-2" r="1.7" fill="#c98a00"/><circle cx="0" cy="4" r="1.7" fill="#c98a00"/>'
          : '';
        return '<path d="M0 34 V6" stroke="#2fa85a" stroke-width="5" stroke-linecap="round"/>' + leaf + grass +
          '<circle cx="0" cy="-12" r="11" fill="' + c + '"/><circle cx="-13" cy="-3" r="11" fill="' + c + '"/><circle cx="13" cy="-3" r="11" fill="' + c + '"/><circle cx="-8" cy="12" r="11" fill="' + c + '"/><circle cx="8" cy="12" r="11" fill="' + c + '"/>' +
          '<circle cx="0" cy="0" r="9" fill="#ffe066"/>' + dots;
      }
    },
    {
      name: '버섯', colors: ['#e53935', '#2f7de1', '#8e5cf0', '#f07c1e'],
      details: [
        { key: 'grass', label: '풀잎', level: 1 },
        { key: 'spots', label: '점 3개 ↔ 2개', level: 2 },
        { key: 'eye', label: '윙크', level: 2 },
        { key: 'mouth', label: '입 모양', level: 2 }
      ],
      draw: function (c, v) {
        var spots = V(v, 'spots')
          ? '<circle cx="-13" cy="-6" r="5.5" fill="#fff"/><circle cx="10" cy="-10" r="4.5" fill="#fff"/>'
          : '<circle cx="-13" cy="-6" r="5.5" fill="#fff"/><circle cx="10" cy="-10" r="4.5" fill="#fff"/><circle cx="16" cy="0" r="3.4" fill="#fff"/>';
        var eyeR = V(v, 'eye')
          ? '<path d="M3 11 L8 14 L3 17" fill="none" stroke="#3a2a00" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="6" cy="14" r="2.2" fill="#3a2a00"/>';
        var mouth = V(v, 'mouth')
          ? '<path d="M-2 21 q4 -3.5 8 0" fill="none" stroke="#3a2a00" stroke-width="2" stroke-linecap="round"/>'
          : '<path d="M-2 18.5 q4 3.5 8 0" fill="none" stroke="#3a2a00" stroke-width="2" stroke-linecap="round"/>';
        var grass = V(v, 'grass')
          ? ''
          : '<path d="M-22 33 q-1 -7 -5 -10 M-16 33 q1 -6 5 -8 M22 33 q1 -7 5 -10" fill="none" stroke="#2fa85a" stroke-width="3" stroke-linecap="round"/>';
        return '<rect x="-11" y="4" width="22" height="28" rx="8" fill="#fff4e0"/><path d="M-32 6 C-32 -26 32 -26 32 6Z" fill="' + c + '"/>' + spots +
          '<circle cx="-2" cy="14" r="2.2" fill="#3a2a00"/>' + eyeR + mouth + grass;
      }
    },
    {
      name: '고양이', colors: ['#ffb347', '#b197fc', '#74c0fc', '#ff8fab'],
      details: [
        { key: 'blush', label: '볼터치', level: 1 },
        { key: 'mouth', label: '입 모양', level: 2 },
        { key: 'eye', label: '윙크', level: 2 },
        { key: 'whiskers', label: '수염 2줄 ↔ 3줄', level: 3 },
        { key: 'earFold', label: '귀 접힘', level: 3 }
      ],
      draw: function (c, v) {
        var earL = V(v, 'earFold')
          ? '<path d="M-26 -10 L-24 -31 L-8 -20 Z" fill="' + c + '"/><path d="M-24 -31 L-33 -26 L-22 -19 Z" fill="' + c + '" stroke="rgba(0,0,0,.14)" stroke-width="1.5" stroke-linejoin="round"/>'
          : '<path d="M-26 -10 L-22 -34 L-6 -20 Z" fill="' + c + '"/>';
        var eyeR = V(v, 'eye')
          ? '<path d="M5 -2 L12 2 L5 6" fill="none" stroke="#3a2a00" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="10" cy="2" r="3.6" fill="#3a2a00"/>';
        var mouth = V(v, 'mouth')
          ? '<path d="M-5 21 q5 -4 10 0" fill="none" stroke="#3a2a00" stroke-width="2.2" stroke-linecap="round"/>'
          : '<path d="M-5 18 q5 4 10 0" fill="none" stroke="#3a2a00" stroke-width="2.2" stroke-linecap="round"/>';
        var whisk = V(v, 'whiskers')
          ? '<path d="M-18 12 l-12 0 M-18 17 l-13 3 M-18 22 l-12 6 M18 12 l12 0 M18 17 l13 3 M18 22 l12 6" stroke="#3a2a00" stroke-width="2" stroke-linecap="round" fill="none"/>'
          : '<path d="M-18 12 l-12 0 M-18 22 l-12 6 M18 12 l12 0 M18 22 l12 6" stroke="#3a2a00" stroke-width="2" stroke-linecap="round" fill="none"/>';
        var blush = V(v, 'blush')
          ? ''
          : '<ellipse cx="-17" cy="8" rx="4.8" ry="3.2" fill="#c2255c" opacity=".4"/><ellipse cx="17" cy="8" rx="4.8" ry="3.2" fill="#c2255c" opacity=".4"/>';
        return earL + '<path d="M26 -10 L22 -34 L6 -20Z" fill="' + c + '"/><circle cx="0" cy="6" r="26" fill="' + c + '"/>' +
          '<circle cx="-10" cy="2" r="3.6" fill="#3a2a00"/>' + eyeR +
          '<path d="M-4 12 l4 4 l4 -4z" fill="#ff7b9d"/>' + mouth + whisk + blush;
      }
    },
    {
      name: '나비', colors: ['#ff8a5c', '#a78bfa', '#ff6b9d', '#4dabf7'],
      details: [
        { key: 'spots', label: '날개 점 2개 ↔ 4개', level: 2 },
        { key: 'wingTail', label: '아래날개 꼬리', level: 3 },
        { key: 'antenna', label: '더듬이 방향', level: 3 }
      ],
      draw: function (c, v) {
        var tails = V(v, 'wingTail')
          ? '<path d="M-14 22 l-5 11 l9 -4z" fill="' + c + '"/><path d="M14 22 l5 11 l-9 -4z" fill="' + c + '"/>'
          : '';
        var spots = V(v, 'spots')
          ? '<circle cx="-15" cy="-10" r="4.6" fill="#fff" opacity=".85"/><circle cx="15" cy="-10" r="4.6" fill="#fff" opacity=".85"/><circle cx="-6" cy="-20" r="2.9" fill="#fff" opacity=".85"/><circle cx="6" cy="-20" r="2.9" fill="#fff" opacity=".85"/>'
          : '<circle cx="-15" cy="-10" r="4.6" fill="#fff" opacity=".85"/><circle cx="15" cy="-10" r="4.6" fill="#fff" opacity=".85"/>';
        var ant = V(v, 'antenna')
          ? '<path d="M-2 -16 q-3 -12 3 -13 M2 -16 q3 -12 -3 -13" stroke="#3a2a55" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
          : '<path d="M-2 -16 q-8 -10 -13 -7 M2 -16 q8 -10 13 -7" stroke="#3a2a55" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
        return '<ellipse cx="-14" cy="-10" rx="14" ry="18" fill="' + c + '"/><ellipse cx="14" cy="-10" rx="14" ry="18" fill="' + c + '"/>' + tails +
          '<ellipse cx="-11" cy="13" rx="10" ry="13" fill="' + c + '" opacity=".8"/><ellipse cx="11" cy="13" rx="10" ry="13" fill="' + c + '" opacity=".8"/>' + spots +
          '<ellipse cx="0" cy="0" rx="4" ry="19" fill="#3a2a55"/>' + ant;
      }
    },
    {
      name: '우산', colors: ['#e53935', '#2f7de1', '#f2b100', '#2fa85a', '#b78cff'],
      details: [
        { key: 'knob', label: '손잡이 꼭지', level: 1 },
        { key: 'dots', label: '우산 점 2개', level: 2 },
        { key: 'handleDir', label: '손잡이 방향', level: 3 },
        { key: 'seam', label: '우산 살선', level: 3 }
      ],
      draw: function (c, v) {
        var handle = V(v, 'handleDir')
          ? '<path d="M0 4 V26 Q0 36 10 36 Q18 36 18 28" fill="none" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/>'
          : '<path d="M0 4 V26 Q0 36 -10 36 Q-18 36 -18 28" fill="none" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/>';
        var knob = V(v, 'knob') ? '' : '<circle cx="0" cy="-32" r="3.4" fill="#8a5a2b"/>';
        var dots = V(v, 'dots')
          ? '<circle cx="-16" cy="-12" r="3.4" fill="#fff" opacity=".75"/><circle cx="16" cy="-12" r="3.4" fill="#fff" opacity=".75"/>'
          : '';
        var seam = V(v, 'seam')
          ? '<path d="M0 -32 Q-12 -14 -17 4 M0 -32 Q12 -14 17 4" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2.2" stroke-linecap="round"/>'
          : '';
        return handle + '<path d="M-34 4 C-34 -34 34 -34 34 4 Q25 -6 17 4 Q9 -6 0 4 Q-9 -6 -17 4 Q-25 -6 -34 4Z" fill="' + c + '"/>' + seam + dots + knob;
      }
    },
    {
      name: '집', colors: ['#ff8a5c', '#6b9dff', '#8e5cf0', '#2fa85a'],
      details: [
        { key: 'chimney', label: '굴뚝', level: 2 },
        { key: 'smoke', label: '연기 1개 ↔ 2개', level: 2 },
        { key: 'windowPanes', label: '창문 십자 창살', level: 3 },
        { key: 'knobSide', label: '문고리 위치', level: 3 }
      ],
      draw: function (c, v) {
        var hasChimney = !V(v, 'chimney');
        var chimney = hasChimney ? '<rect x="16" y="-26" width="9" height="16" rx="2" fill="#8a5a2b"/>' : '';
        var smoke = '';
        if (hasChimney) {
          smoke = V(v, 'smoke')
            ? '<circle cx="21" cy="-31" r="3.2" fill="#cbd5e1"/><circle cx="27" cy="-37" r="2.2" fill="#cbd5e1"/>'
            : '<circle cx="21" cy="-31" r="3.2" fill="#cbd5e1"/>';
        }
        var panes = V(v, 'windowPanes') ? '<path d="M15 4 V18 M8 11 H22" fill="none" stroke="#fff" stroke-width="2"/>' : '';
        var knob = V(v, 'knobSide')
          ? '<circle cx="-4.5" cy="22" r="2.3" fill="#ffe066"/>'
          : '<circle cx="4.5" cy="22" r="2.3" fill="#ffe066"/>';
        return chimney + smoke + '<rect x="-26" y="-2" width="52" height="36" rx="3" fill="#fff4e0" stroke="#e3cba8" stroke-width="2"/>' +
          '<path d="M-36 -2 L0 -30 L36 -2 Z" fill="' + c + '" stroke="rgba(0,0,0,.12)" stroke-width="2" stroke-linejoin="round"/>' +
          '<rect x="-8" y="10" width="16" height="24" rx="2" fill="#b07a4a"/>' + knob +
          '<rect x="8" y="4" width="14" height="14" rx="2" fill="#bfe9ff" stroke="#fff" stroke-width="2"/>' + panes;
      }
    },
    {
      name: '나무', colors: ['#51cf66', '#ff8fab', '#ffb347', '#74c0fc'],
      details: [
        { key: 'grass', label: '풀잎', level: 1 },
        { key: 'apples', label: '사과 2개 ↔ 3개', level: 2 },
        { key: 'leafDir', label: '잎 방향', level: 3 },
        { key: 'branch', label: '가지 방향', level: 3 }
      ],
      draw: function (c, v) {
        var apples = V(v, 'apples')
          ? '<circle cx="-12" cy="-14" r="4.5" fill="#e53935"/><circle cx="10" cy="-2" r="4.5" fill="#e53935"/><circle cx="15" cy="-19" r="4.5" fill="#e53935"/>'
          : '<circle cx="-12" cy="-14" r="4.5" fill="#e53935"/><circle cx="10" cy="-2" r="4.5" fill="#e53935"/>';
        var leaf = V(v, 'leafDir')
          ? '<path d="M-2 -36 q-10 -8 -16 0 q8 7 16 0z" fill="#2fa85a"/>'
          : '<path d="M2 -36 q10 -8 16 0 q-8 7 -16 0z" fill="#2fa85a"/>';
        var branch = V(v, 'branch')
          ? '<path d="M-5 26 q-8 -2 -12 -8" fill="none" stroke="#a06a3c" stroke-width="4" stroke-linecap="round"/>'
          : '<path d="M5 26 q8 -2 12 -8" fill="none" stroke="#a06a3c" stroke-width="4" stroke-linecap="round"/>';
        var grass = V(v, 'grass')
          ? ''
          : '<path d="M-18 36 q-1 -6 -5 -9 M-12 36 q1 -5 4 -7 M16 36 q1 -6 5 -9" fill="none" stroke="#2fa85a" stroke-width="3" stroke-linecap="round"/>';
        return grass + '<rect x="-6" y="8" width="12" height="28" rx="4" fill="#a06a3c"/>' +
          '<circle cx="-16" cy="2" r="15" fill="' + c + '"/><circle cx="16" cy="2" r="15" fill="' + c + '"/><circle cx="0" cy="-12" r="23" fill="' + c + '"/>' +
          branch + leaf + apples;
      }
    },
    {
      name: '해', colors: ['#ffd43b', '#ffa94d', '#ff8fab', '#74c0fc'],
      details: [
        { key: 'blush', label: '볼터치', level: 1 },
        { key: 'mouth', label: '입 모양', level: 2 },
        { key: 'eye', label: '윙크', level: 2 },
        { key: 'rays', label: '햇살 8개 ↔ 9개', level: 3 }
      ],
      draw: function (c, v) {
        var rays = '';
        var angles = [0, 45, 90, 135, 180, 225, 270, 315];
        if (V(v, 'rays')) angles.push(22.5);
        for (var i = 0; i < angles.length; i++) {
          var a = angles[i] * Math.PI / 180;
          var x1 = (Math.cos(a) * 30).toFixed(2), y1 = (Math.sin(a) * 30).toFixed(2);
          var x2 = (Math.cos(a) * 41).toFixed(2), y2 = (Math.sin(a) * 41).toFixed(2);
          rays += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="5" stroke-linecap="round"/>';
        }
        var eyeR = V(v, 'eye')
          ? '<path d="M5 -8 L12 -3 L5 2" fill="none" stroke="#3a2a00" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'
          : '<circle cx="9" cy="-3" r="3.2" fill="#3a2a00"/>';
        var mouth = V(v, 'mouth')
          ? '<path d="M-6 11 q6 -5 12 0" fill="none" stroke="#3a2a00" stroke-width="2.6" stroke-linecap="round"/>'
          : '<path d="M-6 8 q6 5 12 0" fill="none" stroke="#3a2a00" stroke-width="2.6" stroke-linecap="round"/>';
        var blush = V(v, 'blush')
          ? ''
          : '<ellipse cx="-16" cy="6" rx="4.8" ry="3.2" fill="#c2255c" opacity=".38"/><ellipse cx="16" cy="6" rx="4.8" ry="3.2" fill="#c2255c" opacity=".38"/>';
        return rays + '<circle cx="0" cy="0" r="24" fill="' + c + '"/>' +
          '<circle cx="-9" cy="-3" r="3.2" fill="#3a2a00"/>' + eyeR + mouth + blush;
      }
    },
    {
      name: '화살표', colors: ['#e53935', '#2f7de1', '#2fa85a', '#f07c1e', '#8e5cf0'],
      details: [
        { key: 'hole', label: '가운데 구멍', level: 1 },
        { key: 'stripe', label: '흰 줄무늬', level: 2 },
        { key: 'tail', label: '꼬리 홈', level: 3 }
      ],
      draw: function (c, v) {
        var body = V(v, 'tail')
          ? '<path d="M-34 -10 H4 V-24 L36 0 L4 24 V10 H-34 L-26 0Z" fill="' + c + '"/>'
          : '<path d="M-34 -10 H4 V-24 L36 0 L4 24 V10 H-34Z" fill="' + c + '"/>';
        var stripe = V(v, 'stripe') ? '<path d="M-14 -10 V10" stroke="#fff" stroke-width="3" opacity=".7" fill="none"/>' : '';
        var hole = V(v, 'hole') ? '<circle cx="2" cy="0" r="5" fill="#fff" opacity=".85"/>' : '';
        return body + stripe + hole;
      }
    }
  ];

  /* =========================================================
     닮은 글자·숫자 쌍 18종 — 한 글자씩 빽빽이 채우고 딱 1칸만 짝꿍 글자
     ========================================================= */
  var PAIRS = [
    { id: '6-9', a: '6', b: '9', level: 3 },
    { id: 'b-d', a: 'b', b: 'd', level: 3 },
    { id: 'p-q', a: 'p', b: 'q', level: 3 },
    { id: '0-O', a: '0', b: 'O', level: 3 },
    { id: '8-B', a: '8', b: 'B', level: 3 },
    { id: '5-S', a: '5', b: 'S', level: 3 },
    { id: 'E-F', a: 'E', b: 'F', level: 2 },
    { id: '2-Z', a: '2', b: 'Z', level: 2 },
    { id: 'ga-geo', a: '가', b: '거', level: 2 },
    { id: 'na-neo', a: '나', b: '너', level: 2 },
    { id: 'u-mu', a: '우', b: '무', level: 2 },
    { id: 'a-ya', a: '아', b: '야', level: 2 },
    { id: 'C-G', a: 'C', b: 'G', level: 2 },
    { id: 'm-n', a: 'm', b: 'n', level: 2 },
    { id: 'ja-cha', a: '자', b: '차', level: 1 },
    { id: 'do-to', a: '도', b: '토', level: 1 },
    { id: 'bo-bu', a: '보', b: '부', level: 1 },
    { id: 'o-u', a: '오', b: '우', level: 1 }
  ];
  var PAIR_COLORS = ['#1f2a4d', '#7c3aed', '#c2255c', '#0b7285', '#b45309'];

  function illusSvg(ti, color, vals) {
    return '<g transform="translate(50 50)">' + ILLUS[ti].draw(color, vals) + '</g>';
  }
  function pairSvg(ch, color) {
    return '<g transform="translate(50 50)"><text x="0" y="30" text-anchor="middle" font-family="Jua, TMW, sans-serif" font-size="88" fill="' + color + '">' + ch + '</text></g>';
  }

  /* =========================================================
     난이도별 구성 — 쉬움 lv1 위주+lv2, 보통 lv2 위주+lv3, 어려움 lv3 위주+lv2
     ========================================================= */
  var LEVEL_W = {
    easy: { 1: 2, 2: 1, 3: 0 },
    normal: { 1: 0, 2: 2, 3: 1 },
    hard: { 1: 0, 2: 1, 3: 3 }
  };
  var decks = {};
  function deckFor(diff) {
    if (decks[diff]) return decks[diff];
    var w = LEVEL_W[diff], list = [];
    ILLUS.forEach(function (T, ti) {
      T.details.forEach(function (D) {
        for (var k = 0; k < (w[D.level] || 0); k++) list.push({ kind: 'i', ti: ti, key: D.key, label: D.label, level: D.level });
      });
    });
    PAIRS.forEach(function (P, pi) {
      for (var k = 0; k < (w[P.level] || 0); k++) list.push({ kind: 'p', pi: pi, label: '닮은 글자', level: P.level });
    });
    decks[diff] = BP.shuffle(list, BP.rngFor('odd', diff, 'deck'));
    return decks[diff];
  }

  /* 시드별 문제 생성 — 같은 난이도 100판 안에서 겹치지 않도록 중복 시그니처는 다시 뽑는다 */
  var memo = { easy: [], normal: [], hard: [] };
  var seen = { easy: {}, normal: {}, hard: {} };

  function buildNext(diff) {
    var idx = memo[diff].length;
    var n = SIZES[diff];
    var total = n * n;
    var deck = deckFor(diff);
    var combo = deck[idx % deck.length];
    var rng = BP.rngFor('odd', diff, idx);
    var color, baseVal, oddIdx, sig, attempts = 0;
    do {
      if (combo.kind === 'i') {
        var T = ILLUS[combo.ti];
        color = T.colors[Math.floor(rng() * T.colors.length)];
        baseVal = rng() < 0.5 ? 0 : 1;
        oddIdx = Math.floor(rng() * total);
        sig = 'I|' + combo.ti + '|' + combo.key + '|' + baseVal + '|' + color + '|' + oddIdx;
      } else {
        var P = PAIRS[combo.pi];
        color = PAIR_COLORS[Math.floor(rng() * PAIR_COLORS.length)];
        baseVal = rng() < 0.5 ? 0 : 1;
        oddIdx = Math.floor(rng() * total);
        sig = 'P|' + P.id + '|' + baseVal + '|' + color + '|' + oddIdx;
      }
      attempts++;
    } while (seen[diff][sig] && attempts < 500);
    seen[diff][sig] = true;

    var baseBody, oddBody, name, detailKey = null, detailLabel = combo.label;
    if (combo.kind === 'i') {
      var T2 = ILLUS[combo.ti];
      var bv = {}, ov = {};
      bv[combo.key] = baseVal; ov[combo.key] = 1 - baseVal;
      baseBody = illusSvg(combo.ti, color, bv);
      oddBody = illusSvg(combo.ti, color, ov);
      name = T2.name; detailKey = combo.key;
    } else {
      var P2 = PAIRS[combo.pi];
      baseBody = pairSvg(baseVal ? P2.b : P2.a, color);
      oddBody = pairSvg(baseVal ? P2.a : P2.b, color);
      name = '닮은 글자';
    }

    memo[diff].push({
      diff: diff, idx: idx, n: n, total: total,
      kind: combo.kind, name: name, level: combo.level,
      detailKey: detailKey, detailLabel: detailLabel,
      color: color, baseVal: baseVal, oddIdx: oddIdx,
      baseBody: baseBody, oddBody: oddBody, sig: sig
    });
  }

  function build(diff, idx) {
    if (!SIZES[diff]) diff = 'easy';
    idx = Math.max(0, Math.min(99, idx | 0));
    while (memo[diff].length <= idx) buildNext(diff);
    return memo[diff][idx];
  }
  function tilesOf(d) {
    var out = [];
    for (var i = 0; i < d.total; i++) out.push(i === d.oddIdx ? d.oddBody : d.baseBody);
    return out;
  }

  BP._oddUtil = {
    SIZES: SIZES, ILLUS: ILLUS, PAIRS: PAIRS, PAIR_COLORS: PAIR_COLORS, LEVEL_W: LEVEL_W,
    deckFor: deckFor, build: build, tilesOf: tilesOf, illusSvg: illusSvg, pairSvg: pairSvg
  };

  BP.register('odd', {
    emoji: '🔍', title: '다른 하나 찾기', theme: '캐릭터 · 닮은 글자 · 그림', bodyClass: 'odd-page', kind: 'puzzle', timeLimit: 60,
    diffShort: { easy: '4×4', normal: '5×5', hard: '6×6' },
    mount: function (stage, api) {
      stage.innerHTML =
        '<div class="gx-wrap"><div class="odd-board"><div class="odd-grid" data-role="grid"></div></div></div>' +
        '<aside class="panel">' +
        '  <div class="p-card"><div class="p-title">🔍 딱 하나만 달라요!</div><p class="p-text">똑같이 생긴 친구들 사이에 <b>혼자 다른 친구</b>가 딱 하나 숨어 있어요. 색깔과 크기는 모두 같으니 <b>아주 작은 부분</b>까지 잘 살펴보고 찾아서 눌러 보세요!</p></div>' +
        api.progressCard() +
        '  <div class="p-card"><div class="mem-stats"><div class="mem-stat"><b data-role="mistakes">0</b><span>틀린 횟수</span></div><div class="mem-stat"><b data-role="kind">-</b><span>이번 판</span></div></div></div>' +
        '  <div class="p-card"><div class="btn-row"><button type="button" class="btn ghost btn-sm" data-role="restart">↺ 다시 하기</button></div></div>' +
        '</aside>';

      var gridEl = stage.querySelector('[data-role="grid"]');
      var mistEl = stage.querySelector('[data-role="mistakes"]');
      var kindEl = stage.querySelector('[data-role="kind"]');
      var n = 4, oddIdx = -1, mistakes = 0, done = false, timers = [];

      function load(diff, idx) {
        timers.forEach(clearTimeout); timers = [];
        var d = BP._oddUtil.build(diff, idx);
        n = d.n; oddIdx = d.oddIdx;
        mistakes = 0; done = false;
        mistEl.textContent = 0;
        kindEl.textContent = d.name;
        gridEl.style.gridTemplateColumns = 'repeat(' + n + ',1fr)';
        gridEl.style.gridTemplateRows = 'repeat(' + n + ',1fr)';
        gridEl.style.gap = n >= 6 ? '7px' : (n === 5 ? '8px' : '10px');
        var html = '';
        for (var i = 0; i < d.total; i++) {
          html += '<button type="button" class="od-tile" data-i="' + i + '"><svg viewBox="0 0 100 100">' + (i === d.oddIdx ? d.oddBody : d.baseBody) + '</svg></button>';
        }
        gridEl.innerHTML = html;
        gridEl.querySelectorAll('.od-tile').forEach(function (el) {
          el.addEventListener('click', function () { onTile(+el.getAttribute('data-i'), el); });
        });
      }

      function onTile(i, el) {
        if (done) return;
        if (i === oddIdx) {
          done = true;
          el.classList.add('found');
          el.insertAdjacentHTML('beforeend', '<span class="od-chk"><svg viewBox="0 0 24 24"><path d="M5 13 l5 5 L19 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>');
          api.toast('바로 이 친구! 🎯', 1000);
          timers.push(setTimeout(function () { api.complete(); }, 420));
        } else {
          mistakes++; mistEl.textContent = mistakes;
          el.classList.add('wrong');
          timers.push(setTimeout(function () { el.classList.remove('wrong'); }, 360));
        }
      }

      stage.querySelector('[data-role="restart"]').addEventListener('click', function () { api.restart(); });
      api.on('load', load);
      return function () { timers.forEach(clearTimeout); };
    }
  });
})();
