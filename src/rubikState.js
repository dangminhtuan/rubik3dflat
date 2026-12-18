// Hệ thống quản lý trạng thái Rubik 3x3 chuẩn WCA
// 6 mặt: U (Vàng), D (Trắng), F (Cyan / Xanh Lá), B (Xanh Lá / Xanh Dương), L (Magenta / Đỏ), R (Xanh Dương / Cam)
import Cube from 'cubejs';

export const COLOR_PALETTES = {
  cyber: {
    U: '#FACC15', // Vàng (Top)
    D: '#FFFFFF', // Trắng (Bottom)
    F: '#06B6D4', // Cyan (Front)
    B: '#22C55E', // Xanh Lá (Back)
    L: '#E11D48', // Magenta (Left)
    R: '#2563EB', // Xanh Dương (Right)
  },
  real: {
    U: '#FDE047', // Vàng chanh sáng (Top)
    D: '#FFFFFF', // Trắng (Bottom)
    F: '#22C55E', // Xanh Lá (Front)
    B: '#2563EB', // Xanh Dương (Back)
    L: '#C8102E', // Đỏ thẫm chuẩn (Left)
    R: '#FF8C00', // Cam tươi sáng (Right)
  },
};

let currentPaletteMode = 'cyber';

export const FACE_COLORS = { ...COLOR_PALETTES.cyber };

export function setColorPalette(mode) {
  const nextMode = mode === 'real' ? 'real' : 'cyber';
  currentPaletteMode = nextMode;
  Object.assign(FACE_COLORS, COLOR_PALETTES[nextMode]);
  return nextMode;
}

export function getColorPalette() {
  return currentPaletteMode;
}

const CORNER_SLOTS = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const VALID_CORNERS = new Set(['FRU', 'FLU', 'BLU', 'BRU', 'DFR', 'DFL', 'BDL', 'BDR']);

const EDGE_SLOTS = [
  [5, 10], [7, 19], [3, 37], [1, 46],
  [32, 16], [28, 25], [30, 43], [34, 52],
  [23, 12], [21, 41], [50, 39], [48, 14],
];
const VALID_EDGES = new Set(['RU', 'FU', 'LU', 'BU', 'DR', 'DF', 'DL', 'BD', 'FR', 'FL', 'BL', 'BR']);

// Tọa độ 3D & 2/3 sticker mặt của đủ 8 viên góc + 12 viên cạnh (khớp 1-1 createCube)
export const PIECE_SLOTS = {
  // 8 corners
  URF: { coord: { x: 1, y: 1, z: 1 }, stickers: [['U', 8], ['R', 0], ['F', 2]] },
  UFL: { coord: { x: -1, y: 1, z: 1 }, stickers: [['U', 6], ['F', 0], ['L', 2]] },
  ULB: { coord: { x: -1, y: 1, z: -1 }, stickers: [['U', 0], ['L', 0], ['B', 2]] },
  UBR: { coord: { x: 1, y: 1, z: -1 }, stickers: [['U', 2], ['B', 0], ['R', 2]] },
  DFR: { coord: { x: 1, y: -1, z: 1 }, stickers: [['D', 2], ['F', 8], ['R', 6]] },
  DLF: { coord: { x: -1, y: -1, z: 1 }, stickers: [['D', 0], ['L', 8], ['F', 6]] },
  DBL: { coord: { x: -1, y: -1, z: -1 }, stickers: [['D', 6], ['B', 8], ['L', 6]] },
  DRB: { coord: { x: 1, y: -1, z: -1 }, stickers: [['D', 8], ['R', 8], ['B', 6]] },
  // 12 edges
  UF: { coord: { x: 0, y: 1, z: 1 }, stickers: [['U', 7], ['F', 1]] },
  UR: { coord: { x: 1, y: 1, z: 0 }, stickers: [['U', 5], ['R', 1]] },
  UB: { coord: { x: 0, y: 1, z: -1 }, stickers: [['U', 1], ['B', 1]] },
  UL: { coord: { x: -1, y: 1, z: 0 }, stickers: [['U', 3], ['L', 1]] },
  DF: { coord: { x: 0, y: -1, z: 1 }, stickers: [['D', 1], ['F', 7]] },
  DR: { coord: { x: 1, y: -1, z: 0 }, stickers: [['D', 5], ['R', 7]] },
  DB: { coord: { x: 0, y: -1, z: -1 }, stickers: [['D', 7], ['B', 7]] },
  DL: { coord: { x: -1, y: -1, z: 0 }, stickers: [['D', 3], ['L', 7]] },
  FR: { coord: { x: 1, y: 0, z: 1 }, stickers: [['F', 5], ['R', 3]] },
  FL: { coord: { x: -1, y: 0, z: 1 }, stickers: [['F', 3], ['L', 5]] },
  BL: { coord: { x: -1, y: 0, z: -1 }, stickers: [['B', 5], ['L', 3]] },
  BR: { coord: { x: 1, y: 0, z: -1 }, stickers: [['B', 3], ['R', 5]] },
};

