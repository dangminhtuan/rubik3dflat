// Hệ thống Gia Sư Rubik 3D Thông Minh (LBL 7 Bước Chuẩn Sư Phạm)
// Giám sát toàn bộ 54 ô màu thời gian thực và giải quyết chính xác từng giai đoạn theo giáo trình quốc tế
import Cube from 'cubejs';
import { i18n } from './i18n.js';
import { getColorPalette } from './rubikState.js';

function colorName(faceKey) {
  if (faceKey === 'U' || faceKey === 'D') {
    return i18n.t(`col_${faceKey}`);
  }
  const p = getColorPalette() === 'real' ? 'real' : 'cyber';
  return i18n.t(`col_${p}_${faceKey}`);
}

const ALL_MOVES = ['U', "U'", "U2", 'D', "D'", "D2", 'L', "L'", "L2", 'R', "R'", "R2", 'F', "F'", "F2", 'B', "B'", "B2"];

function invMove(m) {
  if (m.endsWith('2')) return m;
  if (m.endsWith("'")) return m[0];
  return m + "'";
}

function hasColors(stickers, c1, c2, c3) {
  return [...stickers].sort().join('') === [c1, c2, c3].sort().join('');
}

// ==========================================
// 1. STAGE CHECKERS
// ==========================================
export function isWhiteCross(s) {
  return s[28] === 'D' && s[25] === 'F' &&
         s[32] === 'D' && s[16] === 'R' &&
         s[34] === 'D' && s[52] === 'B' &&
         s[30] === 'D' && s[43] === 'L';
}

export function isLayer1(s) {
  if (!isWhiteCross(s)) return false;
  return s[27] === 'D' && s[29] === 'D' && s[33] === 'D' && s[35] === 'D' &&
         s[24] === 'F' && s[26] === 'F' &&
         s[15] === 'R' && s[17] === 'R' &&
         s[51] === 'B' && s[53] === 'B' &&
         s[42] === 'L' && s[44] === 'L';
}

export function isLayer2(s) {
  if (!isLayer1(s)) return false;
  return s[23] === 'F' && s[12] === 'R' &&
         s[21] === 'F' && s[41] === 'L' &&
         s[50] === 'B' && s[39] === 'L' &&
         s[48] === 'B' && s[14] === 'R';
}

export function isYellowCross(s) {
  if (!isLayer2(s)) return false;
  return s[1] === 'U' && s[3] === 'U' && s[5] === 'U' && s[7] === 'U';
}

export function isYellowEdges(s) {
  if (!isYellowCross(s)) return false;
  return s[19] === 'F' && s[10] === 'R' && s[46] === 'B' && s[37] === 'L';
}

export function isCornersPositioned(s) {
  if (!isYellowEdges(s)) return false;
  const cUFL = hasColors([s[6], s[18], s[38]], 'U', 'F', 'L');
  const cUFR = hasColors([s[8], s[20], s[9]], 'U', 'F', 'R');
  const cUBR = hasColors([s[2], s[45], s[11]], 'U', 'B', 'R');
  const cUBL = hasColors([s[0], s[47], s[36]], 'U', 'B', 'L');
  return cUFL && cUFR && cUBR && cUBL;
}

export function isFullySolved(s) {
  for (let i = 0; i < 9; i++) if (s[i] !== 'U') return false;
  for (let i = 9; i < 18; i++) if (s[i] !== 'R') return false;
  for (let i = 18; i < 27; i++) if (s[i] !== 'F') return false;
  for (let i = 27; i < 36; i++) if (s[i] !== 'D') return false;
  for (let i = 36; i < 45; i++) if (s[i] !== 'L') return false;
  for (let i = 45; i < 54; i++) if (s[i] !== 'B') return false;
  return true;
}

// ==========================================
// 2. STAGE 1 SOLVER: WHITE CROSS (BiBFS)
// ==========================================
const SLOTS_EDGES = [
  { name: 'UR', idx: [5, 10] }, { name: 'UF', idx: [7, 19] },
  { name: 'UL', idx: [3, 37] }, { name: 'UB', idx: [1, 46] },
  { name: 'DR', idx: [32, 16] }, { name: 'DF', idx: [28, 25] },
  { name: 'DL', idx: [30, 43] }, { name: 'DB', idx: [34, 52] },
  { name: 'FR', idx: [23, 12] }, { name: 'FL', idx: [21, 41] },
  { name: 'BL', idx: [50, 39] }, { name: 'BR', idx: [48, 14] }
];

function getCrossStateKey(s) {
  let kDF = '', kDR = '', kDB = '', kDL = '';
  for (let i = 0; i < 12; i++) {
    const slot = SLOTS_EDGES[i];
    const c1 = s[slot.idx[0]];
    const c2 = s[slot.idx[1]];
    if (c1 === 'D' && c2 === 'F') kDF = `${i}:0`;
    else if (c1 === 'F' && c2 === 'D') kDF = `${i}:1`;
    if (c1 === 'D' && c2 === 'R') kDR = `${i}:0`;
    else if (c1 === 'R' && c2 === 'D') kDR = `${i}:1`;
    if (c1 === 'D' && c2 === 'B') kDB = `${i}:0`;
    else if (c1 === 'B' && c2 === 'D') kDB = `${i}:1`;
    if (c1 === 'D' && c2 === 'L') kDL = `${i}:0`;
    else if (c1 === 'L' && c2 === 'D') kDL = `${i}:1`;
  }
  return `${kDF}|${kDR}|${kDB}|${kDL}`;
}

