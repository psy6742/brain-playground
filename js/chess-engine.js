/* ============================================================
   Chess engine for children — rules, evaluation, search.
   Board index: 0 = a8 ... 63 = h1
   Pieces: uppercase = white (PNBRQK), lowercase = black
   ============================================================ */
var CHESS = (function () {
  'use strict';

  var FILES = 'abcdefgh';
  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  var PIECE_KO = { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' };

  /* ---------- position parsing ---------- */
  function parseFEN(fen) {
    var parts = String(fen).trim().split(/\s+/);
    var rows = parts[0].split('/');
    var b = new Array(64).fill('');
    for (var r = 0; r < 8; r++) {
      var f = 0, row = rows[r];
      for (var i = 0; i < row.length; i++) {
        var ch = row[i];
        if (ch >= '1' && ch <= '8') f += parseInt(ch, 10);
        else { b[r * 8 + f] = ch; f++; }
      }
    }
    var cast = 0;
    var cs = parts[2] || '-';
    if (cs.indexOf('K') >= 0) cast |= 1;
    if (cs.indexOf('Q') >= 0) cast |= 2;
    if (cs.indexOf('k') >= 0) cast |= 4;
    if (cs.indexOf('q') >= 0) cast |= 8;
    var ep = null;
    if (parts[3] && parts[3] !== '-') {
      var file = FILES.indexOf(parts[3][0]);
      var rank = parseInt(parts[3][1], 10);
      if (file >= 0) ep = (8 - rank) * 8 + file;
    }
    return {
      b: b,
      t: parts[1] === 'b' ? 'b' : 'w',
      cast: cast,
      ep: ep,
      half: parts[4] ? parseInt(parts[4], 10) || 0 : 0,
      full: parts[5] ? parseInt(parts[5], 10) || 1 : 1
    };
  }

  function fenOf(s) {
    var out = [];
    for (var r = 0; r < 8; r++) {
      var line = '', empty = 0;
      for (var f = 0; f < 8; f++) {
        var p = s.b[r * 8 + f];
        if (!p) empty++;
        else { if (empty) { line += empty; empty = 0; } line += p; }
      }
      if (empty) line += empty;
      out.push(line);
    }
    var cs = '';
    if (s.cast & 1) cs += 'K';
    if (s.cast & 2) cs += 'Q';
    if (s.cast & 4) cs += 'k';
    if (s.cast & 8) cs += 'q';
    var ep = '-';
    if (s.ep !== null && s.ep !== undefined) ep = squareName(s.ep);
    return out.join('/') + ' ' + s.t + ' ' + (cs || '-') + ' ' + ep + ' ' + s.half + ' ' + s.full;
  }

  function posKey(s) {
    // position identity (for repetition): board + turn + castling + ep.
    // every square is written ('.' when empty) so two different boards can never collide
    var out = '';
    for (var i = 0; i < 64; i++) out += (s.b[i] || '.');
    return out + '|' + s.t + '|' + s.cast + '|' + (s.ep === null ? '-' : s.ep);
  }

  function squareName(i) { return FILES[i & 7] + (8 - (i >> 3)); }

  function isWhitePiece(p) { return !!p && p === p.toUpperCase(); }
  function colorOf(p) { return p ? (p === p.toUpperCase() ? 'w' : 'b') : null; }
  function typeOf(p) { return p ? p.toLowerCase() : null; }

  function kingSquare(b, color) {
    var k = color === 'w' ? 'K' : 'k';
    for (var i = 0; i < 64; i++) if (b[i] === k) return i;
    return -1;
  }

  /* ---------- attack detection ---------- */
  var KNIGHT_D = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  var KING_D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  var BISHOP_D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  var ROOK_D = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function isAttacked(b, sq, by) {
    if (sq < 0) return false;
    var f = sq & 7, r = sq >> 3, d, ff, rr, p;
    // pawns
    if (by === 'w') {
      for (d = -1; d <= 1; d += 2) {
        ff = f + d; rr = r + 1;
        if (ff >= 0 && ff < 8 && rr < 8 && b[rr * 8 + ff] === 'P') return true;
      }
    } else {
      for (d = -1; d <= 1; d += 2) {
        ff = f + d; rr = r - 1;
        if (ff >= 0 && ff < 8 && rr >= 0 && b[rr * 8 + ff] === 'p') return true;
      }
    }
    // knights
    for (var i = 0; i < 8; i++) {
      ff = f + KNIGHT_D[i][0]; rr = r + KNIGHT_D[i][1];
      if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        p = b[rr * 8 + ff];
        if (p === (by === 'w' ? 'N' : 'n')) return true;
      }
    }
    // king
    for (i = 0; i < 8; i++) {
      ff = f + KING_D[i][0]; rr = r + KING_D[i][1];
      if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        p = b[rr * 8 + ff];
        if (p === (by === 'w' ? 'K' : 'k')) return true;
      }
    }
    // bishops & queens
    for (i = 0; i < 4; i++) {
      ff = f + BISHOP_D[i][0]; rr = r + BISHOP_D[i][1];
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        p = b[rr * 8 + ff];
        if (p) {
          if (p === (by === 'w' ? 'B' : 'b') || p === (by === 'w' ? 'Q' : 'q')) return true;
          break;
        }
        ff += BISHOP_D[i][0]; rr += BISHOP_D[i][1];
      }
    }
    // rooks & queens
    for (i = 0; i < 4; i++) {
      ff = f + ROOK_D[i][0]; rr = r + ROOK_D[i][1];
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        p = b[rr * 8 + ff];
        if (p) {
          if (p === (by === 'w' ? 'R' : 'r') || p === (by === 'w' ? 'Q' : 'q')) return true;
          break;
        }
        ff += ROOK_D[i][0]; rr += ROOK_D[i][1];
      }
    }
    return false;
  }

  function inCheck(s, color) {
    var k = kingSquare(s.b, color || s.t);
    if (k < 0) return false;
    return isAttacked(s.b, k, (color || s.t) === 'w' ? 'b' : 'w');
  }

  /* ---------- pseudo legal moves ---------- */
  function genPseudo(s) {
    var b = s.b, t = s.t, moves = [], white = t === 'w';
    for (var i = 0; i < 64; i++) {
      var p = b[i];
      if (!p || isWhitePiece(p) !== white) continue;
      var f = i & 7, r = i >> 3, type = p.toLowerCase(), d, ff, rr, to, q, j;
      if (type === 'p') {
        var dir = white ? -1 : 1, startRow = white ? 6 : 1, promoRow = white ? 0 : 7;
        var r1 = r + dir;
        if (r1 >= 0 && r1 < 8) {
          var one = r1 * 8 + f;
          if (!b[one]) {
            if (r1 === promoRow) {
              moves.push({ from: i, to: one, promo: 'q' }, { from: i, to: one, promo: 'r' },
                         { from: i, to: one, promo: 'b' }, { from: i, to: one, promo: 'n' });
            } else {
              moves.push({ from: i, to: one });
              if (r === startRow) {
                var two = (r + 2 * dir) * 8 + f;
                if (!b[two]) moves.push({ from: i, to: two, flag: 'dbl' });
              }
            }
          }
          for (d = -1; d <= 1; d += 2) {
            ff = f + d;
            if (ff < 0 || ff > 7) continue;
            to = r1 * 8 + ff;
            if (b[to] && isWhitePiece(b[to]) !== white) {
              if (r1 === promoRow) {
                moves.push({ from: i, to: to, promo: 'q', capture: true }, { from: i, to: to, promo: 'r', capture: true },
                           { from: i, to: to, promo: 'b', capture: true }, { from: i, to: to, promo: 'n', capture: true });
              } else moves.push({ from: i, to: to, capture: true });
            } else if (!b[to] && s.ep !== null && s.ep === to) {
              moves.push({ from: i, to: to, flag: 'ep', capture: true });
            }
          }
        }
      } else if (type === 'n' || type === 'k') {
        var offs = type === 'n' ? KNIGHT_D : KING_D;
        for (j = 0; j < 8; j++) {
          ff = f + offs[j][0]; rr = r + offs[j][1];
          if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
          to = rr * 8 + ff; q = b[to];
          if (q && isWhitePiece(q) === white) continue;
          moves.push({ from: i, to: to, capture: !!q });
        }
      } else {
        var dirs = type === 'b' ? BISHOP_D : (type === 'r' ? ROOK_D : BISHOP_D.concat(ROOK_D));
        for (j = 0; j < dirs.length; j++) {
          ff = f + dirs[j][0]; rr = r + dirs[j][1];
          while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
            to = rr * 8 + ff; q = b[to];
            if (q) {
              if (isWhitePiece(q) !== white) moves.push({ from: i, to: to, capture: true });
              break;
            }
            moves.push({ from: i, to: to });
            ff += dirs[j][0]; rr += dirs[j][1];
          }
        }
      }
    }
    // castling
    var kingSq = white ? 60 : 4;
    if (b[kingSq] === (white ? 'K' : 'k')) {
      if (white) {
        if ((s.cast & 1) && b[63] === 'R' && !b[61] && !b[62] &&
            !isAttacked(b, 60, 'b') && !isAttacked(b, 61, 'b') && !isAttacked(b, 62, 'b'))
          moves.push({ from: 60, to: 62, flag: 'castleK' });
        if ((s.cast & 2) && b[56] === 'R' && !b[57] && !b[58] && !b[59] &&
            !isAttacked(b, 60, 'b') && !isAttacked(b, 59, 'b') && !isAttacked(b, 58, 'b'))
          moves.push({ from: 60, to: 58, flag: 'castleQ' });
      } else {
        if ((s.cast & 4) && b[7] === 'r' && !b[5] && !b[6] &&
            !isAttacked(b, 4, 'w') && !isAttacked(b, 5, 'w') && !isAttacked(b, 6, 'w'))
          moves.push({ from: 4, to: 6, flag: 'castleK' });
        if ((s.cast & 8) && b[0] === 'r' && !b[1] && !b[2] && !b[3] &&
            !isAttacked(b, 4, 'w') && !isAttacked(b, 3, 'w') && !isAttacked(b, 2, 'w'))
          moves.push({ from: 4, to: 2, flag: 'castleQ' });
      }
    }
    return moves;
  }

  /* ---------- make move ---------- */
  function makeMove(s, m) {
    var b = s.b.slice(), from = m.from, to = m.to, p = b[from];
    var white = isWhitePiece(p), captured = b[to] || '', cast = s.cast;
    if (m.flag === 'ep') {
      var capSq = white ? to + 8 : to - 8;
      captured = b[capSq] || '';
      b[capSq] = '';
    }
    b[to] = m.promo ? (white ? m.promo.toUpperCase() : m.promo) : p;
    b[from] = '';
    if (m.flag === 'castleK') { var row = from >> 3; b[row * 8 + 5] = b[row * 8 + 7]; b[row * 8 + 7] = ''; }
    if (m.flag === 'castleQ') { row = from >> 3; b[row * 8 + 3] = b[row * 8 + 0]; b[row * 8 + 0] = ''; }
    if (p === 'K') cast &= ~3;
    if (p === 'k') cast &= ~12;
    if (from === 63 || to === 63) cast &= ~1;
    if (from === 56 || to === 56) cast &= ~2;
    if (from === 7 || to === 7) cast &= ~4;
    if (from === 0 || to === 0) cast &= ~8;
    var ep = null;
    if (p && p.toLowerCase() === 'p' && Math.abs((to >> 3) - (from >> 3)) === 2) ep = (from + to) / 2;
    var isPawn = p && p.toLowerCase() === 'p';
    var half = (isPawn || captured) ? 0 : s.half + 1;
    var full = s.t === 'b' ? s.full + 1 : s.full;
    return { b: b, t: s.t === 'w' ? 'b' : 'w', cast: cast, ep: ep, half: half, full: full, captured: captured };
  }

  function genLegal(s) {
    var pseudo = genPseudo(s), out = [], me = s.t;
    for (var i = 0; i < pseudo.length; i++) {
      var ns = makeMove(s, pseudo[i]);
      var k = kingSquare(ns.b, me);
      if (k >= 0 && !isAttacked(ns.b, k, me === 'w' ? 'b' : 'w')) out.push(pseudo[i]);
    }
    return out;
  }

  function movesFromLegal(s, from, to, promo) {
    var legal = genLegal(s);
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      if (m.from === from && m.to === to && (promo ? m.promo === promo : (!m.promo || m.promo === 'q')))
        return m;
    }
    return null;
  }

  /* ---------- game state ---------- */
  function isCheckmate(s) {
    return inCheck(s, s.t) && genLegal(s).length === 0;
  }
  function isStalemate(s) {
    return !inCheck(s, s.t) && genLegal(s).length === 0;
  }
  function insufficientMaterial(s) {
    var pieces = [], bishops = [];
    for (var i = 0; i < 64; i++) {
      var p = s.b[i];
      if (!p || p.toLowerCase() === 'k') continue;
      pieces.push(p);
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && pieces[0].toLowerCase() === 'n') return true;
    if (pieces.length === 1 && pieces[0].toLowerCase() === 'b') return true;
    if (pieces.length === 2) {
      var a = pieces[0].toLowerCase(), b2 = pieces[1].toLowerCase();
      if (a === 'b' && b2 === 'b') {
        // same colour bishops
        var cols = [];
        for (i = 0; i < 64; i++) {
          var q = s.b[i];
          if (q && q.toLowerCase() === 'b') cols.push(((i & 7) + (i >> 3)) % 2);
        }
        if (cols.length === 2 && cols[0] === cols[1]) return true;
      }
      if ((a === 'n' && b2 === 'n') && pieces[0].toUpperCase() !== pieces[1].toUpperCase()) {
        // K+N vs K+N can be a draw in principle but is not automatically drawn; treat as not insufficient
      }
    }
    return false;
  }

  function status(s, keys) {
    var legal = genLegal(s);
    if (legal.length === 0) {
      if (inCheck(s, s.t)) return { over: true, result: s.t === 'w' ? 'black' : 'white', reason: 'checkmate' };
      return { over: true, result: 'draw', reason: 'stalemate' };
    }
    if (s.half >= 100) return { over: true, result: 'draw', reason: 'fifty' };
    if (keys && keys.length) {
      var k = posKey(s), n = 0;
      for (var i = 0; i < keys.length; i++) if (keys[i] === k) n++;
      if (n >= 3) return { over: true, result: 'draw', reason: 'repetition' };
    }
    if (insufficientMaterial(s)) return { over: true, result: 'draw', reason: 'material' };
    return { over: false, result: null, reason: null, legal: legal };
  }

  /* ---------- evaluation ---------- */
  // tables are written with rank 8 first (index 0 = a8)
  var PST = {
    p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10,
        5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5,
        5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30,
        -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
        -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10,
        -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
        -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10,
        -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10,
        -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
        -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
        20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
    kEnd: [-50,-40,-30,-20,-20,-30,-40,-50, -30,-20,-10,0,0,-10,-20,-30, -30,-10,20,30,30,20,-10,-30,
        -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30,
        -30,-30,0,0,0,0,-30,-30, -50,-30,-30,-30,-30,-30,-30,-50]
  };

  function evaluate(s) {
    var score = 0, i, p, wp, v, type;
    var heavy = 0;
    for (i = 0; i < 64; i++) {
      p = s.b[i];
      if (!p) continue;
      type = p.toLowerCase();
      if (type === 'q' || type === 'r' || type === 'b' || type === 'n') heavy += (type === 'q' ? 9 : type === 'r' ? 5 : 3);
    }
    var endgame = heavy <= 10;
    for (i = 0; i < 64; i++) {
      p = s.b[i];
      if (!p) continue;
      type = p.toLowerCase();
      if (type === 'k') continue;
      wp = isWhitePiece(p);
      v = VAL[type];
      // PST written from white's viewpoint with rank 8 first → white uses index i, black mirrors
      v += type === 'k' ? 0 : PST[type][wp ? i : (i ^ 56)];
      score += wp ? v : -v;
    }
    // kings
    var wk = kingSquare(s.b, 'w'), bk = kingSquare(s.b, 'b');
    if (wk >= 0) score += (endgame ? PST.kEnd : PST.k)[wk];
    if (bk >= 0) score -= (endgame ? PST.kEnd : PST.k)[bk ^ 56];
    // small mobility term & bishop pair
    var wb = 0, bb = 0;
    for (i = 0; i < 64; i++) {
      if (s.b[i] === 'B') wb++;
      if (s.b[i] === 'b') bb++;
    }
    if (wb >= 2) score += 25;
    if (bb >= 2) score -= 25;
    return s.t === 'w' ? score : -score;
  }

  /* ---------- search ---------- */
  var MATE = 100000;

  function moveScore(mv, s) {
    var sc = 0;
    var victim = s.b[mv.to];
    if (mv.flag === 'ep') victim = s.t === 'w' ? 'p' : 'P';
    if (victim) sc += 1000 + VAL[victim.toLowerCase()] - VAL[s.b[mv.from].toLowerCase()] / 10;
    if (mv.promo) sc += 800 + VAL[mv.promo];
    if (mv.flag === 'castleK' || mv.flag === 'castleQ') sc += 60;
    return sc;
  }

  function orderMoves(s, moves) {
    var scored = moves.map(function (m) { return { m: m, s: moveScore(m, s) }; });
    scored.sort(function (a, b) { return b.s - a.s; });
    return scored.map(function (x) { return x.m; });
  }

  function quiesce(s, alpha, beta, depth, ply) {
    var stand = evaluate(s);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (depth <= 0) return alpha;
    var moves = genLegal(s).filter(function (m) { return m.capture || m.promo; });
    moves = orderMoves(s, moves);
    for (var i = 0; i < moves.length; i++) {
      var ns = makeMove(s, moves[i]);
      var sc = -quiesce(ns, -beta, -alpha, depth - 1, ply + 1);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(s, depth, alpha, beta, ply, deadline) {
    if ((ply & 1) === 0 && performance.now() > deadline) return evaluate(s);
    var moves = genLegal(s);
    if (moves.length === 0) {
      if (inCheck(s, s.t)) return -MATE + ply;
      return 0;
    }
    if (depth <= 0) return quiesce(s, alpha, beta, 4, ply);
    moves = orderMoves(s, moves);
    var best = -Infinity;
    for (var i = 0; i < moves.length; i++) {
      var ns = makeMove(s, moves[i]);
      var sc = -negamax(ns, depth - 1, -beta, -alpha, ply + 1, deadline);
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  }

  function rootSearch(s, depth, deadline) {
    var moves = orderMoves(s, genLegal(s));
    if (!moves.length) return null;
    var list = [];
    for (var i = 0; i < moves.length; i++) {
      var ns = makeMove(s, moves[i]);
      // full window for every root move so each move gets its true score
      var sc = -negamax(ns, depth - 1, -Infinity, Infinity, 1, deadline);
      list.push({ move: moves[i], score: sc });
    }
    list.sort(function (a, b) { return b.score - a.score; });
    return list;
  }

  function search(s, opts) {
    opts = opts || {};
    var maxDepth = opts.depth || 3, timeMs = opts.timeMs || 300;
    var t0 = performance.now(), deadline = t0 + timeMs;
    var bestList = null, reached = 0;
    for (var d = 1; d <= maxDepth; d++) {
      var list = rootSearch(s, d, deadline);
      if (!list) return null;
      bestList = list; reached = d;
      if (list[0].score > MATE - 1000) break;
      if (performance.now() - t0 > timeMs * 0.55) break;
    }
    return { list: bestList, depth: reached, move: bestList ? bestList[0].move : null, score: bestList ? bestList[0].score : 0 };
  }

  /* ---------- forced mate solver ---------- */
  var mateCache = {};
  function mateCacheKey(s, n) { return posKey(s) + '#' + n; }

  function canMate(s, n) {
    if (n < 1) return false;
    var key = mateCacheKey(s, n);
    if (key in mateCache) return mateCache[key];
    var moves = genLegal(s);
    if (!moves.length) { mateCache[key] = false; return false; }
    var result = false, i, j;
    if (n === 1) {
      for (i = 0; i < moves.length; i++) {
        var s2 = makeMove(s, moves[i]);
        if (isCheckmate(s2)) { result = true; break; }
      }
      mateCache[key] = result;
      return result;
    }
    for (i = 0; i < moves.length && !result; i++) {
      var ns = makeMove(s, moves[i]);
      if (isCheckmate(ns)) { result = true; break; }
      var reps = genLegal(ns);
      if (!reps.length) continue; // stalemate
      var all = true;
      for (j = 0; j < reps.length; j++) {
        if (!canMate(makeMove(ns, reps[j]), n - 2)) { all = false; break; }
      }
      if (all) result = true;
    }
    mateCache[key] = result;
    return result;
  }

  function mateDistance(s, maxPlies) {
    for (var n = 1; n <= (maxPlies || 5); n += 2) {
      if (canMate(s, n)) return n;
    }
    return 0;
  }

  // all moves that achieve the shortest forced mate found within maxPlies
  function matingMoves(s, maxPlies) {
    var dist = mateDistance(s, maxPlies);
    if (!dist) return { distance: 0, moves: [] };
    var out = [];
    var moves = genLegal(s);
    for (var i = 0; i < moves.length; i++) {
      var ns = makeMove(s, moves[i]);
      if (isCheckmate(ns)) { out.push(moves[i]); continue; }
      if (dist === 1) continue;
      var reps = genLegal(ns);
      if (!reps.length) continue;
      var all = true;
      for (var j = 0; j < reps.length; j++) {
        if (!canMate(makeMove(ns, reps[j]), dist - 2)) { all = false; break; }
      }
      if (all) out.push(moves[i]);
    }
    return { distance: dist, moves: out };
  }

  // opponent's most stubborn defense (maximises the mate distance)
  function bestDefense(s, maxPlies) {
    var moves = genLegal(s);
    if (!moves.length) return null;
    var best = null, bestD = -1;
    for (var i = 0; i < moves.length; i++) {
      var ns = makeMove(s, moves[i]);
      var d = mateDistance(ns, maxPlies);
      if (d > bestD) { bestD = d; best = moves[i]; }
    }
    if (best) return best;
    return moves[0];
  }

  /* ---------- SAN ---------- */
  function san(s, move) {
    if (move.flag === 'castleK') return 'O-O' + suffix(s, move);
    if (move.flag === 'castleQ') return 'O-O-O' + suffix(s, move);
    var p = s.b[move.from], type = p.toLowerCase();
    var str = '';
    if (type !== 'p') {
      str += type.toUpperCase();
      // disambiguation
      var others = genLegal(s).filter(function (m) {
        return m.from !== move.from && m.to === move.to && s.b[m.from] && s.b[m.from].toLowerCase() === type;
      });
      if (others.length) {
        var sameFile = others.some(function (m) { return (m.from & 7) === (move.from & 7); });
        var sameRank = others.some(function (m) { return (m.from >> 3) === (move.from >> 3); });
        if (!sameFile) str += FILES[move.from & 7];
        else if (!sameRank) str += (8 - (move.from >> 3));
        else str += squareName(move.from);
      }
    } else if (move.capture) {
      str += FILES[move.from & 7];
    }
    if (move.capture) str += 'x';
    str += squareName(move.to);
    if (move.promo) str += '=' + move.promo.toUpperCase();
    return str + suffix(s, move);
  }

  function suffix(s, move) {
    var ns = makeMove(s, move);
    if (isCheckmate(ns)) return '#';
    if (inCheck(ns, ns.t)) return '+';
    return '';
  }

  /* ---------- helpers for UI ---------- */
  function toMoveKey(m) {
    return squareName(m.from) + squareName(m.to) + (m.promo || '');
  }
  function fromMoveKey(s, key) {
    if (!key || key.length < 4) return null;
    var from = (8 - parseInt(key[1], 10)) * 8 + FILES.indexOf(key[0]);
    var to = (8 - parseInt(key[3], 10)) * 8 + FILES.indexOf(key[2]);
    var promo = key.length > 4 ? key[4].toLowerCase() : null;
    var legal = genLegal(s);
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      if (m.from === from && m.to === to) {
        if (m.promo) { if (promo && m.promo === promo) return m; if (!promo && m.promo === 'q') return m; }
        else if (!promo) return m;
      }
    }
    return null;
  }

  return {
    START_FEN: START_FEN, VAL: VAL, PIECE_KO: PIECE_KO, MATE: MATE,
    parseFEN: parseFEN, fenOf: fenOf, posKey: posKey, squareName: squareName,
    kingSquare: kingSquare, isAttacked: isAttacked, inCheck: inCheck,
    genPseudo: genPseudo, genLegal: genLegal, makeMove: makeMove, movesFromLegal: movesFromLegal,
    isCheckmate: isCheckmate, isStalemate: isStalemate, status: status,
    insufficientMaterial: insufficientMaterial,
    evaluate: evaluate, search: search, mateDistance: mateDistance, canMate: canMate,
    matingMoves: matingMoves, bestDefense: bestDefense, san: san,
    toMoveKey: toMoveKey, fromMoveKey: fromMoveKey, orderMoves: orderMoves,
    isWhitePiece: isWhitePiece, colorOf: colorOf, typeOf: typeOf,
    clearMateCache: function () { mateCache = {}; }
  };
})();
if (typeof window !== 'undefined') window.CHESS = CHESS;