export const DEFAULT_SOURCE_COLOR = '#fef08a';
export const DEFAULT_TARGET_COLOR = '#34d399';
export const MULTI_FOCUS_COLORS = ['#fef08a', '#22d3ee', '#f472b6', '#c084fc'];
export const PIECE_IDENTITY_COLOR = {
  DF: '#fef08a', DR: '#22d3ee', BD: '#f472b6', DL: '#c084fc',
  FU: '#fef08a', RU: '#22d3ee', BU: '#f472b6', LU: '#c084fc',
  FR: '#fef08a', FL: '#22d3ee', BR: '#f472b6', BL: '#c084fc',
  FRU: '#fef08a', FLU: '#22d3ee', BRU: '#f472b6', BLU: '#c084fc',
  DFR: '#fef08a', DFL: '#22d3ee', BDR: '#f472b6', BDL: '#c084fc',
};

/**
 * Resolve current 3D cubie coords, 2D/mirror stickers, and destination slot coordinate for a Coach focus spec.
 */
export function resolveFocusVisuals(rubikState, focusSpec) {
  if (!rubikState || !rubikState.faces || !focusSpec || !Array.isArray(focusSpec.pieces) || focusSpec.pieces.length === 0) {
    return { coords: [], stickers: [], targetSlotCoord: null, targetSlotCoords: [], targetSlotStickers: [] };
  }

  const slotEntries = Object.values(PIECE_SLOTS);
  const coordMap = new Map();
  const stickerMap = new Map();
  const isMulti = focusSpec.pieces.length > 1;
  let pieceIdx = 0;

  for (const pieceColors of focusSpec.pieces) {
    if (!Array.isArray(pieceColors) || pieceColors.length < 2) continue;
    const targetKey = [...pieceColors].sort().join('');
    const pieceColor = isMulti
      ? (PIECE_IDENTITY_COLOR[targetKey] || MULTI_FOCUS_COLORS[pieceIdx % MULTI_FOCUS_COLORS.length])
      : DEFAULT_SOURCE_COLOR;
    const phase = isMulti
      ? (Math.max(0, MULTI_FOCUS_COLORS.indexOf(pieceColor)) * 1.4)
      : 0;
    pieceIdx++;

    for (const slot of slotEntries) {
      if (slot.stickers.length !== pieceColors.length) continue;
      const curKey = slot.stickers
        .map(([f, idx]) => rubikState.faces[f]?.[idx] || '')
        .sort()
        .join('');
      if (curKey === targetKey) {
        const ck = `${slot.coord.x},${slot.coord.y},${slot.coord.z}`;
        if (!coordMap.has(ck)) coordMap.set(ck, { ...slot.coord, color: pieceColor, phase });
        for (const [f, idx] of slot.stickers) {
          stickerMap.set(`${f}${idx}`, { face: f, idx, color: pieceColor, phase });
        }
        break;
      }
    }
  }

  const requestedSlots = [];
  if (Array.isArray(focusSpec.targetSlots)) {
    for (const s of focusSpec.targetSlots) {
      if (s && !requestedSlots.includes(s)) requestedSlots.push(s);
    }
  }
  if (focusSpec.targetSlot && !requestedSlots.includes(focusSpec.targetSlot)) {
    requestedSlots.push(focusSpec.targetSlot);
  }

  const targetSlotCoordMap = new Map();
  const targetSlotStickerMap = new Map();
  const omitIfAlreadyAtTarget = requestedSlots.length === 1;

  for (const slotName of requestedSlots) {
    const slot = PIECE_SLOTS[slotName];
    if (!slot) continue;
    const tc = slot.coord;
    const tk = `${tc.x},${tc.y},${tc.z}`;
    if (omitIfAlreadyAtTarget && coordMap.has(tk)) continue;

    const slotHomeKey = slot.stickers.map(([f]) => f).sort().join('');
    const slotColor = isMulti
      ? (PIECE_IDENTITY_COLOR[slotHomeKey] || DEFAULT_TARGET_COLOR)
      : DEFAULT_TARGET_COLOR;
    const slotPhase = isMulti
      ? (Math.max(0, MULTI_FOCUS_COLORS.indexOf(slotColor)) * 1.4)
      : 0;

    if (!targetSlotCoordMap.has(tk)) targetSlotCoordMap.set(tk, { ...tc, color: slotColor, phase: slotPhase });
    for (const [f, idx] of slot.stickers) {
      targetSlotStickerMap.set(`${f}${idx}`, { face: f, idx, color: slotColor, phase: slotPhase });
    }
  }

  const targetSlotCoords = Array.from(targetSlotCoordMap.values());

  return {
    coords: Array.from(coordMap.values()),
    stickers: Array.from(stickerMap.values()),
    targetSlotCoord: targetSlotCoords[0] || null,
    targetSlotCoords,
    targetSlotStickers: Array.from(targetSlotStickerMap.values()),
  };
}

