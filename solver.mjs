// Rubik's Cube solver for rubiks-cube-solver-01-run-20261206.
//
// Herbert Kociemba's two-phase algorithm, implemented here from scratch for
// this entry: a cubie model, Kociemba coordinates (corner twist, edge flip,
// UD-slice, corner permutation, UD-edge permutation, slice permutation),
// move tables and pruning tables built at run time by breadth-first search,
// and an iterative-deepening two-phase search that counts nodes, never the
// clock, so two runs answer byte for byte the same. The search is run on the
// cube and on its inverse (the inverse's solution, inverted, solves the cube
// through a different two-phase decomposition) and the shorter answer wins.
//
// Faces U,R,F,D,L,B are 0..5. A move is face*3 + power (0 quarter turn,
// 1 half turn, 2 counter-quarter). Corners sit at URF,UFL,ULB,UBR,DFR,DLF,
// DBL,DRB (0..7); edges at UR,UF,UL,UB,DR,DF,DL,DB,FR,FL,BL,BR (0..11).
// The UD-slice edges are FR,FL,BL,BR (8..11).

export const FACES = 'URFDLB';
export const moveName = (m) =>
  FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
const moveFace = (m) => (m / 3) | 0;

/** The six quarter turns, as cubie permutations and orientation changes. */
const BASIC = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

/** Compose two moves: apply a, then b. */
function composeMove(a, b) {
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = a.cp[b.cp[i]];
    co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = a.ep[b.ep[i]];
    eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2;
  }
  return { cp, co, ep, eo };
}

/** The 18 moves: quarter, half and counter-quarter turn of each face. */
const EFF = [];
for (let f = 0; f < 6; f++) {
  let cur = BASIC[f];
  for (let p = 0; p < 3; p++) {
    EFF[f * 3 + p] = cur;
    cur = composeMove(cur, BASIC[f]);
  }
}

export function solvedCube() {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCube(c) {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}

/** Apply move m to the cube, in place. */
export function applyMove(c, m) {
  const mv = EFF[m];
  const cp = new Array(8);
  const co = new Array(8);
  const ep = new Array(12);
  const eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    cp[i] = c.cp[mv.cp[i]];
    co[i] = (c.co[mv.cp[i]] + mv.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    ep[i] = c.ep[mv.ep[i]];
    eo[i] = (c.eo[mv.ep[i]] + mv.eo[i]) % 2;
  }
  c.cp = cp;
  c.co = co;
  c.ep = ep;
  c.eo = eo;
}

export function applyMoves(c, moves) {
  for (const m of moves) applyMove(c, m);
}

export function isSolved(c) {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

/** The inverse cube: the state whose solution is the inverse move string. */
export function invertCube(c) {
  const d = solvedCube();
  for (let i = 0; i < 8; i++) {
    d.cp[c.cp[i]] = i;
    d.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    d.ep[c.ep[i]] = i;
    d.eo[c.ep[i]] = c.eo[i];
  }
  return d;
}

/** The move that undoes m. */
export function invertMove(m) {
  const f = (m / 3) | 0;
  const p = m % 3;
  return f * 3 + (p === 0 ? 2 : p === 2 ? 0 : 1);
}

// ---------------------------------------------------------------- facelets
// The facelet string is Kociemba's: 54 letters, faces U,R,F,D,L,B, nine
// facelets each, row by row as the face is seen from outside.

const CORNER_FACELET = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELET = [
  [5, 10], [7, 19], [3, 37], [1, 46],
  [32, 16], [28, 25], [30, 43], [34, 52],
  [23, 12], [21, 41], [50, 39], [48, 14],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

export function toFacelets(c) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++)
    for (let n = 0; n < 3; n++)
      out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
  for (let i = 0; i < 12; i++)
    for (let n = 0; n < 2; n++)
      out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
  return out.join('');
}

/** The cube a facelet string names, or null when it names none a cube can be in. */
export function fromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = solvedCube();
  const seenC = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex(
      (cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2,
    );
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j;
    c.co[i] = ori;
  }
  const seenE = new Set();
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j;
    c.eo[i] = o;
  }
  if (toFacelets(c) !== s) return null;
  return c;
}

// ---------------------------------------------------------------- coordinates

