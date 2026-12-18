import './style.css';
import confetti from 'canvas-confetti';
import { RubikState, FACE_COLORS, FACE_NAMES, setColorPalette, getColorPalette, resolveFocusVisuals } from './src/rubikState.js';
import { Rubik3D } from './src/rubik3d.js';
import { ConcentricMandala } from './src/concentricMandala.js';
import { RadialDartboard } from './src/radialDartboard.js';
import { FormulaTrainer, FORMULAS } from './src/trainer.js';
import { CoachEngine } from './src/coachEngine.js';
import { CubeInputModal } from './src/cubeInputModal.js';
import { SaveSlotsModal, saveAutoSession, loadAutoSession, clearAutoSession, formatElapsedMs } from './src/saveSlotsManager.js';
import { sound } from './src/sound.js';
import { i18n } from './src/i18n.js';

class App {
  constructor() {
    this.state = new RubikState();
    this.moveCount = 0;
    this.timerInterval = null;
    this.timerStartTime = null;
    this.timerElapsedMs = 0;
    this.timerRunning = false;
    this.isScrambled = false;

    this.initElements();
    this.initComponents();
    this.setupEvents();
    this.setupKeybindings();
  }

  initElements() {
    // Menu chọn ngôn ngữ quốc tế
    this.btnLangToggle = document.getElementById('btn-lang-toggle');
    this.langPopover = document.getElementById('lang-popover');
    this.btnCloseLang = document.getElementById('btn-close-lang');
    this.currentLangLabel = document.getElementById('current-lang-label');
    this.langItems = document.querySelectorAll('.lang-item');

    this.canvasContainer = document.getElementById('rubik-canvas');
    this.mandalaContainer = document.getElementById('mandala-container');
    this.dartboardContainer = document.getElementById('dartboard-container');
    this.mandalaViewportsWrapper = document.getElementById('mandala-viewports-wrapper');
    this.tabMandala = document.getElementById('tab-mandala');
    this.tabDartboard = document.getElementById('tab-dartboard');
    this.tabDual = document.getElementById('tab-dual');
    this.btnSwapDual = document.getElementById('btn-swap-dual');
    this.btnDartboardAnim = document.getElementById('btn-dartboard-anim');
    this.btnDartboardSync = document.getElementById('btn-dartboard-sync');
    this.mainLayout = document.querySelector('.main-layout');
    this.layoutSplitter = document.getElementById('layout-splitter');
    this.rightPanel = document.querySelector('.right-panel');
    this.isDualSwapped = (localStorage.getItem('rubik_pref_dual_swapped') === 'true');
    this.mandalaHint = document.getElementById('mandala-hint');

    this.timerEl = document.getElementById('timer-display');
    this.moveCountEl = document.getElementById('move-count');
    this.btnInputCube = document.getElementById('btn-input-cube');
    this.btnSaveSlots = document.getElementById('btn-save-slots');
    this.scrambleBtn = document.getElementById('btn-scramble');
    this.statusBadge = document.getElementById('status-badge');

    // 2 Nút Reset ở hàng giữa
    this.btnResetView = document.getElementById('btn-reset-view');
    this.btnResetRubik = document.getElementById('btn-reset-rubik');

    // Nút Con Mắt & Menu Tùy chọn hiển thị
    this.btnDisplayToggle = document.getElementById('btn-display-toggle');
    this.displayPopover = document.getElementById('display-popover');
    this.btnClosePopover = document.getElementById('btn-close-popover');
    this.chkRubik3D = document.getElementById('chk-rubik-3d');
    this.chkMirrorWalls = document.getElementById('chk-mirror-walls');
    this.chkPieceFocus = document.getElementById('chk-piece-focus');
    this.chkLabels = document.getElementById('chk-labels');
    this.chkStats = document.getElementById('chk-stats');
    this.chkMoveBar = document.getElementById('chk-move-bar');
    this.chkSound = document.getElementById('chk-sound');
    this.chkAutoSolve = document.getElementById('chk-auto-solve');
    this.chkFloatingTurn = document.getElementById('chk-floating-turn');
    this.chkDartboardLiquid = document.getElementById('chk-dartboard-liquid');
    this.chkDartboardSync = document.getElementById('chk-dartboard-sync');
    this.chkRealPalette = document.getElementById('chk-real-palette');
    this.sliderAutoSpeed = document.getElementById('slider-auto-speed');
    this.speedValueBadge = document.getElementById('speed-value-badge');
    this.speedPresetBtns = document.querySelectorAll('.speed-preset-btn[data-speed]');
    this.sliderMirrorDist = document.getElementById('slider-mirror-dist');
    this.mirrorDistBadge = document.getElementById('mirror-dist-badge');
    this.mirrorDistPresetBtns = document.querySelectorAll('.mirror-dist-preset-btn');
    this.splitRatioBadge = document.getElementById('split-ratio-badge');
    this.splitPresetBtns = document.querySelectorAll('.split-preset-btn');
    this.btnMirrorFar = document.getElementById('btn-mirror-far');
    this.btnMirrorNear = document.getElementById('btn-mirror-near');
    this.statsBar = document.getElementById('stats-bar');
    this.quickMoveBar = document.getElementById('quick-move-bar');

    // Tải cấu hình hiển thị từ localStorage
    this.prefs = {
      rubik3D: localStorage.getItem('rubik_pref_rubik3d') !== 'false', // Mặc định bật (true)
      mirrorWalls: localStorage.getItem('rubik_pref_mirror_walls') !== 'false', // Mặc định bật (true)
      pieceFocus: localStorage.getItem('rubik_pref_piece_focus') !== 'false', // Mặc định bật (true)
      labels: localStorage.getItem('rubik_pref_labels') !== 'false',
      stats: localStorage.getItem('rubik_pref_stats') !== 'false',
      moveBar: localStorage.getItem('rubik_pref_moveBar') !== 'false',
      sound: localStorage.getItem('rubik_pref_sound') !== 'false',
      autoSolve: localStorage.getItem('rubik_pref_autoSolve') === 'true', // Mặc định tắt (false)
      floatingTurnGuide: localStorage.getItem('rubik_pref_floating_turn') !== 'false', // Mặc định bật (true)
      dartboardAnim: localStorage.getItem('rubik_pref_dartboard_anim') || 'liquid', // 'liquid' | 'rotate'
      dartboardSync3D: localStorage.getItem('rubik_pref_dartboard_sync3d') !== 'false', // Mặc định bật (true)
      colorPalette: localStorage.getItem('rubik_pref_color_palette') || 'cyber', // 'cyber' | 'real'
      autoSpeed: parseFloat(localStorage.getItem('rubik_pref_auto_speed')) || 1.0,
      mirrorDistance: Math.max(3.8, Math.min(7.5, parseFloat(localStorage.getItem('rubik_pref_mirror_dist')) || 5.15)),
      splitRatio: Math.max(30, Math.min(72, parseFloat(localStorage.getItem('rubik_pref_split_ratio')) || 50)),
    };

    // Áp dụng bảng màu sớm trước khi dựng 3D/2D/Gương
    setColorPalette(this.prefs.colorPalette);

    // Controls học công thức
    this.formulaSelect = document.getElementById('formula-select');
    this.formulaDesc = document.getElementById('formula-desc');
    this.formulaSteps = document.getElementById('formula-steps');
    this.btnStepNext = document.getElementById('btn-step-next');
    this.btnPlayDemo = document.getElementById('btn-play-demo');

    // Tabs chế độ thanh đáy: Gia Sư AI vs Công Thức Mẫu
    this.tabModeCoach = document.getElementById('tab-mode-coach');
    this.tabModeFormula = document.getElementById('tab-mode-formula');
    this.coachPanel = document.getElementById('coach-panel');
    this.formulaPanel = document.getElementById('formula-panel');
    this.coachPedagogyInfo = document.getElementById('coach-pedagogy-info');
    this.formulaPedagogyInfo = document.getElementById('formula-pedagogy-info');

    // Controls Gia Sư AI Coach
    this.coachStageBadge = document.getElementById('coach-stage-badge');
    this.coachCaseName = document.getElementById('coach-case-name');
    this.coachFormulaBadge = document.getElementById('coach-formula-badge');
    this.coachHintText = document.getElementById('coach-hint-text');
    this.coachSteps = document.getElementById('coach-steps');
    this.btnCoachStep = document.getElementById('btn-coach-step');
    this.floatingTurnDock = document.getElementById('floating-turn-dock');
    this.thumbWhyChip = document.getElementById('thumb-why-chip');
    this.thumbMoveCode = document.getElementById('thumb-move-code');
    this.thumbMoveCtx = document.getElementById('thumb-move-ctx');
    this.btnCoachStepInline = document.getElementById('btn-coach-step-inline');
    this.btnCoachStage = document.getElementById('btn-coach-stage');
    this.btnCoachAuto = document.getElementById('btn-coach-auto');
    this.btnCoachUndo = document.getElementById('btn-coach-undo');
    this.btnResetRubikAlt = document.getElementById('btn-reset-rubik-alt');
    if (this.btnCoachUndo) this.btnCoachUndo.disabled = true;

    this.coach = new CoachEngine();
    this.currentCoachMoves = [];
    this.currentCoachBaseMoves = [];
    this.currentCoachSegments = [];
    this.currentCoachStepOffset = 0;
    this.stagePreviewIndex = 0;
    this.activePreviewSnapshot = null;
    this.lastPreviewedChunk = null;
    this.coachUndoStack = [];
    this.currentCoachFormulaId = null;
    this.isAutoSolving = false;
    this.isStageSolving = false;
    this.isScrambling = false;
    this.savedNormalSpeed = 300;
    this.lastCoachStage = 0;
  }

