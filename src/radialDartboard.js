// Bản đồ phẳng hóa Rubik dạng Tròn Hướng Tâm (Polar / Radial Dartboard Projection)
// - Tâm: Mặt U (Vàng) gồm 1 hình tròn tâm và 1 vành khuyên 8 ô xung quanh
// - 4 góc phần tư: 4 mặt bên (B, R, F, L), mỗi mặt gồm 3 tầng bán kính x 3 nan quạt = 9 ô (ô tâm ở tầng giữa, nan giữa)
// - Vành ngoài cùng: Mặt Đáy D (Trắng) gồm 8 ô tiếp giáp 4 mặt bên
// - Khoảng không gian nền ngoài: Đại diện cho tâm mặt D (chạm ra ngoài để xoay thuận D)

import { FACE_COLORS } from './rubikState.js';
import { i18n } from './i18n.js';
import { ringLayout, ringTargets, ringFrame } from './liquidMath.js';

const FACE_SIG_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];

// Bảng hoán vị 4-chu kỳ chuẩn WCA (đã kiểm chứng khớp 100% cubejs cho mọi phép xoay)
const MOVE_CYCLES = {
  U: [['U0', 'U2', 'U8', 'U6'], ['U1', 'U5', 'U7', 'U3'], ['B0', 'R0', 'F0', 'L0'], ['B1', 'R1', 'F1', 'L1'], ['B2', 'R2', 'F2', 'L2']],
  D: [['D0', 'D2', 'D8', 'D6'], ['D1', 'D5', 'D7', 'D3'], ['F6', 'R6', 'B6', 'L6'], ['F7', 'R7', 'B7', 'L7'], ['F8', 'R8', 'B8', 'L8']],
  F: [['F0', 'F2', 'F8', 'F6'], ['F1', 'F5', 'F7', 'F3'], ['U6', 'R0', 'D2', 'L8'], ['U7', 'R3', 'D1', 'L5'], ['U8', 'R6', 'D0', 'L2']],
  B: [['B0', 'B2', 'B8', 'B6'], ['B1', 'B5', 'B7', 'B3'], ['U2', 'L0', 'D6', 'R8'], ['U1', 'L3', 'D7', 'R5'], ['U0', 'L6', 'D8', 'R2']],
  R: [['R0', 'R2', 'R8', 'R6'], ['R1', 'R5', 'R7', 'R3'], ['F2', 'U2', 'B6', 'D2'], ['F5', 'U5', 'B3', 'D5'], ['F8', 'U8', 'B0', 'D8']],
  L: [['L0', 'L2', 'L8', 'L6'], ['L1', 'L5', 'L7', 'L3'], ['U0', 'F0', 'D0', 'B8'], ['U3', 'F3', 'D3', 'B5'], ['U6', 'F6', 'D6', 'B2']],
};

/**
 * Các vòng "bể thông nhau" của từng phép xoay: thứ tự ô dọc theo vòng (ô liền kề trong vòng).
 * Mỗi vòng 12 ô = dải viền quanh mặt (3 ô mỗi bên), mỗi vòng 8 ô = viền của chính mặt xoay.
 * Bước dịch của vòng được suy ra từ MOVE_CYCLES (đã kiểm chứng khớp cubejs).
 */
const MOVE_RINGS = {
  U: [
    ['B2', 'B1', 'B0', 'R2', 'R1', 'R0', 'F2', 'F1', 'F0', 'L2', 'L1', 'L0'],
    ['U1', 'U2', 'U5', 'U8', 'U7', 'U6', 'U3', 'U0'],
  ],
  D: [
    ['B8', 'B7', 'B6', 'R8', 'R7', 'R6', 'F8', 'F7', 'F6', 'L8', 'L7', 'L6'],
    ['D0', 'D1', 'D2', 'D5', 'D8', 'D7', 'D6', 'D3'],
  ],
  F: [
    ['U6', 'U7', 'U8', 'R0', 'R3', 'R6', 'D2', 'D1', 'D0', 'L8', 'L5', 'L2'],
    ['F0', 'F1', 'F2', 'F5', 'F8', 'F7', 'F6', 'F3'],
  ],
  B: [
    ['U2', 'U1', 'U0', 'L0', 'L3', 'L6', 'D6', 'D7', 'D8', 'R8', 'R5', 'R2'],
    ['B0', 'B1', 'B2', 'B5', 'B8', 'B7', 'B6', 'B3'],
  ],
  R: [
    ['F8', 'F5', 'F2', 'U8', 'U5', 'U2', 'B0', 'B3', 'B6', 'D8', 'D5', 'D2'],
    ['R0', 'R1', 'R2', 'R5', 'R8', 'R7', 'R6', 'R3'],
  ],
  L: [
    ['U0', 'U3', 'U6', 'F0', 'F3', 'F6', 'D0', 'D3', 'D6', 'B8', 'B5', 'B2'],
    ['L0', 'L1', 'L2', 'L5', 'L8', 'L7', 'L6', 'L3'],
  ],
};

/** Blend a 6-digit hex color toward white for glossy liquid meniscus crests. */
function blendHexWithWhite(hex, amount = 0.55) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#') || hex.length !== 7) {
    return '#ffffff';
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const nr = Math.min(255, Math.round(r + (255 - r) * amount));
  const ng = Math.min(255, Math.round(g + (255 - g) * amount));
  const nb = Math.min(255, Math.round(b + (255 - b) * amount));
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

export class RadialDartboard {
  constructor(containerId, rubikState, onMoveRequest) {
    this.container = document.getElementById(containerId);
    this.state = rubikState;
    this.onMoveRequest = onMoveRequest;
    this.lastClickTime = 0;
    this.animationMode = 'liquid';
    this._animSeq = 0;
    this._currentViewAngle = 0;
    this.liquidRunning = false;
    this._liquidHold = false;
    this._liquidTargetSig = null;
    this._ringCache = {};

    this.initCanvas();
    this.update();

    i18n.onChange(() => {
      this.initCanvas();
      this.update();
    });
  }

  /** Switch Dartboard animation mode between 'liquid' and 'rotate'. */
  setAnimationMode(mode) {
    this.animationMode = (mode === 'rotate') ? 'rotate' : 'liquid';
  }

  /** Xoay mượt bản đồ Hướng Tâm theo đường góc ngắn nhất (0, 90, 180, 270 độ) */
  setViewRotation(targetDeg) {
    const target = Number(targetDeg) || 0;
    const delta = (((target - (this._currentViewAngle || 0)) % 360) + 540) % 360 - 180;
    this._currentViewAngle = (this._currentViewAngle || 0) + delta;
    if (this.svg) {
      this.svg.style.transform = `rotate(${this._currentViewAngle}deg)`;
    }
    return this._currentViewAngle;
  }