function cnk(n, k) {
  if (k < 0 || k > n) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i > n - k; i--, j++) {
    s *= i;
    s /= j;
  }
  return s;
}

/** Lehmer code of a permutation (values 0..n-1). */
function permToIndex(p) {
  let idx = 0;
  for (let i = 0; i < p.length; i++) {
    let c = 0;
    for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) c++;
    idx = idx * (p.length - i) + c;
  }
  return idx;
}

/** The permutation with a Lehmer code. */
function indexToPerm(idx, n) {
  const p = new Array(n);
  const used = new Array(n).fill(false);
  let f = 1;
  for (let i = 2; i <= n - 1; i++) f *= i;
  let rem = idx;
  for (let i = 0; i < n; i++) {
    const d = (rem / f) | 0;
    rem = rem % f;
    let count = -1;
    for (let v = 0; v < n; v++) {
      if (!used[v]) {
        count++;
        if (count === d) {
          p[i] = v;
          used[v] = true;
          break;
        }
      }
    }
    if (i < n - 1) f = (f / (n - 1 - i)) | 0;
  }
  return p;
}

function twistToIndex(co) {
  let v = 0;
  for (let i = 0; i < 7; i++) v = 3 * v + co[i];
  return v;
}

function indexToTwist(idx) {
  const co = new Array(8).fill(0);
  let s = 0;
  for (let i = 6; i >= 0; i--) {
    co[i] = idx % 3;
    idx = (idx / 3) | 0;
    s += co[i];
  }
  co[7] = (3 - (s % 3)) % 3;
  return co;
}

function flipToIndex(eo) {
  let v = 0;
  for (let i = 0; i < 11; i++) v = 2 * v + eo[i];
  return v;
}

function indexToFlip(idx) {
  const eo = new Array(12).fill(0);
  let s = 0;
  for (let i = 10; i >= 0; i--) {
    eo[i] = idx % 2;
    idx = (idx / 2) | 0;
    s += eo[i];
  }
  eo[11] = (2 - (s % 2)) % 2;
  return eo;
}

/** Colex rank of the positions of the four UD-slice edges (8..11). Solved: 494. */
const SLICE_SOLVED = 494;
function sliceToIndex(ep) {
  const pos = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  return cnk(pos[0], 1) + cnk(pos[1], 2) + cnk(pos[2], 3) + cnk(pos[3], 4);
}

/** An edge array whose slice edges sit at the unranked positions. */
function indexToSlice(idx) {
  const pos = [0, 0, 0, 0];
  let rem = idx;
  for (let k = 4; k >= 1; k--) {
    let p = k - 1;
    while (cnk(p + 1, k) <= rem) p++;
    pos[k - 1] = p;
    rem -= cnk(p, k);
  }
  const ep = new Array(12);
  let s = 8;
  let n = 0;
  for (let i = 0; i < 12; i++) {
    if (pos.includes(i)) ep[i] = s++;
    else ep[i] = n++;
  }
  return ep;
}

// ---------------------------------------------------------------- tables

const N_TWIST = 2187;
const N_FLIP = 2048;
const N_SLICE = 495;
const N_CP = 40320;
const N_SP = 24;

/** Phase 2's moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

/** Moves allowed after a move of face `last` (6: none): no face twice running, opposite faces only in U D, R L, F B order. */
function nextMoves(moves) {
  const out = [];
  for (let last = 0; last <= 6; last++) {
    const list = [];
    for (const m of moves) {
      const f = moveFace(m);
      if (last === 6 || (f !== last && f !== last - 3)) list.push(m);
    }
    out.push(Int8Array.from(list));
  }
  return out;
}
const ALL_MOVES = Array.from({ length: 18 }, (_, m) => m);
const NEXT1 = nextMoves(ALL_MOVES);
const NEXT2 = nextMoves(MOVES2).map((a) => {
  // NEXT2 lists phase-2 move numbers; the search indexes move tables by position in MOVES2 instead.
  const idx = [];
  for (const m of a) idx.push(MOVES2.indexOf(m));
  return Int8Array.from(idx);
});

let T = null;