const SOLVED_CROSS_KEY = '5:0|4:0|7:0|6:0';
const backCrossMap = new Map();

function initCrossTable() {
  if (backCrossMap.size > 0) return;
  const backQ = [{ c: new Cube(), moves: [] }];
  backCrossMap.set(SOLVED_CROSS_KEY, []);

  let bHead = 0;
  while (bHead < backQ.length) {
    const { c, moves } = backQ[bHead++];
    if (moves.length >= 3) continue;
    const lastFace = moves.length > 0 ? moves[moves.length - 1][0] : null;
    for (const m of ALL_MOVES) {
      if (m[0] === lastFace) continue;
      const nextC = c.clone();
      nextC.move(m);
      const k = getCrossStateKey(nextC.asString());
      if (!backCrossMap.has(k)) {
        backCrossMap.set(k, [...moves, m]);
        backQ.push({ c: nextC, moves: [...moves, m] });
      }
    }
  }
}

function solveStage1CrossMax7(cube) {
  initCrossTable();
  const initKey = getCrossStateKey(cube.asString());
  if (initKey === SOLVED_CROSS_KEY) return [];

  if (backCrossMap.has(initKey)) {
    const bMoves = backCrossMap.get(initKey);
    return [...bMoves].reverse().map(invMove);
  }

  const forwardQ = [{ c: cube.clone(), moves: [] }];
  const forwardSeen = new Set();
  forwardSeen.add(initKey);

  let fHead = 0;
  while (fHead < forwardQ.length) {
    const { c, moves } = forwardQ[fHead++];
    if (moves.length >= 4) continue;
    const lastFace = moves.length > 0 ? moves[moves.length - 1][0] : null;

    for (const m of ALL_MOVES) {
      if (m[0] === lastFace) continue;
      const nextC = c.clone();
      nextC.move(m);
      const k = getCrossStateKey(nextC.asString());

      if (k === SOLVED_CROSS_KEY) return [...moves, m];
      if (backCrossMap.has(k)) {
        const bMoves = backCrossMap.get(k);
        const bMovesInv = [...bMoves].reverse().map(invMove);
        return [...moves, m, ...bMovesInv];
      }

      if (!forwardSeen.has(k) && moves.length + 1 < 4) {
        forwardSeen.add(k);
        forwardQ.push({ c: nextC, moves: [...moves, m] });
      }
    }
  }
  return null;
}

function solveStage1Cross(cube) {
  const direct = solveStage1CrossMax7(cube);
  if (direct) return direct;

  for (const m of ALL_MOVES) {
    const nextC = cube.clone();
    nextC.move(m);
    const sub = solveStage1CrossMax7(nextC);
    if (sub) return [m, ...sub];
  }
  return [];
}

// ==========================================
// 3. STAGE 2 SOLVER: WHITE CORNERS (Sexy Move)
// ==========================================
const CORNER_SLOTS = [
  { name: 'URF', idx: [8, 9, 20] },
  { name: 'UFL', idx: [6, 18, 38] },
  { name: 'ULB', idx: [0, 36, 47] },
  { name: 'UBR', idx: [2, 45, 11] },
  { name: 'DFR', idx: [29, 26, 15] },
  { name: 'DLF', idx: [27, 44, 24] },
  { name: 'DBL', idx: [33, 53, 42] },
  { name: 'DRB', idx: [35, 17, 51] }
];

function findCornerSlot(s, c1, c2, c3) {
  const target = [c1, c2, c3].sort().join('');
  for (const slot of CORNER_SLOTS) {
    const stickers = [s[slot.idx[0]], s[slot.idx[1]], s[slot.idx[2]]].sort().join('');
    if (stickers === target) return slot.name;
  }
  return null;
}

function isCornerSolved(s, cornerName) {
  if (cornerName === 'DFR') return s[29] === 'D' && s[26] === 'F' && s[15] === 'R';
  if (cornerName === 'DLF') return s[27] === 'D' && s[44] === 'L' && s[24] === 'F';
  if (cornerName === 'DBL') return s[33] === 'D' && s[53] === 'B' && s[42] === 'L';
  if (cornerName === 'DRB') return s[35] === 'D' && s[17] === 'R' && s[51] === 'B';
  return false;
}

function countLayer1Corners(s) {
  let count = 0;
  if (isCornerSolved(s, 'DFR')) count++;
  if (isCornerSolved(s, 'DLF')) count++;
  if (isCornerSolved(s, 'DBL')) count++;
  if (isCornerSolved(s, 'DRB')) count++;
  return count;
}

