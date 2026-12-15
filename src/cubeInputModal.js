// Cửa sổ Nhập Trạng Thái Rubik Ngoài Đời Thực
// Hỗ trợ:
// 1. Tự nhảy ô (Auto-Advance) + Chổi tô màu (Brush Drag) + Tự điền nốt màu thứ 6
// 2. Bảng màu Đời thực (Vàng-Trắng-Lá-Dương-Đỏ-Cam) song song với Cyber
// 3. Kiểm tra hợp lệ toán học thời gian thực (48 ô, 8 góc, 12 cạnh, parity, twist, flip)
// 4. Dán chuỗi công thức ký hiệu (R U F' D2...) để dựng nhanh thế cờ

import {
  FACE_COLORS,
  getColorPalette,
  validateFacelets,
  parseMoveNotation,
  parseCubeJson,
  getAiCubePrompt,
  buildAiFixPrompt,
} from './rubikState.js';
import { i18n } from './i18n.js';

const FACE_ORDER_KEYS = ['U', 'R', 'F', 'D', 'L', 'B'];
const CENTER_INDEX_MAP = { 4: 'U', 13: 'R', 22: 'F', 31: 'D', 40: 'L', 49: 'B' };

// Vị trí các mặt trên sơ đồ chữ thập 4 cột x 3 hàng
const NET_FACES = [
  { key: 'U', offset: 0, gridCol: 2, gridRow: 1 },
  { key: 'L', offset: 36, gridCol: 1, gridRow: 2 },
  { key: 'F', offset: 18, gridCol: 2, gridRow: 2 },
  { key: 'R', offset: 9, gridCol: 3, gridRow: 2 },
  { key: 'B', offset: 45, gridCol: 4, gridRow: 2 },
  { key: 'D', offset: 27, gridCol: 2, gridRow: 3 },
];

// Thứ tự điền tự động thuận tay theo vòng xoay ngang mặt bên rồi đáy
const CURSOR_FACE_SEQUENCE = [
  { key: 'U', offset: 0 },
  { key: 'F', offset: 18 },
  { key: 'R', offset: 9 },
  { key: 'B', offset: 45 },
  { key: 'L', offset: 36 },
  { key: 'D', offset: 27 },
];

// Thứ tự 6 nút màu bấm nhanh (phím 1-6)
const PALETTE_ORDER = ['U', 'F', 'R', 'B', 'L', 'D'];

export class CubeInputModal {
  constructor({ state, onApplyFacelets, onApplyMoves, onPaletteChange }) {
    this.state = state;
    this.onApplyFacelets = onApplyFacelets;
    this.onApplyMoves = onApplyMoves;
    this.onPaletteChange = onPaletteChange;

    this.isOpen = false;
    this.activeTab = 'paint'; // 'paint' | 'notation' | 'json'
    this.jsonCaptureMode = '6photo'; // '6photo' | '2photo'
    this.inputMode = 'auto'; // 'auto' | 'brush'
    this.selectedColor = 'U';
    this.isPointerDown = false;
    this._strokeSaved = false;
    this.history = [];
    this.lastAutoFillBanner = '';

    this.cursorOrder = [];
    for (const f of CURSOR_FACE_SEQUENCE) {
      for (let i = 0; i < 9; i++) {
        if (i !== 4) this.cursorOrder.push(f.offset + i);
      }
    }
    this.cursorIdx = 0;
    this.grid = Array(54).fill(null);

    this.initElements();
    this.buildNetCells();
    this.bindEvents();
  }