function permParity(arr) {
  let inv = 0;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] > arr[j]) inv++;
    }
  }
  return inv % 2;
}

/**
 * Validate a 54-sticker Kociemba facelet string (U, R, F, D, L, B order) for physical Rubik's Cube solvability.
 */
export function validateFacelets(faceletStr) {
  const s = (faceletStr || '').toUpperCase();
  const validKeys = new Set(['U', 'R', 'F', 'D', 'L', 'B']);
  const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };

  let missingCount = 0;
  for (let i = 0; i < 54; i++) {
    const ch = s[i];
    if (!ch || !validKeys.has(ch)) {
      missingCount++;
    } else {
      counts[ch]++;
    }
  }

  if (missingCount > 0 || s.length !== 54) {
    return { valid: false, code: 'incomplete', missingCount: Math.max(missingCount, 54 - s.length), counts, badCells: [] };
  }

  // Verify fixed centers
  const centerExpect = [
    [4, 'U'], [13, 'R'], [22, 'F'], [31, 'D'], [40, 'L'], [49, 'B'],
  ];
  for (const [idx, expected] of centerExpect) {
    if (s[idx] !== expected) {
      return { valid: false, code: 'invalid_centers', counts, badCells: [idx] };
    }
  }

  // Verify 9 stickers per color
  for (const key of ['U', 'R', 'F', 'D', 'L', 'B']) {
    if (counts[key] !== 9) {
      return { valid: false, code: 'count_mismatch', counts, badCells: [] };
    }
  }

  // Verify all 8 corners and 12 edges exist and are unique
  const badSet = new Set();
  const seenCorners = new Map();
  for (const slot of CORNER_SLOTS) {
    const key = [s[slot[0]], s[slot[1]], s[slot[2]]].sort().join('');
    if (!VALID_CORNERS.has(key)) {
      slot.forEach(idx => badSet.add(idx));
    } else if (seenCorners.has(key)) {
      seenCorners.get(key).forEach(idx => badSet.add(idx));
      slot.forEach(idx => badSet.add(idx));
    } else {
      seenCorners.set(key, slot);
    }
  }

  const seenEdges = new Map();
  for (const slot of EDGE_SLOTS) {
    const key = [s[slot[0]], s[slot[1]]].sort().join('');
    if (!VALID_EDGES.has(key)) {
      slot.forEach(idx => badSet.add(idx));
    } else if (seenEdges.has(key)) {
      seenEdges.get(key).forEach(idx => badSet.add(idx));
      slot.forEach(idx => badSet.add(idx));
    } else {
      seenEdges.set(key, slot);
    }
  }

  if (badSet.size > 0) {
    return { valid: false, code: 'invalid_pieces', counts, badCells: Array.from(badSet) };
  }

  // Verify cubie orientation & permutation parity using cubejs
  let cube;
  try {
    cube = Cube.fromString(s);
  } catch (e) {
    return { valid: false, code: 'invalid_pieces', counts, badCells: [] };
  }

  if (cube.asString() !== s) {
    return { valid: false, code: 'invalid_pieces', counts, badCells: [] };
  }

  const cornerTwist = cube.co.reduce((a, b) => a + b, 0) % 3;
  if (cornerTwist !== 0) {
    return { valid: false, code: 'corner_twist', counts, badCells: [] };
  }

  const edgeFlip = cube.eo.reduce((a, b) => a + b, 0) % 2;
  if (edgeFlip !== 0) {
    return { valid: false, code: 'edge_flip', counts, badCells: [] };
  }

  if (permParity(cube.cp) !== permParity(cube.ep)) {
    return { valid: false, code: 'parity', counts, badCells: [] };
  }

  return { valid: true, cube, code: 'ok', counts, badCells: [] };
}

/**
 * Parse and validate a WCA move sequence string (e.g. "R U R' U2 F'").
 */