const CORNER_DEFS = [
  {
    name: 'DFR', colors: ['D', 'F', 'R'],
    sexy: ["R", "U", "R'", "U'"],
    uTurns: { 'URF': '', 'UFL': "U'", 'ULB': 'U2', 'UBR': 'U' }
  },
  {
    name: 'DLF', colors: ['D', 'L', 'F'],
    sexy: ["F", "U", "F'", "U'"],
    uTurns: { 'UFL': '', 'ULB': "U'", 'UBR': 'U2', 'URF': 'U' }
  },
  {
    name: 'DBL', colors: ['D', 'B', 'L'],
    sexy: ["L", "U", "L'", "U'"],
    uTurns: { 'ULB': '', 'UBR': "U'", 'URF': 'U2', 'UFL': 'U' }
  },
  {
    name: 'DRB', colors: ['D', 'R', 'B'],
    sexy: ["B", "U", "B'", "U'"],
    uTurns: { 'UBR': '', 'URF': "U'", 'UFL': 'U2', 'ULB': 'U' }
  }
];

const POP_SEXY_BY_SLOT = {
  DFR: ["R", "U", "R'", "U'"],
  DLF: ["F", "U", "F'", "U'"],
  DBL: ["L", "U", "L'", "U'"],
  DRB: ["B", "U", "B'", "U'"]
};

function solveStage2OneCorner(cube) {
  const moves = [];
  const segments = [];
  const c = cube.clone();
  function pushSeg(kind, label, seq, reason = '') {
    const seg = { kind, label, title: seq.join(' '), moves: [...seq], reason };
    segments.push(seg);
    for (const m of seq) {
      moves.push(m);
      c.move(m);
    }
    return seg;
  }

  for (const def of CORNER_DEFS) {
    const s = c.asString();
    if (isCornerSolved(s, def.name)) continue;

    const piece = `${colorName('D')}–${colorName(def.colors[1])}–${colorName(def.colors[2])}`;
    const cornerFocus = { pieces: [def.colors], targetSlot: def.name, targetSlots: [def.name], swatchColors: def.colors };
    const currentSlot = findCornerSlot(s, def.colors[0], def.colors[1], def.colors[2]);
    if (['URF', 'UFL', 'ULB', 'UBR'].includes(currentSlot)) {
      const uTurn = def.uTurns[currentSlot];
      if (uTurn) {
        pushSeg('setup', '', [uTurn], i18n.t('why_s2_setup', { move: uTurn, piece }));
      }

      const sexySegs = [];
      let reps = 0;
      while (!isCornerSolved(c.asString(), def.name) && reps < 6) {
        sexySegs.push(pushSeg('sexy', i18n.t('seg_sexy'), def.sexy));
        reps++;
      }
      const insertReason = i18n.t('why_s2_insert', { face: def.sexy[0], piece, count: reps });
      sexySegs.forEach((seg) => { seg.reason = insertReason; });
      const relationSummary = def.sexy[0] === 'R'
        ? i18n.t('rel_sexy', { count: reps })
        : i18n.t('rel_sexy_face', { face: def.sexy[0], seq: def.sexy.join(' '), count: reps });
      return { moves, segments, relationSummary, focus: cornerFocus };
    }

    if (currentSlot === def.name) {
      const sexySegs = [];
      let reps = 0;
      while (!isCornerSolved(c.asString(), def.name) && reps < 6) {
        sexySegs.push(pushSeg('sexy', i18n.t('seg_sexy'), def.sexy));
        reps++;
      }
      const twistReason = i18n.t('why_s2_twist', { face: def.sexy[0], piece, count: reps });
      sexySegs.forEach((seg) => { seg.reason = twistReason; });
      const relationSummary = def.sexy[0] === 'R'
        ? i18n.t('rel_sexy', { count: reps })
        : i18n.t('rel_sexy_face', { face: def.sexy[0], seq: def.sexy.join(' '), count: reps });
      return { moves, segments, relationSummary, focus: cornerFocus };
    }

    const popSeq = POP_SEXY_BY_SLOT[currentSlot] || def.sexy;
    pushSeg('sexy', i18n.t('seg_sexy'), popSeq, i18n.t('why_s2_pop', { face: popSeq[0], piece }));
    return {
      moves,
      segments,
      relationSummary: i18n.t('rel_sexy_pop', { seq: popSeq.join(' ') }),
      focus: cornerFocus
    };
  }

  return { moves, segments, relationSummary: '', focus: null };
}

// ==========================================
// 4. STAGE 3 SOLVER: MIDDLE LAYER (F2L)
// ==========================================
const U_EDGES = [
  { name: 'UF', top: 7, side: 19, sideFace: 'F' },
  { name: 'UR', top: 5, side: 10, sideFace: 'R' },
  { name: 'UB', top: 1, side: 46, sideFace: 'B' },
  { name: 'UL', top: 3, side: 37, sideFace: 'L' }
];

const RIGHT_INSERT = {
  F: ["U", "R", "U'", "R'", "U'", "F'", "U", "F"],
  R: ["U", "B", "U'", "B'", "U'", "R'", "U", "R"],
  B: ["U", "L", "U'", "L'", "U'", "B'", "U", "B"],
  L: ["U", "F", "U'", "F'", "U'", "L'", "U", "L"]
};