  initElements() {
    this.modalEl = document.getElementById('cube-input-modal');
    this.btnClose = document.getElementById('btn-close-cube-input');
    this.btnTabPaint = document.getElementById('btn-input-tab-paint');
    this.btnTabNotation = document.getElementById('btn-input-tab-notation');
    this.btnTabJson = document.getElementById('btn-input-tab-json');
    this.tabPaintBody = document.getElementById('cube-input-paint-tab');
    this.tabNotationBody = document.getElementById('cube-input-notation-tab');
    this.tabJsonBody = document.getElementById('cube-input-json-tab');

    this.btnPaletteReal = document.getElementById('btn-modal-palette-real');
    this.btnPaletteCyber = document.getElementById('btn-modal-palette-cyber');
    this.paletteHintBar = document.getElementById('modal-palette-hint');
    this.btnSwitchRealQuick = document.getElementById('btn-switch-real-quick');

    this.btnModeAuto = document.getElementById('btn-input-mode-auto');
    this.btnModeBrush = document.getElementById('btn-input-mode-brush');
    this.orientationGuide = document.getElementById('modal-orientation-guide');

    this.netContainer = document.getElementById('cube-input-net');
    this.paletteContainer = document.getElementById('cube-input-palette');
    this.validationEl = document.getElementById('cube-input-validation');

    this.btnUndo = document.getElementById('btn-cube-input-undo');
    this.btnClear = document.getElementById('btn-cube-input-clear');
    this.btnLoadCurrent = document.getElementById('btn-cube-input-current');
    this.btnLoadSolved = document.getElementById('btn-cube-input-solved');
    this.btnApplyPaint = document.getElementById('btn-apply-cube-input');

    // Tab dán chuỗi công thức
    this.notationTextarea = document.getElementById('input-move-notation');
    this.chkNotationFromSolved = document.getElementById('chk-notation-from-solved');
    this.notationValidationEl = document.getElementById('notation-validation-msg');
    this.btnApplyNotation = document.getElementById('btn-apply-notation');
    this.presetBtns = document.querySelectorAll('.notation-preset-btn');

    // Tab AI JSON
    this.btnJsonMode6 = document.getElementById('btn-json-mode-6photo');
    this.btnJsonMode2 = document.getElementById('btn-json-mode-2photo');
    this.guide6PhotoEl = document.getElementById('ai-guide-6photo');
    this.guide2PhotoEl = document.getElementById('ai-guide-2photo');
    this.btnCopyAiPrompt = document.getElementById('btn-copy-ai-prompt');
    this.promptPreviewText = document.getElementById('ai-prompt-preview-text');
    this.btnPasteCubeJson = document.getElementById('btn-paste-cube-json');
    this.btnClearCubeJson = document.getElementById('btn-clear-cube-json');
    this.jsonTextarea = document.getElementById('input-cube-json');
    this.jsonValidationEl = document.getElementById('json-validation-msg');
    this.btnCopyFixPrompt = document.getElementById('btn-copy-ai-fix-prompt');
    this.btnJsonToPaint = document.getElementById('btn-json-to-paint');
    this.btnApplyJson = document.getElementById('btn-apply-json');
    this.lastJsonResult = null;
  }

  buildNetCells() {
    if (!this.netContainer || !this.paletteContainer) return;

    this.netContainer.innerHTML = '';
    this.cellEls = Array(54);
    this.faceLabelEls = {};

    for (const faceDef of NET_FACES) {
      const faceBox = document.createElement('div');
      faceBox.className = 'input-face-grid';
      faceBox.style.gridColumn = String(faceDef.gridCol);
      faceBox.style.gridRow = String(faceDef.gridRow);

      const labelEl = document.createElement('span');
      labelEl.className = 'input-face-badge';
      labelEl.textContent = faceDef.key;
      faceBox.appendChild(labelEl);
      this.faceLabelEls[faceDef.key] = labelEl;

      for (let localIdx = 0; localIdx < 9; localIdx++) {
        const globalIdx = faceDef.offset + localIdx;
        const isCenter = localIdx === 4;

        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = isCenter ? 'input-cell input-cell-center' : 'input-cell';
        cell.setAttribute('data-idx', String(globalIdx));
        if (isCenter) {
          const dot = document.createElement('span');
          dot.className = 'input-center-dot';
          dot.textContent = faceDef.key;
          cell.appendChild(dot);
        }

        cell.addEventListener('pointerdown', (e) => {
          if (isCenter) return;
          e.preventDefault();
          this.isPointerDown = true;
          this.handleCellInteract(globalIdx, true);
        });

        cell.addEventListener('pointerenter', () => {
          if (isCenter || !this.isPointerDown) return;
          if (this.inputMode === 'brush') {
            this.handleCellInteract(globalIdx, false);
          }
        });

        cell.addEventListener('contextmenu', (e) => {
          if (isCenter) return;
          e.preventDefault();
          this.clearSingleCell(globalIdx);
        });

        faceBox.appendChild(cell);
        this.cellEls[globalIdx] = cell;
      }

      this.netContainer.appendChild(faceBox);
    }

    // Dựng 6 nút bảng màu bấm nhanh
    this.paletteContainer.innerHTML = '';
    this.paletteBtnEls = {};
    PALETTE_ORDER.forEach((colorKey, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-color-btn';
      btn.setAttribute('data-color', colorKey);
      btn.innerHTML = `
        <span class="palette-swatch"></span>
        <span class="palette-meta">
          <span class="palette-name"></span>
          <span class="palette-count">1/9</span>
        </span>
        <span class="palette-hotkey">${idx + 1}</span>
      `;
      btn.addEventListener('click', () => this.handleColorClick(colorKey));
      this.paletteContainer.appendChild(btn);
      this.paletteBtnEls[colorKey] = btn;
    });
  }