  applyPreferences() {
    // 0. Khối Rubik 3D (Mặc định bật, tắt để trải nghiệm 2D toàn màn hình)
    if (this.prefs.rubik3D) {
      document.body.classList.remove('hide-rubik-3d');
      if (this.rubik3D) this.rubik3D.setVisible(true);
    } else {
      document.body.classList.add('hide-rubik-3d');
      if (this.rubik3D) this.rubik3D.setVisible(false);
    }
    if (this.chkRubik3D) this.chkRubik3D.checked = this.prefs.rubik3D;

    // 0b. Tường gương trong suốt 12 ô (1 Layer)
    if (this.rubik3D && this.rubik3D.setMirrorWallsVisible) {
      this.rubik3D.setMirrorWallsVisible(this.prefs.mirrorWalls);
    }
    if (this.chkMirrorWalls) this.chkMirrorWalls.checked = this.prefs.mirrorWalls;

    // 0c. Làm nổi viên đang giải (3D, Gương & 2D)
    if (this.rubik3D && this.rubik3D.setPieceFocusVisible) {
      this.rubik3D.setPieceFocusVisible(this.prefs.pieceFocus);
    }
    if (this.chkPieceFocus) this.chkPieceFocus.checked = this.prefs.pieceFocus;
    this.syncPieceFocusUI();

    // 1. Nhãn chữ
    if (this.prefs.labels) {
      document.body.classList.remove('icon-only-mode');
    } else {
      document.body.classList.add('icon-only-mode');
    }
    if (this.chkLabels) this.chkLabels.checked = this.prefs.labels;

    // 2. Bộ đếm game
    if (this.statsBar) {
      this.statsBar.classList.toggle('hidden-stats', !this.prefs.stats);
    }
    if (this.chkStats) this.chkStats.checked = this.prefs.stats;

    // 3. Thanh 12 phím xoay
    if (this.quickMoveBar) {
      this.quickMoveBar.classList.toggle('hidden-move-bar', !this.prefs.moveBar);
    }
    if (this.chkMoveBar) this.chkMoveBar.checked = this.prefs.moveBar;

    // 4. Âm thanh
    sound.enabled = this.prefs.sound;
    if (this.chkSound) this.chkSound.checked = this.prefs.sound;

    // 5. Nút Tự Giải Hết (Mặc định ẩn, bật trong popover mắt)
    if (this.btnCoachAuto) {
      this.btnCoachAuto.style.display = this.prefs.autoSolve ? 'inline-flex' : 'none';
    }
    if (this.chkAutoSolve) this.chkAutoSolve.checked = this.prefs.autoSolve;

    // 5b. Nút Xoay Nổi & Lý Giải (Mặc định bật, hiện ở mọi chế độ kể cả 2D & Mẫu)
    document.body.classList.toggle('hide-floating-turn-guide', !this.prefs.floatingTurnGuide);
    if (this.chkFloatingTurn) this.chkFloatingTurn.checked = this.prefs.floatingTurnGuide;
    if (this.floatingTurnDock) {
      const targetHost = this.prefs.rubik3D ? this.canvasContainer : this.mandalaViewportsWrapper;
      if (targetHost && this.floatingTurnDock.parentElement !== targetHost) {
        targetHost.appendChild(this.floatingTurnDock);
      }
    }

    // 6. Hiệu ứng hoạt họa Bản đồ Hướng Tâm & đồng bộ xoay 3D
    this.syncDartboardAnimUI();
    this.syncDartboardOrientationUI();

    // 6b. Bảng màu Đời thực (WCA) vs Cyber
    if (this.chkRealPalette) {
      this.chkRealPalette.checked = (this.prefs.colorPalette === 'real');
    }

    // 7. Tốc độ tự động quay, Khoảng cách gương 3D & Tỉ lệ chia cột
    this.setAutoSpeed(this.prefs.autoSpeed || 1.0);
    this.syncMirrorDistanceUI(false);
    this.applySplitRatio(this.prefs.splitRatio || 50, false);

    localStorage.setItem('rubik_pref_rubik3d', this.prefs.rubik3D);
    localStorage.setItem('rubik_pref_mirror_walls', this.prefs.mirrorWalls);
    localStorage.setItem('rubik_pref_piece_focus', this.prefs.pieceFocus);
    localStorage.setItem('rubik_pref_labels', this.prefs.labels);
    localStorage.setItem('rubik_pref_stats', this.prefs.stats);
    localStorage.setItem('rubik_pref_moveBar', this.prefs.moveBar);
    localStorage.setItem('rubik_pref_sound', this.prefs.sound);
    localStorage.setItem('rubik_pref_autoSolve', this.prefs.autoSolve);
    localStorage.setItem('rubik_pref_floating_turn', this.prefs.floatingTurnGuide);
    localStorage.setItem('rubik_pref_dartboard_anim', this.prefs.dartboardAnim || 'liquid');
    localStorage.setItem('rubik_pref_dartboard_sync3d', String(this.prefs.dartboardSync3D !== false));
    localStorage.setItem('rubik_pref_color_palette', this.prefs.colorPalette || 'cyber');
    localStorage.setItem('rubik_pref_auto_speed', this.prefs.autoSpeed || 1.0);
    localStorage.setItem('rubik_pref_mirror_dist', String(this.prefs.mirrorDistance || 5.15));
    localStorage.setItem('rubik_pref_split_ratio', String(this.prefs.splitRatio || 50));
  }

  initComponents() {
    // 1. Bản đồ 1: 3 Vòng tròn giao thoa phẳng hóa
    this.mandala = new ConcentricMandala('mandala-container', this.state, (move) => {
      this.executeMove(move);
    });

    // 2. Bản đồ 2: Bia bắn Tròn Hướng Tâm (Radial Dartboard)
    this.dartboard = new RadialDartboard('dartboard-container', this.state, (move) => {
      this.executeMove(move);
    });

    // 3. Không gian 3D và 3 Gương phản chiếu (Hỗ trợ click trực tiếp lên khối & gương)
    this.rubik3D = new Rubik3D(
      this.canvasContainer,
      this.state,
      (move) => this.onMoveFinished(move),
      (directMove) => this.executeMove(directMove),
      (move, duration) => this.onMoveStart(move, duration)
    );
    this.rubik3D.onFrontFaceChange = (angleDeg) => {
      if (this.prefs?.dartboardSync3D && this.prefs?.rubik3D) {
        this.dartboard?.setViewRotation(angleDeg);
      }
    };

    // 4. Hệ thống gợi ý & học công thức
    this.trainer = new FormulaTrainer(this.rubik3D, this.mandala, (formula, stepIdx) => {
      this.updateFormulaUI(formula, stepIdx);
    });

    // 5. Cửa sổ Nhập Rubik ngoài đời thực
    this.cubeInputModal = new CubeInputModal({
      state: this.state,
      onApplyFacelets: (faceletStr) => this.applyCustomCubeState({ type: 'facelets', faceletStr }),
      onApplyMoves: (moves, fromSolved) => this.applyCustomCubeState({ type: 'moves', moves, fromSolved }),
      onPaletteChange: (mode) => this.setPaletteMode(mode),
    });

    // 5b. Sổ lưu nhiều thế cờ & Tự lưu phiên chơi (JSON Export/Import)
    this.saveSlotsModal = new SaveSlotsModal({
      getSnapshotContext: () => ({
        facelets: this.state.cube.asString(),
        moveCount: this.moveCount,
        elapsedMs: this.getCurrentElapsedMs(),
        stage: this.currentCoachAnalysis?.stage || 0,
        stageText: this.currentCoachAnalysis?.badgeText || '',
        defaultName: this.currentCoachAnalysis?.caseName || i18n.t('coach_solved_banner'),
      }),
      onLoadSnapshot: (slot) => this.loadSavedSnapshot(slot, false),
      onToast: (msg) => this.showToast(msg),
    });

    // Khởi tạo đa ngôn ngữ i18n
    i18n.init();
    this.updateLanguageUI(i18n.getLanguage());
    i18n.onChange((newLang) => this.onLanguageChange(newLang));

    this.populateFormulaList();
    this.updateAllViews();
    this.updateCoachUI();
    this.applyPreferences();

    // Khởi tạo chế độ xem 2D (3 Vòng Tròn / Hướng Tâm / Song Song)
    const saved2DMode = localStorage.getItem('rubik_pref_2d_mode') || 'mandala';
    this.set2DViewMode(saved2DMode);

    // Tự động khôi phục ván đang chơi dở nếu có
    this.restoreAutoSaveIfAny();
  }

  updateLanguageUI(lang) {
    if (this.currentLangLabel) {
      this.currentLangLabel.textContent = lang.toUpperCase();
    }
    const items = document.querySelectorAll('.lang-item');
    items.forEach(item => {
      item.classList.toggle('active', item.getAttribute('data-lang') === lang);
    });
    if (this.mandalaContainer) {
      this.mandalaContainer.setAttribute('data-view-label', `🪐 ${i18n.t('tab_mandala')}`);
    }
    if (this.dartboardContainer) {
      this.dartboardContainer.setAttribute('data-view-label', `🎯 ${i18n.t('tab_dartboard')}`);
    }
  }

  onLanguageChange(lang) {
    this.updateLanguageUI(lang);
    this.populateFormulaList();
    if (!this.isStageSolving && !this.isAutoSolving) {
      this.currentCoachMoves = [];
      this.currentCoachBaseMoves = [];
      this.currentCoachSegments = [];
      this.currentCoachStepOffset = 0;
      this.updateCoachUI();
    }
    this.syncStageButtonUI();
    this.syncUndoButtonUI();
    this.syncThumbStepButtonUI();
    if (this.mandalaContainer) {
      this.mandalaContainer.setAttribute('data-view-label', `🪐 ${i18n.t('tab_mandala')}`);
    }
    if (this.dartboardContainer) {
      this.dartboardContainer.setAttribute('data-view-label', `🎯 ${i18n.t('tab_dartboard')}`);
    }
    this.syncDartboardAnimUI();
    if (this.cubeInputModal) {
      this.cubeInputModal.refreshTranslations();
    }
    if (this.rubik3D && this.rubik3D.updateMirrorChip) {
      this.rubik3D.updateMirrorChip();
    }
    if (this.state.isSolved()) {
      this.statusBadge.innerHTML = '🟢 <span class="btn-lbl">' + i18n.t('status_solved') + '</span>';
    } else if (this.isScrambled) {
      this.statusBadge.innerHTML = '⏳ <span class="btn-lbl">' + i18n.t('status_solving') + '</span>';
    }
  }

  setupEvents() {
    // Menu Chọn Ngôn Ngữ Quốc Tế
    if (this.btnLangToggle && this.langPopover) {
      this.btnLangToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = this.langPopover.style.display === 'none';
        this.langPopover.style.display = isHidden ? 'block' : 'none';
        if (this.displayPopover) this.displayPopover.style.display = 'none';
      });

      if (this.btnCloseLang) {
        this.btnCloseLang.addEventListener('click', (e) => {
          e.stopPropagation();
          this.langPopover.style.display = 'none';
        });
      }