const LEFT_INSERT = {
  F: ["U'", "L'", "U", "L", "U", "F", "U'", "F'"],
  R: ["U'", "F'", "U", "F", "U", "R", "U'", "R'"],
  B: ["U'", "R'", "U", "R", "U", "B", "U'", "B'"],
  L: ["U'", "B'", "U", "B", "U", "L", "U'", "L'"]
};

const NEXT_RIGHT = { F: 'R', R: 'B', B: 'L', L: 'F' };
const NEXT_LEFT = { F: 'L', L: 'B', B: 'R', R: 'F' };

function countLayer2Edges(s) {
  let count = 0;
  if (s[23] === 'F' && s[12] === 'R') count++;
  if (s[21] === 'F' && s[41] === 'L') count++;
  if (s[48] === 'B' && s[14] === 'R') count++;
  if (s[50] === 'B' && s[39] === 'L') count++;
  return count;
}

function solveStage3OneEdge(cube) {
  const moves = [];
  const segments = [];
  const s = cube.asString();
  function pushSeg(kind, label, seq, reason = '') {
    segments.push({ kind, label, title: seq.join(' '), moves: [...seq], reason });
    moves.push(...seq);
  }

  const U_TO_FACE = {
    UF: { F: '', R: "U'", B: 'U2', L: 'U' },
    UR: { F: 'U', R: '', B: "U'", L: 'U2' },
    UB: { F: 'U2', R: 'U', B: '', L: "U'" },
    UL: { F: "U'", R: 'U2', B: 'U', L: '' }
  };

  let target = null;
  for (const ue of U_EDGES) {
    const topColor = s[ue.top];
    const sideColor = s[ue.side];
    if (topColor !== 'U' && sideColor !== 'U') {
      target = { slot: ue.name, topColor, sideColor };
      break;
    }
  }

  if (target) {
    const face = target.sideColor;
    const piece = `${colorName(target.sideColor)}–${colorName(target.topColor)}`;
    const turn = U_TO_FACE[target.slot][face];
    if (turn) {
      pushSeg('setup', '', [turn], i18n.t('why_s3_setup', { move: turn, piece }));
    }

    if (NEXT_RIGHT[face] === target.topColor) {
      const seq = RIGHT_INSERT[face];
      const s1 = seq.slice(0, 4);
      const s2 = seq.slice(4, 8);
      pushSeg('rev-sexy', i18n.t('seg_rev_sexy'), s1, i18n.t('why_s3_pair_right', { piece }));
      pushSeg('insert-front', i18n.t('seg_insert'), s2, i18n.t('why_s3_insert', { piece }));
      const relationSummary = face === 'F'
        ? i18n.t('rel_f2l_right', { s1: s1.join(' '), s2: s2.join(' ') })
        : i18n.t('rel_f2l_right_face', { face, s1: s1.join(' '), s2: s2.join(' ') });
      const targetSlotMap = { F: 'FR', R: 'BR', B: 'BL', L: 'FL' };
      const focus = {
        pieces: [[target.sideColor, target.topColor]],
        targetSlot: targetSlotMap[face] || null,
        targetSlots: targetSlotMap[face] ? [targetSlotMap[face]] : [],
        swatchColors: [target.sideColor, target.topColor]
      };
      return { moves, segments, relationSummary, formulaId: 'f2l-right', focus };
    }

    const seq = LEFT_INSERT[face];
    const s1 = seq.slice(0, 4);
    const s2 = seq.slice(4, 8);
    pushSeg('left-rev-sexy', i18n.t('seg_left_rev_sexy'), s1, i18n.t('why_s3_pair_left', { piece }));
    pushSeg('insert-front', i18n.t('seg_insert'), s2, i18n.t('why_s3_insert', { piece }));
    const relationSummary = face === 'F'
      ? i18n.t('rel_f2l_left', { s1: s1.join(' '), s2: s2.join(' ') })
      : i18n.t('rel_f2l_left_face', { face, s1: s1.join(' '), s2: s2.join(' ') });
    const targetSlotMap = { F: 'FL', R: 'FR', B: 'BR', L: 'BL' };
    const focus = {
      pieces: [[target.sideColor, target.topColor]],
      targetSlot: targetSlotMap[face] || null,
      targetSlots: targetSlotMap[face] ? [targetSlotMap[face]] : [],
      swatchColors: [target.sideColor, target.topColor]
    };
    return { moves, segments, relationSummary, formulaId: 'f2l-left', focus };
  }

  let seq = null;
  let isLeft = false;
  let stuckStickers = null;
  if (!(s[23] === 'F' && s[12] === 'R')) { seq = RIGHT_INSERT['F']; isLeft = false; stuckStickers = [s[23], s[12]]; }
  else if (!(s[21] === 'F' && s[41] === 'L')) { seq = LEFT_INSERT['F']; isLeft = true; stuckStickers = [s[21], s[41]]; }
  else if (!(s[48] === 'B' && s[14] === 'R')) { seq = LEFT_INSERT['B']; isLeft = true; stuckStickers = [s[48], s[14]]; }
  else if (!(s[50] === 'B' && s[39] === 'L')) { seq = RIGHT_INSERT['B']; isLeft = false; stuckStickers = [s[50], s[39]]; }

  if (!seq) return { moves, segments, relationSummary: '', formulaId: 'f2l-right', focus: null };

  const s1 = seq.slice(0, 4);
  const s2 = seq.slice(4, 8);
  pushSeg(isLeft ? 'left-rev-sexy' : 'rev-sexy', i18n.t(isLeft ? 'seg_left_rev_sexy' : 'seg_rev_sexy'), s1, i18n.t('why_s3_pop_1'));
  pushSeg('insert-front', i18n.t('seg_insert'), s2, i18n.t('why_s3_pop_2'));
  const focus = stuckStickers ? { pieces: [stuckStickers], targetSlot: null, swatchColors: stuckStickers } : null;
  return {
    moves,
    segments,
    relationSummary: i18n.t('rel_f2l_pop', { s1: s1.join(' '), s2: s2.join(' ') }),
    formulaId: isLeft ? 'f2l-left' : 'f2l-right',
    focus
  };
}