/** Breadth-first distances over a pair of coordinates, both moved by the same moves. */
function buildPairPrune(
  nA,
  nB,
  moveA,
  moveB,
  nMoves,
  startA,
  startB,
) {
  const size = nA * nB;
  const table = new Uint8Array(size).fill(255);
  const start = startA * nB + startB;
  table[start] = 0;
  const q = new Int32Array(size);
  let qh = 0;
  let qt = 0;
  q[qt++] = start;
  while (qh < qt) {
    const cur = q[qh++];
    const d = table[cur] + 1;
    const a = (cur / nB) | 0;
    const b = cur % nB;
    const baseA = a * nMoves;
    const baseB = b * nMoves;
    for (let m = 0; m < nMoves; m++) {
      const j = moveA[baseA + m] * nB + moveB[baseB + m];
      if (table[j] === 255) {
        table[j] = d;
        q[qt++] = j;
      }
    }
  }
  return table;
}

export function initTables() {
  if (T) return T;
  const twistMove = new Int32Array(N_TWIST * 18);
  const flipMove = new Int32Array(N_FLIP * 18);
  const sliceMove = new Int32Array(N_SLICE * 18);
  const cpMove = new Int32Array(N_CP * 10);
  const epMove = new Int32Array(N_CP * 10);
  const spMove = new Int32Array(N_SP * 10);

  for (let t = 0; t < N_TWIST; t++) {
    const co = indexToTwist(t);
    for (let m = 0; m < 18; m++) {
      const nc = new Array(8);
      for (let i = 0; i < 8; i++) nc[i] = (co[EFF[m].cp[i]] + EFF[m].co[i]) % 3;
      twistMove[t * 18 + m] = twistToIndex(nc);
    }
  }
  for (let f = 0; f < N_FLIP; f++) {
    const eo = indexToFlip(f);
    for (let m = 0; m < 18; m++) {
      const ne = new Array(12);
      for (let i = 0; i < 12; i++) ne[i] = (eo[EFF[m].ep[i]] + EFF[m].eo[i]) % 2;
      flipMove[f * 18 + m] = flipToIndex(ne);
    }
  }
  for (let s = 0; s < N_SLICE; s++) {
    const ep = indexToSlice(s);
    for (let m = 0; m < 18; m++) {
      const ne = new Array(12);
      for (let i = 0; i < 12; i++) ne[i] = ep[EFF[m].ep[i]];
      sliceMove[s * 18 + m] = sliceToIndex(ne);
    }
  }
  for (let i = 0; i < N_CP; i++) {
    const cp = indexToPerm(i, 8);
    const ep = indexToPerm(i, 8).concat([8, 9, 10, 11]);
    for (let k = 0; k < 10; k++) {
      const m = MOVES2[k];
      const nc = new Array(8);
      const ne = new Array(8);
      for (let j = 0; j < 8; j++) {
        nc[j] = cp[EFF[m].cp[j]];
        ne[j] = ep[EFF[m].ep[j]];
      }
      cpMove[i * 10 + k] = permToIndex(nc);
      epMove[i * 10 + k] = permToIndex(ne);
    }
  }
  for (let i = 0; i < N_SP; i++) {
    const sp = indexToPerm(i, 4);
    const full = [0, 1, 2, 3, 4, 5, 6, 7].concat(sp.map((v) => v + 8));
    for (let k = 0; k < 10; k++) {
      const m = MOVES2[k];
      const ne = new Array(4);
      for (let j = 0; j < 4; j++) ne[j] = full[EFF[m].ep[8 + j]] - 8;
      spMove[i * 10 + k] = permToIndex(ne);
    }
  }

  const sliceTwist = buildPairPrune(N_TWIST, N_SLICE, twistMove, sliceMove, 18, 0, SLICE_SOLVED);
  const sliceFlip = buildPairPrune(N_FLIP, N_SLICE, flipMove, sliceMove, 18, 0, SLICE_SOLVED);
  const cpSlice = buildPairPrune(N_CP, N_SP, cpMove, spMove, 10, 0, 0);
  const epSlice = buildPairPrune(N_CP, N_SP, epMove, spMove, 10, 0, 0);

  T = { twistMove, flipMove, sliceMove, cpMove, epMove, spMove, sliceTwist, sliceFlip, cpSlice, epSlice };
  return T;
}