  bindEvents() {
    if (!this.modalEl) return;

    window.addEventListener('pointerup', () => {
      this.isPointerDown = false;
      this._strokeSaved = false;
    });

    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => this.close());
    }

    this.modalEl.addEventListener('click', (e) => {
      if (e.target === this.modalEl) this.close();
    });

    if (this.btnTabPaint) {
      this.btnTabPaint.addEventListener('click', () => this.setTab('paint'));
    }
    if (this.btnTabNotation) {
      this.btnTabNotation.addEventListener('click', () => this.setTab('notation'));
    }
    if (this.btnTabJson) {
      this.btnTabJson.addEventListener('click', () => this.setTab('json'));
    }

    if (this.btnPaletteReal) {
      this.btnPaletteReal.addEventListener('click', () => this.switchPalette('real'));
    }
    if (this.btnPaletteCyber) {
      this.btnPaletteCyber.addEventListener('click', () => this.switchPalette('cyber'));
    }
    if (this.btnSwitchRealQuick) {
      this.btnSwitchRealQuick.addEventListener('click', () => this.switchPalette('real'));
    }

    if (this.btnModeAuto) {
      this.btnModeAuto.addEventListener('click', () => this.setInputMode('auto'));
    }
    if (this.btnModeBrush) {
      this.btnModeBrush.addEventListener('click', () => this.setInputMode('brush'));
    }

    if (this.btnUndo) {
      this.btnUndo.addEventListener('click', () => this.undo());
    }
    if (this.btnClear) {
      this.btnClear.addEventListener('click', () => this.clearOuterCells());
    }
    if (this.btnLoadCurrent) {
      this.btnLoadCurrent.addEventListener('click', () => this.loadCurrentCube());
    }
    if (this.btnLoadSolved) {
      this.btnLoadSolved.addEventListener('click', () => this.loadSolvedCube());
    }
    if (this.btnApplyPaint) {
      this.btnApplyPaint.addEventListener('click', () => this.submitPaintedCube());
    }

    if (this.notationTextarea) {
      this.notationTextarea.addEventListener('input', () => this.renderNotationValidation());
    }
    if (this.presetBtns) {
      this.presetBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const presetType = btn.getAttribute('data-preset');
          let movesText = btn.getAttribute('data-moves') || '';
          if (presetType === 'random20' && this.state) {
            movesText = this.state.generateScramble(20).join(' ');
          }
          if (this.notationTextarea) {
            this.notationTextarea.value = movesText;
            this.renderNotationValidation();
          }
        });
      });
    }
    if (this.btnApplyNotation) {
      this.btnApplyNotation.addEventListener('click', () => this.submitNotationMoves());
    }

    if (this.btnJsonMode6) {
      this.btnJsonMode6.addEventListener('click', () => this.setJsonCaptureMode('6photo'));
    }
    if (this.btnJsonMode2) {
      this.btnJsonMode2.addEventListener('click', () => this.setJsonCaptureMode('2photo'));
    }
    if (this.btnCopyAiPrompt) {
      this.btnCopyAiPrompt.addEventListener('click', () => this.copyAiPrompt());
    }
    if (this.btnCopyFixPrompt) {
      this.btnCopyFixPrompt.addEventListener('click', () => this.copyAiFixPrompt());
    }
    if (this.btnPasteCubeJson) {
      this.btnPasteCubeJson.addEventListener('click', () => this.pasteCubeJson());
    }
    if (this.btnClearCubeJson) {
      this.btnClearCubeJson.addEventListener('click', () => {
        if (this.jsonTextarea) {
          this.jsonTextarea.value = '';
          this.renderJsonValidation();
          this.jsonTextarea.focus();
        }
      });
    }
    if (this.jsonTextarea) {
      this.jsonTextarea.addEventListener('input', () => this.renderJsonValidation());
    }
    if (this.btnJsonToPaint) {
      this.btnJsonToPaint.addEventListener('click', () => this.loadJsonToPaint());
    }
    if (this.btnApplyJson) {
      this.btnApplyJson.addEventListener('click', () => this.submitJsonCube());
    }

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
        return;
      }
      if (this.activeTab !== 'paint') return;
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        this.undo();
        return;
      }

      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 6) {
        e.preventDefault();
        this.handleColorClick(PALETTE_ORDER[num - 1]);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        this.stepBackAutoCursor();
      }
    });
  }

  open() {
    if (!this.modalEl) return;
    this.isOpen = true;
    this._strokeSaved = false;
    this.history = [];
    this.modalEl.style.display = 'flex';
    this.setTab('paint');
    this.clearOuterCells(false);
    this.syncPaletteButtons();
    this.setJsonCaptureMode(this.jsonCaptureMode);
    this.renderNotationValidation();
    this.renderJsonValidation();
  }

  close() {
    if (!this.modalEl) return;
    this.isOpen = false;
    this.isPointerDown = false;
    this._strokeSaved = false;
    this.modalEl.style.display = 'none';
  }

  pushHistory() {
    this.history.push({
      grid: [...this.grid],
      cursorIdx: this.cursorIdx,
      selectedColor: this.selectedColor,
    });
    if (this.history.length > 100) {
      this.history.shift();
    }
  }

  undo() {
    if (this.history.length === 0) return;
    const prev = this.history.pop();
    this.grid = [...prev.grid];
    this.cursorIdx = prev.cursorIdx;
    this.selectedColor = prev.selectedColor;
    this.lastAutoFillBanner = '';
    this.renderAll();
  }

  setTab(tab) {
    this.activeTab = tab === 'notation' ? 'notation' : (tab === 'json' ? 'json' : 'paint');
    if (this.btnTabPaint) this.btnTabPaint.classList.toggle('active', this.activeTab === 'paint');
    if (this.btnTabNotation) this.btnTabNotation.classList.toggle('active', this.activeTab === 'notation');
    if (this.btnTabJson) this.btnTabJson.classList.toggle('active', this.activeTab === 'json');
    if (this.tabPaintBody) this.tabPaintBody.style.display = this.activeTab === 'paint' ? 'flex' : 'none';
    if (this.tabNotationBody) this.tabNotationBody.style.display = this.activeTab === 'notation' ? 'flex' : 'none';
    if (this.tabJsonBody) this.tabJsonBody.style.display = this.activeTab === 'json' ? 'flex' : 'none';
  }

  setInputMode(mode) {
    this.inputMode = mode === 'brush' ? 'brush' : 'auto';
    if (this.btnModeAuto) this.btnModeAuto.classList.toggle('active', this.inputMode === 'auto');
    if (this.btnModeBrush) this.btnModeBrush.classList.toggle('active', this.inputMode === 'brush');
    this.renderAll();
  }

  switchPalette(mode) {
    if (this.onPaletteChange) {
      this.onPaletteChange(mode);
    }
    this.syncPaletteButtons();
    this.renderAll();
  }

  syncPaletteButtons() {
    const mode = getColorPalette();
    if (this.btnPaletteReal) this.btnPaletteReal.classList.toggle('active', mode === 'real');
    if (this.btnPaletteCyber) this.btnPaletteCyber.classList.toggle('active', mode === 'cyber');
    if (this.paletteHintBar) {
      this.paletteHintBar.style.display = mode === 'cyber' ? 'flex' : 'none';
    }
  }

  clearOuterCells(recordHistory = true) {
    if (recordHistory) {
      const hasAny = this.grid.some((c, i) => !CENTER_INDEX_MAP[i] && c !== null);
      if (hasAny) this.pushHistory();
    }
    this.grid = Array(54).fill(null);
    for (const [idxStr, key] of Object.entries(CENTER_INDEX_MAP)) {
      this.grid[Number(idxStr)] = key;
    }
    this.cursorIdx = 0;
    this.lastAutoFillBanner = '';
    this.renderAll();
  }

  loadSolvedCube() {
    this.pushHistory();
    const solved = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'.split('');
    this.grid = solved;
    this.cursorIdx = 0;
    this.lastAutoFillBanner = '';
    this.renderAll();
  }

  loadCurrentCube() {
    if (!this.state || !this.state.cube) return;
    this.pushHistory();
    this.grid = this.state.cube.asString().split('');
    this.cursorIdx = 0;
    this.lastAutoFillBanner = '';
    this.renderAll();
  }

  clearSingleCell(globalIdx) {
    if (CENTER_INDEX_MAP[globalIdx]) return;
    if (this.grid[globalIdx] !== null) {
      this.pushHistory();
    }
    this.grid[globalIdx] = null;
    const pos = this.cursorOrder.indexOf(globalIdx);
    if (pos >= 0) this.cursorIdx = pos;
    this.lastAutoFillBanner = '';
    this.renderAll();
  }

  stepBackAutoCursor() {
    if (this.inputMode !== 'auto') return;
    this.pushHistory();
    const curCell = this.cursorOrder[this.cursorIdx];
    if (this.grid[curCell]) {
      this.grid[curCell] = null;
    } else {
      this.cursorIdx = (this.cursorIdx - 1 + this.cursorOrder.length) % this.cursorOrder.length;
      this.grid[this.cursorOrder[this.cursorIdx]] = null;
    }
    this.lastAutoFillBanner = '';
    this.renderAll();
  }

  handleCellInteract(globalIdx) {
    if (CENTER_INDEX_MAP[globalIdx]) return;

    if (this.inputMode === 'auto') {
      const pos = this.cursorOrder.indexOf(globalIdx);
      if (pos >= 0) {
        this.cursorIdx = pos;
        this.renderAll();
      }
      return;
    }

    // Chế độ Chổi tô màu (Brush)
    if (this.grid[globalIdx] !== this.selectedColor) {
      if (!this._strokeSaved) {
        this.pushHistory();
        this._strokeSaved = true;
      }
      this.grid[globalIdx] = this.selectedColor;
      this.lastAutoFillBanner = '';
      this.autoFillSixthColor();
    }

    // Nếu màu đang chọn đã đủ 9/9, tự chuyển cọ sang màu kế tiếp chưa đủ 9
    const counts = this.getColorCounts();
    if (counts[this.selectedColor] >= 9) {
      const nextColor = PALETTE_ORDER.find((k) => counts[k] < 9);
      if (nextColor) this.selectedColor = nextColor;
    }

    this.renderAll();
  }

  handleColorClick(colorKey) {
    this.selectedColor = colorKey;
    this.lastAutoFillBanner = '';

    if (this.inputMode === 'auto') {
      const targetIdx = this.cursorOrder[this.cursorIdx];
      if (!CENTER_INDEX_MAP[targetIdx]) {
        this.pushHistory();
        this.grid[targetIdx] = colorKey;
      }
      this.autoFillSixthColor();
      this.advanceCursorToNextEmpty();
    }

    this.renderAll();
  }

  advanceCursorToNextEmpty() {
    const len = this.cursorOrder.length;
    for (let step = 1; step <= len; step++) {
      const candidate = (this.cursorIdx + step) % len;
      if (this.grid[this.cursorOrder[candidate]] === null) {
        this.cursorIdx = candidate;
        return;
      }
    }
    this.cursorIdx = (this.cursorIdx + 1) % len;
  }

  getColorCounts() {
    const counts = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
    for (const ch of this.grid) {
      if (ch && counts[ch] !== undefined) counts[ch]++;
    }
    return counts;
  }

  // Tự động điền nốt toàn bộ ô của màu thứ 6 khi 5 màu kia đã đủ 9/9
  autoFillSixthColor() {
    const counts = this.getColorCounts();
    const emptyIndices = [];
    for (let i = 0; i < 54; i++) {
      if (!this.grid[i]) emptyIndices.push(i);
    }
    if (emptyIndices.length === 0) return false;

    const fullColors = FACE_ORDER_KEYS.filter((k) => counts[k] === 9);
    const partialColors = FACE_ORDER_KEYS.filter((k) => counts[k] < 9);
    if (fullColors.length === 5 && partialColors.length === 1) {
      const lastColor = partialColors[0];
      if (9 - counts[lastColor] === emptyIndices.length) {
        for (const idx of emptyIndices) {
          this.grid[idx] = lastColor;
        }
        this.lastAutoFillBanner = i18n.t('modal_input_autofilled', {
          color: this.getColorLabel(lastColor),
        });
        return true;
      }
    }
    return false;
  }

  getColorLabel(colorKey) {
    const isReal = getColorPalette() === 'real';
    if (isReal && (colorKey === 'F' || colorKey === 'B' || colorKey === 'L' || colorKey === 'R')) {
      return i18n.t(`modal_color_real_${colorKey}`);
    }
    return i18n.t(`modal_color_${colorKey}`);
  }

  getFaceName(faceKey) {
    return i18n.t(`modal_face_name_${faceKey}`);
  }

  getActiveCursorFace() {
    const idx = this.cursorOrder[this.cursorIdx];
    const faceIdx = Math.floor(idx / 9);
    return FACE_ORDER_KEYS[faceIdx] || 'U';
  }

  formatValidationError(valRes) {
    if (!valRes || valRes.valid) return '';
    if (valRes.code === 'incomplete') {
      return i18n.t('modal_val_incomplete', { count: valRes.missingCount });
    }
    if (valRes.code === 'count_mismatch') {
      const counts = valRes.counts || this.getColorCounts();
      const over = PALETTE_ORDER.filter((k) => (counts[k] || 0) > 9).map((k) => `${this.getColorLabel(k)} (${counts[k]})`);
      const under = PALETTE_ORDER.filter((k) => (counts[k] || 0) < 9).map((k) => `${this.getColorLabel(k)} (${counts[k]})`);
      return i18n.t('modal_val_count_mismatch', {
        over: over.join(', ') || '—',
        under: under.join(', ') || '—',
      });
    }
    return i18n.t(`modal_val_${valRes.code}`);
  }

  renderAll() {
    if (!this.netContainer) return;

    const str = this.grid.map((c) => c || '.').join('');
    const valRes = validateFacelets(str);
    const badSet = new Set(valRes.badCells || []);
    const activeCellIdx = this.inputMode === 'auto' ? this.cursorOrder[this.cursorIdx] : -1;

    // 1. Cập nhật 54 ô lưới sơ đồ chữ thập
    for (let i = 0; i < 54; i++) {
      const el = this.cellEls[i];
      if (!el) continue;
      const val = this.grid[i];
      if (val) {
        el.style.backgroundColor = FACE_COLORS[val] || '#334155';
        el.classList.remove('is-empty');
        const isLight = val === 'D' || val === 'U';
        el.style.color = isLight ? '#0f172a' : '#ffffff';
      } else {
        el.style.backgroundColor = '';
        el.classList.add('is-empty');
        el.style.color = '#94a3b8';
      }
      el.classList.toggle('active-cursor', i === activeCellIdx);
      el.classList.toggle('cell-error', badSet.has(i));
    }

    // 2. Cập nhật 6 nút màu và bộ đếm 0/9
    const counts = this.getColorCounts();
    PALETTE_ORDER.forEach((key) => {
      const btn = this.paletteBtnEls[key];
      if (!btn) return;
      const swatch = btn.querySelector('.palette-swatch');
      const nameEl = btn.querySelector('.palette-name');
      const countEl = btn.querySelector('.palette-count');
      if (swatch) swatch.style.backgroundColor = FACE_COLORS[key];
      if (nameEl) nameEl.textContent = this.getColorLabel(key);
      const cnt = counts[key];
      if (countEl) {
        countEl.textContent = cnt === 9 ? '9/9 ✓' : `${cnt}/9`;
        countEl.classList.toggle('count-full', cnt === 9);
        countEl.classList.toggle('count-over', cnt > 9);
      }
      btn.classList.toggle('selected', this.inputMode === 'brush' && this.selectedColor === key);
    });

    // 3. Cập nhật chỉ dẫn cầm khối ngoài đời thực
    if (this.orientationGuide) {
      const curFace = this.getActiveCursorFace();
      const baseAnchor = i18n.t('modal_input_anchor_guide', {
        uColor: this.getColorLabel('U'),
        dColor: this.getColorLabel('D'),
      });
      if (this.inputMode === 'auto') {
        const faceHint = i18n.t(`modal_face_hold_${curFace}`, {
          color: this.getColorLabel(curFace),
          fColor: this.getColorLabel('F'),
        });
        this.orientationGuide.innerHTML = `<span class="guide-anchor">${baseAnchor}</span> <span class="guide-sep">•</span> <span class="guide-face">${faceHint}</span>`;
      } else {
        this.orientationGuide.innerHTML = `<span class="guide-anchor">${baseAnchor}</span> <span class="guide-sep">•</span> <span class="guide-face">${i18n.t('modal_brush_guide')}</span>`;
      }
    }

    // 4. Cập nhật thanh kiểm tra hợp lệ & nút Xác nhận
    if (this.validationEl) {
      this.validationEl.classList.remove('status-ok', 'status-err', 'status-warn');
      if (valRes.valid) {
        this.validationEl.classList.add('status-ok');
        const prefix = this.lastAutoFillBanner ? `${this.lastAutoFillBanner} ` : '';
        this.validationEl.textContent = `${prefix}${i18n.t('modal_val_ok')}`;
      } else if (valRes.code === 'incomplete') {
        this.validationEl.classList.add('status-warn');
        this.validationEl.textContent = this.formatValidationError(valRes);
      } else {
        this.validationEl.classList.add('status-err');
        this.validationEl.textContent = this.formatValidationError(valRes);
      }
    }

    if (this.btnApplyPaint) {
      this.btnApplyPaint.disabled = !valRes.valid;
    }
    if (this.btnUndo) {
      this.btnUndo.disabled = this.history.length === 0;
    }
  }

  renderNotationValidation() {
    if (!this.notationTextarea || !this.notationValidationEl) return;
    const raw = this.notationTextarea.value;
    if (!raw.trim()) {
      this.notationValidationEl.className = 'cube-input-validation status-warn';
      this.notationValidationEl.textContent = i18n.t('modal_notation_empty');
      if (this.btnApplyNotation) this.btnApplyNotation.disabled = true;
      return;
    }
    const parsed = parseMoveNotation(raw);
    if (parsed.valid) {
      this.notationValidationEl.className = 'cube-input-validation status-ok';
      this.notationValidationEl.textContent = i18n.t('modal_notation_ok', {
        count: parsed.moves.length,
      });
      if (this.btnApplyNotation) this.btnApplyNotation.disabled = false;
    } else {
      this.notationValidationEl.className = 'cube-input-validation status-err';
      this.notationValidationEl.textContent = i18n.t('modal_notation_invalid', {
        tokens: parsed.invalidTokens.join(', '),
      });
      if (this.btnApplyNotation) this.btnApplyNotation.disabled = true;
    }
  }

  submitPaintedCube() {
    const str = this.grid.map((c) => c || '.').join('');
    const res = validateFacelets(str);
    if (!res.valid) {
      this.renderAll();
      return;
    }
    if (this.onApplyFacelets) {
      this.onApplyFacelets(str);
    }
    this.close();
  }

  submitNotationMoves() {
    if (!this.notationTextarea) return;
    const parsed = parseMoveNotation(this.notationTextarea.value);
    if (!parsed.valid) {
      this.renderNotationValidation();
      return;
    }
    const fromSolved = this.chkNotationFromSolved ? this.chkNotationFromSolved.checked : true;
    if (this.onApplyMoves) {
      this.onApplyMoves(parsed.moves, fromSolved);
    }
    this.close();
  }

  setJsonCaptureMode(mode) {
    this.jsonCaptureMode = mode === '2photo' ? '2photo' : '6photo';
    const is6 = this.jsonCaptureMode === '6photo';
    if (this.btnJsonMode6) this.btnJsonMode6.classList.toggle('active', is6);
    if (this.btnJsonMode2) this.btnJsonMode2.classList.toggle('active', !is6);
    if (this.guide6PhotoEl) this.guide6PhotoEl.style.display = is6 ? 'flex' : 'none';
    if (this.guide2PhotoEl) this.guide2PhotoEl.style.display = is6 ? 'none' : 'flex';
    if (this.jsonTextarea) {
      this.jsonTextarea.placeholder = is6
        ? '{"top":["YYY",...],"front":["GGG",...],...}'
        : '{"photo1":{"top":["YOY","GYG","WYW"],...},"photo2":{...}}';
    }
    this.syncAiPromptPreview();
  }

  syncAiPromptPreview() {
    if (this.promptPreviewText) {
      this.promptPreviewText.textContent = getAiCubePrompt(i18n.getLanguage(), this.jsonCaptureMode);
    }
  }

  async copyTextSafe(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {
        // Fallback below for restricted contexts
      }
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  async copyAiPrompt() {
    const promptText = getAiCubePrompt(i18n.getLanguage(), this.jsonCaptureMode);
    const ok = await this.copyTextSafe(promptText);
    if (ok && this.btnCopyAiPrompt) {
      clearTimeout(this._copyBtnTimer);
      this.btnCopyAiPrompt.textContent = i18n.t('modal_json_copied');
      this._copyBtnTimer = setTimeout(() => {
        if (this.btnCopyAiPrompt) {
          this.btnCopyAiPrompt.textContent = i18n.t('modal_json_copy_prompt');
        }
      }, 1800);
    }
  }

  async copyAiFixPrompt() {
    if (!this.lastJsonResult || !this.lastJsonResult.ok || !this.lastJsonResult.validation) return;
    const fixText = buildAiFixPrompt(
      this.lastJsonResult.validation,
      (k) => this.getColorLabel(k),
      i18n.getLanguage()
    );
    const ok = await this.copyTextSafe(fixText);
    if (ok && this.btnCopyFixPrompt) {
      clearTimeout(this._copyFixTimer);
      this.btnCopyFixPrompt.textContent = i18n.t('modal_json_fix_copied');
      this._copyFixTimer = setTimeout(() => {
        if (this.btnCopyFixPrompt) {
          this.btnCopyFixPrompt.textContent = i18n.t('modal_json_copy_fix');
        }
      }, 1800);
    }
  }

  async pasteCubeJson() {
    if (navigator.clipboard && navigator.clipboard.readText && window.isSecureContext) {
      try {
        const text = await navigator.clipboard.readText();
        if (this.jsonTextarea && text) {
          this.jsonTextarea.value = text;
          this.renderJsonValidation();
          return;
        }
      } catch (e) {
        // Fallback below
      }
    }
    if (this.jsonTextarea) {
      this.jsonTextarea.focus();
    }
    if (this.jsonValidationEl) {
      this.jsonValidationEl.className = 'cube-input-validation status-warn';
      this.jsonValidationEl.textContent = i18n.t('modal_json_paste_manual');
    }
  }

  renderJsonValidation() {
    if (!this.jsonTextarea || !this.jsonValidationEl) return;
    const raw = this.jsonTextarea.value;
    const res = parseCubeJson(raw);
    this.lastJsonResult = res;

    if (this.btnJsonToPaint) {
      this.btnJsonToPaint.classList.remove('btn-fix-in-paint');
      this.btnJsonToPaint.textContent = i18n.t('modal_json_to_paint');
    }
    if (this.btnCopyFixPrompt) {
      this.btnCopyFixPrompt.style.display = 'none';
      this.btnCopyFixPrompt.textContent = i18n.t('modal_json_copy_fix');
    }

    if (!res.ok) {
      if (this.btnApplyJson) this.btnApplyJson.disabled = true;
      if (this.btnJsonToPaint) this.btnJsonToPaint.disabled = true;

      if (res.errorType === 'empty') {
        this.jsonValidationEl.className = 'cube-input-validation status-warn';
        this.jsonValidationEl.textContent = i18n.t('modal_json_empty');
      } else if (res.errorType === 'missing_faces') {
        this.jsonValidationEl.className = 'cube-input-validation status-err';
        this.jsonValidationEl.textContent = i18n.t('modal_json_err_missing_faces');
      } else if (res.errorType === 'invalid_cells') {
        this.jsonValidationEl.className = 'cube-input-validation status-err';
        this.jsonValidationEl.textContent = i18n.t('modal_json_err_invalid_cells', {
          token: res.badToken || '?',
        });
      } else {
        this.jsonValidationEl.className = 'cube-input-validation status-err';
        this.jsonValidationEl.textContent = i18n.t('modal_json_err_syntax');
      }
      return;
    }

    const val = res.validation;
    if (val.valid) {
      this.jsonValidationEl.className = 'cube-input-validation status-ok';
      this.jsonValidationEl.textContent = res.autoFixedOrientation
        ? i18n.t('modal_json_ok_autofixed')
        : i18n.t('modal_json_ok');
      if (this.btnApplyJson) this.btnApplyJson.disabled = false;
      if (this.btnJsonToPaint) this.btnJsonToPaint.disabled = false;
      return;
    }

    // JSON đọc đủ 54 ô nhưng AI nhìn nhầm 1-2 ô màu -> báo rõ lỗi + bật nút bắt AI soi lại & nút sửa trên lưới!
    this.jsonValidationEl.className = 'cube-input-validation status-err';
    const detail = this.formatValidationError(val);
    this.jsonValidationEl.textContent = i18n.t('modal_json_needs_fix', { detail });
    if (this.btnApplyJson) this.btnApplyJson.disabled = true;
    if (this.btnCopyFixPrompt) {
      this.btnCopyFixPrompt.style.display = 'inline-flex';
    }
    if (this.btnJsonToPaint) {
      this.btnJsonToPaint.disabled = false;
      this.btnJsonToPaint.classList.add('btn-fix-in-paint');
      this.btnJsonToPaint.textContent = i18n.t('modal_json_fix_in_paint');
    }
  }

  loadJsonToPaint() {
    if (!this.lastJsonResult || !this.lastJsonResult.ok || !this.lastJsonResult.faceletStr) return;
    this.pushHistory();
    const chars = this.lastJsonResult.faceletStr.split('');
    for (let i = 0; i < 54; i++) {
      this.grid[i] = CENTER_INDEX_MAP[i] ? CENTER_INDEX_MAP[i] : chars[i];
    }
    this.cursorIdx = 0;
    this.lastAutoFillBanner = '';
    if (this.lastJsonResult.usedRealColors && getColorPalette() !== 'real') {
      this.switchPalette('real');
    }
    this.setTab('paint');
    this.renderAll();
  }

  submitJsonCube() {
    if (!this.lastJsonResult || !this.lastJsonResult.ok || !this.lastJsonResult.validation?.valid) {
      this.renderJsonValidation();
      return;
    }
    if (this.lastJsonResult.usedRealColors && getColorPalette() !== 'real') {
      this.switchPalette('real');
    }
    if (this.onApplyFacelets) {
      this.onApplyFacelets(this.lastJsonResult.faceletStr);
    }
    this.close();
  }

  refreshTranslations() {
    if (!this.isOpen) return;
    this.syncPaletteButtons();
    this.syncAiPromptPreview();
    this.renderAll();
    this.renderNotationValidation();
    this.renderJsonValidation();
  }
}