// ==========================================
// 5. STAGE 4 SOLVER: YELLOW CROSS
// ==========================================
function solveStage4OneStep(cube) {
  const moves = [];
  const segments = [];
  function pushSeg(kind, label, seq, reason = '') {
    segments.push({ kind, label, title: seq.join(' '), moves: [...seq], reason });
    moves.push(...seq);
  }

  const s = cube.asString();
  const edges = [s[1] === 'U', s[3] === 'U', s[5] === 'U', s[7] === 'U']; // UB, UL, UR, UF
  const yellowCount = edges.filter(Boolean).length;
  if (yellowCount === 4) return { moves, segments, relationSummary: '' };

  if (yellowCount === 0 || (edges[1] && edges[2]) || (edges[0] && edges[3])) {
    if (yellowCount > 0 && edges[0] && edges[3]) {
      pushSeg('setup', '', ['U'], i18n.t('why_s4_setup', { move: 'U' }));
    }
    pushSeg('wrap', '', ['F'], i18n.t('why_s4_open'));
    pushSeg('sexy', i18n.t('seg_sexy'), ["R", "U", "R'", "U'"], i18n.t('why_s4_sexy'));
    pushSeg('wrap', '', ["F'"], i18n.t('why_s4_close'));
    return { moves, segments, relationSummary: i18n.t('rel_oll_sexy') };
  }

  let setup = '';
  if (edges[0] && edges[1]) setup = '';
  else if (edges[0] && edges[2]) setup = "U'";
  else if (edges[3] && edges[2]) setup = 'U2';
  else if (edges[3] && edges[1]) setup = 'U';

  if (setup) pushSeg('setup', '', [setup], i18n.t('why_s4_setup', { move: setup }));
  pushSeg('wrap', '', ['F'], i18n.t('why_s4_open'));
  pushSeg('rev-sexy', i18n.t('seg_rev_sexy'), ["U", "R", "U'", "R'"], i18n.t('why_s4_rev_sexy'));
  pushSeg('wrap', '', ["F'"], i18n.t('why_s4_close'));
  return { moves, segments, relationSummary: i18n.t('rel_oll_rev_sexy') };
}

// ==========================================
// 6. STAGE 5 SOLVER: YELLOW EDGES (Sune)
// ==========================================
const SUNE_FACES = {
  F: ["R", "U", "R'", "U", "R", "U2", "R'", "U"],
  R: ["B", "U", "B'", "U", "B", "U2", "B'", "U"],
  B: ["L", "U", "L'", "U", "L", "U2", "L'", "U"],
  L: ["F", "U", "F'", "U", "F", "U2", "F'", "U"]
};

function solveStage5OneStep(cube) {
  const moves = [];
  const segments = [];
  function pushSeg(kind, label, seq, reason = '') {
    segments.push({ kind, label, title: seq.join(' '), moves: [...seq], reason });
    moves.push(...seq);
  }

  function getMatches(s) {
    const m = [];
    if (s[19] === 'F') m.push('F');
    if (s[10] === 'R') m.push('R');
    if (s[46] === 'B') m.push('B');
    if (s[37] === 'L') m.push('L');
    return m;
  }

  for (const u of ['', 'U', 'U2', "U'"]) {
    const testC = cube.clone();
    if (u) testC.move(u);
    if (getMatches(testC.asString()).length === 4) {
      if (u) pushSeg('setup', '', [u], i18n.t('why_s5_align', { move: u }));
      return {
        moves,
        segments,
        relationSummary: u ? i18n.t('rel_sune_align', { seq: u }) : ''
      };
    }
  }

  let bestU = '';
  let bestMatches = [];
  for (const u of ['', 'U', 'U2', "U'"]) {
    const testC = cube.clone();
    if (u) testC.move(u);
    const matches = getMatches(testC.asString());
    if (matches.length === 2) {
      bestU = u;
      bestMatches = matches;
      break;
    }
  }

  if (bestU) pushSeg('setup', '', [bestU], i18n.t('why_s5_setup', { move: bestU }));

  let seq = SUNE_FACES['F'];
  if ((bestMatches.includes('F') && bestMatches.includes('B')) ||
      (bestMatches.includes('R') && bestMatches.includes('L'))) {
    seq = SUNE_FACES['F'];
  } else if (bestMatches.includes('B') && bestMatches.includes('R')) {
    seq = SUNE_FACES['F'];
  } else if (bestMatches.includes('B') && bestMatches.includes('L')) {
    seq = SUNE_FACES['R'];
  } else if (bestMatches.includes('F') && bestMatches.includes('L')) {
    seq = SUNE_FACES['B'];
  } else if (bestMatches.includes('F') && bestMatches.includes('R')) {
    seq = SUNE_FACES['L'];
  }

  pushSeg('sune', i18n.t('seg_sune'), seq, i18n.t('why_s5_sune'));
  return {
    moves,
    segments,
    relationSummary: i18n.t('rel_sune', { seq: seq.join(' ') })
  };
}