export function parseMoveNotation(text) {
  const normalized = (text || '')
    .replace(/[’‘`]/g, "'")
    .replace(/[,;\n\r\t]+/g, ' ')
    .trim();
  if (!normalized) {
    return { valid: false, invalidTokens: [], moves: [] };
  }
  const rawTokens = normalized.split(/\s+/).filter(Boolean);
  const moves = [];
  const invalidTokens = [];
  for (const tok of rawTokens) {
    const clean = tok[0].toUpperCase() + tok.slice(1);
    if (/^[UDLRFB](?:2|')?$/.test(clean)) {
      moves.push(clean);
    } else {
      invalidTokens.push(tok);
    }
  }
  return {
    valid: invalidTokens.length === 0 && moves.length > 0,
    invalidTokens,
    moves,
  };
}

/**
 * Generate a clean, copy-ready prompt for Vision AI to read real Rubik photos.
 * Encourages a scratchpad 9/9 count check first, then outputs final JSON in a fenced ```json code block.
 */
export function getAiCubePrompt(lang = 'vi', mode = '6photo') {
  const is6 = mode !== '2photo';

  if (lang === 'vi') {
    const commonRules = [
      'QUY ƯỚC MÃ MÀU (CHỈ DÙNG ĐÚNG 6 CHỮ CÁI):',
      '- Y = Vàng (Yellow)',
      '- W = Trắng (White)',
      '- G = Xanh Lá (Green)',
      '- B = Xanh Dương (Blue)',
      '- R = Đỏ (Red)',
      '- O = Cam (Orange)',
      '',
      'QUY TRÌNH BẮT BUỘC:',
      '1. Đọc kỹ từng ô trên ảnh (soi kỹ ánh sáng/bóng đổ: Trắng trong bóng tối dễ nhầm Xanh Dương/Vàng, Đỏ dễ nhầm Cam).',
      '2. Bên ngoài thẻ code, tự viết nháp bước kiểm đếm số lần xuất hiện của từng chữ (Y=?, W=?, G=?, B=?, R=?, O=?). Nếu chữ nào chưa đúng 9, hãy nhìn lại ảnh và sửa cho đến khi CẢ 6 CHỮ ĐỀU BẰNG 9.',
      '3. Cuối câu trả lời, xuất DUY NHẤT 1 khối JSON hoàn chỉnh nằm trong thẻ code Markdown ```json ... ``` (không chèn comment hay chữ thừa vào bên trong thẻ code) để tôi bấm nút Copy 1 chạm là dán được ngay.',
    ];

    if (is6) {
      return [
        'Hãy đọc màu của tất cả 54 ô trên 6 ảnh chụp thẳng mặt khối Rubik 3x3 mà tôi gửi theo thứ tự: Ảnh 1 Trên (tâm Vàng), Ảnh 2 Trước (tâm Lá), Ảnh 3 Phải (tâm Cam), Ảnh 4 Sau (tâm Dương), Ảnh 5 Trái (tâm Đỏ), Ảnh 6 Dưới (tâm Trắng).',
        '',
        ...commonRules,
        '',
        'Đọc từng mặt từ trái sang phải, từ hàng trên xuống hàng dưới (mỗi mặt là mảng 3 chuỗi, mỗi chuỗi 3 ký tự). Xuất đúng mẫu JSON sau vào trong thẻ ```json ... ```:',
        '```json',
        '{',
        '  "top":    ["YYY", "YYY", "YYY"],',
        '  "front":  ["GGG", "GGG", "GGG"],',
        '  "right":  ["OOO", "OOO", "OOO"],',
        '  "back":   ["BBB", "BBB", "BBB"],',
        '  "left":   ["RRR", "RRR", "RRR"],',
        '  "bottom": ["WWW", "WWW", "WWW"]',
        '}',
        '```',
      ].join('\n');
    }

    return [
      'Hãy đọc màu tất cả 54 ô trên 2 ảnh chụp góc chéo khối Rubik 3x3 (Ảnh 1 thấy 3 tâm Vàng-Lá-Cam; Ảnh 2 lật ngược thấy 3 tâm Trắng-Đỏ-Dương).',
      '',
      ...commonRules,
      '- Không tự xoay mặt trong đầu: đọc đúng như nhìn thấy trên ảnh từ trái qua phải, từ trên xuống dưới.',
      '- Riêng mặt đỉnh nghiêng hình thoi (top): hàng 1 đi dọc cạnh trên-phải (từ đỉnh trên cùng sang góc phải), hàng 3 đi dọc cạnh dưới-trái (chạm mặt left).',
      '',
      'Xuất đúng mẫu JSON sau vào trong thẻ ```json ... ``` ở cuối câu trả lời:',
      '```json',
      '{',
      '  "photo1": {',
      '    "top":   ["YYY", "YYY", "YYY"],',
      '    "left":  ["GGG", "GGG", "GGG"],',
      '    "right": ["OOO", "OOO", "OOO"]',
      '  },',
      '  "photo2": {',
      '    "top":   ["WWW", "WWW", "WWW"],',
      '    "left":  ["RRR", "RRR", "RRR"],',
      '    "right": ["BBB", "BBB", "BBB"]',
      '  }',
      '}',
      '```',
    ].join('\n');
  }

  const commonRulesEn = [
    'COLOR CODES (USE ONLY THESE 6 LETTERS):',
    '- Y = Yellow, W = White, G = Green, B = Blue, R = Red, O = Orange',
    '',
    'MANDATORY STEPS:',
    '1. Read every sticker carefully (watch out for shadows/glare: White in shadow vs Blue/Yellow, Red vs Orange).',
    '2. Outside the code block, write a quick scratchpad count for all 6 letters (Y=?, W=?, G=?, B=?, R=?, O=?). If any color is not 9, re-check the photos until ALL 6 EQUAL 9.',
    '3. At the very end, output ONLY ONE clean, valid JSON inside a Markdown ```json ... ``` code block (no comments or extra prose inside the code block) so I can copy it with 1 click.',
  ];

  if (is6) {
    return [
      'Read all 54 stickers from the 6 straight-on face photos I send in order: 1. Top (Yellow center), 2. Front (Green center), 3. Right (Orange center), 4. Back (Blue center), 5. Left (Red center), 6. Bottom (White center).',
      '',
      ...commonRulesEn,
      '',
      'Read each face top-to-bottom, left-to-right (array of 3 strings, 3 letters each). Output this exact schema inside ```json ... ```:',
      '```json',
      '{',
      '  "top":    ["YYY", "YYY", "YYY"],',
      '  "front":  ["GGG", "GGG", "GGG"],',
      '  "right":  ["OOO", "OOO", "OOO"],',
      '  "back":   ["BBB", "BBB", "BBB"],',
      '  "left":   ["RRR", "RRR", "RRR"],',
      '  "bottom": ["WWW", "WWW", "WWW"]',
      '}',
      '```',
    ].join('\n');
  }

  return [
    'Read all 54 stickers from my 2 isometric Rubik\'s Cube photos (Photo 1 centers Y/G/O, Photo 2 flipped centers W/R/B).',
    '',
    ...commonRulesEn,
    '- Do NOT mentally rotate any face — read directly as seen in the photo (top-to-bottom, left-to-right).',
    '- For the tilted diamond top face: row 1 follows the top-right edge (top corner to right corner), down to row 3 along the bottom-left edge touching the left face.',
    '',
    'Output this exact schema inside ```json ... ``` at the very end:',
    '```json',
    '{',
    '  "photo1": {',
    '    "top":   ["YYY", "YYY", "YYY"],',
    '    "left":  ["GGG", "GGG", "GGG"],',
    '    "right": ["OOO", "OOO", "OOO"]',
    '  },',
    '  "photo2": {',
    '    "top":   ["WWW", "WWW", "WWW"],',
    '    "left":  ["RRR", "RRR", "RRR"],',
    '    "right": ["BBB", "BBB", "BBB"]',
    '  }',
    '}',
    '```',
  ].join('\n');
}

/**
 * Build a targeted follow-up prompt telling the AI exact math errors detected in its previous JSON.
 */
export function buildAiFixPrompt(validation, colorNameFn, lang = 'vi') {
  const counts = validation?.counts || {};
  const keys = ['U', 'F', 'R', 'B', 'L', 'D'];
  const toLetter = { U: 'Y', F: 'G', R: 'O', B: 'B', L: 'R', D: 'W' };
  const over = keys.filter(k => (counts[k] || 0) > 9).map(k => `${colorNameFn(k)} (${toLetter[k]}=${counts[k]}/9)`);
  const under = keys.filter(k => (counts[k] || 0) < 9).map(k => `${colorNameFn(k)} (${toLetter[k]}=${counts[k]}/9)`);

  if (lang === 'vi') {
    let issue;
    if (validation?.code === 'count_mismatch') {
      issue = `Số lượng ô màu đang bị sai — Dư: ${over.join(', ') || 'không'} | Thiếu: ${under.join(', ') || 'không'}.`;
    } else if (validation?.code === 'invalid_pieces') {
      issue = 'Có mảnh góc hoặc cạnh bất khả thi/trùng màu.';
    } else if (validation?.code === 'corner_twist') {
      issue = '1 viên góc đang bị đọc sai chiều 3 màu (lỗi xoay góc vật lý).';
    } else if (validation?.code === 'edge_flip') {
      issue = '1 viên cạnh bị đọc ngược 2 màu (lỗi lật cạnh).';
    } else if (validation?.code === 'parity') {
      issue = 'Có 2 viên cạnh hoặc 2 viên góc bị đọc đổi chỗ cho nhau (lỗi parity).';
    } else {
      issue = 'Thế cờ vừa rồi chưa khớp tâm hoặc chưa hợp lệ vật lý.';
    }

    return [
      `JSON bạn vừa trả bị lỗi kiểm tra toán học: ${issue}`,
      'Hãy nhìn kỹ lại ảnh (đặc biệt các ô bị bóng đổ, chói sáng giữa Trắng/Vàng/Xanh Dương và Đỏ/Cam), tự đếm lại bên ngoài đến khi mỗi mã Y, W, G, B, R, O đủ đúng 9/9, rồi trả lại DUY NHẤT JSON đã sửa trong thẻ code ```json ... ``` ở cuối.',
    ].join('\n');
  }

  let issueEn;
  if (validation?.code === 'count_mismatch') {
    issueEn = `Sticker count mismatch — Over: ${over.join(', ') || 'none'} | Under: ${under.join(', ') || 'none'}.`;
  } else if (validation?.code === 'invalid_pieces') {
    issueEn = 'Impossible or duplicate corner/edge piece colors detected.';
  } else if (validation?.code === 'corner_twist') {
    issueEn = 'Physical corner twist error (one corner\'s 3 colors are cycled incorrectly).';
  } else if (validation?.code === 'edge_flip') {
    issueEn = 'Physical edge flip error (one edge\'s 2 colors are swapped).';
  } else if (validation?.code === 'parity') {
    issueEn = 'Permutation parity error (two pieces appear swapped).';
  } else {
    issueEn = 'Center mismatch or physically unsolvable sticker layout.';
  }

  return [
    `Your previous JSON failed validation: ${issueEn}`,
    'Please inspect the photos closely (check shadows/glare between White/Yellow/Blue and Red/Orange), recount until Y, W, G, B, R, O are all 9/9, and reply with the corrected JSON inside a ```json ... ``` code block at the end.',
  ].join('\n');
}

const COLOR_WORD_TO_FACE = {
  Y: 'U', V: 'U', YELLOW: 'U', VANG: 'U',
  W: 'D', T: 'D', WHITE: 'D', TRANG: 'D',
  G: 'F', GREEN: 'F', LA: 'F', 'XANH LA': 'F',
  B: 'B', BLUE: 'B', DUONG: 'B', 'XANH DUONG': 'B',
  R: 'L', RED: 'L', DO: 'L',
  O: 'R', C: 'R', ORANGE: 'R', CAM: 'R', CYAN: 'R',
};

const KOCIEMBA_FACE_SET = new Set(['U', 'R', 'F', 'D', 'L', 'B']);
const MAP_CW90 = [6, 3, 0, 7, 4, 1, 8, 5, 2];
const MAP_180 = [8, 7, 6, 5, 4, 3, 2, 1, 0];

function rotFaceArrCW(arr, times = 1) {
  let cur = [...arr];
  const t = ((times % 4) + 4) % 4;
  for (let k = 0; k < t; k++) {
    cur = MAP_CW90.map(idx => cur[idx]);
  }
  return cur;
}

function normalizeStickerToken(tok) {
  return String(tok || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

function extractFace9(val) {
  if (!val) return null;
  if (typeof val === 'string') {
    const compact = val.replace(/[\s,|/]+/g, '');
    if (compact.length === 9) return compact.split('').map(normalizeStickerToken);
    const parts = val.trim().split(/[\s,|/]+/).filter(Boolean);
    return parts.length === 9 ? parts.map(normalizeStickerToken) : null;
  }
  if (Array.isArray(val)) {
    if (val.length === 3) {
      // 3 hàng: ["YOY", "GYG", "WYW"] hoặc [["Y","O","Y"], ...]
      const out = [];
      for (const row of val) {
        if (Array.isArray(row) && row.length === 3) {
          for (const item of row) out.push(normalizeStickerToken(item));
        } else if (typeof row === 'string') {
          const compact = row.replace(/\s+/g, '');
          if (compact.length === 3) {
            for (const ch of compact) out.push(normalizeStickerToken(ch));
          } else {
            const parts = row.trim().split(/\s+/).filter(Boolean);
            if (parts.length !== 3) return null;
            for (const p of parts) out.push(normalizeStickerToken(p));
          }
        } else {
          return null;
        }
      }
      return out.length === 9 ? out : null;
    }
    if (val.length === 9) {
      return val.map(normalizeStickerToken);
    }
  }
  return null;
}

function getPropCI(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  const entries = Object.entries(obj);
  for (const k of keys) {
    const found = entries.find(([ek]) => ek.trim().toLowerCase() === k);
    if (found !== undefined) return found[1];
  }
  return undefined;
}

/**
 * Parse AI-generated JSON (or raw 54-char string) into a validated 54-char Kociemba facelet string.
 * Supports 2-photo isometric JSON (auto-unrotating photo2) and 6-face flat JSON.
 */
export function parseCubeJson(rawText) {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { ok: false, errorType: 'empty' };
  }

  // Hỗ trợ chuỗi thô 54 ký tự (URFDLB hoặc YWGBRO)
  const rawCompact = trimmed.replace(/\s+/g, '').toUpperCase();
  if (/^[URFDLBYWGO]{54}$/.test(rawCompact)) {
    const tokens = rawCompact.split('');
    const isColorMode = tokens.some(t => !KOCIEMBA_FACE_SET.has(t));
    const mapped = isColorMode ? tokens.map(t => COLOR_WORD_TO_FACE[t] || t).join('') : rawCompact;
    const validation = validateFacelets(mapped);
    return { ok: true, faceletStr: mapped, validation, autoFixedOrientation: false, schema: 'raw54', usedRealColors: isColorMode };
  }

  // Trích xuất khối JSON từ tin nhắn có lẫn text hoặc ```json ... ``` (ưu tiên khối cuối cùng nếu AI sửa lại)
  let jsonCandidate = trimmed;
  const fenceMatches = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].filter(m => m[1] && m[1].includes('{'));
  if (fenceMatches.length > 0) {
    jsonCandidate = fenceMatches[fenceMatches.length - 1][1].trim();
  } else {
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      jsonCandidate = trimmed.slice(firstBrace, lastBrace + 1);
    }
  }

  let obj;
  try {
    obj = JSON.parse(jsonCandidate);
  } catch (e) {
    // Khử các dấu escape Markdown như \[ \] \{ \} khi copy trực tiếp từ khung chat
    try {
      const cleaned = jsonCandidate.replace(/\\([\[\]{}])/g, '$1');
      obj = JSON.parse(cleaned);
    } catch (e2) {
      return { ok: false, errorType: 'json_syntax' };
    }
  }

  if (!obj || typeof obj !== 'object') {
    return { ok: false, errorType: 'json_syntax' };
  }

  let facesRaw = null;
  let schema = null;

  const p1 = getPropCI(obj, ['photo1', 'p1', 'image1', 'img1']);
  const p2 = getPropCI(obj, ['photo2', 'p2', 'image2', 'img2']);

  if (p1 && p2) {
    const p1Top = extractFace9(getPropCI(p1, ['top', 'u', 'up']));
    const p1Left = extractFace9(getPropCI(p1, ['left', 'front', 'f']));
    const p1Right = extractFace9(getPropCI(p1, ['right', 'r']));
    const p2Top = extractFace9(getPropCI(p2, ['top', 'd', 'down', 'bottom']));
    const p2Left = extractFace9(getPropCI(p2, ['left', 'l']));
    const p2Right = extractFace9(getPropCI(p2, ['right', 'b', 'back']));

    if (!p1Top || !p1Left || !p1Right || !p2Top || !p2Left || !p2Right) {
      return { ok: false, errorType: 'missing_faces' };
    }

    // Xoay ngược chính xác ma trận Ảnh 2 (D quay 90° CW, L và B quay 180°)
    facesRaw = {
      U: p1Top,
      F: p1Left,
      R: p1Right,
      D: MAP_CW90.map(idx => p2Top[idx]),
      L: MAP_180.map(idx => p2Left[idx]),
      B: MAP_180.map(idx => p2Right[idx]),
    };
    schema = '2photo';
  } else {
    const fU = extractFace9(getPropCI(obj, ['top', 'u', 'up', 'yellow']));
    const fR = extractFace9(getPropCI(obj, ['right', 'r', 'orange']));
    const fF = extractFace9(getPropCI(obj, ['front', 'f', 'green']));
    const fD = extractFace9(getPropCI(obj, ['bottom', 'down', 'd', 'white']));
    const fL = extractFace9(getPropCI(obj, ['left', 'l', 'red']));
    const fB = extractFace9(getPropCI(obj, ['back', 'b', 'blue']));

    if (!fU || !fR || !fF || !fD || !fL || !fB) {
      return { ok: false, errorType: 'missing_faces' };
    }

    facesRaw = { U: fU, R: fR, F: fF, D: fD, L: fL, B: fB };
    schema = '6face';
  }

  // Phát hiện bảng chữ cái (Mã màu Y/W/G/B/R/O hay Kociemba U/R/F/D/L/B)
  const allTokens = ['U', 'R', 'F', 'D', 'L', 'B'].flatMap(k => facesRaw[k]);
  const isStrictlyKociemba = allTokens.every(t => KOCIEMBA_FACE_SET.has(t));
  const isColorMode = !isStrictlyKociemba;

  const facesNorm = {};
  for (const k of ['U', 'R', 'F', 'D', 'L', 'B']) {
    facesNorm[k] = [];
    for (const tok of facesRaw[k]) {
      const mapped = isColorMode ? COLOR_WORD_TO_FACE[tok] : tok;
      if (!mapped || !KOCIEMBA_FACE_SET.has(mapped)) {
        return { ok: false, errorType: 'invalid_cells', badToken: tok };
      }
      facesNorm[k].push(mapped);
    }
  }

  let faceletStr = ['U', 'R', 'F', 'D', 'L', 'B'].map(k => facesNorm[k].join('')).join('');
  let validation = validateFacelets(faceletStr);
  let autoFixedOrientation = false;

  // Tự động cứu hướng xoay cho 2 mặt đỉnh U / D nếu đủ 9x6 ô & đúng tâm nhưng AI đọc lệch 90/180/270°
  const allCountsNine = ['U', 'R', 'F', 'D', 'L', 'B'].every(k => validation.counts?.[k] === 9);
  const centersOk =
    facesNorm.U[4] === 'U' && facesNorm.R[4] === 'R' && facesNorm.F[4] === 'F' &&
    facesNorm.D[4] === 'D' && facesNorm.L[4] === 'L' && facesNorm.B[4] === 'B';

  if (!validation.valid && allCountsNine && centersOk) {
    outer: for (let rU = 0; rU < 4; rU++) {
      for (let rD = 0; rD < 4; rD++) {
        if (rU === 0 && rD === 0) continue;
        const candU = rotFaceArrCW(facesNorm.U, rU).join('');
        const candD = rotFaceArrCW(facesNorm.D, rD).join('');
        const candStr = candU + facesNorm.R.join('') + facesNorm.F.join('') + candD + facesNorm.L.join('') + facesNorm.B.join('');
        const candVal = validateFacelets(candStr);
        if (candVal.valid) {
          faceletStr = candStr;
          validation = candVal;
          autoFixedOrientation = true;
          break outer;
        }
      }
    }
  }

  return {
    ok: true,
    faceletStr,
    validation,
    autoFixedOrientation,
    schema,
    usedRealColors: isColorMode,
  };
}

export const FACE_NAMES = {
  U: 'Trên (U - Vàng)',
  D: 'Dưới (D - Trắng)',
  F: 'Trước (F - Cyan)',
  B: 'Sau (B - Xanh Lá)',
  L: 'Trái (L - Magenta)',
  R: 'Phải (R - Xanh Dương)'
};

let solverInitialized = false;
export function initCubeSolver() {
  if (!solverInitialized) {
    try {
      Cube.initSolver();
      solverInitialized = true;
    } catch (e) {
      console.warn('Cube initSolver error:', e);
    }
  }
}

export class RubikState {
  constructor() {
    initCubeSolver();
    this.reset();
  }

  reset() {
    this.cube = new Cube();
    this.faces = {
      U: Array(9).fill('U'),
      D: Array(9).fill('D'),
      F: Array(9).fill('F'),
      B: Array(9).fill('B'),
      L: Array(9).fill('L'),
      R: Array(9).fill('R'),
    };
    this.moveHistory = [];
    this._syncFaces();
  }

  _syncFaces() {
    const s = this.cube.asString();
    this.faces.U = s.slice(0, 9).split('');
    this.faces.R = s.slice(9, 18).split('');
    this.faces.F = s.slice(18, 27).split('');
    this.faces.D = s.slice(27, 36).split('');
    this.faces.L = s.slice(36, 45).split('');
    this.faces.B = s.slice(45, 54).split('');
  }

  clone() {
    const copy = new RubikState();
    copy.cube = this.cube.clone();
    copy._syncFaces();
    copy.moveHistory = [...this.moveHistory];
    return copy;
  }

  applyMove(move, record = true) {
    this.cube.move(move);
    this._syncFaces();
    if (record) {
      this.moveHistory.push(move);
    }
  }

  /** Load cube state directly from a validated 54-char Kociemba facelet string. */
  loadFromString(faceletStr) {
    const res = validateFacelets(faceletStr);
    if (!res.valid) return res;
    this.cube = res.cube;
    this.moveHistory = [];
    this._syncFaces();
    return res;
  }

  /** Load cube state by applying a move list (optionally starting from solved state). */
  loadFromMoves(moves, fromSolved = true) {
    if (fromSolved) {
      this.cube = new Cube();
    }
    for (const m of moves) {
      this.cube.move(m);
    }
    this.moveHistory = [];
    this._syncFaces();
    return { valid: true, moves };
  }

  isSolved() {
    return this.cube.asString() === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
  }

  solve() {
    if (this.isSolved()) return [];
    try {
      initCubeSolver();
      const sol = this.cube.solve();
      if (!sol || sol.trim() === '') return [];
      return sol.trim().split(/\s+/);
    } catch (e) {
      console.error('RubikState solve error:', e);
      return [];
    }
  }

  generateScramble(length = 20) {
    const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
    const modifiers = ['', "'", '2'];
    const moves = [];
    let lastFace = '';

    while (moves.length < length) {
      const face = faces[Math.floor(Math.random() * faces.length)];
      if (face === lastFace) continue;
      lastFace = face;
      const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
      moves.push(face + mod);
    }
    return moves;
  }
}