  initCanvas() {
    this._ringCache = {};
    if (this.currentAnim) {
      cancelAnimationFrame(this.currentAnim);
      this.currentAnim = null;
    }
    this.liquidRunning = false;
    this.container.innerHTML = '';

    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('viewBox', '0 0 540 540');
    this.svg.setAttribute('class', 'w-full h-full select-none dartboard-svg');
    this.svg.style.transform = `rotate(${this._currentViewAngle || 0}deg)`;
    this.container.appendChild(this.svg);

    // Filter neon glow & liquid stream glow
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    defs.innerHTML = `
      <filter id="dartboard-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="dartboard-liquid-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    `;
    this.svg.appendChild(defs);

    this.animDefs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    this.animDefs.setAttribute('id', 'dartboard-anim-defs');
    this.svg.appendChild(this.animDefs);

    // Nền ngoài cùng: Chạm vào đây là xoay thuận mặt D (do tâm D ẩn ở ngoài)
    this.bgHitZone = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    this.bgHitZone.setAttribute('x', '0');
    this.bgHitZone.setAttribute('y', '0');
    this.bgHitZone.setAttribute('width', '540');
    this.bgHitZone.setAttribute('height', '540');
    this.bgHitZone.setAttribute('fill', 'transparent');
    this.bgHitZone.setAttribute('class', 'cursor-pointer');
    const bgTitle = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    bgTitle.textContent = i18n.t('dartboard_d_bg_tip');
    this.bgHitZone.appendChild(bgTitle);
    this.bgHitZone.addEventListener('click', (e) => {
      this.handleClick("D");
    });
    this.svg.appendChild(this.bgHitZone);

    this.mainGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.svg.appendChild(this.mainGroup);

    // Lớp chứa mực nước dâng/rút nằm dưới các đường vách ngăn cố định
    this.liquidFillGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.liquidFillGroup.setAttribute('class', 'pointer-events-none');
    this.svg.appendChild(this.liquidFillGroup);

    // Lớp đường nan, vòng tròn vách ngăn & bullseye tâm mặt (luôn nổi trên mặt nước)
    this.overlayGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.overlayGroup.setAttribute('class', 'pointer-events-none');
    this.svg.appendChild(this.overlayGroup);

    // Nhóm hiệu ứng phát sáng viền neon
    this.highlightGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.highlightGroup.setAttribute('class', 'pointer-events-none');
    this.svg.appendChild(this.highlightGroup);

    // Nhóm hoạt họa xoay 60fps hoặc dòng chảy nối giữa các ngăn
    this.animGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.animGroup.setAttribute('class', 'pointer-events-none');
    this.svg.appendChild(this.animGroup);

    // Nhóm làm nổi các ô thuộc viên đang giải
    this.focusGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.focusGroup.setAttribute('class', 'pointer-events-none focus-svg-group');
    this.svg.appendChild(this.focusGroup);

    this.computeAndRenderGeometry();
    this.setFocusStickers(this._focusStickers || [], this._focusTargetStickers || []);
  }