// ==========================================
// 7. STAGE 6 SOLVER: YELLOW CORNERS (Niklas)
// ==========================================
function solveStage6OneStep(cube) {
  const moves = [];
  const segments = [];
  function pushSeg(kind, label, seq, reason = '') {
    segments.push({ kind, label, title: seq.join(' '), moves: [...seq], reason });
    moves.push(...seq);
  }

  const NIKLAS = ["U", "R", "U'", "L'", "U", "R'", "U'", "L"];

  function countCorrect(s) {
    const correct = [];
    if (hasColors([s[8], s[20], s[9]], 'U', 'F', 'R')) correct.push('UFR');
    if (hasColors([s[6], s[18], s[38]], 'U', 'F', 'L')) correct.push('UFL');
    if (hasColors([s[0], s[47], s[36]], 'U', 'B', 'L')) correct.push('UBL');
    if (hasColors([s[2], s[45], s[11]], 'U', 'B', 'R')) correct.push('UBR');
    return correct;
  }

  const correct = countCorrect(cube.asString());
  if (correct.length === 4) {
    return { moves, segments, relationSummary: '' };
  }

  if (correct.length === 0 || correct.includes('UFR')) {
    pushSeg('niklas', i18n.t('seg_niklas'), NIKLAS, i18n.t('why_s6_niklas'));
  } else if (correct.includes('UBR')) {
    pushSeg('setup', '', ["U'"], i18n.t('why_s6_setup', { move: "U'" }));
    pushSeg('niklas', i18n.t('seg_niklas'), NIKLAS, i18n.t('why_s6_niklas'));
    pushSeg('setup', '', ['U'], i18n.t('why_s6_restore', { move: 'U' }));
  } else if (correct.includes('UBL')) {
    pushSeg('setup', '', ['U2'], i18n.t('why_s6_setup', { move: 'U2' }));
    pushSeg('niklas', i18n.t('seg_niklas'), NIKLAS, i18n.t('why_s6_niklas'));
    pushSeg('setup', '', ['U2'], i18n.t('why_s6_restore', { move: 'U2' }));
  } else if (correct.includes('UFL')) {
    pushSeg('setup', '', ['U'], i18n.t('why_s6_setup', { move: 'U' }));
    pushSeg('niklas', i18n.t('seg_niklas'), NIKLAS, i18n.t('why_s6_niklas'));
    pushSeg('setup', '', ["U'"], i18n.t('why_s6_restore', { move: "U'" }));
  }

  return { moves, segments, relationSummary: i18n.t('rel_niklas') };
}

// ==========================================
// 8. STAGE 7 SOLVER: ORIENT CORNERS (R' D' R D)
// ==========================================
function solveStage7OrientSegments(cube) {
  const moves = [];
  const segments = [];
  const c = cube.clone();
  function pushSeg(kind, label, seq, reason = '') {
    segments.push({ kind, label, title: seq.join(' '), moves: [...seq], reason });
    for (const m of seq) {
      moves.push(m);
      c.move(m);
    }
  }

  const RD = ["R'", "D'", "R", "D"];

  for (let i = 0; i < 4; i++) {
    let guard = 0;
    while (c.asString()[8] !== 'U' && guard++ < 6) {
      pushSeg('rd-sexy', i18n.t('seg_rd_sexy'), RD, i18n.t('why_s7_rd'));
    }
    pushSeg('setup', '', ['U'], i18n.t('why_s7_next'));
  }

  for (const u of ['', 'U', 'U2', "U'"]) {
    const testC = c.clone();
    if (u) testC.move(u);
    if (isFullySolved(testC.asString())) {
      if (u) pushSeg('setup', '', [u], i18n.t('why_s7_final', { move: u }));
      break;
    }
  }

  return { moves, segments, relationSummary: i18n.t('rel_rd_sexy') };
}

// ==========================================
// COACH ENGINE CLASS
// ==========================================
export class CoachEngine {
  constructor() {
    this.stageNames = {
      1: 'Dấu Cộng Trắng Đáy',
      2: '4 Góc Trắng Tầng 1',
      3: '4 Cạnh Tầng Giữa',
      4: 'Dấu Cộng Vàng Đỉnh',
      5: 'Khớp Màu Cạnh Vàng',
      6: 'Định Vị 4 Góc Đỉnh',
      7: 'Lật Góc Vàng Về Đích',
      8: '🎉 HOÀN THÀNH 6 MẶT!'
    };
    initCrossTable();
  }