      this.langItems.forEach(item => {
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const lang = item.getAttribute('data-lang');
          if (lang) {
            i18n.setLanguage(lang);
            this.langPopover.style.display = 'none';
          }
        });
      });

      document.addEventListener('click', (e) => {
        if (!this.langPopover.contains(e.target) && e.target !== this.btnLangToggle && !this.btnLangToggle.contains(e.target)) {
          this.langPopover.style.display = 'none';
        }
      });
    }

    if (this.btnSaveSlots) {
      this.btnSaveSlots.addEventListener('click', () => {
        if (this.langPopover) this.langPopover.style.display = 'none';
        if (this.displayPopover) this.displayPopover.style.display = 'none';
        if (this.saveSlotsModal) this.saveSlotsModal.open();
      });
    }

    if (this.btnInputCube) {
      this.btnInputCube.addEventListener('click', () => {
        if (this.langPopover) this.langPopover.style.display = 'none';
        if (this.displayPopover) this.displayPopover.style.display = 'none';
        if (this.cubeInputModal) this.cubeInputModal.open();
      });
    }

    window.addEventListener('beforeunload', () => this.persistAutoSave());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.persistAutoSave();
    });

    if (this.scrambleBtn) {
      this.scrambleBtn.addEventListener('click', () => this.scramble());
    }

    // 2 Nút Reset ở trung tâm
    if (this.btnResetView) {
      this.btnResetView.addEventListener('click', () => this.rubik3D.resetCamera());
    }
    if (this.btnResetRubik) {
      this.btnResetRubik.addEventListener('click', () => this.resetGame());
    }
    if (this.btnResetRubikAlt) {
      this.btnResetRubikAlt.addEventListener('click', () => this.resetGame());
    }

    // Menu Con Mắt & Tùy chọn giao diện
    if (this.btnDisplayToggle && this.displayPopover) {
      this.btnDisplayToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.langPopover) this.langPopover.style.display = 'none';
        const isHidden = this.displayPopover.style.display === 'none';
        this.displayPopover.style.display = isHidden ? 'block' : 'none';
      });

      if (this.btnClosePopover) {
        this.btnClosePopover.addEventListener('click', (e) => {
          e.stopPropagation();
          this.displayPopover.style.display = 'none';
        });
      }

      document.addEventListener('click', (e) => {
        if (!this.displayPopover.contains(e.target) && e.target !== this.btnDisplayToggle && !this.btnDisplayToggle.contains(e.target)) {
          this.displayPopover.style.display = 'none';
        }
      });
    }

    // Checkbox Tùy chọn giao diện
    if (this.chkRubik3D) {
      this.chkRubik3D.addEventListener('change', (e) => {
        this.prefs.rubik3D = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkMirrorWalls) {
      this.chkMirrorWalls.addEventListener('change', (e) => {
        this.prefs.mirrorWalls = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkPieceFocus) {
      this.chkPieceFocus.addEventListener('change', (e) => {
        this.prefs.pieceFocus = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkLabels) {
      this.chkLabels.addEventListener('change', (e) => {
        this.prefs.labels = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkStats) {
      this.chkStats.addEventListener('change', (e) => {
        this.prefs.stats = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkMoveBar) {
      this.chkMoveBar.addEventListener('change', (e) => {
        this.prefs.moveBar = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkSound) {
      this.chkSound.addEventListener('change', (e) => {
        this.prefs.sound = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkAutoSolve) {
      this.chkAutoSolve.addEventListener('change', (e) => {
        this.prefs.autoSolve = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkFloatingTurn) {
      this.chkFloatingTurn.addEventListener('change', (e) => {
        this.prefs.floatingTurnGuide = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkDartboardLiquid) {
      this.chkDartboardLiquid.addEventListener('change', (e) => {
        this.prefs.dartboardAnim = e.target.checked ? 'liquid' : 'rotate';
        this.applyPreferences();
      });
    }
    if (this.chkDartboardSync) {
      this.chkDartboardSync.addEventListener('change', (e) => {
        this.prefs.dartboardSync3D = e.target.checked;
        this.applyPreferences();
      });
    }
    if (this.chkRealPalette) {
      this.chkRealPalette.addEventListener('change', (e) => {
        this.setPaletteMode(e.target.checked ? 'real' : 'cyber');
      });
    }
    if (this.sliderAutoSpeed) {
      this.sliderAutoSpeed.addEventListener('input', (e) => {
        this.setAutoSpeed(e.target.value);
      });
    }
    if (this.speedPresetBtns) {
      this.speedPresetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          const speed = btn.getAttribute('data-speed');
          this.setAutoSpeed(speed);
        });
      });
    }
    if (this.sliderMirrorDist) {
      this.sliderMirrorDist.addEventListener('input', (e) => {
        this.prefs.mirrorDistance = parseFloat(e.target.value) || 5.15;
        this.syncMirrorDistanceUI(true);
      });
    }
    if (this.mirrorDistPresetBtns) {
      this.mirrorDistPresetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          this.prefs.mirrorDistance = parseFloat(btn.getAttribute('data-dist')) || 5.15;
          this.syncMirrorDistanceUI(true);
        });
      });
    }
    if (this.splitPresetBtns) {
      this.splitPresetBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          const pct = parseFloat(btn.getAttribute('data-split')) || 50;
          this.applySplitRatio(pct, true);
        });
      });
    }
    if (this.layoutSplitter && this.mainLayout) {
      let draggingSplit = false;
      const updateDragSplit = (clientX) => {
        const rect = this.mainLayout.getBoundingClientRect();
        if (!rect.width) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        this.applySplitRatio(pct, false);
      };
      this.layoutSplitter.addEventListener('mousedown', (e) => {
        if (window.innerWidth <= 900 || !this.prefs?.rubik3D) return;
        e.preventDefault();
        draggingSplit = true;
        this.layoutSplitter.classList.add('dragging');
        document.body.classList.add('is-resizing-split');
      });
      window.addEventListener('mousemove', (e) => {
        if (!draggingSplit) return;
        updateDragSplit(e.clientX);
      });
      window.addEventListener('mouseup', () => {
        if (!draggingSplit) return;
        draggingSplit = false;
        this.layoutSplitter.classList.remove('dragging');
        document.body.classList.remove('is-resizing-split');
        this.applySplitRatio(this.prefs?.splitRatio || 50, true);
      });
      this.layoutSplitter.addEventListener('dblclick', () => {
        if (window.innerWidth <= 900 || !this.prefs?.rubik3D) return;
        this.applySplitRatio(50, true);
      });
    }
    if (this.rightPanel && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => this.updateNarrowPanelState());
      ro.observe(this.rightPanel);
    }
    window.addEventListener('resize', () => this.updateNarrowPanelState());

    // Nút phóng to / thu nhỏ góc nhìn 3D & điều chỉnh khoảng cách gương nhanh
    const btnZoomIn = document.getElementById('btn-zoom-in');
    const btnZoomOut = document.getElementById('btn-zoom-out');
    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', () => this.rubik3D.zoom(-1.2));
    }
    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', () => this.rubik3D.zoom(1.2));
    }
    if (this.btnMirrorFar) {
      this.btnMirrorFar.addEventListener('click', () => {
        this.prefs.mirrorDistance = Math.min(7.5, (this.prefs.mirrorDistance || 5.15) + 0.35);
        this.syncMirrorDistanceUI(true);
      });
    }
    if (this.btnMirrorNear) {
      this.btnMirrorNear.addEventListener('click', () => {
        this.prefs.mirrorDistance = Math.max(3.8, (this.prefs.mirrorDistance || 5.15) - 0.35);
        this.syncMirrorDistanceUI(true);
      });
    }

    // Nút Ghim / Lưu góc nhìn 3D tùy chỉnh
    const btnSaveView = document.getElementById('btn-save-view');
    const updateSaveViewBtnState = () => {
      if (btnSaveView) {
        btnSaveView.classList.toggle('active-pinned', this.rubik3D.hasSavedView());
      }
    };

    updateSaveViewBtnState();

    if (btnSaveView) {
      // 1. Click chuột trái: Lưu góc nhìn và mức zoom hiện tại
      btnSaveView.addEventListener('click', () => {
        this.rubik3D.saveCurrentView();
        updateSaveViewBtnState();
        this.showToast(i18n.t('view_saved_toast'));
      });

      // 2. Click chuột phải: Khôi phục góc nhìn chuẩn ban đầu
      btnSaveView.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (this.rubik3D.hasSavedView()) {
          this.rubik3D.clearSavedView();
          updateSaveViewBtnState();
          this.showToast(i18n.t('view_reset_toast'));
        }
      });

      // 3. Chạm giữ trên mobile (>500ms): Khôi phục góc nhìn chuẩn
      let touchTimer = null;
      btnSaveView.addEventListener('touchstart', () => {
        touchTimer = setTimeout(() => {
          touchTimer = null;
          if (this.rubik3D.hasSavedView()) {
            this.rubik3D.clearSavedView();
            updateSaveViewBtnState();
            this.showToast(i18n.t('view_reset_toast'));
          }
        }, 500);
      }, { passive: true });

      const clearTouch = () => {
        if (touchTimer) {
          clearTimeout(touchTimer);
          touchTimer = null;
        }
      };
      btnSaveView.addEventListener('touchend', clearTouch);
      btnSaveView.addEventListener('touchcancel', clearTouch);
    }

    // Nút xoay nhanh trên thanh điều khiển
    document.querySelectorAll('[data-move]').forEach(btn => {
      btn.addEventListener('click', () => {
        const move = btn.getAttribute('data-move');
        this.executeMove(move);
      });
    });

    // Sự kiện phần học công thức
    if (this.formulaSelect) {
      this.formulaSelect.addEventListener('change', (e) => {
        this.trainer.loadFormula(e.target.value);
      });
    }

    if (this.btnStepNext) {
      this.btnStepNext.addEventListener('click', () => {
        this.trainer.nextStep();
      });
    }

    if (this.btnPlayDemo) {
      this.btnPlayDemo.addEventListener('click', () => {
        if (this.trainer.isPlaying) {
          this.trainer.stop();
          this.btnPlayDemo.innerHTML = '⏭ <span class="btn-lbl">' + i18n.t('btn_resume_demo') + '</span>';
        } else {
          const speedMs = Math.max(120, Math.round(420 / (this.prefs.autoSpeed || 1.0)));
          this.trainer.playAll(speedMs);
          this.btnPlayDemo.innerHTML = '⏸ <span class="btn-lbl">' + i18n.t('btn_auto_pause') + '</span>';
        }
        this.syncThumbStepButtonUI();
      });
    }
    // Sự kiện chuyển đổi giữa các chế độ bản đồ 2D: 3 Vòng Tròn, Hướng Tâm, Song Song
    if (this.tabMandala) {
      this.tabMandala.addEventListener('click', () => this.set2DViewMode('mandala'));
    }
    if (this.tabDartboard) {
      this.tabDartboard.addEventListener('click', () => this.set2DViewMode('dartboard'));
    }
    if (this.tabDual) {
      this.tabDual.addEventListener('click', () => {
        if (this.current2DMode === 'dual') {
          // Khi đang ở Dual View mà bấm lại vào chính tab Dual -> Tự động hoán đổi vị trí luôn!
          this.toggleDualSwap();
        } else {
          this.set2DViewMode('dual');
        }
      });
    }
    if (this.btnSwapDual) {
      this.btnSwapDual.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleDualSwap();
      });
    }
    if (this.btnDartboardAnim) {
      this.btnDartboardAnim.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleDartboardAnim(true);
      });
    }
    if (this.btnDartboardSync) {
      this.btnDartboardSync.addEventListener('click', (e) => {
        e.stopPropagation();
        this.prefs.dartboardSync3D = !this.prefs.dartboardSync3D;
        this.applyPreferences();
      });
    }

    // Sự kiện chuyển đổi giữa 2 chế độ thanh đáy: Gia Sư AI vs Thư Viện Mẫu
    if (this.tabModeCoach && this.tabModeFormula) {
      this.tabModeCoach.addEventListener('click', () => {
        this.tabModeCoach.classList.add('active');
        this.tabModeFormula.classList.remove('active');
        if (this.coachPedagogyInfo) this.coachPedagogyInfo.style.display = 'flex';
        if (this.formulaPedagogyInfo) this.formulaPedagogyInfo.style.display = 'none';
        this.coachPanel.style.display = 'flex';
        this.formulaPanel.style.display = 'none';
        if (this.btnCoachStep) this.btnCoachStep.style.display = 'inline-flex';
        if (this.btnCoachStepInline) this.btnCoachStepInline.style.display = '';
        this.updateCoachUI();
      });

      this.tabModeFormula.addEventListener('click', () => {
        this.tabModeFormula.classList.add('active');
        this.tabModeCoach.classList.remove('active');
        if (this.coachPedagogyInfo) this.coachPedagogyInfo.style.display = 'none';
        if (this.formulaPedagogyInfo) this.formulaPedagogyInfo.style.display = 'flex';
        this.formulaPanel.style.display = 'flex';
        this.coachPanel.style.display = 'none';
        if (this.btnCoachStep) this.btnCoachStep.style.display = 'inline-flex';
        if (this.btnCoachStepInline) this.btnCoachStepInline.style.display = 'none';
        this.syncThumbStepButtonUI();
        this.syncPieceFocusUI();
      });
    }

    // Sự kiện Gia Sư AI & Thư Viện Mẫu: Tự Giải Hết, Bước Tiếp, Hoàn Tác
    if (this.btnCoachAuto) {
      this.btnCoachAuto.addEventListener('click', () => {
        this.toggleAutoSolve();
      });
    }

    if (this.btnCoachStep) {
      this.btnCoachStep.addEventListener('click', () => {
        if (this.tabModeFormula && this.tabModeFormula.classList.contains('active')) {
          sound.playClick();
          this.trainer.nextStep();
        } else {
          this.stepSolve();
        }
      });
    }

    if (this.btnCoachStepInline) {
      this.btnCoachStepInline.addEventListener('click', () => {
        this.stepSolve();
      });
    }

    if (this.btnCoachStage) {
      this.btnCoachStage.addEventListener('click', () => {
        this.stageSolve();
      });
    }

    if (this.btnCoachUndo) {
      this.btnCoachUndo.addEventListener('click', () => {
        this.undoCoachMove();
      });
    }

    if (this.coachFormulaBadge) {
      this.coachFormulaBadge.addEventListener('click', () => {
        if (this.currentCoachFormulaId && this.tabModeFormula && this.formulaSelect) {
          this.tabModeFormula.click();
          this.formulaSelect.value = this.currentCoachFormulaId;
          this.trainer.loadFormula(this.currentCoachFormulaId);
        }
      });
    }
  }

  setupKeybindings() {
    window.addEventListener('keydown', (e) => {
      if (this.cubeInputModal && this.cubeInputModal.isOpen) return;
      // Bỏ qua nếu đang gõ trong input/select
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

      const key = e.key.toUpperCase();
      const validFaces = ['U', 'D', 'L', 'R', 'F', 'B'];

      if (validFaces.includes(key)) {
        const move = e.shiftKey ? `${key}'` : key;
        this.executeMove(move);
        e.preventDefault();
      } else if (e.code === 'Space') {
        this.scramble();
        e.preventDefault();
      }
    });
  }

  executeMove(move, isUndo = false, keepCoachQueue = false) {
    if (this.rubik3D.isAnimating && this.rubik3D.animationQueue.length > 3) {
      return;
    }

    if (!isUndo) {
      this.lastPreviewedChunk = null;
      const matched = !!(this.currentCoachMoves && this.currentCoachMoves.length > 0 && this.currentCoachMoves[0] === move);
      this.coachUndoStack.push({ type: 'single', move, fromCoachStep: matched });

      // Tịnh tiến hàng đợi gợi ý: Nếu nước đi khớp với nước tiếp theo, loại bỏ nước đó khỏi hàng đợi
      if (matched) {
        this.currentCoachMoves.shift();
        this.currentCoachStepOffset++;
      } else {
        // Người dùng tự xoay nước khác -> reset hàng đợi để Gia Sư tính toán lại từ thế cờ mới
        this.currentCoachMoves = [];
        this.currentCoachBaseMoves = [];
        this.currentCoachSegments = [];
        this.currentCoachStepOffset = 0;
      }
      this.syncUndoButtonUI();
    } else if (!keepCoachQueue) {
      // Hoàn tác -> tính lại từ đầu
      this.currentCoachMoves = [];
      this.currentCoachBaseMoves = [];
      this.currentCoachSegments = [];
      this.currentCoachStepOffset = 0;
    }

    if (!this.timerRunning && this.isScrambled) {
      this.startTimer();
    }

    sound.playClick();
    this.moveCount++;
    this.moveCountEl.textContent = this.moveCount;

    this.rubik3D.queueMove(move);
  }

  onMoveStart(move, duration) {
    if (!this.isScrambling) {
      if (this.mandala) {
        this.mandala.animateMove(move, duration);
      }
      if (this.dartboard) {
        this.dartboard.animateMove(move, duration);
      }
      if (this.isAutoSolving || this.isStageSolving) {
        sound.playClick();
        this.moveCount++;
        if (this.moveCountEl) {
          this.moveCountEl.textContent = this.moveCount;
        }
      }
      if (this.isStageSolving) {
        this.renderCoachMovePills();
      }
    }
  }

  onMoveFinished(move) {
    this.updateAllViews();

    const isQueueEmpty = !this.rubik3D.animationQueue || this.rubik3D.animationQueue.length === 0;

    if (this.isScrambling && isQueueEmpty) {
      this.isScrambling = false;
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      this.updateCoachUI();
    } else if (this.isAutoSolving) {
      if (isQueueEmpty) {
        this.isAutoSolving = false;
        this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
        if (this.btnCoachAuto) {
          this.btnCoachAuto.innerHTML = '⚡ <span class="btn-lbl">' + i18n.t('btn_auto_full') + '</span>';
          this.btnCoachAuto.classList.add('primary');
        }
        this.updateCoachUI();
      } else {
        const remaining = this.rubik3D.animationQueue.length;
        if (this.coachStageBadge) {
          this.coachStageBadge.innerHTML = `🏁 <span class="badge-lbl">${i18n.t('coach_remaining_moves', { count: remaining })}</span>`;
        }
      }
    } else if (this.isStageSolving) {
      this.stagePreviewIndex++;
      if (isQueueEmpty) {
        this.isStageSolving = false;
        this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
        this.lastPreviewedChunk = this.activePreviewSnapshot;
        this.activePreviewSnapshot = null;
        this.currentCoachMoves = [];
        this.currentCoachBaseMoves = [];
        this.currentCoachSegments = [];
        this.currentCoachStepOffset = 0;
        this.syncStageButtonUI();
        this.updateCoachUI();
        if (this.lastPreviewedChunk?.analysis?.relationSummary) {
          this.showToast(i18n.t('toast_preview_done', { summary: this.lastPreviewedChunk.analysis.relationSummary }));
        }
      } else {
        const remaining = this.rubik3D.animationQueue.length;
        if (this.coachStageBadge) {
          this.coachStageBadge.innerHTML = `🏁 <span class="badge-lbl">${i18n.t('coach_remaining_moves', { count: remaining })}</span>`;
        }
        this.renderCoachMovePills();
      }
    } else if (isQueueEmpty) {
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      this.updateCoachUI();
    }
    this.syncPieceFocusUI();

    // Kiểm tra hoàn thành
    if (this.isScrambled && this.state.isSolved()) {
      this.stopTimer();
      this.isScrambled = false;
      this.statusBadge.innerHTML = '🎉 <span class="btn-lbl">' + i18n.t('status_completed') + '</span>';
      this.statusBadge.className = 'badge-tag badge-success';
      sound.playVictory();
      confetti({
        particleCount: 120,
        spread: 70,
        origin: { y: 0.6 }
      });
    }

    if (!this.isScrambling && !this.isAutoSolving) {
      this.persistAutoSave();
    }
  }

  showToast(message) {
    let toast = document.getElementById('rubik-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'rubik-toast';
      toast.className = 'rubik-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this._toastTimeout);
    this._toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 2200);
  }

  updateAllViews() {
    this.mandala.update();
    if (this.dartboard) {
      this.dartboard.update();
    }
    this.rubik3D.updateMirrors();
  }

  applyDualSwap() {
    if (this.mandalaViewportsWrapper) {
      this.mandalaViewportsWrapper.classList.toggle('swap-order', !!this.isDualSwapped);
    }
    if (this.btnSwapDual) {
      this.btnSwapDual.classList.toggle('active', !!this.isDualSwapped);
      this.btnSwapDual.title = this.isDualSwapped
        ? i18n.t('btn_swap_dual_active_title')
        : i18n.t('btn_swap_dual_title');
    }
  }

  toggleDualSwap() {
    this.isDualSwapped = !this.isDualSwapped;
    localStorage.setItem('rubik_pref_dual_swapped', this.isDualSwapped ? 'true' : 'false');
    this.applyDualSwap();
    const msg = this.isDualSwapped
      ? i18n.t('toast_swapped_dartboard')
      : i18n.t('toast_swapped_mandala');
    this.showToast(msg);
  }

  syncDartboardAnimUI() {
    const mode = this.prefs && this.prefs.dartboardAnim === 'rotate' ? 'rotate' : 'liquid';
    const isLiquid = mode === 'liquid';
    if (this.dartboard) {
      this.dartboard.setAnimationMode(mode);
    }
    if (this.chkDartboardLiquid) {
      this.chkDartboardLiquid.checked = isLiquid;
    }
    if (this.btnDartboardAnim) {
      this.btnDartboardAnim.textContent = isLiquid ? '💧' : '🔄';
      this.btnDartboardAnim.classList.toggle('liquid-active', isLiquid);
      const titleKey = isLiquid ? 'btn_dartboard_anim_liquid_title' : 'btn_dartboard_anim_rotate_title';
      this.btnDartboardAnim.setAttribute('data-i18n-title', titleKey);
      this.btnDartboardAnim.title = i18n.t(titleKey);
    }
  }

  toggleDartboardAnim(showToastMsg = true) {
    if (!this.prefs) this.prefs = {};
    const nextMode = (this.prefs.dartboardAnim === 'liquid') ? 'rotate' : 'liquid';
    this.prefs.dartboardAnim = nextMode;
    this.applyPreferences();
    if (showToastMsg) {
      const msgKey = nextMode === 'liquid' ? 'toast_dartboard_liquid' : 'toast_dartboard_rotate';
      this.showToast(i18n.t(msgKey));
    }
  }

  set2DViewMode(mode) {
    this.current2DMode = mode;
    if (this.tabMandala) this.tabMandala.classList.toggle('active', mode === 'mandala');
    if (this.tabDartboard) this.tabDartboard.classList.toggle('active', mode === 'dartboard');
    if (this.tabDual) this.tabDual.classList.toggle('active', mode === 'dual');
    if (this.btnSwapDual) this.btnSwapDual.style.display = (mode === 'dual') ? 'inline-flex' : 'none';
    if (this.btnDartboardAnim) {
      this.btnDartboardAnim.style.display = (mode === 'dartboard' || mode === 'dual') ? 'inline-flex' : 'none';
    }
    this.syncDartboardOrientationUI();

    if (mode === 'dual') {
      if (this.mandalaViewportsWrapper) {
        this.mandalaViewportsWrapper.classList.add('dual-mode');
      }
      this.applyDualSwap();
      if (this.mandalaContainer) this.mandalaContainer.style.display = 'flex';
      if (this.dartboardContainer) this.dartboardContainer.style.display = 'flex';
      if (this.mandala) this.mandala.update();
      if (this.dartboard) this.dartboard.update();
    } else if (mode === 'dartboard') {
      if (this.mandalaViewportsWrapper) {
        this.mandalaViewportsWrapper.classList.remove('dual-mode');
      }
      if (this.mandalaContainer) this.mandalaContainer.style.display = 'none';
      if (this.dartboardContainer) this.dartboardContainer.style.display = 'flex';
      if (this.dartboard) this.dartboard.update();
    } else {
      // mode === 'mandala'
      if (this.mandalaViewportsWrapper) {
        this.mandalaViewportsWrapper.classList.remove('dual-mode');
      }
      if (this.mandalaContainer) this.mandalaContainer.style.display = 'flex';
      if (this.dartboardContainer) this.dartboardContainer.style.display = 'none';
      if (this.mandala) this.mandala.update();
    }

    if (this.mandalaHint) {
      this.mandalaHint.innerHTML = i18n.t('mandala_hint');
    }

    localStorage.setItem('rubik_pref_2d_mode', mode);
  }

  applySplitRatio(pct, save = true) {
    const val = Math.round(Math.max(30, Math.min(72, Number(pct) || 50)));
    if (this.prefs) this.prefs.splitRatio = val;
    if (this.mainLayout) {
      this.mainLayout.style.setProperty('--split-left', `${val}%`);
    }
    if (this.splitRatioBadge) {
      this.splitRatioBadge.textContent = `${val}/${100 - val}`;
    }
    if (this.splitPresetBtns) {
      this.splitPresetBtns.forEach(btn => {
        const target = parseFloat(btn.getAttribute('data-split'));
        btn.classList.toggle('active', Math.abs(target - val) <= 2);
      });
    }
    this.rubik3D?.onResize?.();
    this.updateNarrowPanelState();
    if (save) {
      localStorage.setItem('rubik_pref_split_ratio', String(val));
    }
  }

  updateNarrowPanelState() {
    if (!this.rightPanel) return;
    const isDesktopNarrow = window.innerWidth > 900 && this.prefs?.rubik3D !== false && this.rightPanel.clientWidth > 0 && this.rightPanel.clientWidth < 460;
    this.rightPanel.classList.toggle('narrow-panel', isDesktopNarrow);
  }

  syncDartboardOrientationUI() {
    const syncOn = this.prefs?.dartboardSync3D !== false;
    const isDartboardVisible = this.current2DMode === 'dartboard' || this.current2DMode === 'dual';
    if (this.chkDartboardSync) {
      this.chkDartboardSync.checked = syncOn;
    }
    if (this.btnDartboardSync) {
      this.btnDartboardSync.style.display = (isDartboardVisible && this.prefs?.rubik3D !== false) ? 'inline-flex' : 'none';
      this.btnDartboardSync.classList.toggle('active', syncOn);
      const titleKey = syncOn ? 'btn_dartboard_sync_on_title' : 'btn_dartboard_sync_off_title';
      this.btnDartboardSync.setAttribute('data-i18n-title', titleKey);
      this.btnDartboardSync.title = i18n.t(titleKey);
    }
    const targetDeg = (syncOn && this.prefs?.rubik3D !== false) ? (this.rubik3D?.getFrontViewAngle?.() || 0) : 0;
    this.dartboard?.setViewRotation?.(targetDeg);
  }

  getAutoSolveDuration() {
    const base = 180;
    const mult = this.prefs && this.prefs.autoSpeed ? this.prefs.autoSpeed : 1.0;
    return Math.max(45, Math.round(base / mult));
  }

  getStagePreviewDuration() {
    const base = 450;
    const mult = this.prefs && this.prefs.autoSpeed ? this.prefs.autoSpeed : 1.0;
    return Math.max(120, Math.round(base / mult));
  }

  setAutoSpeed(multiplier) {
    const mult = Math.max(0.25, Math.min(3.0, parseFloat(multiplier) || 1.0));
    if (!this.prefs) this.prefs = {};
    this.prefs.autoSpeed = mult;

    if (this.sliderAutoSpeed) {
      this.sliderAutoSpeed.value = mult;
    }
    if (this.speedValueBadge) {
      const text = `${parseFloat(mult.toFixed(2))}x`;
      this.speedValueBadge.textContent = text;
    }
    if (this.speedPresetBtns) {
      this.speedPresetBtns.forEach(btn => {
        const btnSpeed = parseFloat(btn.getAttribute('data-speed'));
        btn.classList.toggle('active', Math.abs(btnSpeed - mult) < 0.05);
      });
    }
    localStorage.setItem('rubik_pref_auto_speed', mult);

    // Nếu đang trong tiến trình tự giải hoặc quay mẫu, cập nhật animationSpeed ngay lập tức
    if (this.rubik3D) {
      if (this.isAutoSolving) {
        this.rubik3D.animationSpeed = this.getAutoSolveDuration();
      } else if (this.isStageSolving) {
        this.rubik3D.animationSpeed = this.getStagePreviewDuration();
      }
    }
  }

  /** Đồng bộ khoảng cách 6 tấm gương giữa UI, khối 3D và localStorage */
  syncMirrorDistanceUI(save = true) {
    const val = Math.round(Math.max(3.8, Math.min(7.5, Number(this.prefs?.mirrorDistance) || 5.15)) * 100) / 100;
    if (this.prefs) this.prefs.mirrorDistance = val;
    this.rubik3D?.setMirrorDistance?.(val);

    if (this.sliderMirrorDist) {
      this.sliderMirrorDist.value = val;
    }
    if (this.mirrorDistBadge) {
      this.mirrorDistBadge.textContent = val.toFixed(2);
    }
    if (this.mirrorDistPresetBtns) {
      this.mirrorDistPresetBtns.forEach(btn => {
        const d = parseFloat(btn.getAttribute('data-dist'));
        btn.classList.toggle('active', Math.abs(d - val) < 0.08);
      });
    }
    if (this.btnMirrorNear) this.btnMirrorNear.disabled = val <= 3.81;
    if (this.btnMirrorFar) this.btnMirrorFar.disabled = val >= 7.49;

    if (save) {
      localStorage.setItem('rubik_pref_mirror_dist', String(val));
    }
  }

  scramble() {
    this.stopTimer();
    this.resetTimerDisplay();
    this.moveCount = 0;
    this.moveCountEl.textContent = '0';
    this.isScrambled = true;
    this.isAutoSolving = false;
    this.isStageSolving = false;
    this.isScrambling = true;
    this.coachUndoStack = [];
    this.lastCoachStage = 0;
    this.currentCoachMoves = [];
    this.currentCoachBaseMoves = [];
    this.currentCoachSegments = [];
    this.currentCoachStepOffset = 0;
    this.activePreviewSnapshot = null;
    this.lastPreviewedChunk = null;
    this.syncUndoButtonUI();
    this.syncStageButtonUI();
    this.syncPieceFocusUI();
    if (this.btnCoachAuto) {
      this.btnCoachAuto.innerHTML = '⚡ <span class="btn-lbl">' + i18n.t('btn_auto_solve') + '</span>';
      this.btnCoachAuto.classList.add('primary');
    }

    this.statusBadge.innerHTML = '⏳ <span class="btn-lbl">' + i18n.t('status_solving') + '</span>';
    this.statusBadge.className = 'badge-tag badge-warning';

    const scrambleMoves = this.state.generateScramble(20);
    this.savedNormalSpeed = this.rubik3D.animationSpeed || 300;
    this.rubik3D.animationSpeed = 40; // Tăng tốc hoạt họa xáo trộn

    scrambleMoves.forEach(m => {
      this.rubik3D.queueMove(m);
    });
  }

  resetGame() {
    this.stopTimer();
    this.resetTimerDisplay();
    this.moveCount = 0;
    this.moveCountEl.textContent = '0';
    this.isScrambled = false;
    this.isAutoSolving = false;
    this.isStageSolving = false;
    this.isScrambling = false;
    this.coachUndoStack = [];
    this.lastCoachStage = 0;
    this.currentCoachMoves = [];
    this.currentCoachBaseMoves = [];
    this.currentCoachSegments = [];
    this.currentCoachStepOffset = 0;
    this.activePreviewSnapshot = null;
    this.lastPreviewedChunk = null;
    this.syncUndoButtonUI();
    this.syncStageButtonUI();
    this.syncPieceFocusUI();
    if (this.btnCoachAuto) {
      this.btnCoachAuto.innerHTML = '⚡ <span class="btn-lbl">' + i18n.t('btn_auto_solve') + '</span>';
      this.btnCoachAuto.classList.add('primary');
    }

    this.state.reset();
    this.rubik3D.resetCube();
    this.updateAllViews();
    this.updateCoachUI();
    clearAutoSession();

    this.statusBadge.innerHTML = '🟢 <span class="btn-lbl">' + i18n.t('status_solved') + '</span>';
    this.statusBadge.className = 'badge-tag';
  }

  /** Switch color palette ('real' | 'cyber') across 3D, mirrors, and both 2D maps immediately. */
  setPaletteMode(mode) {
    const next = setColorPalette(mode);
    if (!this.prefs) this.prefs = {};
    this.prefs.colorPalette = next;
    localStorage.setItem('rubik_pref_color_palette', next);
    if (this.chkRealPalette) {
      this.chkRealPalette.checked = (next === 'real');
    }
    if (this.rubik3D) {
      this.rubik3D.syncFromState();
    }
    if (this.mandala) {
      this.mandala.initCanvas();
      this.mandala.update();
    }
    if (this.dartboard) {
      this.dartboard.initCanvas();
      this.dartboard.update();
    }
    if (this.cubeInputModal) {
      this.cubeInputModal.syncPaletteButtons();
    }
    if (!this.isStageSolving && !this.isAutoSolving) {
      this.currentCoachMoves = [];
      this.currentCoachBaseMoves = [];
      this.currentCoachSegments = [];
      this.currentCoachStepOffset = 0;
      this.updateCoachUI();
    }
  }

  /** Apply a user-entered real cube state (via painted facelets or move notation) and launch Coach mode. */
  applyCustomCubeState(payload) {
    this.stopTimer();
    this.resetTimerDisplay();
    this.moveCount = 0;
    if (this.moveCountEl) this.moveCountEl.textContent = '0';
    this.isAutoSolving = false;
    this.isStageSolving = false;
    this.isScrambling = false;
    if (this.trainer) this.trainer.stop();
    this.coachUndoStack = [];
    this.lastCoachStage = 0;
    this.currentCoachMoves = [];
    this.currentCoachBaseMoves = [];
    this.currentCoachSegments = [];
    this.currentCoachStepOffset = 0;
    this.activePreviewSnapshot = null;
    this.lastPreviewedChunk = null;
    this.syncUndoButtonUI();
    this.syncStageButtonUI();
    this.syncPieceFocusUI();
    if (this.btnCoachAuto) {
      this.btnCoachAuto.innerHTML = '⚡ <span class="btn-lbl">' + i18n.t('btn_auto_solve') + '</span>';
      this.btnCoachAuto.classList.add('primary');
    }

    if (payload.type === 'facelets') {
      const res = this.state.loadFromString(payload.faceletStr);
      if (!res || !res.valid) return;
    } else if (payload.type === 'moves') {
      this.state.loadFromMoves(payload.moves, payload.fromSolved);
    }

    const solved = this.state.isSolved();
    this.isScrambled = !solved;

    if (this.tabModeCoach) {
      this.tabModeCoach.click();
    }
    if (this.rubik3D) {
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      this.rubik3D.syncFromState();
    }
    this.updateAllViews();
    this.updateCoachUI();

    if (this.statusBadge) {
      if (solved) {
        this.statusBadge.innerHTML = '🟢 <span class="btn-lbl">' + i18n.t('status_solved') + '</span>';
        this.statusBadge.className = 'badge-tag';
      } else {
        this.statusBadge.innerHTML = '⏳ <span class="btn-lbl">' + i18n.t('status_solving') + '</span>';
        this.statusBadge.className = 'badge-tag badge-warning';
      }
    }

    this.persistAutoSave();
    this.showToast(i18n.t('toast_custom_cube_loaded'));
  }

  persistAutoSave() {
    if (this.isScrambling) return;
    saveAutoSession({
      facelets: this.state.cube.asString(),
      moveCount: this.moveCount,
      elapsedMs: this.getCurrentElapsedMs(),
      isScrambled: this.isScrambled,
    });
  }

  restoreAutoSaveIfAny() {
    const saved = loadAutoSession();
    if (!saved || !saved.facelets) return;
    const isSolvedState = saved.facelets === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
    if (isSolvedState && !saved.isScrambled && (saved.moveCount || 0) === 0) return;
    this.loadSavedSnapshot(saved, true);
  }

  loadSavedSnapshot(slot, isAutoRestore = false) {
    if (!slot || !slot.facelets) return;
    this.stopTimer();
    this.isAutoSolving = false;
    this.isStageSolving = false;
    this.isScrambling = false;
    if (this.trainer) this.trainer.stop();

    const res = this.state.loadFromString(slot.facelets);
    if (!res || !res.valid) return;

    this.moveCount = Math.max(0, Number(slot.moveCount) || 0);
    if (this.moveCountEl) this.moveCountEl.textContent = String(this.moveCount);
    this.setTimerDisplay(slot.elapsedMs || 0);

    this.coachUndoStack = [];
    this.lastCoachStage = 0;
    this.currentCoachMoves = [];
    this.currentCoachBaseMoves = [];
    this.currentCoachSegments = [];
    this.currentCoachStepOffset = 0;
    this.activePreviewSnapshot = null;
    this.lastPreviewedChunk = null;
    this.syncUndoButtonUI();
    this.syncStageButtonUI();

    const solved = this.state.isSolved();
    this.isScrambled = !solved;
    if (this.btnCoachAuto) {
      this.btnCoachAuto.innerHTML = '⚡ <span class="btn-lbl">' + i18n.t('btn_auto_solve') + '</span>';
      this.btnCoachAuto.classList.add('primary');
    }

    if (!isAutoRestore && this.tabModeCoach) {
      this.tabModeCoach.click();
    }
    if (this.rubik3D) {
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      this.rubik3D.syncFromState();
    }
    this.updateAllViews();
    this.updateCoachUI();
    this.syncPieceFocusUI();

    if (this.statusBadge) {
      if (solved) {
        this.statusBadge.innerHTML = '🟢 <span class="btn-lbl">' + i18n.t('status_solved') + '</span>';
        this.statusBadge.className = 'badge-tag';
      } else {
        this.statusBadge.innerHTML = '⏳ <span class="btn-lbl">' + i18n.t('status_solving') + '</span>';
        this.statusBadge.className = 'badge-tag badge-warning';
      }
    }

    this.persistAutoSave();
    if (isAutoRestore) {
      this.showToast(i18n.t('save_toast_autosave_restored', { moves: this.moveCount }));
    } else {
      this.showToast(i18n.t('save_toast_loaded', { name: slot.name || 'Rubik Save' }));
    }
  }

  getCurrentElapsedMs() {
    if (this.timerRunning && this.timerStartTime != null) {
      return Math.max(0, performance.now() - this.timerStartTime);
    }
    return this.timerElapsedMs || 0;
  }

  setTimerDisplay(ms) {
    this.timerElapsedMs = Math.max(0, Math.round(ms || 0));
    if (this.timerEl) {
      this.timerEl.textContent = formatElapsedMs(this.timerElapsedMs);
    }
  }

  startTimer() {
    if (this.timerRunning) return;
    this.timerRunning = true;
    this.timerStartTime = performance.now() - (this.timerElapsedMs || 0);
    this.timerInterval = setInterval(() => {
      this.timerElapsedMs = Math.max(0, performance.now() - this.timerStartTime);
      this.timerEl.textContent = formatElapsedMs(this.timerElapsedMs);
    }, 45);
  }

  stopTimer() {
    this.timerElapsedMs = this.getCurrentElapsedMs();
    this.timerRunning = false;
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  resetTimerDisplay() {
    this.timerElapsedMs = 0;
    if (this.timerEl) {
      this.timerEl.textContent = '00:00.00';
    }
  }

  populateFormulaList() {
    this.formulaSelect.innerHTML = '';
    FORMULAS.forEach(f => {
      const opt = document.createElement('option');
      opt.value = f.id;
      opt.textContent = `[${f.stage}] ${f.name}`;
      this.formulaSelect.appendChild(opt);
    });

    this.trainer.loadFormula(FORMULAS[0].id);
  }

  updateFormulaUI(formula, stepIdx) {
    if (!formula) return;
    if (this.formulaDesc) {
      this.formulaDesc.textContent = formula.description;
      this.formulaDesc.title = formula.description;
    }

    if (this.formulaSteps) {
      this.formulaSteps.innerHTML = '';

      formula.sequence.forEach((move, idx) => {
        const span = document.createElement('span');
        span.className = `px-2 py-1 rounded text-xs font-bold tracking-wider transition-all duration-200 ${
          idx === stepIdx
            ? 'bg-cyan-500 text-slate-950 scale-110 shadow-lg shadow-cyan-500/50 ring-2 ring-white'
            : idx < stepIdx
            ? 'bg-slate-800 text-slate-400 opacity-60'
            : 'bg-slate-800/80 text-cyan-300 border border-slate-700/60'
        }`;
        span.textContent = move;
        this.formulaSteps.appendChild(span);
      });
    }

    if (this.btnPlayDemo) {
      const lbl = stepIdx >= formula.sequence.length ? i18n.t('btn_replay_demo') : i18n.t('btn_play_demo');
      this.btnPlayDemo.innerHTML = `⏭ <span class="btn-lbl">${lbl}</span>`;
    }
    this.syncThumbStepButtonUI();
  }

  syncUndoButtonUI() {
    if (!this.btnCoachUndo) return;
    const top = this.coachUndoStack.length > 0 ? this.coachUndoStack[this.coachUndoStack.length - 1] : null;
    this.btnCoachUndo.disabled = !top;
    if (top && top.type === 'stage-preview') {
      this.btnCoachUndo.classList.add('btn-undo-rewind');
      this.btnCoachUndo.innerHTML = '↩️ <span class="btn-lbl">' + i18n.t('btn_undo_rewind') + '</span>';
      this.btnCoachUndo.title = i18n.t('btn_undo_rewind_title');
    } else {
      this.btnCoachUndo.classList.remove('btn-undo-rewind');
      this.btnCoachUndo.innerHTML = '↩️ <span class="btn-lbl">' + i18n.t('btn_undo') + '</span>';
      this.btnCoachUndo.title = i18n.t('btn_undo_title');
    }
  }

  syncStageButtonUI() {
    if (!this.btnCoachStage) return;
    if (this.isStageSolving) {
      this.btnCoachStage.innerHTML = '⏹ <span class="btn-lbl">' + i18n.t('btn_stage_stop') + '</span>';
    } else {
      this.btnCoachStage.innerHTML = '⏭ <span class="btn-lbl">' + i18n.t('btn_stage_solve') + '</span>';
      this.btnCoachStage.title = i18n.t('btn_stage_solve_title');
    }
  }

  updateCoachUI() {
    if (!this.coachStageBadge) return;

    // 1. Nếu hàng đợi vẫn còn nước đi (người dùng đang xoay dở chuỗi công thức của bước hiện tại):
    // Các nước đi trung gian tạm thời làm lệch một số viên (VD: xoay L nhấc cạnh trắng).
    // Tuyệt đối KHÔNG phân tích lại trạng thái và KHÔNG ghi đè hàng đợi khi hàng đợi chưa đi hết!
    if (this.currentCoachMoves && this.currentCoachMoves.length > 0) {
      this.renderCoachMovePills();
      this.syncUndoButtonUI();
      this.syncStageButtonUI();
      return;
    }

    // 2. Khi hàng đợi đã đi hết (currentCoachMoves.length === 0):
    // Khối Rubik đã hoàn tất chuỗi công thức và trở về trạng thái ổn định.
    // Lúc này phân tích lại trạng thái 54 ô màu của khối:
    const analysis = this.coach.analyze(this.state);

    // Ăn mừng & báo chuyển Chặng khi tiến sang chặng mới
    if (this.lastCoachStage > 0 && analysis.stage > this.lastCoachStage && analysis.stage <= 8) {
      sound.playVictory();
      if (analysis.stage <= 7) {
        this.showToast(i18n.t('toast_stage_advance', { prev: this.lastCoachStage, nextName: analysis.caseName }));
      }
    }

    this.currentCoachMoves = analysis.moves ? [...analysis.moves] : [];
    this.lastCoachStage = analysis.stage;
    this.renderCoachFullUI(analysis);
  }

  getActiveCoachMoveContext() {
    const activeIdx = this.isStageSolving ? this.stagePreviewIndex : this.currentCoachStepOffset;
    const segments = (this.currentCoachSegments && this.currentCoachSegments.length > 0 && this.currentCoachBaseMoves.length > 0)
      ? this.currentCoachSegments
      : (this.currentCoachMoves && this.currentCoachMoves.length > 0
          ? [{ kind: 'setup', label: '', title: '', moves: this.currentCoachMoves }]
          : []);

    if (segments.length === 0) return null;

    let cursor = 0;
    for (const seg of segments) {
      const segLen = seg.moves.length;
      if (activeIdx >= cursor && activeIdx < cursor + segLen) {
        const move = seg.moves[activeIdx - cursor];
        const posInSeg = activeIdx - cursor + 1;
        let ctxText = '';
        let ctxKind = seg.kind;

        if (seg.kind === 'setup') {
          const isStage1 = this.currentCoachAnalysis && this.currentCoachAnalysis.stage === 1;
          ctxText = isStage1 ? i18n.t('thumb_ctx_single') : i18n.t('thumb_ctx_setup');
          ctxKind = isStage1 ? 'single' : 'setup';
        } else if (seg.kind === 'wrap') {
          ctxText = i18n.t('thumb_ctx_wrap');
          ctxKind = 'wrap';
        } else {
          ctxText = `${seg.label} ${posInSeg}/${segLen}`;
        }

        return {
          move,
          ctxText,
          ctxKind,
          segTitle: seg.title || '',
          reason: seg.reason || (this.currentCoachAnalysis && this.currentCoachAnalysis.relationSummary) || ''
        };
      }
      cursor += segLen;
    }
    return null;
  }

  getActiveFormulaMoveContext() {
    const f = this.trainer && this.trainer.currentFormula;
    if (!f || !f.sequence || f.sequence.length === 0) return null;

    const idx = this.trainer.stepIndex >= f.sequence.length ? 0 : this.trainer.stepIndex;
    const tagMap = {
      'sexy-move': 'Sexy',
      'left-sexy': 'Left Sexy',
      'sledgehammer': 'Sledge',
      'rev-sexy': 'Rev-Sexy',
      'f2l-right': 'F2L R',
      'f2l-left': 'F2L L',
      'yellow-cross': 'Cross',
      'sune': 'Sune',
      'anti-sune': 'Anti-Sune',
      'niklas': 'Niklas',
      'orient-corner': i18n.t('seg_rd_sexy'),
      't-perm': 'T-Perm',
    };
    const kindMap = {
      'sexy-move': 'sexy',
      'left-sexy': 'sexy',
      'sledgehammer': 'insert-front',
      'rev-sexy': 'rev-sexy',
      'f2l-right': 'rev-sexy',
      'f2l-left': 'left-rev-sexy',
    };
    const tag = tagMap[f.id] || f.stage || 'Combo';
    return {
      move: f.sequence[idx],
      ctxText: `${tag} ${idx + 1}/${f.sequence.length}`,
      ctxKind: kindMap[f.id] || 'sune',
      segTitle: f.sequence.join(' '),
      reason: f.description || ''
    };
  }

  escapeHtmlText(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  buildSwatchesHTML(swatchColors) {
    if (!Array.isArray(swatchColors) || swatchColors.length < 2) return '';
    const dots = swatchColors
      .map((c) => `<span class="piece-swatch" style="background:${FACE_COLORS[c] || '#94a3b8'}"></span>`)
      .join('');
    return `<span class="piece-swatches">${dots}</span>`;
  }

  syncPieceFocusUI() {
    const isFormulaMode = !!(this.tabModeFormula && this.tabModeFormula.classList.contains('active'));
    const focusSpec = this.currentCoachAnalysis?.focus;
    const enabled = !!(this.prefs?.pieceFocus && !isFormulaMode && !this.isScrambling && !this.isAutoSolving && !this.state.isSolved() && focusSpec);

    if (!enabled) {
      this.rubik3D?.setFocusTarget(null);
      this.mandala?.setFocusStickers([], []);
      this.dartboard?.setFocusStickers([], []);
      return;
    }

    const visuals = resolveFocusVisuals(this.state, focusSpec);
    this.rubik3D?.setFocusTarget(visuals);
    this.mandala?.setFocusStickers(visuals.stickers, visuals.targetSlotStickers);
    this.dartboard?.setFocusStickers(visuals.stickers, visuals.targetSlotStickers);
  }

  syncThumbStepButtonUI() {
    const isFormulaMode = !!(this.tabModeFormula && this.tabModeFormula.classList.contains('active'));
    const ctx = isFormulaMode ? this.getActiveFormulaMoveContext() : this.getActiveCoachMoveContext();

    if (ctx) {
      if (this.thumbMoveCode) this.thumbMoveCode.textContent = ctx.move;
      if (this.thumbMoveCtx) this.thumbMoveCtx.textContent = ctx.ctxText;
      if (this.btnCoachStep) {
        if (isFormulaMode) {
          this.btnCoachStep.disabled = !!(this.trainer && this.trainer.isPlaying);
        }
        this.btnCoachStep.setAttribute('data-ctx-kind', ctx.ctxKind);
        this.btnCoachStep.title = `${ctx.move} — ${ctx.ctxText}${ctx.segTitle ? ' (' + ctx.segTitle + ')' : ''}`;
      }
      if (!isFormulaMode && this.btnCoachStepInline) {
        this.btnCoachStepInline.innerHTML = `▶ ${ctx.move} <span class="btn-lbl inline-step-ctx">· ${ctx.ctxText}</span>`;
        this.btnCoachStepInline.title = this.btnCoachStep ? this.btnCoachStep.title : ctx.move;
      }
      const focusSpec = isFormulaMode ? null : this.currentCoachAnalysis?.focus;
      const swatches = focusSpec ? this.buildSwatchesHTML(focusSpec.swatchColors) : '';
      const hasTargetSlots = !!(this.prefs?.pieceFocus && focusSpec && (focusSpec.targetSlot || (focusSpec.targetSlots && focusSpec.targetSlots.length > 0)));
      const focusLegend = hasTargetSlots
        ? '<span class="focus-legend-pill"><span class="legend-src" aria-hidden="true">◆</span><span class="legend-arr">→</span><span class="legend-dst" aria-hidden="true">+</span></span>'
        : '';
      if (this.thumbWhyChip) {
        if (ctx.reason) {
          this.thumbWhyChip.style.display = '';
          this.thumbWhyChip.innerHTML = `💡 ${focusLegend}${swatches}${this.escapeHtmlText(ctx.reason)}`;
          this.thumbWhyChip.setAttribute('data-ctx-kind', ctx.ctxKind);
        } else {
          this.thumbWhyChip.style.display = 'none';
        }
      }
      if (!isFormulaMode) {
        const topUndo = this.coachUndoStack.length > 0 ? this.coachUndoStack[this.coachUndoStack.length - 1] : null;
        const keepingPreviewHint = !!(this.lastPreviewedChunk && topUndo && topUndo.type === 'stage-preview');
        if (this.coachHintText && ctx.reason && !keepingPreviewHint) {
          this.coachHintText.classList.remove('preview-done-hint');
          this.coachHintText.innerHTML = `💡 ${focusLegend}${swatches}${this.escapeHtmlText(ctx.reason)}`;
          this.coachHintText.title = ctx.reason;
        }
      }
    } else {
      if (this.thumbMoveCode) this.thumbMoveCode.textContent = i18n.t('play_thumb_label');
      if (this.thumbMoveCtx) this.thumbMoveCtx.textContent = '';
      if (this.btnCoachStep) {
        if (isFormulaMode) this.btnCoachStep.disabled = true;
        this.btnCoachStep.removeAttribute('data-ctx-kind');
        this.btnCoachStep.title = i18n.t('play_thumb_title');
      }
      if (!isFormulaMode && this.btnCoachStepInline) {
        this.btnCoachStepInline.innerHTML = `▶ <span class="btn-lbl">${i18n.t('play_thumb_label')}</span>`;
        this.btnCoachStepInline.title = i18n.t('play_thumb_title');
      }
      if (this.thumbWhyChip) {
        this.thumbWhyChip.style.display = 'none';
      }
    }
  }

  renderCoachMovePills() {
    if (!this.coachSteps) return;
    this.coachSteps.innerHTML = '';

    const hasBaseSegments = this.currentCoachSegments && this.currentCoachSegments.length > 0 && this.currentCoachBaseMoves.length > 0;
    if ((!this.currentCoachMoves || this.currentCoachMoves.length === 0) && !this.isStageSolving) {
      if (this.currentCoachAnalysis && this.currentCoachAnalysis.isSolved) {
        const span = document.createElement('span');
        span.className = 'coach-steps-badge';
        span.innerHTML = '✨ <span class="btn-lbl">' + i18n.t('coach_solved_pill') + '</span>';
        this.coachSteps.appendChild(span);
      }
      if (this.btnCoachAuto) this.btnCoachAuto.disabled = true;
      if (this.btnCoachStep) this.btnCoachStep.disabled = true;
      if (this.btnCoachStepInline) this.btnCoachStepInline.disabled = true;
      if (this.btnCoachStage) this.btnCoachStage.disabled = true;
      this.syncThumbStepButtonUI();
      return;
    }

    const segmentsToRender = hasBaseSegments
      ? this.currentCoachSegments
      : [{ kind: 'setup', label: '', title: '', moves: this.currentCoachMoves }];

    const activeIdx = this.isStageSolving ? this.stagePreviewIndex : this.currentCoachStepOffset;
    let globalIdx = 0;

    const createMovePill = (m, idx, isWrap = false) => {
      const span = document.createElement('span');
      let cls = 'move-pill';
      if (idx < activeIdx) {
        cls += ' done-move';
      } else if (idx === activeIdx) {
        cls += this.isStageSolving ? ' active-preview' : ' next-move';
      }
      if (isWrap) {
        cls += ' wrap-move';
      }
      span.className = cls;
      span.textContent = m;
      span.title = m;
      span.style.cursor = this.isStageSolving ? 'default' : 'pointer';
      span.addEventListener('click', () => {
        if (!this.isStageSolving) {
          this.executeMove(m);
        }
      });
      return span;
    };

    for (const seg of segmentsToRender) {
      if (seg.kind !== 'setup' && seg.kind !== 'wrap' && seg.label) {
        const groupEl = document.createElement('span');
        groupEl.className = `move-formula-group kind-${seg.kind}`;
        const tagEl = document.createElement('span');
        tagEl.className = 'formula-group-tag';
        tagEl.textContent = seg.label;
        if (seg.title) tagEl.title = seg.title;
        groupEl.appendChild(tagEl);
        for (const m of seg.moves) {
          groupEl.appendChild(createMovePill(m, globalIdx++, false));
        }
        this.coachSteps.appendChild(groupEl);
      } else {
        const isWrap = seg.kind === 'wrap';
        for (const m of seg.moves) {
          this.coachSteps.appendChild(createMovePill(m, globalIdx++, isWrap));
        }
      }
    }

    if (this.coachSteps.scrollWidth > this.coachSteps.clientWidth) {
      const activeEl = this.coachSteps.querySelector('.move-pill.active-preview, .move-pill.next-move');
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }

    const disableStepButtons = this.isStageSolving;
    if (this.btnCoachAuto) this.btnCoachAuto.disabled = disableStepButtons;
    if (this.btnCoachStep) this.btnCoachStep.disabled = disableStepButtons;
    if (this.btnCoachStepInline) this.btnCoachStepInline.disabled = disableStepButtons;
    if (this.btnCoachStage) this.btnCoachStage.disabled = false;
    this.syncThumbStepButtonUI();
  }

  renderCoachFullUI(analysis) {
    this.currentCoachAnalysis = analysis;
    this.currentCoachBaseMoves = analysis.moves ? [...analysis.moves] : [];
    this.currentCoachSegments = analysis.segments ? analysis.segments : [];
    this.currentCoachStepOffset = 0;

    // Cập nhật huy hiệu tiến trình 7 bước
    if (analysis.isSolved || analysis.stage === 8) {
      this.coachStageBadge.innerHTML = '🎉 <span class="badge-lbl">' + i18n.t('coach_completed') + '</span>';
      this.coachStageBadge.style.background = 'rgba(16, 185, 129, 0.2)';
      this.coachStageBadge.style.color = '#34d399';
      this.coachStageBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
    } else {
      this.coachStageBadge.innerHTML = `🏁 <span class="badge-lbl">${i18n.t('coach_stage_prefix')}</span>${analysis.stage}${i18n.t('coach_step_of')}`;
      this.coachStageBadge.style.background = 'rgba(56, 189, 248, 0.15)';
      this.coachStageBadge.style.color = '#38bdf8';
      this.coachStageBadge.style.borderColor = 'rgba(56, 189, 248, 0.35)';
    }

    if (this.coachCaseName) {
      this.coachCaseName.textContent = analysis.caseName;
    }

    this.currentCoachFormulaId = analysis.formulaId || null;
    if (this.coachFormulaBadge) {
      if (analysis.formulaTag && !analysis.isSolved) {
        this.coachFormulaBadge.textContent = analysis.formulaTag;
        this.coachFormulaBadge.title = analysis.formulaId
          ? `${i18n.t('tab_formula')}: ${analysis.formulaTag}`
          : analysis.formulaTag;
        this.coachFormulaBadge.style.display = 'inline-flex';
      } else {
        this.coachFormulaBadge.style.display = 'none';
      }
    }

    if (this.coachHintText) {
      const topUndo = this.coachUndoStack.length > 0 ? this.coachUndoStack[this.coachUndoStack.length - 1] : null;
      if (this.lastPreviewedChunk && topUndo && topUndo.type === 'stage-preview') {
        const previewHint = `✅ ${i18n.t('coach_just_previewed')}: ${this.lastPreviewedChunk.analysis.relationSummary} — ${i18n.t('coach_rewind_tip')}`;
        this.coachHintText.textContent = previewHint;
        this.coachHintText.title = previewHint;
        this.coachHintText.classList.add('preview-done-hint');
      } else {
        this.coachHintText.classList.remove('preview-done-hint');
        const fullHint = analysis.relationSummary
          ? `💡 ${analysis.relationSummary}`
          : (analysis.formula ? `${analysis.formula} — ${analysis.hint}` : analysis.hint);
        this.coachHintText.textContent = fullHint;
        this.coachHintText.title = fullHint;
      }
    }

    this.renderCoachMovePills();
    this.syncUndoButtonUI();
    this.syncStageButtonUI();
    this.syncPieceFocusUI();
  }

  toggleAutoSolve() {
    if (this.isAutoSolving) {
      this.isAutoSolving = false;
      this.rubik3D.animationQueue = [];
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      if (this.btnCoachAuto) {
        this.btnCoachAuto.innerHTML = '⚡ <span class="btn-lbl">' + i18n.t('btn_auto_solve') + '</span>';
        this.btnCoachAuto.classList.add('primary');
      }
      this.updateCoachUI();
      return;
    }

    if (this.state.isSolved()) return;

    const moves = this.state.solve();
    if (!moves || moves.length === 0) return;

    this.isAutoSolving = true;
    this.isStageSolving = false;
    this.currentCoachMoves = [];
    this.currentCoachBaseMoves = [];
    this.currentCoachSegments = [];
    this.currentCoachStepOffset = 0;
    this.activePreviewSnapshot = null;
    this.lastPreviewedChunk = null;
    this.syncStageButtonUI();
    this.syncUndoButtonUI();
    this.syncThumbStepButtonUI();
    if (this.btnCoachAuto) {
      this.btnCoachAuto.innerHTML = '⏸ <span class="btn-lbl">' + i18n.t('btn_auto_pause') + '</span>';
      this.btnCoachAuto.classList.remove('primary');
    }

    this.savedNormalSpeed = this.rubik3D.animationSpeed || 300;
    this.rubik3D.animationSpeed = this.getAutoSolveDuration();

    moves.forEach(m => {
      this.rubik3D.queueMove(m);
    });
    if (!this.timerRunning && this.isScrambled) {
      this.startTimer();
    }
  }

  stepSolve() {
    if (this.rubik3D.isAnimating || (this.rubik3D.animationQueue && this.rubik3D.animationQueue.length > 0)) return;
    if (this.state.isSolved()) return;

    if (!this.currentCoachMoves || this.currentCoachMoves.length === 0) {
      const analysis = this.coach.analyze(this.state);
      this.currentCoachMoves = analysis.moves ? [...analysis.moves] : [];
      this.lastCoachStage = analysis.stage;
      this.renderCoachFullUI(analysis);
    }

    if (!this.currentCoachMoves || this.currentCoachMoves.length === 0) return;

    const nextMove = this.currentCoachMoves[0];
    this.executeMove(nextMove);
  }

  stageSolve() {
    if (this.isStageSolving) {
      this.isStageSolving = false;
      this.rubik3D.animationQueue = [];
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      this.activePreviewSnapshot = null;
      this.syncStageButtonUI();
      this.syncUndoButtonUI();
      this.renderCoachMovePills();
      return;
    }

    if (this.rubik3D.isAnimating || (this.rubik3D.animationQueue && this.rubik3D.animationQueue.length > 0)) return;
    if (this.state.isSolved()) return;

    this.lastPreviewedChunk = null;

    let moves;
    let analysis;
    if (this.currentCoachMoves && this.currentCoachMoves.length > 0 && this.currentCoachAnalysis) {
      moves = [...this.currentCoachMoves];
      analysis = this.currentCoachAnalysis;
    } else {
      analysis = this.coach.analyze(this.state);
      moves = analysis.moves;
      this.currentCoachMoves = moves ? [...moves] : [];
      this.currentCoachBaseMoves = moves ? [...moves] : [];
      this.currentCoachSegments = analysis.segments || [];
      this.currentCoachStepOffset = 0;
      this.lastCoachStage = analysis.stage;
      this.renderCoachFullUI(analysis);
    }

    if (!moves || moves.length === 0) return;

    const snapshot = {
      type: 'stage-preview',
      prevFacelets: this.state.cube.asString(),
      prevMoveCount: this.moveCount,
      analysis,
    };
    this.coachUndoStack.push(snapshot);
    this.activePreviewSnapshot = snapshot;

    this.isStageSolving = true;
    this.stagePreviewIndex = this.currentCoachStepOffset;
    this.savedNormalSpeed = this.rubik3D.animationSpeed || 300;
    this.rubik3D.animationSpeed = this.getStagePreviewDuration();

    this.syncStageButtonUI();
    this.syncUndoButtonUI();
    this.syncThumbStepButtonUI();
    this.renderCoachMovePills();

    moves.forEach(m => {
      this.rubik3D.queueMove(m);
    });
    if (!this.timerRunning && this.isScrambled) {
      this.startTimer();
    }
  }

  undoCoachMove() {
    if (this.coachUndoStack.length === 0) return;

    if (this.isStageSolving) {
      this.isStageSolving = false;
      this.rubik3D.animationQueue = [];
      this.rubik3D.animationSpeed = this.savedNormalSpeed || 300;
      this.activePreviewSnapshot = null;
      this.syncStageButtonUI();
    } else if (this.rubik3D.isAnimating || (this.rubik3D.animationQueue && this.rubik3D.animationQueue.length > 0)) {
      return;
    }

    const entry = this.coachUndoStack.pop();
    if (!entry) return;

    if (entry.type === 'stage-preview') {
      this.lastPreviewedChunk = null;
      this.state.loadFromString(entry.prevFacelets);
      this.rubik3D.syncFromState();
      this.moveCount = entry.prevMoveCount;
      if (this.moveCountEl) {
        this.moveCountEl.textContent = String(this.moveCount);
      }

      const solved = this.state.isSolved();
      this.isScrambled = !solved;
      if (!solved && this.statusBadge) {
        this.statusBadge.innerHTML = '⏳ <span class="btn-lbl">' + i18n.t('status_solving') + '</span>';
        this.statusBadge.className = 'badge-tag badge-warning';
      }

      this.currentCoachMoves = [];
      this.currentCoachBaseMoves = [];
      this.currentCoachSegments = [];
      this.currentCoachStepOffset = 0;

      sound.playClick();
      this.updateAllViews();
      this.updateCoachUI();
      this.syncUndoButtonUI();
      this.persistAutoSave();
      this.showToast(i18n.t('toast_rewound_preview'));
      return;
    }

    this.lastPreviewedChunk = null;
    const lastMove = typeof entry === 'string' ? entry : entry.move;
    const inv = lastMove.endsWith('2') ? lastMove : (lastMove.endsWith("'") ? lastMove.slice(0, -1) : lastMove + "'");
    const canKeepQueue = !!(typeof entry === 'object' && entry.fromCoachStep && this.currentCoachStepOffset > 0 && this.currentCoachBaseMoves.length > 0);
    if (canKeepQueue) {
      this.currentCoachStepOffset--;
      this.currentCoachMoves.unshift(lastMove);
    }

    this.executeMove(inv, true, canKeepQueue);
    this.syncUndoButtonUI();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new App();
});