  /** Làm nổi các ô thuộc viên mục tiêu (◆ + viền kép) & ô đích (+ + viền kép nét đứt) trên bản đồ Hướng Tâm */
  setFocusStickers(stickers, targetStickers = []) {
    this._focusStickers = Array.isArray(stickers) ? stickers : [];
    this._focusTargetStickers = Array.isArray(targetStickers) ? targetStickers : [];
    if (!this.focusGroup) return;
    this.focusGroup.innerHTML = '';
    if (!this.cellMeta || (this._focusStickers.length === 0 && this._focusTargetStickers.length === 0)) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const targetKeySet = new Set(this._focusTargetStickers.map((t) => `${t.face}${t.idx}`));
    const sourceKeySet = new Set(this._focusStickers.map((s) => `${s.face}${s.idx}`));

    for (const { face, idx, color, phase } of this._focusTargetStickers) {
      const meta = this.cellMeta[face]?.[idx];
      if (!meta || !meta.pathD) continue;
      const strokeColor = color || '#34d399';
      const delayStr = phase ? `-${(phase * 0.18).toFixed(2)}s` : '';

      const bgOutline = document.createElementNS(SVG_NS, 'path');
      bgOutline.setAttribute('d', meta.pathD);
      bgOutline.setAttribute('fill', 'none');
      bgOutline.setAttribute('stroke', '#070b14');
      bgOutline.setAttribute('stroke-width', '5.6');
      bgOutline.setAttribute('stroke-opacity', '0.88');
      bgOutline.setAttribute('stroke-linejoin', 'round');
      this.focusGroup.appendChild(bgOutline);

      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', meta.pathD);
      p.setAttribute('fill', strokeColor);
      p.setAttribute('fill-opacity', '0.20');
      p.setAttribute('stroke', strokeColor);
      p.setAttribute('stroke-width', '2.8');
      p.setAttribute('stroke-dasharray', '6 3.5');
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('class', 'focus-cell-outline focus-target-outline');
      if (delayStr) p.style.animationDelay = delayStr;
      this.focusGroup.appendChild(p);

      if (Number.isFinite(meta.cx) && Number.isFinite(meta.cy)) {
        const cx = meta.cx + (sourceKeySet.has(`${face}${idx}`) ? 7 : 0);
        const cy = meta.cy;

        const pill = document.createElementNS(SVG_NS, 'circle');
        pill.setAttribute('cx', cx.toFixed(1));
        pill.setAttribute('cy', cy.toFixed(1));
        pill.setAttribute('r', '10.5');
        pill.setAttribute('fill', 'rgba(7, 11, 20, 0.80)');
        pill.setAttribute('stroke', strokeColor);
        pill.setAttribute('stroke-width', '1.5');
        this.focusGroup.appendChild(pill);

        const plus = document.createElementNS(SVG_NS, 'path');
        plus.setAttribute('d', `M ${(cx - 5.5).toFixed(1)} ${cy.toFixed(1)} H ${(cx + 5.5).toFixed(1)} M ${cx.toFixed(1)} ${(cy - 5.5).toFixed(1)} V ${(cy + 5.5).toFixed(1)}`);
        plus.setAttribute('fill', 'none');
        plus.setAttribute('stroke', strokeColor);
        plus.setAttribute('stroke-width', '2.6');
        plus.setAttribute('stroke-linecap', 'round');
        plus.setAttribute('class', 'focus-cell-outline focus-target-outline');
        if (delayStr) plus.style.animationDelay = delayStr;
        this.focusGroup.appendChild(plus);
      }
    }

    for (const { face, idx, color, phase } of this._focusStickers) {
      const meta = this.cellMeta[face]?.[idx];
      if (!meta || !meta.pathD) continue;
      const srcColor = color || '#fef08a';
      const delayStr = phase ? `-${(phase * 0.18).toFixed(2)}s` : '';

      const bgOutline = document.createElementNS(SVG_NS, 'path');
      bgOutline.setAttribute('d', meta.pathD);
      bgOutline.setAttribute('fill', 'none');
      bgOutline.setAttribute('stroke', '#070b14');
      bgOutline.setAttribute('stroke-width', '6.0');
      bgOutline.setAttribute('stroke-opacity', '0.90');
      bgOutline.setAttribute('stroke-linejoin', 'round');
      this.focusGroup.appendChild(bgOutline);

      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', meta.pathD);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', srcColor);
      p.setAttribute('stroke-width', '3.2');
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('class', 'focus-cell-outline');
      if (delayStr) p.style.animationDelay = delayStr;
      this.focusGroup.appendChild(p);

      if (Number.isFinite(meta.cx) && Number.isFinite(meta.cy)) {
        const cx = meta.cx + (targetKeySet.has(`${face}${idx}`) ? -7 : 0);
        const cy = meta.cy;
        const r = 7.8;

        const diamond = document.createElementNS(SVG_NS, 'polygon');
        diamond.setAttribute('points', `${cx.toFixed(1)},${(cy - r).toFixed(1)} ${(cx + r).toFixed(1)},${cy.toFixed(1)} ${cx.toFixed(1)},${(cy + r).toFixed(1)} ${(cx - r).toFixed(1)},${cy.toFixed(1)}`);
        diamond.setAttribute('fill', srcColor);
        diamond.setAttribute('stroke', '#070b14');
        diamond.setAttribute('stroke-width', '2.5');
        diamond.setAttribute('stroke-linejoin', 'round');
        diamond.setAttribute('class', 'focus-cell-outline');
        if (delayStr) diamond.style.animationDelay = delayStr;
        this.focusGroup.appendChild(diamond);
      }
    }
  }

  handleClick(move) {
    const now = performance.now();
    if (now - this.lastClickTime < 320) return;
    this.lastClickTime = now;
    if (this.onMoveRequest) {
      this.onMoveRequest(move);
    }
  }

  // Hàm tạo path SVG cho một hình dẻ quạt (annular sector)
  createSectorPath(cx, cy, rIn, rOut, startAngle, endAngle) {
    const rad1 = (startAngle - 90) * (Math.PI / 180);
    const rad2 = (endAngle - 90) * (Math.PI / 180);

    const x1 = cx + rOut * Math.cos(rad1);
    const y1 = cy + rOut * Math.sin(rad1);
    const x2 = cx + rOut * Math.cos(rad2);
    const y2 = cy + rOut * Math.sin(rad2);

    const x3 = cx + rIn * Math.cos(rad2);
    const y3 = cy + rIn * Math.sin(rad2);
    const x4 = cx + rIn * Math.cos(rad1);
    const y4 = cy + rIn * Math.sin(rad1);

    const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;

    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} ` +
           `A ${rOut} ${rOut} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} ` +
           `L ${x3.toFixed(2)} ${y3.toFixed(2)} ` +
           `A ${rIn} ${rIn} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
  }

  computeAndRenderGeometry() {
    const cx = 270;
    const cy = 270;

    // Các bán kính tầng chuẩn mực
    const R0 = 36;  // Tâm U
    const R1 = 82;  // Vành 8 ô của U
    const R2 = 128; // Tầng 1 của 4 mặt bên
    const R3 = 174; // Tầng 2 của 4 mặt bên (tầng giữa chứa ô tâm)
    const R4 = 220; // Tầng 3 của 4 mặt bên
    const R5 = 256; // Vành 8 ô của mặt Đáy D

    this.cellElements = {
      U: [],
      D: [],
      F: [],
      B: [],
      L: [],
      R: []
    };

    this.cellMeta = {
      U: [],
      D: [],
      F: [],
      B: [],
      L: [],
      R: []
    };

    if (this.overlayGroup) {
      this.overlayGroup.innerHTML = '';
    }

    const createSectorMeta = (rIn, rOut, startDeg, endDeg, pathD) => {
      const midR = (rIn + rOut) / 2;
      const midDeg = (startDeg + endDeg) / 2;
      const rad = (midDeg - 90) * (Math.PI / 180);
      return {
        cx: cx + midR * Math.cos(rad),
        cy: cy + midR * Math.sin(rad),
        rIn,
        rOut,
        startDeg,
        endDeg,
        midR,
        midDeg,
        pathD,
        isCircle: false
      };
    };

    // 1. TẠO MẶT U (TRUNG TÂM)
    // 1.1. Ô tâm U (index 4)
    const centerU = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    centerU.setAttribute('cx', cx);
    centerU.setAttribute('cy', cy);
    centerU.setAttribute('r', R0);
    centerU.setAttribute('fill', FACE_COLORS.U || '#FACC15');
    centerU.setAttribute('stroke', '#090d16');
    centerU.setAttribute('stroke-width', '2.0');
    centerU.setAttribute('class', 'cursor-pointer transition-all duration-200 hover:brightness-125');
    const titleU = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    titleU.textContent = i18n.t('dartboard_u_center_tip');
    centerU.appendChild(titleU);
    centerU.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handleClick('U');
    });
    this.mainGroup.appendChild(centerU);
    this.cellElements.U[4] = centerU;
    this.cellMeta.U[4] = {
      cx,
      cy,
      rIn: 0,
      rOut: R0,
      midR: 0,
      midDeg: 0,
      startDeg: 0,
      endDeg: 360,
      isCircle: true
    };

    // 1.2. Vành 8 ô của mặt U (Đồng quy 100% với các nan của 4 mặt bên và các đường chéo)
    // 4 cạnh: rộng 30 độ (khớp với nan giữa của 4 mặt bên)
    // 4 góc: rộng 60 độ (khớp với đường chéo 45 độ chia 2 nửa)
    const uSectors = [
      { idx: 1, start: -15, end: 15, name: 'U1' },
      { idx: 2, start: 15, end: 75, name: 'U2' },
      { idx: 5, start: 75, end: 105, name: 'U5' },
      { idx: 8, start: 105, end: 165, name: 'U8' },
      { idx: 7, start: 165, end: 195, name: 'U7' },
      { idx: 6, start: 195, end: 255, name: 'U6' },
      { idx: 3, start: 255, end: 285, name: 'U3' },
      { idx: 0, start: 285, end: 345, name: 'U0' },
    ];

    uSectors.forEach(sec => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const d = this.createSectorPath(cx, cy, R0, R1, sec.start, sec.end);
      path.setAttribute('d', d);
      path.setAttribute('fill', FACE_COLORS.U || '#FACC15');
      path.setAttribute('stroke', '#090d16');
      path.setAttribute('stroke-width', '1.5');
      path.setAttribute('class', 'cursor-pointer transition-all duration-200 hover:brightness-125');
      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = i18n.t('dartboard_u_edge_tip', { name: sec.name });
      path.appendChild(title);
      path.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleClick("U'");
      });
      this.mainGroup.appendChild(path);
      this.cellElements.U[sec.idx] = path;
      this.cellMeta.U[sec.idx] = createSectorMeta(R0, R1, sec.start, sec.end, d);
    });

    // 2. TẠO 4 MẶT BÊN (B, R, F, L)
    // 4 góc phần tư: B (-45°..45°), R (45°..135°), F (135°..225°), L (225°..315°)
    // Mỗi mặt gồm 3 tầng bán kính x 3 nan (mỗi nan 30° thẳng tắp)
    // Ma trận sticker chuẩn topo học 3D (xoay chiều kim đồng hồ quanh hình tròn):
    // Tầng 1 (trong, gần U): [2, 1, 0]
    // Tầng 2 (giữa, chứa tâm 4): [5, 4, 3]
    // Tầng 3 (ngoài, gần D): [8, 7, 6]
    const sideFaces = [
      { faceKey: 'B', label: 'B', startDeg: -45 },
      { faceKey: 'R', label: 'R', startDeg: 45 },
      { faceKey: 'F', label: 'F', startDeg: 135 },
      { faceKey: 'L', label: 'L', startDeg: 225 },
    ];

    const ringRanges = [
      { rIn: R1, rOut: R2 }, // Tầng 1 (trong)
      { rIn: R2, rOut: R3 }, // Tầng 2 (giữa, chứa tâm)
      { rIn: R3, rOut: R4 }, // Tầng 3 (ngoài)
    ];

    const standardGrid = [
      [2, 1, 0],
      [5, 4, 3],
      [8, 7, 6]
    ];

    sideFaces.forEach(sf => {
      ringRanges.forEach((ring, rIdx) => {
        for (let col = 0; col < 3; col++) {
          const sliceStart = sf.startDeg + col * 30;
          const sliceEnd = sliceStart + 30;
          const stickerIdx = standardGrid[rIdx][col];
          const isCenter = stickerIdx === 4;

          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          const d = this.createSectorPath(cx, cy, ring.rIn, ring.rOut, sliceStart, sliceEnd);
          path.setAttribute('d', d);
          path.setAttribute('fill', FACE_COLORS[sf.faceKey] || '#38bdf8');
          path.setAttribute('stroke', '#090d16');
          path.setAttribute('stroke-width', '1.5');
          path.setAttribute('class', 'cursor-pointer transition-all duration-200 hover:brightness-125');

          const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
          const actionText = isCenter 
            ? i18n.t('dartboard_face_center_tip', { face: sf.label, move: sf.faceKey }) 
            : i18n.t('dartboard_face_edge_tip', { face: sf.label, move: `${sf.faceKey}'` });
          title.textContent = actionText;
          path.appendChild(title);

          path.addEventListener('click', (e) => {
            e.stopPropagation();
            const move = isCenter ? sf.faceKey : `${sf.faceKey}'`;
            this.handleClick(move);
          });

          this.mainGroup.appendChild(path);
          this.cellElements[sf.faceKey][stickerIdx] = path;
          this.cellMeta[sf.faceKey][stickerIdx] = createSectorMeta(ring.rIn, ring.rOut, sliceStart, sliceEnd, d);

          // Nếu là ô tâm (isCenter), thêm biểu tượng bullseye mini tinh tế bên trong để nhận diện trực quan mà KHÔNG làm vỡ nét viền
          if (isCenter) {
            const midAngleRad = (sf.startDeg + 45 - 90) * (Math.PI / 180);
            const midR = (ring.rIn + ring.rOut) / 2;
            const markerX = cx + midR * Math.cos(midAngleRad);
            const markerY = cy + midR * Math.sin(midAngleRad);

            const bullseye = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            bullseye.setAttribute('cx', markerX.toFixed(2));
            bullseye.setAttribute('cy', markerY.toFixed(2));
            bullseye.setAttribute('r', '5.5');
            bullseye.setAttribute('fill', 'none');
            bullseye.setAttribute('stroke', '#ffffff');
            bullseye.setAttribute('stroke-width', '1.8');
            bullseye.setAttribute('opacity', '0.9');
            bullseye.setAttribute('class', 'pointer-events-none');
            this.overlayGroup.appendChild(bullseye);
          }
        }
      });
    });

    // 3. TẠO MẶT ĐÁY D (VÀNH NGOÀI CÙNG R4 -> R5 - MÀU TRẮNG)
    // 8 ô tiếp giáp: 4 ô cạnh (rộng 30°) và 4 ô góc (rộng 60°) thẳng tắp với các tia hướng tâm
    const dSectors = [
      { idx: 7, start: -15, end: 15, name: 'D7' },
      { idx: 8, start: 15, end: 75, name: 'D8' },
      { idx: 5, start: 75, end: 105, name: 'D5' },
      { idx: 2, start: 105, end: 165, name: 'D2' },
      { idx: 1, start: 165, end: 195, name: 'D1' },
      { idx: 0, start: 195, end: 255, name: 'D0' },
      { idx: 3, start: 255, end: 285, name: 'D3' },
      { idx: 6, start: 285, end: 345, name: 'D6' },
    ];

    dSectors.forEach(sec => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const d = this.createSectorPath(cx, cy, R4, R5, sec.start, sec.end);
      path.setAttribute('d', d);
      path.setAttribute('fill', FACE_COLORS.D || '#FFFFFF');
      path.setAttribute('stroke', '#090d16');
      path.setAttribute('stroke-width', '1.5');
      path.setAttribute('class', 'cursor-pointer transition-all duration-200 hover:brightness-125');

      const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      title.textContent = i18n.t('dartboard_d_edge_tip', { name: sec.name });
      path.appendChild(title);

      path.addEventListener('click', (e) => {
        e.stopPropagation();
        this.handleClick("D'");
      });

      this.mainGroup.appendChild(path);
      this.cellElements.D[sec.idx] = path;
      this.cellMeta.D[sec.idx] = createSectorMeta(R4, R5, sec.start, sec.end, d);
    });

    // 4. CÁC ĐƯỜNG NAN THẲNG TẮP ĐỒNG QUY TỪ TÂM RA NGOÀI (POINTER-EVENTS-NONE)
    // 4.1. 4 đường chéo chính phân định 4 góc phần tư (-45°, 45°, 135°, 225°)
    // Chạy thẳng tắp từ R0 ra tận R5
    [-45, 45, 135, 225].forEach(deg => {
      const rad = (deg - 90) * (Math.PI / 180);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', (cx + R0 * Math.cos(rad)).toFixed(2));
      line.setAttribute('y1', (cy + R0 * Math.sin(rad)).toFixed(2));
      line.setAttribute('x2', (cx + R5 * Math.cos(rad)).toFixed(2));
      line.setAttribute('y2', (cy + R5 * Math.sin(rad)).toFixed(2));
      line.setAttribute('stroke', '#ffffff');
      line.setAttribute('stroke-width', '2.2');
      line.setAttribute('opacity', '0.75');
      this.overlayGroup.appendChild(line);
    });

    // 4.2. 8 tia nan quạt phân chia 3 cột của 4 mặt bên
    // Chạy thẳng tắp từ R0 ra tận R5
    [-15, 15, 75, 105, 165, 195, 255, 285].forEach(deg => {
      const rad = (deg - 90) * (Math.PI / 180);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', (cx + R0 * Math.cos(rad)).toFixed(2));
      line.setAttribute('y1', (cy + R0 * Math.sin(rad)).toFixed(2));
      line.setAttribute('x2', (cx + R5 * Math.cos(rad)).toFixed(2));
      line.setAttribute('y2', (cy + R5 * Math.sin(rad)).toFixed(2));
      line.setAttribute('stroke', '#090d16');
      line.setAttribute('stroke-width', '1.6');
      this.overlayGroup.appendChild(line);
    });

    // 4.3. Các vòng tròn phân tầng đồng tâm hoàn hảo (R0, R1, R4, R5)
    [R0, R1, R4, R5].forEach((r, idx) => {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
      circle.setAttribute('r', r);
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', idx === 1 || idx === 2 ? '#ffffff' : '#090d16');
      circle.setAttribute('stroke-width', idx === 1 || idx === 2 ? '2.2' : '1.6');
      circle.setAttribute('opacity', idx === 1 || idx === 2 ? '0.75' : '1.0');
      this.overlayGroup.appendChild(circle);
    });
  }

  // Hủy mọi hoạt họa đang chạy (cả Xoay cổ điển lẫn Nước chảy)
  cancelCurrentAnimation() {
    this.liquidRunning = false;
    this._liquidHold = false;
    this._liquidTargetSig = null;
    if (this.currentAnim) {
      cancelAnimationFrame(this.currentAnim);
      this.currentAnim = null;
    }
    if (this.currentAnimElements) {
      this.currentAnimElements.forEach(el => {
        if (el) el.style.opacity = '1';
      });
      this.currentAnimElements = null;
    }
    if (this.animGroup) {
      this.animGroup.innerHTML = '';
    }
    if (this.liquidFillGroup) {
      this.liquidFillGroup.innerHTML = '';
    }
    if (this.animDefs) {
      this.animDefs.innerHTML = '';
    }
  }

  // Cập nhật màu 54 ô sticker đồng bộ thời gian thực
  update() {
    // Nếu nước đang chảy và mô hình đã chốt đúng trạng thái đích thì để dòng nước chảy nốt (không cắt ngang)
    if (this.liquidRunning && this._liquidTargetSig && this._liquidTargetSig === this._faceSig()) {
      this._paintStaticCells();
      if (this._liquidHold) this.cancelCurrentAnimation();
      return;
    }
    this.cancelCurrentAnimation();
    this._paintStaticCells();
  }

  _faceSig() {
    return FACE_SIG_ORDER.map((f) => (this.state.faces[f] || []).join('')).join('');
  }

  _paintStaticCells() {
    if (!this.cellElements) return;

    for (const [faceKey, elements] of Object.entries(this.cellElements)) {
      const faceState = this.state.faces[faceKey];
      if (!faceState) continue;

      elements.forEach((el, idx) => {
        if (!el) return;
        const colorKey = faceState[idx];
        const hexColor = FACE_COLORS[colorKey] || '#334155';
        el.setAttribute('fill', hexColor);
      });
    }
  }

  // Xác định tâm xoay, góc quay và danh sách ô tham gia của từng phép xoay
  getMoveSpec(move) {
    if (!move) return null;
    const face = move[0].toUpperCase();
    const isDouble = move.includes('2');
    const isPrime = move.includes("'");
    const turns = isDouble ? 2 : 1;

    const cx = 270;
    const cy = 270;
    const midR = 151; // (R2 + R3) / 2 = (128 + 174) / 2

    switch (face) {
      case 'U': {
        // Xoay quanh tâm (270, 270). Thuận chiều kim đồng hồ khi U thuận.
        const sign = isPrime ? -1 : 1;
        const targetAngle = sign * turns * 90;
        const targets = [];
        // 9 ô của mặt U
        for (let i = 0; i < 9; i++) targets.push({ face: 'U', idx: i });
        // Tầng 1 của 4 mặt bên giáp U (hàng 0: indices [0, 1, 2])
        [0, 1, 2].forEach(i => {
          targets.push({ face: 'B', idx: i });
          targets.push({ face: 'R', idx: i });
          targets.push({ face: 'F', idx: i });
          targets.push({ face: 'L', idx: i });
        });
        return {
          center: { x: cx, y: cy },
          targetAngle,
          targets,
          face
        };
      }

      case 'D': {
        // Xoay quanh tâm (270, 270). Ngược chiều kim đồng hồ khi nhìn từ đỉnh xuống.
        const sign = isPrime ? 1 : -1;
        const targetAngle = sign * turns * 90;
        const targets = [];
        // 8 ô của mặt D
        [0, 1, 2, 3, 5, 6, 7, 8].forEach(i => targets.push({ face: 'D', idx: i }));
        // Tầng 3 của 4 mặt bên giáp D (hàng 2: indices [6, 7, 8])
        [6, 7, 8].forEach(i => {
          targets.push({ face: 'B', idx: i });
          targets.push({ face: 'R', idx: i });
          targets.push({ face: 'F', idx: i });
          targets.push({ face: 'L', idx: i });
        });
        return {
          center: { x: cx, y: cy },
          targetAngle,
          targets,
          face
        };
      }

      case 'F': {
        // Tâm F ở phía dưới (góc 180°): cx = 270, cy = 270 + 151 = 421
        const sign = isPrime ? -1 : 1;
        const targetAngle = sign * turns * 90;
        const targets = [];
        // 9 ô của mặt F
        for (let i = 0; i < 9; i++) targets.push({ face: 'F', idx: i });
        // Các ô tiếp giáp: U cạnh dưới [6,7,8], D cạnh dưới [0,1,2], L cột phải [2,5,8], R cột trái [0,3,6]
        [6, 7, 8].forEach(i => targets.push({ face: 'U', idx: i }));
        [0, 1, 2].forEach(i => targets.push({ face: 'D', idx: i }));
        [2, 5, 8].forEach(i => targets.push({ face: 'L', idx: i }));
        [0, 3, 6].forEach(i => targets.push({ face: 'R', idx: i }));
        return {
          center: { x: cx, y: cy + midR },
          targetAngle,
          targets,
          face
        };
      }

      case 'B': {
        // Tâm B ở phía trên (góc 0°): cx = 270, cy = 270 - 151 = 119
        // Nhìn từ trước, chiều xoay của B bị nghịch đảo: B thuận là -90°
        const sign = isPrime ? 1 : -1;
        const targetAngle = sign * turns * 90;
        const targets = [];
        // 9 ô của mặt B
        for (let i = 0; i < 9; i++) targets.push({ face: 'B', idx: i });
        // Các ô tiếp giáp: U cạnh trên [0,1,2], D cạnh trên [6,7,8], L cột trái [0,3,6], R cột phải [2,5,8]
        [0, 1, 2].forEach(i => targets.push({ face: 'U', idx: i }));
        [6, 7, 8].forEach(i => targets.push({ face: 'D', idx: i }));
        [0, 3, 6].forEach(i => targets.push({ face: 'L', idx: i }));
        [2, 5, 8].forEach(i => targets.push({ face: 'R', idx: i }));
        return {
          center: { x: cx, y: cy - midR },
          targetAngle,
          targets,
          face
        };
      }

      case 'R': {
        // Tâm R ở bên phải (góc 90°): cx = 270 + 151 = 421, cy = 270
        const sign = isPrime ? -1 : 1;
        const targetAngle = sign * turns * 90;
        const targets = [];
        // 9 ô của mặt R
        for (let i = 0; i < 9; i++) targets.push({ face: 'R', idx: i });
        // Các ô tiếp giáp: U cạnh phải [2,5,8], D cạnh phải [2,5,8], B cột phải [0,3,6], F cột trái [2,5,8]
        [2, 5, 8].forEach(i => targets.push({ face: 'U', idx: i }));
        [2, 5, 8].forEach(i => targets.push({ face: 'D', idx: i }));
        [0, 3, 6].forEach(i => targets.push({ face: 'B', idx: i }));
        [2, 5, 8].forEach(i => targets.push({ face: 'F', idx: i }));
        return {
          center: { x: cx + midR, y: cy },
          targetAngle,
          targets,
          face
        };
      }

      case 'L': {
        // Tâm L ở bên trái (góc 270°): cx = 270 - 151 = 119, cy = 270
        const sign = isPrime ? -1 : 1;
        const targetAngle = sign * turns * 90;
        const targets = [];
        // 9 ô của mặt L
        for (let i = 0; i < 9; i++) targets.push({ face: 'L', idx: i });
        // Các ô tiếp giáp: U cạnh trái [0,3,6], D cạnh trái [0,3,6], B cột trái [2,5,8], F cột phải [0,3,6]
        [0, 3, 6].forEach(i => targets.push({ face: 'U', idx: i }));
        [0, 3, 6].forEach(i => targets.push({ face: 'D', idx: i }));
        [2, 5, 8].forEach(i => targets.push({ face: 'B', idx: i }));
        [0, 3, 6].forEach(i => targets.push({ face: 'F', idx: i }));
        return {
          center: { x: cx - midR, y: cy },
          targetAngle,
          targets,
          face
        };
      }

      default:
        return null;
    }
  }

  // Phát sáng neon cyan cho vùng mặt/vành tròn tương ứng
  highlightMove(move, duration = 160) {
    if (!move || !this.highlightGroup) return;
    const face = move[0].toUpperCase();

    if (this.highlightTimeout) {
      clearTimeout(this.highlightTimeout);
      this.highlightTimeout = null;
    }

    this.highlightGroup.innerHTML = '';
    const cx = 270;
    const cy = 270;
    const R1 = 82;
    const R4 = 220;
    const R5 = 256;

    let highlightEl = null;

    if (face === 'U') {
      highlightEl = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      highlightEl.setAttribute('cx', cx);
      highlightEl.setAttribute('cy', cy);
      highlightEl.setAttribute('r', R1);
      highlightEl.setAttribute('fill', 'rgba(56, 189, 248, 0.12)');
      highlightEl.setAttribute('stroke', '#38bdf8');
      highlightEl.setAttribute('stroke-width', '3.0');
      highlightEl.setAttribute('filter', 'url(#dartboard-glow)');
    } else if (face === 'D') {
      highlightEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      highlightEl.setAttribute('d', this.createSectorPath(cx, cy, R4, R5, -45, 315));
      highlightEl.setAttribute('fill', 'rgba(56, 189, 248, 0.12)');
      highlightEl.setAttribute('stroke', '#38bdf8');
      highlightEl.setAttribute('stroke-width', '3.0');
      highlightEl.setAttribute('filter', 'url(#dartboard-glow)');
    } else {
      const degMap = {
        B: { start: -45, end: 45 },
        R: { start: 45, end: 135 },
        F: { start: 135, end: 225 },
        L: { start: 225, end: 315 }
      };
      const degs = degMap[face];
      if (degs) {
        highlightEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        highlightEl.setAttribute('d', this.createSectorPath(cx, cy, R1, R4, degs.start, degs.end));
        highlightEl.setAttribute('fill', 'rgba(56, 189, 248, 0.12)');
        highlightEl.setAttribute('stroke', '#38bdf8');
        highlightEl.setAttribute('stroke-width', '3.0');
        highlightEl.setAttribute('filter', 'url(#dartboard-glow)');
      }
    }

    if (highlightEl) {
      highlightEl.style.transition = 'opacity 0.25s ease';
      highlightEl.style.opacity = '1';
      this.highlightGroup.appendChild(highlightEl);

      this.highlightTimeout = setTimeout(() => {
        highlightEl.style.opacity = '0';
        setTimeout(() => {
          if (highlightEl.parentNode === this.highlightGroup) {
            this.highlightGroup.removeChild(highlightEl);
          }
        }, 250);
      }, Math.max(duration, 180));
    }
  }

  resetHighlights() {
    if (this.highlightTimeout) {
      clearTimeout(this.highlightTimeout);
      this.highlightTimeout = null;
    }
    if (this.highlightGroup) {
      this.highlightGroup.innerHTML = '';
    }
  }

  // ===== NƯỚC CHẢY: MÔ HÌNH BỂ THÔNG NHAU =====
  // Hai ô có chung vách ngăn (kề nhau) trên bản đồ?
  _cellsAdjacent(a, b) {
    if (!a || !b || a.isCircle || b.isCircle) return false;
    const norm = (d) => ((d % 360) + 360) % 360;
    const a0 = norm(a.startDeg);
    const la = a.endDeg - a.startDeg;
    const b0 = norm(b.startDeg);
    const lb = b.endDeg - b.startDeg;
    let overlap = false;
    let touch = false;
    for (const sh of [-360, 0, 360]) {
      const o = Math.min(a0 + la, b0 + sh + lb) - Math.max(a0, b0 + sh);
      if (o > 1) overlap = true;
      if (Math.abs(o) <= 0.6) touch = true;
    }
    const sameRing = Math.abs(a.rIn - b.rIn) < 1 && Math.abs(a.rOut - b.rOut) < 1;
    const radialTouch = Math.abs(a.rOut - b.rIn) < 1 || Math.abs(b.rOut - a.rIn) < 1;
    if (sameRing) return touch && !overlap;
    if (radialTouch) return overlap;
    return false;
  }

  // Các điểm mẫu trên đường viền của một ô (để tính độ dài dải gradient dọc chiều chảy)
  _cellOutlinePoints(m) {
    const pts = [];
    const degs = [m.startDeg, (m.startDeg + m.endDeg) / 2, m.endDeg];
    [m.rIn, m.rOut].forEach((r) => {
      degs.forEach((dg) => {
        const rad = (dg - 90) * (Math.PI / 180);
        pts.push([270 + r * Math.cos(rad), 270 + r * Math.sin(rad)]);
      });
    });
    return pts;
  }

  // Đường ống cong nối 2 ô không kề nhau (bể thông nhau qua ống dẫn)
  _pipePath(a, b) {
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const dist = Math.hypot(dx, dy) || 1;
    const mx = (a.cx + b.cx) / 2;
    const my = (a.cy + b.cy) / 2;
    let nx = -dy / dist;
    let ny = dx / dist;
    if (nx * (mx - 270) + ny * (my - 270) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const bow = Math.min(46, dist * 0.24);
    return `M ${a.cx.toFixed(2)} ${a.cy.toFixed(2)} Q ${(mx + nx * bow).toFixed(2)} ${(my + ny * bow).toFixed(2)} ${b.cx.toFixed(2)} ${b.cy.toFixed(2)}`;
  }

  // Dựng (và cache) cấu trúc các vòng bể thông nhau của một mặt xoay
  _getRings(face) {
    if (!this._ringCache) this._ringCache = {};
    if (this._ringCache[face]) return this._ringCache[face];

    const cycles = MOVE_CYCLES[face];
    const defs = MOVE_RINGS[face];
    if (!cycles || !defs || !this.cellMeta) return null;

    const unit = (ax, ay, bx, by) => {
      const dx = bx - ax;
      const dy = by - ay;
      const l = Math.hypot(dx, dy) || 1;
      return [dx / l, dy / l];
    };

    const rings = defs.map((keys) => {
      const N = keys.length;
      const cells = keys.map((k) => ({
        key: k,
        face: k[0],
        idx: Number(k[1]),
        meta: this.cellMeta[k[0]] && this.cellMeta[k[0]][Number(k[1])]
      }));
      if (cells.some((c) => !c.meta)) return null;

      // Bước dịch cơ bản (theo số ô) của vòng, suy ra từ chu trình hoán vị đã kiểm chứng
      const cyc = cycles.find((c) => c.includes(keys[0]));
      if (!cyc) return null;
      const nextKey = cyc[(cyc.indexOf(keys[0]) + 1) % 4];
      let s1 = keys.indexOf(nextKey);
      if (s1 < 0) return null;
      if (s1 > N / 2) s1 -= N;

      // Thể tích mỗi bể = diện tích ô
      const vols = cells.map((c) => {
        const m = c.meta;
        return 0.5 * (m.rOut * m.rOut - m.rIn * m.rIn) * ((m.endDeg - m.startDeg) * Math.PI / 180);
      });
      const { X, T } = ringLayout(vols);

      const adjNext = cells.map((c, i) => this._cellsAdjacent(c.meta, cells[(i + 1) % N].meta));

      // Hướng dòng chảy cục bộ trong từng ô + đoạn gradient phủ hết ô theo hướng đó
      cells.forEach((c, i) => {
        const prev = cells[(i - 1 + N) % N];
        const next = cells[(i + 1) % N];
        const hasPrev = adjNext[(i - 1 + N) % N];
        const hasNext = adjNext[i];
        let dx = 0;
        let dy = 0;
        if (hasPrev) {
          const u = unit(prev.meta.cx, prev.meta.cy, c.meta.cx, c.meta.cy);
          dx += u[0];
          dy += u[1];
        }
        if (hasNext) {
          const u = unit(c.meta.cx, c.meta.cy, next.meta.cx, next.meta.cy);
          dx += u[0];
          dy += u[1];
        }
        let l = Math.hypot(dx, dy);
        if (l < 0.25) {
          let u;
          if (hasNext) u = unit(c.meta.cx, c.meta.cy, next.meta.cx, next.meta.cy);
          else if (hasPrev) u = unit(prev.meta.cx, prev.meta.cy, c.meta.cx, c.meta.cy);
          else {
            const rx = c.meta.cx - 270;
            const ry = c.meta.cy - 270;
            const rl = Math.hypot(rx, ry) || 1;
            u = [-ry / rl, rx / rl];
          }
          dx = u[0];
          dy = u[1];
          l = Math.hypot(dx, dy) || 1;
        }
        dx /= l;
        dy /= l;

        let tmin = Infinity;
        let tmax = -Infinity;
        this._cellOutlinePoints(c.meta).forEach((p) => {
          const t = (p[0] - c.meta.cx) * dx + (p[1] - c.meta.cy) * dy;
          if (t < tmin) tmin = t;
          if (t > tmax) tmax = t;
        });
        if (tmax - tmin < 4) {
          tmin -= 2;
          tmax += 2;
        }
        c.grad = {
          x1: c.meta.cx + dx * tmin,
          y1: c.meta.cy + dy * tmin,
          x2: c.meta.cx + dx * tmax,
          y2: c.meta.cy + dy * tmax,
          len: tmax - tmin
        };
      });

      // Ống dẫn cho các cặp ô liên tiếp trong vòng nhưng không kề nhau
      const pipes = [];
      cells.forEach((c, i) => {
        if (adjNext[i]) return;
        pipes.push({ from: i, d: this._pipePath(c.meta, cells[(i + 1) % N].meta) });
      });

      return { N, cells, s1, vols, X, T, pipes, adjNext };
    });

    const result = rings.some((r) => !r) ? null : rings;
    this._ringCache[face] = result;
    return result;
  }

  // Hiệu ứng Nước Chảy: vòng bể thông nhau, nước màu bị ép trôi qua các vách cố định
  animateLiquidMove(move, duration = 160, wasRunning = false) {
    if (!move || !this.cellElements || !this.cellMeta) return;
    if (!this.container || this.container.offsetParent === null) return; // bản đồ đang ẩn

    const face = move[0].toUpperCase();
    const step = move.includes('2') ? 2 : (move.includes("'") ? 3 : 1);
    const cycles = MOVE_CYCLES[face];
    const rings = this._getRings(face);
    if (!cycles || !rings) {
      this.update();
      return;
    }

    // Chạy chậm để nhìn rõ dòng nước; nếu nước trước đó còn đang chảy (chuỗi nước đi nhanh) thì chảy nhanh theo nhịp
    const liquidDur = wasRunning
      ? Math.max(90, Math.round(duration * 1.1))
      : Math.max(Math.round(duration * 2.6), 780);
    const isLite = liquidDur < 260;
    this.highlightMove(move, Math.min(liquidDur, 500));

    // Chữ ký trạng thái sau khi xoay (để giữ nước chảy khi mô hình 3D chốt xong trước)
    const after = {};
    FACE_SIG_ORDER.forEach((f) => {
      after[f] = [...(this.state.faces[f] || [])];
    });
    cycles.forEach((cyc) => {
      for (let i = 0; i < 4; i++) {
        const from = cyc[i];
        const to = cyc[(i + step) % 4];
        after[to[0]][Number(to[1])] = this.state.faces[from[0]][Number(from[1])];
      }
    });
    this._liquidTargetSig = FACE_SIG_ORDER.map((f) => after[f].join('')).join('');
    this.liquidRunning = true;
    this._liquidHold = false;

    const svgNS = 'http://www.w3.org/2000/svg';
    const seq = ++this._animSeq;
    const crestCache = {};
    const crestOf = (c) => crestCache[c] || (crestCache[c] = blendHexWithWhite(c, 0.4));
    const softCrestCache = {};
    const softCrestOf = (c) => softCrestCache[c] || (softCrestCache[c] = blendHexWithWhite(c, 0.22));

    const states = rings.map((ring, rIdx) => {
      const N = ring.N;
      const s = step === 2 ? 2 * ring.s1 : (step === 3 ? -ring.s1 : ring.s1);
      const colors = ring.cells.map((c) => FACE_COLORS[this.state.faces[c.face][c.idx]] || '#334155');
      const Xt = ringTargets(ring.X, ring.T, s);

      const grads = ring.cells.map((c, i) => {
        const g = document.createElementNS(svgNS, 'linearGradient');
        g.setAttribute('id', `liq-g-${seq}-${rIdx}-${i}`);
        g.setAttribute('gradientUnits', 'userSpaceOnUse');
        g.setAttribute('x1', c.grad.x1.toFixed(2));
        g.setAttribute('y1', c.grad.y1.toFixed(2));
        g.setAttribute('x2', c.grad.x2.toFixed(2));
        g.setAttribute('y2', c.grad.y2.toFixed(2));
        this.animDefs.appendChild(g);

        const fill = document.createElementNS(svgNS, 'path');
        fill.setAttribute('d', c.meta.pathD);
        fill.setAttribute('fill', `url(#liq-g-${seq}-${rIdx}-${i})`);
        fill.setAttribute('stroke', '#090d16');
        fill.setAttribute('stroke-width', '1.5');
        this.liquidFillGroup.appendChild(fill);
        return g;
      });

      // Vệt dòng chảy mảnh chạy dọc theo các ngăn kề nhau (thấy rõ hướng trôi kể cả khi các ô đồng màu)
      const streaks = [];
      if (!isLite) {
        const adj = ring.adjNext || [];
        const allClosed = adj.length === N && adj.every(Boolean);
        const buildStreakPath = (indices, closed) => {
          const dStr = indices.map((idx, k) => {
            const m = ring.cells[idx].meta;
            return `${k === 0 ? 'M' : 'L'} ${m.cx.toFixed(1)} ${m.cy.toFixed(1)}`;
          }).join(' ') + (closed ? ' Z' : '');
          const sp = document.createElementNS(svgNS, 'path');
          sp.setAttribute('d', dStr);
          sp.setAttribute('fill', 'none');
          sp.setAttribute('stroke', '#ffffff');
          sp.setAttribute('stroke-width', N === 8 ? '2.4' : '1.9');
          sp.setAttribute('stroke-dasharray', N === 8 ? '9 14' : '7 15');
          sp.setAttribute('stroke-linecap', 'round');
          sp.setAttribute('opacity', '0');
          this.animGroup.appendChild(sp);
          streaks.push(sp);
        };

        if (allClosed) {
          buildStreakPath(Array.from({ length: N }, (_, i) => i), true);
        } else {
          const breakIdx = adj.findIndex((ok) => !ok);
          const start = breakIdx >= 0 ? (breakIdx + 1) % N : 0;
          let run = [];
          for (let stepIdx = 0; stepIdx < N; stepIdx++) {
            const idx = (start + stepIdx) % N;
            run.push(idx);
            if (!adj[idx]) {
              if (run.length >= 2) buildStreakPath(run, false);
              run = [];
            }
          }
          if (run.length >= 2) buildStreakPath(run, false);
        }
      }

      const pipes = ring.pipes.map((p) => {
        const wrap = document.createElementNS(svgNS, 'g');
        const tube = document.createElementNS(svgNS, 'path');
        tube.setAttribute('d', p.d);
        tube.setAttribute('fill', 'none');
        tube.setAttribute('stroke', '#0b1220');
        tube.setAttribute('stroke-width', isLite ? '5' : '6.5');
        tube.setAttribute('stroke-linecap', 'round');
        const water = document.createElementNS(svgNS, 'path');
        water.setAttribute('d', p.d);
        water.setAttribute('fill', 'none');
        water.setAttribute('stroke-width', isLite ? '3' : '3.8');
        water.setAttribute('stroke-linecap', 'round');
        wrap.appendChild(tube);
        wrap.appendChild(water);
        let shine = null;
        if (!isLite) {
          shine = document.createElementNS(svgNS, 'path');
          shine.setAttribute('d', p.d);
          shine.setAttribute('fill', 'none');
          shine.setAttribute('stroke', '#ffffff');
          shine.setAttribute('stroke-width', '1.8');
          shine.setAttribute('stroke-linecap', 'round');
          shine.setAttribute('stroke-dasharray', '5 13');
          wrap.appendChild(shine);
        }
        wrap.setAttribute('opacity', '0');
        this.animGroup.appendChild(wrap);
        return { from: p.from, wrap, water, shine };
      });

      return { ring, N, s, colors, Xt, grads, pipes, streaks };
    });

    // Xoáy nước 3 cánh có hướng quay tại ô tâm mặt đang xoay + gợn sóng đồng màu
    const ripples = [];
    let vortex = null;
    if (!isLite && face !== 'D') {
      const cm = this.cellMeta[face] && this.cellMeta[face][4];
      const ring8State = states.find((st) => st.N === 8);
      if (cm) {
        if (ring8State && ring8State.ring.cells.length >= 2) {
          const p0 = ring8State.ring.cells[0].meta;
          const p1 = ring8State.ring.cells[1].meta;
          const cross = (p0.cx - cm.cx) * (p1.cy - cm.cy) - (p0.cy - cm.cy) * (p1.cx - cm.cx);
          const spinSign = (cross >= 0 ? 1 : -1) * (ring8State.s >= 0 ? 1 : -1);
          const outerG = document.createElementNS(svgNS, 'g');
          outerG.setAttribute('transform', `translate(${cm.cx.toFixed(1)}, ${cm.cy.toFixed(1)})`);
          const spinG = document.createElementNS(svgNS, 'g');
          spinG.setAttribute('opacity', '0');
          const vr = face === 'U' ? 24 : 15.5;
          for (let k = 0; k < 3; k++) {
            const a0 = k * ((2 * Math.PI) / 3);
            const a1 = a0 - spinSign * 0.48;
            const a2 = a0 - spinSign * 1.08;
            const x0 = 3.2 * Math.cos(a0);
            const y0 = 3.2 * Math.sin(a0);
            const x1 = vr * 0.62 * Math.cos(a1);
            const y1 = vr * 0.62 * Math.sin(a1);
            const x2 = vr * Math.cos(a2);
            const y2 = vr * Math.sin(a2);
            const arm = document.createElementNS(svgNS, 'path');
            arm.setAttribute('d', `M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${x1.toFixed(1)} ${y1.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
            arm.setAttribute('fill', 'none');
            arm.setAttribute('stroke', '#ffffff');
            arm.setAttribute('stroke-width', face === 'U' ? '2.4' : '2.0');
            arm.setAttribute('stroke-linecap', 'round');
            spinG.appendChild(arm);
          }
          const eye = document.createElementNS(svgNS, 'circle');
          eye.setAttribute('cx', '0');
          eye.setAttribute('cy', '0');
          eye.setAttribute('r', '2.5');
          eye.setAttribute('fill', '#ffffff');
          spinG.appendChild(eye);
          outerG.appendChild(spinG);
          this.animGroup.appendChild(outerG);
          vortex = { el: spinG, spinSign, totalDeg: step === 2 ? 180 : 90 };
        }

        const c = document.createElementNS(svgNS, 'circle');
        c.setAttribute('cx', cm.cx.toFixed(2));
        c.setAttribute('cy', cm.cy.toFixed(2));
        c.setAttribute('r', '6');
        c.setAttribute('fill', 'none');
        c.setAttribute('stroke', '#ffffff');
        c.setAttribute('stroke-width', '1.6');
        c.setAttribute('opacity', '0');
        this.animGroup.appendChild(c);
        ripples.push(c);
      }
    }

    const startTime = performance.now();

    const render = (progress, now) => {
      // Làm mượt kiểu sin: khởi động nhẹ, chảy đều, giảm tốc êm khi nước ổn định
      const e = (1 - Math.cos(Math.PI * progress)) / 2;
      const alpha = progress < 0.1 ? progress / 0.1 : (progress > 0.9 ? (1 - progress) / 0.1 : 1);
      const phase = (now - startTime) * 0.045;

      states.forEach((st) => {
        const { ring, N, s, colors, Xt, grads, pipes, streaks } = st;
        const fr = ringFrame(ring.X, ring.vols, ring.T, Xt, e);

        fr.cells.forEach((segs, k) => {
          const c = ring.cells[k];
          const w = Math.max(0.03, Math.min(0.11, 7 / c.grad.len));
          let html = '';
          let last = 0;
          const push = (off, col) => {
            const o = Math.min(1, Math.max(last, off));
            last = o;
            html += `<stop offset="${(o * 100).toFixed(2)}%" stop-color="${col}"/>`;
          };
          push(0, colors[segs[0].blob]);
          for (let q = 1; q < segs.length; q++) {
            const f = segs[q].f;
            const colA = colors[segs[q - 1].blob];
            const colB = colors[segs[q].blob];
            if (colA === colB) {
              if (!isLite) {
                push(f - w * 0.7, colA);
                push(f, softCrestOf(colA));
                push(f + w * 0.7, colA);
              }
              continue;
            }
            push(f - w, colA);
            if (!isLite) push(f, crestOf(s > 0 ? colA : colB));
            push(f + w, colB);
          }
          push(1, colors[segs[segs.length - 1].blob]);
          grads[k].innerHTML = html;
        });

        const streakOffset = (s > 0 ? -phase * 1.15 : phase * 1.15).toFixed(1);
        const streakOpacity = (alpha * 0.42).toFixed(2);
        streaks.forEach((sp) => {
          sp.setAttribute('stroke-dashoffset', streakOffset);
          sp.setAttribute('opacity', streakOpacity);
        });

        pipes.forEach((p) => {
          const vk = ring.vols[p.from];
          const col = colors[fr.blobAt(ring.X[p.from] + vk - vk * 1e-3)];
          p.water.setAttribute('stroke', col);
          p.wrap.setAttribute('opacity', (alpha * 0.6).toFixed(2));
          if (p.shine) p.shine.setAttribute('stroke-dashoffset', (s > 0 ? -phase : phase).toFixed(1));
        });
      });

      if (vortex) {
        const rot = vortex.spinSign * vortex.totalDeg * e;
        const sc = 0.88 + 0.16 * Math.sin(Math.PI * progress);
        vortex.el.setAttribute('transform', `rotate(${rot.toFixed(1)}) scale(${sc.toFixed(3)})`);
        vortex.el.setAttribute('opacity', (alpha * 0.74).toFixed(2));
      }

      ripples.forEach((c, k) => {
        const ph = (progress * 1.5 + k * 0.5) % 1;
        c.setAttribute('r', (6 + ph * 18).toFixed(2));
        c.setAttribute('opacity', ((1 - ph) * 0.42 * alpha).toFixed(2));
      });
    };

    render(0, startTime);

    const animLoop = (now) => {
      const progress = Math.min(1, (now - startTime) / liquidDur);
      render(progress, now);
      if (progress < 1) {
        this.currentAnim = requestAnimationFrame(animLoop);
        return;
      }
      this.currentAnim = null;
      // Giữ mặt nước ở trạng thái cuối cho đến khi mô hình 3D chốt xong (nếu chưa), rồi mới gỡ lớp nước
      this._liquidHold = true;
      if (this._faceSig() === this._liquidTargetSig) {
        this.update();
      }
    };

    this.currentAnim = requestAnimationFrame(animLoop);
  }

  // Thực thi hoạt họa xoay 60fps mượt mà cho Bia Bắn Tròn Hướng Tâm
  animateMove(move, duration = 160) {
    if (!move || !this.cellElements) return;

    const wasLiquidRunning = this.liquidRunning;
    this.cancelCurrentAnimation();

    if (this.animationMode === 'liquid') {
      this.animateLiquidMove(move, duration, wasLiquidRunning);
      return;
    }

    const spec = this.getMoveSpec(move);
    if (!spec) {
      this.update();
      return;
    }

    // Bật hiệu ứng phát sáng neon
    this.highlightMove(move, duration);

    const rotatingGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    this.animGroup.appendChild(rotatingGroup);

    const elementsToAnimate = [];
    spec.targets.forEach(({ face, idx }) => {
      const el = this.cellElements[face] && this.cellElements[face][idx];
      if (el) {
        elementsToAnimate.push(el);
        const clone = el.cloneNode(true);
        clone.setAttribute('fill', el.getAttribute('fill'));
        clone.setAttribute('stroke', el.getAttribute('stroke') || '#090d16');
        clone.setAttribute('stroke-width', el.getAttribute('stroke-width') || '1.5');
        clone.style.pointerEvents = 'none';
        rotatingGroup.appendChild(clone);
        el.style.opacity = '0';
      }
    });

    this.currentAnimElements = elementsToAnimate;

    const { center, targetAngle } = spec;
    const startTime = performance.now();

    const animLoop = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Easing quad mượt mà đồng bộ với Mandala
      const ease = progress < 0.5
        ? 2 * progress * progress
        : -1 + (4 - 2 * progress) * progress;

      const curAngle = targetAngle * ease;
      rotatingGroup.setAttribute('transform', `rotate(${curAngle.toFixed(2)}, ${center.x}, ${center.y})`);

      if (progress < 1) {
        this.currentAnim = requestAnimationFrame(animLoop);
      } else {
        this.currentAnim = null;
        this.animGroup.innerHTML = '';
        if (this.currentAnimElements) {
          this.currentAnimElements.forEach(el => {
            if (el) el.style.opacity = '1';
          });
          this.currentAnimElements = null;
        }
        this.update();
      }
    };

    this.currentAnim = requestAnimationFrame(animLoop);
  }
}