  // Phân tích trạng thái 54 ô màu và sinh nước đi đúng chuẩn từng bước LBL
  analyze(state) {
    const s = state.cube.asString();

    // Kiểm tra hoàn thành 6 mặt
    if (state.isSolved() || isFullySolved(s)) {
      return {
        stage: 8,
        remainingCount: 0,
        badgeText: `🎉 ${i18n.t('coach_completed')}`,
        formulaTag: i18n.t('coach_solved_pill'),
        caseName: i18n.t('coach_solved_banner'),
        formula: i18n.t('coach_solved_formula'),
        hint: i18n.t('coach_solved_hint'),
        moves: [],
        segments: [],
        relationSummary: '',
        focus: null,
        isSolved: true,
        color: '#10b981'
      };
    }

    // 1. Bước 1: Dấu cộng trắng đáy (White Cross on D)
    if (!isWhiteCross(s)) {
      let correctEdges = 0;
      const unsolvedCrossPieces = [];
      const unsolvedCrossSlots = [];
      if (s[28] === 'D' && s[25] === 'F') correctEdges++; else { unsolvedCrossPieces.push(['D', 'F']); unsolvedCrossSlots.push('DF'); }
      if (s[32] === 'D' && s[16] === 'R') correctEdges++; else { unsolvedCrossPieces.push(['D', 'R']); unsolvedCrossSlots.push('DR'); }
      if (s[34] === 'D' && s[52] === 'B') correctEdges++; else { unsolvedCrossPieces.push(['D', 'B']); unsolvedCrossSlots.push('DB'); }
      if (s[30] === 'D' && s[43] === 'L') correctEdges++; else { unsolvedCrossPieces.push(['D', 'L']); unsolvedCrossSlots.push('DL'); }

      const stageMoves = solveStage1Cross(state.cube);

      return {
        stage: 1,
        remainingCount: stageMoves.length,
        badgeText: `🏁 ${i18n.t('coach_stage_prefix')}1${i18n.t('coach_step_of')}`,
        formulaTag: i18n.t('stage1_tag'),
        formulaId: null,
        caseName: i18n.t('stage1_name', { count: correctEdges }),
        formula: i18n.t('stage1_formula'),
        hint: i18n.t('stage1_hint'),
        moves: stageMoves,
        segments: stageMoves.length > 0
          ? [{ kind: 'setup', label: '', title: '', moves: [...stageMoves], reason: i18n.t('why_cross', { count: Math.max(1, 4 - correctEdges) }) }]
          : [],
        relationSummary: i18n.t('rel_cross'),
        focus: { pieces: unsolvedCrossPieces, targetSlot: null, targetSlots: unsolvedCrossSlots, swatchColors: [] },
        isSolved: false,
        color: '#38bdf8'
      };
    }

    // 2. Bước 2: 4 góc trắng tầng 1 (White Corners — 1 góc/cụm)
    if (!isLayer1(s)) {
      const res = solveStage2OneCorner(state.cube);
      const solvedCorners = countLayer1Corners(s);

      return {
        stage: 2,
        remainingCount: res.moves.length,
        badgeText: `🏁 ${i18n.t('coach_stage_prefix')}2${i18n.t('coach_step_of')}`,
        formulaTag: i18n.t('stage2_tag'),
        formulaId: 'sexy-move',
        caseName: i18n.t('stage2_name_progress', { count: solvedCorners }),
        formula: i18n.t('stage2_formula'),
        hint: i18n.t('stage2_hint'),
        moves: res.moves,
        segments: res.segments,
        relationSummary: res.relationSummary,
        focus: res.focus || null,
        isSolved: false,
        color: '#38bdf8'
      };
    }

    // 3. Bước 3: 4 cạnh tầng giữa (Tầng 2 - F2L cơ bản — 1 cạnh/cụm)
    if (!isLayer2(s)) {
      const res = solveStage3OneEdge(state.cube);
      const solvedEdges = countLayer2Edges(s);

      return {
        stage: 3,
        remainingCount: res.moves.length,
        badgeText: `🏁 ${i18n.t('coach_stage_prefix')}3${i18n.t('coach_step_of')}`,
        formulaTag: i18n.t('stage3_tag'),
        formulaId: res.formulaId,
        caseName: i18n.t('stage3_name_progress', { count: solvedEdges }),
        formula: i18n.t('stage3_formula'),
        hint: i18n.t('stage3_hint'),
        moves: res.moves,
        segments: res.segments,
        relationSummary: res.relationSummary,
        focus: res.focus || null,
        isSolved: false,
        color: '#38bdf8'
      };
    }

    // 4. Bước 4: Dấu cộng vàng đỉnh (Yellow Cross on U — 1 cụm F...F')
    if (!isYellowCross(s)) {
      const yellowCount = [s[1], s[3], s[5], s[7]].filter(c => c === 'U').length;
      let caseDesc = i18n.t('case_dot');
      if (yellowCount === 2) {
        if ((s[1] === 'U' && s[7] === 'U') || (s[3] === 'U' && s[5] === 'U')) {
          caseDesc = i18n.t('case_line');
        } else {
          caseDesc = i18n.t('case_hook');
        }
      }

      const flipPieces = [];
      for (const [uIdx, sideIdx] of [[1, 46], [5, 10], [7, 19], [3, 37]]) {
        if (s[uIdx] !== 'U') flipPieces.push([s[uIdx], s[sideIdx]]);
      }

      const res = solveStage4OneStep(state.cube);

      return {
        stage: 4,
        remainingCount: res.moves.length,
        badgeText: `🏁 ${i18n.t('coach_stage_prefix')}4${i18n.t('coach_step_of')}`,
        formulaTag: i18n.t('stage4_tag'),
        formulaId: 'yellow-cross',
        caseName: i18n.t('stage4_name', { caseDesc }),
        formula: i18n.t('stage4_formula'),
        hint: i18n.t('stage4_hint'),
        moves: res.moves,
        segments: res.segments,
        relationSummary: res.relationSummary,
        focus: { pieces: flipPieces, targetSlot: null, swatchColors: [] },
        isSolved: false,
        color: '#38bdf8'
      };
    }

    // 5. Bước 5: Khớp màu 4 cạnh đỉnh với tâm mặt bên (Sune — 1 lượt)
    if (!isYellowEdges(s)) {
      const res = solveStage5OneStep(state.cube);
      const misEdges = [];
      if (s[19] !== 'F') misEdges.push([s[7], s[19]]);
      if (s[10] !== 'R') misEdges.push([s[5], s[10]]);
      if (s[46] !== 'B') misEdges.push([s[1], s[46]]);
      if (s[37] !== 'L') misEdges.push([s[3], s[37]]);

      return {
        stage: 5,
        remainingCount: res.moves.length,
        badgeText: `🏁 ${i18n.t('coach_stage_prefix')}5${i18n.t('coach_step_of')}`,
        formulaTag: i18n.t('stage5_tag'),
        formulaId: 'sune',
        caseName: i18n.t('stage5_name'),
        formula: i18n.t('stage5_formula'),
        hint: i18n.t('stage5_hint'),
        moves: res.moves,
        segments: res.segments,
        relationSummary: res.relationSummary,
        focus: { pieces: misEdges, targetSlot: null, swatchColors: [] },
        isSolved: false,
        color: '#38bdf8'
      };
    }

    // 6. Bước 6: Định vị 4 góc đỉnh (Niklas — 1 lượt)
    if (!isCornersPositioned(s)) {
      const res = solveStage6OneStep(state.cube);
      const misCorners = [];
      if (!hasColors([s[8], s[20], s[9]], 'U', 'F', 'R')) misCorners.push([s[8], s[20], s[9]]);
      if (!hasColors([s[6], s[18], s[38]], 'U', 'F', 'L')) misCorners.push([s[6], s[18], s[38]]);
      if (!hasColors([s[0], s[47], s[36]], 'U', 'B', 'L')) misCorners.push([s[0], s[47], s[36]]);
      if (!hasColors([s[2], s[45], s[11]], 'U', 'B', 'R')) misCorners.push([s[2], s[45], s[11]]);

      return {
        stage: 6,
        remainingCount: res.moves.length,
        badgeText: `🏁 ${i18n.t('coach_stage_prefix')}6${i18n.t('coach_step_of')}`,
        formulaTag: i18n.t('stage6_tag'),
        formulaId: 'niklas',
        caseName: i18n.t('stage6_name'),
        formula: i18n.t('stage6_formula'),
        hint: i18n.t('stage6_hint'),
        moves: res.moves,
        segments: res.segments,
        relationSummary: res.relationSummary,
        focus: { pieces: misCorners, targetSlot: null, swatchColors: [] },
        isSolved: false,
        color: '#38bdf8'
      };
    }

    // 7. Bước 7: Lật góc vàng về đích (R' D' R D — giữ trọn mạch để bảo toàn đáy)
    const res = solveStage7OrientSegments(state.cube);
    const twistCorners = [];
    if (s[8] !== 'U') {
      twistCorners.push([s[8], s[20], s[9]]);
    } else {
      if (s[6] !== 'U') twistCorners.push([s[6], s[18], s[38]]);
      if (s[0] !== 'U') twistCorners.push([s[0], s[47], s[36]]);
      if (s[2] !== 'U') twistCorners.push([s[2], s[45], s[11]]);
    }

    return {
      stage: 7,
      remainingCount: res.moves.length,
      badgeText: `🏁 ${i18n.t('coach_stage_prefix')}7${i18n.t('coach_step_of')}`,
      formulaTag: i18n.t('stage7_tag'),
      formulaId: 'orient-corner',
      caseName: i18n.t('stage7_name'),
      formula: i18n.t('stage7_formula'),
      hint: i18n.t('stage7_hint'),
      moves: res.moves,
      segments: res.segments,
      relationSummary: res.relationSummary,
      focus: { pieces: twistCorners, targetSlot: null, swatchColors: [] },
      isSolved: false,
      color: '#38bdf8'
    };
  }

  // Đảo ngược chuỗi nước đi phục vụ tính năng Hoàn Tác (Undo)
  invertMoves(moves) {
    if (!moves || moves.length === 0) return [];
    const inv = [];
    for (let i = moves.length - 1; i >= 0; i--) {
      inv.push(invMove(moves[i]));
    }
    return inv;
  }
}