/** For tests: how many pruning entries stayed unreachable (must be 0). */
export function pruningGaps() {
  const t = initTables();
  const gaps = (a) => {
    let n = 0;
    for (let i = 0; i < a.length; i++) if (a[i] === 255) n++;
    return n;
  };
  return { sliceTwist: gaps(t.sliceTwist), sliceFlip: gaps(t.sliceFlip), cpSlice: gaps(t.cpSlice), epSlice: gaps(t.epSlice) };
}

// ---------------------------------------------------------------- search

/** Node budget per direction (forward / inverse). The search counts nodes, never the clock. */
export const NODE_BUDGET = 10000000;
/** The longest solution the search looks for (scrambles are at most 18 moves; 22 is the house baseline's cap). */
const MAX_LENGTH = 22;

/**
 * The shortest two-phase solution of `cube` the search finds within the node
 * budget, or null when none fits. Phase 1 by iterative deepening to the
 * subgroup <U, D, R2, F2, L2, B2>, then phase 2 inside the moves left; a
 * shorter solution replaces the best until the budget is spent.
 */
export function solveOne(cube, budget = NODE_BUDGET) {
  const t = initTables();
  const flip0 = flipToIndex(cube.eo);
  const twist0 = twistToIndex(cube.co);
  const slice0 = sliceToIndex(cube.ep);

  const dist1 = (flip, twist, slice) =>
    Math.max(t.sliceFlip[flip * N_SLICE + slice], t.sliceTwist[twist * N_SLICE + slice]);
  const dist2 = (cp, ep, sp) =>
    Math.max(t.cpSlice[cp * N_SP + sp], t.epSlice[ep * N_SP + sp]);

  const path = new Int8Array(64);
  let best = null;
  let bestLen = MAX_LENGTH + 1;
  let spent = 0;
  let stop = false;

  function phase2(depth, togo, cp, ep, sp, last) {
    if (++spent > budget) {
      stop = true;
      return false;
    }
    if (togo === 0) return dist2(cp, ep, sp) === 0;
    if (dist2(cp, ep, sp) > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const kk = next[k];
      path[depth] = MOVES2[kk];
      if (phase2(depth + 1, togo - 1, t.cpMove[cp * 10 + kk], t.epMove[ep * 10 + kk], t.spMove[sp * 10 + kk], moveFace(MOVES2[kk]))) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    const c = cloneCube(cube);
    for (let i = 0; i < d1; i++) applyMove(c, path[i]);
    const cp = permToIndex(c.cp);
    const ep = permToIndex(c.ep.slice(0, 8));
    const sp = permToIndex(c.ep.slice(8).map((v) => v - 8));
    const last = d1 === 0 ? 6 : moveFace(path[d1 - 1]);
    const d2min = dist2(cp, ep, sp);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, cp, ep, sp, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > budget) {
      stop = true;
      return;
    }
    if (togo === 0) {
      if (dist1(flip, twist, slice) === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (dist1(flip, twist, slice) > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(
        depth + 1,
        togo - 1,
        t.flipMove[flip * 18 + m],
        t.twistMove[twist * 18 + m],
        t.sliceMove[slice * 18 + m],
        moveFace(m),
      );
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) phase1(0, d1, flip0, twist0, slice0, 6);
  return best;
}

/** Solve a cube from its facelet string, forward and inverse, keeping the shorter verified answer. */
export function solveCube(facelets, budget = NODE_BUDGET) {
  const cube = fromFacelets(facelets);
  if (cube === null) return { moves: null, forward: null, inverse: null };
  const fwd = solveOne(cube, budget);
  const inv = solveOne(invertCube(cube), budget);
  let best = null;
  if (fwd !== null) best = fwd;
  if (inv !== null) {
    const back = inv.slice().reverse().map(invertMove);
    if (best === null || back.length < best.length) best = back;
  }
  if (best !== null) {
    const test = cloneCube(cube);
    applyMoves(test, best);
    if (!isSolved(test)) {
      // A search answer that does not solve the cube is a bug: fall back to the other direction, else nothing.
      best = null;
      if (fwd !== null) {
        const testF = cloneCube(cube);
        applyMoves(testF, fwd);
        if (isSolved(testF)) best = fwd;
      }
    }
  }
  return {
    moves: best,
    forward: fwd === null ? null : fwd.length,
    inverse: inv === null ? null : inv.length,
  };
}
