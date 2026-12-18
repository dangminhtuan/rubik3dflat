// Dựng không gian 3D Three.js cho Rubik với 3 Tấm Gương Phản Chiếu Mặt Khuất (B, D, L)
import * as THREE from 'three';
import { FACE_COLORS, getColorPalette } from './rubikState.js';
import { i18n } from './i18n.js';

// Ánh xạ 4 bức tường (4x3 = 12 ô) dựng quanh 4 cạnh mỗi tấm gương, khớp 1-1 với các viên trên khối 3D
const MIRROR_WALL_MAP = {
  B: { top: [['U', 0], ['U', 1], ['U', 2]], bottom: [['D', 6], ['D', 7], ['D', 8]], right: [['R', 8], ['R', 5], ['R', 2]], left: [['L', 6], ['L', 3], ['L', 0]] },
  F: { top: [['U', 8], ['U', 7], ['U', 6]], bottom: [['D', 2], ['D', 1], ['D', 0]], right: [['L', 8], ['L', 5], ['L', 2]], left: [['R', 6], ['R', 3], ['R', 0]] },
  L: { top: [['U', 6], ['U', 3], ['U', 0]], bottom: [['D', 0], ['D', 3], ['D', 6]], right: [['B', 8], ['B', 5], ['B', 2]], left: [['F', 6], ['F', 3], ['F', 0]] },
  R: { top: [['U', 2], ['U', 5], ['U', 8]], bottom: [['D', 8], ['D', 5], ['D', 2]], right: [['F', 8], ['F', 5], ['F', 2]], left: [['B', 6], ['B', 3], ['B', 0]] },
  D: { top: [['B', 8], ['B', 7], ['B', 6]], bottom: [['F', 6], ['F', 7], ['F', 8]], right: [['R', 6], ['R', 7], ['R', 8]], left: [['L', 8], ['L', 7], ['L', 6]] },
  U: { top: [['F', 0], ['F', 1], ['F', 2]], bottom: [['B', 2], ['B', 1], ['B', 0]], right: [['R', 2], ['R', 1], ['R', 0]], left: [['L', 0], ['L', 1], ['L', 2]] },
};

export class Rubik3D {
  constructor(canvasContainer, rubikState, onMoveComplete, onDirectClick, onMoveStart) {
    this.container = canvasContainer;
    this.state = rubikState;
    this.onMoveComplete = onMoveComplete;
    this.onDirectClick = onDirectClick;
    this.onMoveStart = onMoveStart;

    this.cubies = [];
    this.animationQueue = [];
    this.isAnimating = false;
    this.animationSpeed = 160; // ms mỗi lượt xoay
    this._syncVersion = 0;
    this.showMirrorWalls = true;
    this.mirrorDistance = 5.15;
    this.onFrontFaceChange = null;
    this._lastFrontQuadrant = 0;
    this.showPieceFocus = true;
    this.focusData = null;
    this.focusMeshes = [];
    this.focusTargetMeshes = [];
    this.focusMirrorOverlays = [];

    this.customView = null;
    this.loadSavedView();
    this.initScene();
    this.createCube();
    this.createMirrors();
    this.setupInteraction();
    this.animate();

    window.addEventListener('resize', () => this.onResize());
  }

  initScene() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0e17);

    // Camera góc nhìn Isometric thoáng: nhìn rõ cả khối 3D và 3 gương phía sau
    const aspect = width / (height || 1);
    const fov = aspect < 1 ? 55 : 42;
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);
    this.defaultCameraPos = aspect < 1 
      ? new THREE.Vector3(6.8, 5.6, 8.4) 
      : new THREE.Vector3(5.8, 4.8, 7.0);
    this.camera.position.copy(this.defaultCameraPos);
    this.camera.lookAt(0, aspect < 1 ? -0.35 : 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Ánh sáng chân thực
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    this.scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight1.position.set(8, 12, 10);
    dirLight1.castShadow = true;
    this.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x60a5fa, 0.8);
    dirLight2.position.set(-10, -6, -10);
    this.scene.add(dirLight2);
  }

  // Tạo 27 khối con (Cubies)
  createCube() {
    this.cubeGroup = new THREE.Group();
    this.scene.add(this.cubeGroup);

    const cubieSize = 0.94;
    const spacing = 1.0;
    const geometry = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize);
    const cubieEdgeGeo = new THREE.EdgesGeometry(geometry);
    const cubieEdgeMat = new THREE.LineBasicMaterial({
      color: 0x050811,
      transparent: true,
      opacity: 0.9,
    });

    // Màu đen cho phần lõi nhựa Rubik
    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x11141d,
      roughness: 0.45,
      metalness: 0.1
    });

    const faces = this.state?.faces || {};
    const colorOf = (faceKey, idx) => {
      const code = faces[faceKey]?.[idx] || faceKey;
      return FACE_COLORS[code] || FACE_COLORS[faceKey];
    };

    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          // 6 vật liệu cho 6 mặt của mỗi khối con
          // Thứ tự Three.js Box: +X (R), -X (L), +Y (U), -Y (D), +Z (F), -Z (B)
          const materials = [
            x === 1 ? this.createStickerMaterial(colorOf('R', (1 - y) * 3 + (1 - z))) : blackMat,
            x === -1 ? this.createStickerMaterial(colorOf('L', (1 - y) * 3 + (z + 1))) : blackMat,
            y === 1 ? this.createStickerMaterial(colorOf('U', (z + 1) * 3 + (x + 1))) : blackMat,
            y === -1 ? this.createStickerMaterial(colorOf('D', (1 - z) * 3 + (x + 1))) : blackMat,
            z === 1 ? this.createStickerMaterial(colorOf('F', (1 - y) * 3 + (x + 1))) : blackMat,
            z === -1 ? this.createStickerMaterial(colorOf('B', (1 - y) * 3 + (1 - x))) : blackMat,
          ];

          const cubie = new THREE.Mesh(geometry, materials);
          cubie.position.set(x * spacing, y * spacing, z * spacing);
          cubie.castShadow = true;
          cubie.receiveShadow = true;
          cubie.userData = { initialCoord: { x, y, z } };

          const cubieEdge = new THREE.LineSegments(cubieEdgeGeo, cubieEdgeMat);
          cubieEdge.renderOrder = 1;
          cubie.add(cubieEdge);

          this.cubeGroup.add(cubie);
          this.cubies.push(cubie);
        }
      }
    }
  }

  createStickerMaterial(colorHex) {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.25,
      metalness: 0.15,
    });
  }

  getMirrorColor(faceCode, factor = 0.86) {
    const baseHex = FACE_COLORS[faceCode] || faceCode;
    if (getColorPalette() === 'real') {
      if (faceCode === 'R') {
        return new THREE.Color('#FF9F1C').multiplyScalar(Math.min(1.0, factor * 1.06));
      }
      if (faceCode === 'L') {
        return new THREE.Color('#B91C1C').multiplyScalar(factor * 0.94);
      }
      if (faceCode === 'U') {
        return new THREE.Color('#FDE047').multiplyScalar(Math.min(1.0, factor * 1.02));
      }
    }
    return new THREE.Color(baseHex).multiplyScalar(factor);
  }

  // TẠO 6 TẤM GƯƠNG ĐỘNG KÈM TƯỜNG TRONG SUỐT 12 Ô (1 LAYER)
  createMirrors() {
    this.mirrorTiles = { U: [], D: [], F: [], B: [], L: [], R: [] };
    this.mirrorWallTiles = { U: [], D: [], F: [], B: [], L: [], R: [] };
    this.mirrorWallGroups = { U: null, D: null, F: null, B: null, L: null, R: null };
    this.mirrorPanels = { U: null, D: null, F: null, B: null, L: null, R: null };
    this.mirrorBorders = {};
    this._lastActiveFaces = '';
    const mirrorGroup = new THREE.Group();
    this.scene.add(mirrorGroup);

    // Kích thước tấm gương & 4 bức tường dựng đứng 12 ô
    const panelSize = 3.2;
    const tileSize = 0.9;
    const tileGap = 0.12;
    const step = tileSize + tileGap;
    const wallHeight = 0.56;
    const wallOffset = 1.54;
    const wallZ = 0.04 + wallHeight / 2;
    const wallFillOpacity = 0.40;
    const wallEdgeOpacity = 0.78;
    const hWallGeo = new THREE.PlaneGeometry(tileSize, wallHeight);
    const vWallGeo = new THREE.PlaneGeometry(wallHeight, tileSize);
    const hWallEdgeGeo = new THREE.EdgesGeometry(hWallGeo);
    const vWallEdgeGeo = new THREE.EdgesGeometry(vWallGeo);

    const createMirrorPanel = (title, pos, rot, faceKey, borderHex) => {
      const panel = new THREE.Group();
      panel.position.set(pos.x, pos.y, pos.z);
      panel.rotation.set(rot.x, rot.y, rot.z);

      // Khung kính gương
      const frameGeo = new THREE.BoxGeometry(panelSize, panelSize, 0.08);
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x070b14,
        roughness: 0.1,
        metalness: 0.8,
        transparent: true,
        opacity: 1.0,
      });
      const frame = new THREE.Mesh(frameGeo, frameMat);
      panel.add(frame);

      // Viền gương phát sáng neon
      const borderGeo = new THREE.EdgesGeometry(frameGeo);
      const borderMat = new THREE.LineBasicMaterial({
        color: borderHex,
        linewidth: 2,
        transparent: true,
        opacity: 1.0,
      });
      this.mirrorBorders[faceKey] = borderMat;
      const border = new THREE.LineSegments(borderGeo, borderMat);
      panel.add(border);

      // 9 ô phản chiếu trên bề mặt gương (đúng vật lý phản xạ phẳng theo từng hướng gương)
      const isTopBottom = faceKey === 'U' || faceKey === 'D';
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const tileGeo = new THREE.PlaneGeometry(tileSize, tileSize);
          const initTileColor = this.getMirrorColor(faceKey, 0.86);
          const tileMat = new THREE.MeshStandardMaterial({
            color: initTileColor,
            emissive: initTileColor,
            emissiveIntensity: 0.12,
            roughness: 0.26,
            metalness: 0.04,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 1.0,
          });
          const tile = new THREE.Mesh(tileGeo, tileMat);

          // Phản chiếu gương: 4 gương bên đảo trái<->phải theo trục ngang, 2 gương trên/dưới đảo trước<->sau
          const posX = (isTopBottom ? (col - 1) : (1 - col)) * (tileSize + tileGap);
          const posY = (isTopBottom ? (row - 1) : (1 - row)) * (tileSize + tileGap);
          tile.position.set(posX, posY, 0.05);
          tile.userData = { isMirrorTile: true, faceKey, tileIdx: row * 3 + col };

          panel.add(tile);
          this.mirrorTiles[faceKey].push(tile);
        }
      }

      // 4 bức tường trong suốt (4x3 = 12 ô màu sườn) dựng vuông góc quanh 4 mép gương
      const wallGroup = new THREE.Group();
      wallGroup.visible = this.showMirrorWalls;
      panel.add(wallGroup);
      this.mirrorWallGroups[faceKey] = wallGroup;

      const addWallPane = (adjFace, adjIdx, x, y, z, rotX, rotY, isVertical) => {
        const initColor = this.getMirrorColor(adjFace, 0.90);
        const paneMat = new THREE.MeshStandardMaterial({
          color: initColor,
          emissive: initColor,
          emissiveIntensity: 0.16,
          roughness: 0.15,
          metalness: 0.1,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: wallFillOpacity,
          depthWrite: false,
        });
        const pane = new THREE.Mesh(isVertical ? vWallGeo : hWallGeo, paneMat);
        pane.position.set(x, y, z);
        pane.rotation.set(rotX, rotY, 0);
        pane.renderOrder = 2;
        pane.userData = { isMirrorWall: true, baseOpacity: wallFillOpacity };

        const edgeMat = new THREE.LineBasicMaterial({
          color: this.getMirrorColor(adjFace, 0.96),
          transparent: true,
          opacity: wallEdgeOpacity,
          depthWrite: false,
        });
        const edge = new THREE.LineSegments(isVertical ? vWallEdgeGeo : hWallEdgeGeo, edgeMat);
        edge.renderOrder = 3;
        edge.userData = { isMirrorWall: true, baseOpacity: wallEdgeOpacity };
        pane.add(edge);

        wallGroup.add(pane);
        this.mirrorWallTiles[faceKey].push({ mesh: pane, edgeMat, adjFace, adjIdx });
      };

      const wallMap = MIRROR_WALL_MAP[faceKey];
      if (wallMap) {
        [-1, 0, 1].forEach((slot, i) => {
          const [tf, ti] = wallMap.top[i];
          addWallPane(tf, ti, slot * step, wallOffset, wallZ, Math.PI / 2, 0, false);

          const [bf, bi] = wallMap.bottom[i];
          addWallPane(bf, bi, slot * step, -wallOffset, wallZ, Math.PI / 2, 0, false);

          const [rf, ri] = wallMap.right[i];
          addWallPane(rf, ri, wallOffset, slot * step, wallZ, 0, Math.PI / 2, true);

          const [lf, li] = wallMap.left[i];
          addWallPane(lf, li, -wallOffset, slot * step, wallZ, 0, Math.PI / 2, true);
        });
      }

      mirrorGroup.add(panel);
      this.mirrorPanels[faceKey] = panel;
    };

    const D = this.mirrorDistance;

    // 1. Gương Mặt Sau (B - Xanh Lá): Phản chiếu mặt B khi nhìn từ phía trước
    createMirrorPanel(
      'Mặt Sau (B)',
      { x: 0.2, y: 0.6, z: -D },
      { x: -0.06, y: 0, z: 0 },
      'B',
      FACE_COLORS.B
    );

    // 2. Gương Mặt Trước (F - Cyan / Xanh Lá): Phản chiếu mặt F khi nhìn từ phía sau
    createMirrorPanel(
      'Mặt Trước (F)',
      { x: 0.2, y: 0.6, z: D },
      { x: 0.06, y: Math.PI, z: 0 },
      'F',
      FACE_COLORS.F
    );

    // 3. Gương Mặt Trái (L - Đỏ/Magenta): Phản chiếu mặt L khi nhìn từ bên phải
    createMirrorPanel(
      'Mặt Trái (L)',
      { x: -D, y: 0.6, z: 0.2 },
      { x: 0, y: Math.PI / 2 + 0.06, z: 0 },
      'L',
      FACE_COLORS.L
    );

    // 4. Gương Mặt Phải (R - Xanh Dương / Cam): Phản chiếu mặt R khi nhìn từ bên trái
    createMirrorPanel(
      'Mặt Phải (R)',
      { x: D, y: 0.6, z: 0.2 },
      { x: 0, y: -Math.PI / 2 - 0.06, z: 0 },
      'R',
      FACE_COLORS.R
    );

    // 5. Gương Mặt Dưới (D - Trắng): Phản chiếu mặt đáy D khi nhìn từ trên xuống
    createMirrorPanel(
      'Mặt Đáy (D)',
      { x: 0.2, y: -D, z: 0.2 },
      { x: -Math.PI / 2 + 0.06, y: 0, z: 0 },
      'D',
      FACE_COLORS.D
    );

    // 6. Gương Mặt Trên (U - Vàng): Phản chiếu mặt trên U khi nhìn từ dưới lên
    createMirrorPanel(
      'Mặt Trên (U)',
      { x: 0.2, y: D, z: 0.2 },
      { x: Math.PI / 2 - 0.06, y: 0, z: 0 },
      'U',
      FACE_COLORS.U
    );

    this.updateDynamicMirrors();
  }

  // Thuật toán gương động thông minh: Tự động tính toán hướng camera và chỉ hiện gương các mặt bị khuất
  updateDynamicMirrors() {
    if (!this.mirrorPanels || !this.camera) return;

    // Vector hướng từ tâm khối Rubik tới Camera
    const camDir = this.camera.position.clone().normalize();

    if (Math.hypot(camDir.x, camDir.z) > 0.15) {
      const q = ((Math.round(Math.atan2(camDir.x, camDir.z) / (Math.PI / 2)) % 4) + 4) % 4;
      if (q !== this._lastFrontQuadrant) {
        this._lastFrontQuadrant = q;
        this.onFrontFaceChange?.(q * 90, ['F', 'R', 'B', 'L'][q]);
      }
    }

    // Vector pháp tuyến của 6 mặt khối Rubik
    const faceNormals = {
      U: new THREE.Vector3(0, 1, 0),
      D: new THREE.Vector3(0, -1, 0),
      F: new THREE.Vector3(0, 0, 1),
      B: new THREE.Vector3(0, 0, -1),
      L: new THREE.Vector3(-1, 0, 0),
      R: new THREE.Vector3(1, 0, 0),
    };

    const activeFaceKeys = [];

    for (const [faceKey, normal] of Object.entries(faceNormals)) {
      const panel = this.mirrorPanels[faceKey];
      if (!panel) continue;

      // dot > 0: Mặt đang hướng về camera (người dùng nhìn thấy trực tiếp trên khối 3D)
      // dot <= 0: Mặt đang quay lưng lại với camera (bị che khuất khỏi tầm nhìn)
      const dot = normal.dot(camDir);

      // Ngưỡng chuyển tiếp mềm:
      // dot >= 0.12: Thấy trực tiếp -> Ẩn hoàn toàn (opacity = 0)
      // dot <= -0.05: Bị khuất -> Hiện đầy đủ (opacity = 1)
      let targetOpacity = 0;
      if (dot <= -0.05) {
        targetOpacity = 1.0;
      } else if (dot < 0.12) {
        targetOpacity = (0.12 - dot) / 0.17;
      } else {
        targetOpacity = 0.0;
      }

      const isVisible = targetOpacity > 0.02;
      panel.visible = isVisible;

      if (isVisible) {
        activeFaceKeys.push(faceKey);
        if (Math.abs((panel._currentOpacity || 0) - targetOpacity) > 0.015) {
          panel._currentOpacity = targetOpacity;
          panel.traverse((child) => {
            if (child.material) {
              const baseOpacity = child.userData?.baseOpacity ?? 1.0;
              child.material.opacity = targetOpacity * baseOpacity;
            }
          });
        }
      } else {
        panel._currentOpacity = 0;
      }
    }

    // Cập nhật chip thông tin ở góc màn hình khi danh sách mặt khuất thay đổi
    const activeKeyStr = activeFaceKeys.slice().sort().join('');
    if (activeKeyStr !== this._lastActiveFaces) {
      this._lastActiveFaces = activeKeyStr;
      this.updateMirrorChip(activeFaceKeys);
    }
  }

  // Cập nhật nội dung chip góc hiển thị gương đang hoạt động
  updateMirrorChip(activeFaceKeys) {
    const chip = document.querySelector('.overlay-mirrors-chip');
    if (!chip) return;
    const keys = activeFaceKeys || Object.keys(this.mirrorPanels || {}).filter(k => this.mirrorPanels[k] && this.mirrorPanels[k].visible);
    const badges = keys.map(k => `<span style="color:${FACE_COLORS[k]}; font-weight:800">${k}</span>`);
    const prefix = i18n.t('mirror_chip_prefix') || '🪞 Gương động:';
    chip.innerHTML = `${prefix} ${badges.length > 0 ? badges.join(' | ') : '—'}`;
  }

  // Cập nhật màu trên 6 tấm gương phản chiếu
  updateMirrors() {
    for (const faceKey of ['U', 'D', 'F', 'B', 'L', 'R']) {
      if (this.mirrorBorders && this.mirrorBorders[faceKey]) {
        this.mirrorBorders[faceKey].color.set(FACE_COLORS[faceKey]);
      }
      const faceState = this.state.faces[faceKey];
      const tiles = this.mirrorTiles[faceKey];
      if (!tiles || !faceState) continue;

      tiles.forEach((tile, idx) => {
        const mc = this.getMirrorColor(faceState[idx], 0.86);
        tile.material.color.copy(mc);
        tile.material.emissive.copy(mc);
      });

      const wallTiles = this.mirrorWallTiles && this.mirrorWallTiles[faceKey];
      if (wallTiles) {
        wallTiles.forEach(({ mesh, edgeMat, adjFace, adjIdx }) => {
          const adjState = this.state.faces[adjFace];
          if (!adjState) return;
          const adjCode = adjState[adjIdx] || adjFace;
          const wc = this.getMirrorColor(adjCode, 0.90);
          mesh.material.color.copy(wc);
          mesh.material.emissive.copy(wc);
          edgeMat.color.copy(this.getMirrorColor(adjCode, 0.96));
        });
      }
    }
  }

  /** Bật/tắt 4 bức tường trong suốt 12 ô (1 layer) quanh các tấm gương */
  setMirrorWallsVisible(visible) {
    this.showMirrorWalls = !!visible;
    if (!this.mirrorWallGroups) return;
    for (const group of Object.values(this.mirrorWallGroups)) {
      if (group) group.visible = this.showMirrorWalls;
    }
  }

  /** Điều chỉnh khoảng cách 6 tấm gương so với tâm khối theo thời gian thực */
  setMirrorDistance(dist) {
    const d = Math.max(3.8, Math.min(7.5, Number(dist) || 5.15));
    this.mirrorDistance = d;
    if (this.mirrorPanels) {
      if (this.mirrorPanels.B) this.mirrorPanels.B.position.set(0.2, 0.6, -d);
      if (this.mirrorPanels.F) this.mirrorPanels.F.position.set(0.2, 0.6, d);
      if (this.mirrorPanels.L) this.mirrorPanels.L.position.set(-d, 0.6, 0.2);
      if (this.mirrorPanels.R) this.mirrorPanels.R.position.set(d, 0.6, 0.2);
      if (this.mirrorPanels.D) this.mirrorPanels.D.position.set(0.2, -d, 0.2);
      if (this.mirrorPanels.U) this.mirrorPanels.U.position.set(0.2, d, 0.2);
    }
    return d;
  }

  /** Góc xoay ngang (0, 90, 180, 270 độ) ứng với mặt đang quay ra trước camera */
  getFrontViewAngle() {
    return (this._lastFrontQuadrant || 0) * 90;
  }

  /** Xóa toàn bộ khung làm nổi viên mục tiêu (trên khối 3D, khe đích & gương) */
  clearFocusVisuals() {
    if (this.focusMeshes) {
      this.focusMeshes.forEach((grp) => {
        if (grp.parent) grp.parent.remove(grp);
      });
      this.focusMeshes = [];
    }
    if (this.focusTargetMeshes) {
      this.focusTargetMeshes.forEach((slotGrp) => {
        if (slotGrp.parent) slotGrp.parent.remove(slotGrp);
      });
      this.focusTargetMeshes = [];
    }
    if (this.focusMirrorOverlays) {
      this.focusMirrorOverlays.forEach((ov) => {
        if (ov.parent) ov.parent.remove(ov);
      });
      this.focusMirrorOverlays = [];
    }
  }

  /** Dựng khung viền 12 thanh nổi 3D để vượt giới hạn lineWidth=1px của WebGL */
  createThickBoxFrame(size, thickness, colorHex, opacity) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const h = size / 2;
    const xGeo = new THREE.BoxGeometry(size + thickness, thickness, thickness);
    const yGeo = new THREE.BoxGeometry(thickness, size + thickness, thickness);
    const zGeo = new THREE.BoxGeometry(thickness, thickness, size + thickness);

    for (const s1 of [-1, 1]) {
      for (const s2 of [-1, 1]) {
        const bx = new THREE.Mesh(xGeo, mat);
        bx.position.set(0, s1 * h, s2 * h);
        bx.renderOrder = 6;
        grp.add(bx);

        const by = new THREE.Mesh(yGeo, mat);
        by.position.set(s1 * h, 0, s2 * h);
        by.renderOrder = 6;
        grp.add(by);

        const bz = new THREE.Mesh(zGeo, mat);
        bz.position.set(s1 * h, s2 * h, 0);
        bz.renderOrder = 6;
        grp.add(bz);
      }
    }
    grp.userData.frameMat = mat;
    return grp;
  }

  /** Dựng viền phẳng 4 cạnh bám sát bề mặt ô trên gương */
  createFlatTileBorder(outerSize, thickness, colorHex, opacity, baseOpacity) {
    const grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const offset = (outerSize - thickness) / 2;
    const hGeo = new THREE.PlaneGeometry(outerSize, thickness);
    const vGeo = new THREE.PlaneGeometry(thickness, Math.max(0.05, outerSize - thickness * 2));

    for (const sign of [-1, 1]) {
      const hBar = new THREE.Mesh(hGeo, mat);
      hBar.position.set(0, sign * offset, 0);
      hBar.renderOrder = 5;
      hBar.userData = { isFocusOverlay: true, baseOpacity };
      grp.add(hBar);

      const vBar = new THREE.Mesh(vGeo, mat);
      vBar.position.set(sign * offset, 0, 0);
      vBar.renderOrder = 5;
      vBar.userData = { isFocusOverlay: true, baseOpacity };
      grp.add(vBar);
    }
    return grp;
  }

  /** Bật/tắt hiệu ứng làm nổi viên đang giải */
  setPieceFocusVisible(visible) {
    this.showPieceFocus = !!visible;
    this.applyFocusVisuals();
  }

  /** Cập nhật viên mục tiêu & khe đích cần làm nổi từ Coach */
  setFocusTarget(focusVisuals) {
    this.focusData = focusVisuals || null;
    this.applyFocusVisuals();
  }

  /** Dựng khung viền phát sáng bám trực tiếp lên các cubie mục tiêu (Vàng), khe đích (Xanh ngọc) & ô gương */
  applyFocusVisuals() {
    this.clearFocusVisuals();
    if (!this.showPieceFocus || !this.focusData) return;

    const coords = this.focusData.coords || [];
    if (coords.length > 0 && this.cubies) {
      const haloShellGeo = new THREE.BoxGeometry(1.01, 1.01, 1.01);

      for (const target of coords) {
        const cubie = this.cubies.find((c) => (
          Math.round(c.position.x) === target.x &&
          Math.round(c.position.y) === target.y &&
          Math.round(c.position.z) === target.z
        ));
        if (!cubie) continue;

        const colorHex = target.color || '#fef08a';
        const grp = new THREE.Group();
        grp.userData = { isFocusHalo: true, phase: target.phase || 0 };

        const frame = this.createThickBoxFrame(1.03, 0.042, colorHex, 0.96);
        const shellMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
        });
        const shell = new THREE.Mesh(haloShellGeo, shellMat);
        shell.renderOrder = 4;

        grp.userData.frameMat = frame.userData.frameMat;
        grp.userData.shellMat = shellMat;
        grp.add(frame);
        grp.add(shell);
        cubie.add(grp);
        this.focusMeshes.push(grp);
      }
    }

    const targetCoords = (this.focusData.targetSlotCoords && this.focusData.targetSlotCoords.length > 0)
      ? this.focusData.targetSlotCoords
      : (this.focusData.targetSlotCoord ? [this.focusData.targetSlotCoord] : []);

    if (targetCoords.length > 0) {
      const slotEdgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.08, 1.08, 1.08));
      const slotPadGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);

      for (const tc of targetCoords) {
        const colorHex = tc.color || '#34d399';
        const slotGrp = new THREE.Group();
        slotGrp.position.set(tc.x, tc.y, tc.z);

        const padMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        });
        const padMesh = new THREE.Mesh(slotPadGeo, padMat);
        padMesh.renderOrder = 4;

        const wireMat = new THREE.LineDashedMaterial({
          color: colorHex,
          dashSize: 0.18,
          gapSize: 0.11,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        });
        const slotWire = new THREE.LineSegments(slotEdgeGeo, wireMat);
        slotWire.computeLineDistances();
        slotWire.renderOrder = 5;

        slotGrp.userData = { wireMat, padMat, phase: tc.phase || 0 };
        slotGrp.add(padMesh);
        slotGrp.add(slotWire);
        this.scene.add(slotGrp);
        this.focusTargetMeshes.push(slotGrp);
      }
    }

    const stickers = this.focusData.stickers || [];
    if (stickers.length > 0 && this.mirrorTiles) {
      for (const sticker of stickers) {
        const { face, idx, color, phase } = sticker;
        const tile = this.mirrorTiles[face]?.[idx];
        if (!tile) continue;
        const panelOpacity = this.mirrorPanels?.[face]?._currentOpacity ?? 1.0;
        const colorHex = color || '#fef08a';
        const borderGrp = this.createFlatTileBorder(0.94, 0.062, colorHex, 0.96 * panelOpacity, 0.96);
        borderGrp.position.set(0, 0, 0.02);
        borderGrp.userData.phase = phase || 0;
        tile.add(borderGrp);
        this.focusMirrorOverlays.push(borderGrp);
      }
    }

    const targetStickers = this.focusData.targetSlotStickers || [];
    if (targetStickers.length > 0 && this.mirrorTiles) {
      const dstPadGeo = new THREE.PlaneGeometry(0.84, 0.84);
      const crossHGeo = new THREE.PlaneGeometry(0.36, 0.055);
      const crossVGeo = new THREE.PlaneGeometry(0.055, 0.36);

      for (const ts of targetStickers) {
        const { face, idx, color, phase } = ts;
        const tile = this.mirrorTiles[face]?.[idx];
        if (!tile) continue;
        const panelOpacity = this.mirrorPanels?.[face]?._currentOpacity ?? 1.0;
        const colorHex = color || '#34d399';
        const crossColor = new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.45);

        const dstGrp = new THREE.Group();
        dstGrp.position.set(0, 0, 0.014);
        dstGrp.userData.phase = phase || 0;

        const padMat = new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.24 * panelOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const padMesh = new THREE.Mesh(dstPadGeo, padMat);
        padMesh.renderOrder = 3;
        padMesh.userData = { isFocusOverlay: true, baseOpacity: 0.24 };
        dstGrp.add(padMesh);

        const borderGrp = this.createFlatTileBorder(0.90, 0.055, colorHex, 0.92 * panelOpacity, 0.92);
        borderGrp.position.set(0, 0, 0.008);
        dstGrp.add(borderGrp);

        const crossMat = new THREE.MeshBasicMaterial({
          color: crossColor,
          transparent: true,
          opacity: 0.95 * panelOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const cH = new THREE.Mesh(crossHGeo, crossMat);
        cH.position.set(0, 0, 0.012);
        cH.renderOrder = 6;
        cH.userData = { isFocusOverlay: true, baseOpacity: 0.95 };

        const cV = new THREE.Mesh(crossVGeo, crossMat);
        cV.position.set(0, 0, 0.012);
        cV.renderOrder = 6;
        cV.userData = { isFocusOverlay: true, baseOpacity: 0.95 };

        dstGrp.add(cH);
        dstGrp.add(cV);
        tile.add(dstGrp);
        this.focusMirrorOverlays.push(dstGrp);
      }
    }
  }


  // Tương tác kéo chuột xoay góc nhìn, click trực tiếp vào khối/gương để xoay, và zoom to/nhỏ
  setupInteraction() {
    let isDragging = false;
    let downPos = { x: 0, y: 0 };
    let prevMousePos = { x: 0, y: 0 };
    let dragDist = 0;
    let prevTouchDist = 0;
    let lastClickTime = 0;
    let lastTouchTime = 0;

    this.spherical = new THREE.Spherical();
    if (this.customView) {
      this.spherical.theta = this.customView.theta;
      this.spherical.phi = this.customView.phi;
      this.spherical.radius = this.customView.radius;
      this.camera.position.setFromSpherical(this.spherical);
      this.camera.lookAt(0, 0, 0);
    } else {
      this.spherical.setFromVector3(this.camera.position);
    }

    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();

    const getPointerNdc = (clientX, clientY) => {
      const rect = this.container.getBoundingClientRect();
      mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return mouseNdc;
    };

    const handleDirectClick = (clientX, clientY) => {
      const now = performance.now();
      // Chống double-fire / synthetic mouse events sau touch
      if (now - lastClickTime < 350) return;
      if (this.isAnimating || (this.animationQueue && this.animationQueue.length > 0) || !this.onDirectClick) return;

      const ndc = getPointerNdc(clientX, clientY);
      raycaster.setFromCamera(ndc, this.camera);

      // Tập hợp tất cả đối tượng tương tác: các khối cubies và các ô trên các gương đang hiển thị
      const visibleMirrorTiles = Object.entries(this.mirrorTiles || {})
        .filter(([faceKey]) => this.mirrorPanels[faceKey] && this.mirrorPanels[faceKey].visible)
        .flatMap(([_, tiles]) => tiles);
      const allTargets = [...this.cubies, ...visibleMirrorTiles];
      const intersects = raycaster.intersectObjects(allTargets, false);

      if (intersects.length === 0) return;

      lastClickTime = now;
      const hit = intersects[0];
      let targetMove = null;

      // 1. Click vào ô trên gương phản chiếu
      if (hit.object.userData?.isMirrorTile) {
        const { faceKey, tileIdx } = hit.object.userData;
        // tileIdx 4 là ô chính giữa gương -> Xoay thuận; 8 ô rìa -> Xoay nghịch
        targetMove = tileIdx === 4 ? faceKey : `${faceKey}'`;
      }
      // 2. Click vào khối Rubik 3D
      else if (this.cubies.includes(hit.object) && hit.face) {
        // Tính vector pháp tuyến của mặt được click trong không gian thế giới
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
        const worldNormal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();

        let face = null;
        if (worldNormal.y > 0.6) face = 'U';
        else if (worldNormal.y < -0.6) face = 'D';
        else if (worldNormal.x > 0.6) face = 'R';
        else if (worldNormal.x < -0.6) face = 'L';
        else if (worldNormal.z > 0.6) face = 'F';
        else if (worldNormal.z < -0.6) face = 'B';

        if (face) {
          const pos = hit.object.position;
          let isCenter = false;
          if (face === 'U' || face === 'D') {
            isCenter = Math.round(pos.x) === 0 && Math.round(pos.z) === 0;
          } else if (face === 'R' || face === 'L') {
            isCenter = Math.round(pos.y) === 0 && Math.round(pos.z) === 0;
          } else if (face === 'F' || face === 'B') {
            isCenter = Math.round(pos.x) === 0 && Math.round(pos.y) === 0;
          }

          // Ô tâm -> Xoay thuận (U), 8 ô rìa -> Xoay nghịch (U')
          targetMove = isCenter ? face : `${face}'`;
        }
      }

      if (targetMove && this.onDirectClick) {
        this.onDirectClick(targetMove);
      }
    };

    // 1. Kéo chuột xoay góc nhìn & Click trực tiếp
    this.container.addEventListener('mousedown', (e) => {
      // Bỏ qua nếu vừa có sự kiện touch kích hoạt để tránh mouse event giả lập
      if (Date.now() - lastTouchTime < 600) return;
      isDragging = true;
      downPos = { x: e.clientX, y: e.clientY };
      prevMousePos = { x: e.clientX, y: e.clientY };
      dragDist = 0;
      this.container.style.cursor = 'grabbing';
    });

    window.addEventListener('mousemove', (e) => {
      if (Date.now() - lastTouchTime < 600) return;
      if (!isDragging) {
        // Hiển thị con trỏ pointer & tooltip khi rê chuột qua ô Rubik hoặc gương
        const ndc = getPointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(ndc, this.camera);
        const visibleMirrorTiles = Object.entries(this.mirrorTiles || {})
          .filter(([faceKey]) => this.mirrorPanels[faceKey] && this.mirrorPanels[faceKey].visible)
          .flatMap(([_, tiles]) => tiles);
        const intersects = raycaster.intersectObjects([...this.cubies, ...visibleMirrorTiles], false);

        if (intersects.length > 0) {
          this.container.style.cursor = 'pointer';
          const hit = intersects[0];
          if (hit.object.userData?.isMirrorTile) {
            const { faceKey, tileIdx } = hit.object.userData;
            const action = tileIdx === 4 
              ? i18n.t('rubik3d_action_cw', { move: faceKey }) 
              : i18n.t('rubik3d_action_ccw', { move: `${faceKey}'` });
            this.container.title = i18n.t('rubik3d_mirror_tip', { face: faceKey, action });
          } else {
            this.container.title = i18n.t('rubik3d_tip');
          }
        } else {
          this.container.style.cursor = 'grab';
          this.container.title = i18n.t('rubik3d_orbit_tip');
        }
        return;
      }

      const deltaX = e.clientX - prevMousePos.x;
      const deltaY = e.clientY - prevMousePos.y;
      dragDist += Math.hypot(deltaX, deltaY);
      prevMousePos = { x: e.clientX, y: e.clientY };

      this.spherical.theta -= deltaX * 0.007;
      this.spherical.phi = Math.max(0.2, Math.min(Math.PI - 0.2, this.spherical.phi - deltaY * 0.007));

      this.camera.position.setFromSpherical(this.spherical);
      this.camera.lookAt(0, 0, 0);
    });

    window.addEventListener('mouseup', (e) => {
      if (Date.now() - lastTouchTime < 600) return;
      if (!isDragging) return;
      isDragging = false;
      this.container.style.cursor = 'grab';

      // Nếu kéo ít hơn hoặc bằng 5px -> coi là hành động Click/Tap trực tiếp
      if (dragDist <= 5) {
        handleDirectClick(e.clientX, e.clientY);
      }
    });

    // 2. Lăn chuột để phóng to / thu nhỏ (Giới hạn khoảng cách: 5.5 - 20.0)
    this.container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomSpeed = 0.006;
      const delta = e.deltaY * zoomSpeed;
      this.spherical.radius = Math.max(5.5, Math.min(20.0, this.spherical.radius + delta));
      this.camera.position.setFromSpherical(this.spherical);
      this.camera.lookAt(0, 0, 0);
    }, { passive: false });

    // 3. Touch support: 1 ngón xoay/tap, 2 ngón chụm phóng to/thu nhỏ (Mobile)
    this.container.addEventListener('touchstart', (e) => {
      lastTouchTime = Date.now();
      if (e.touches.length === 1) {
        isDragging = true;
        downPos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        prevMousePos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        dragDist = 0;
      } else if (e.touches.length === 2) {
        isDragging = false;
        prevTouchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1 && isDragging) {
        const deltaX = e.touches[0].clientX - prevMousePos.x;
        const deltaY = e.touches[0].clientY - prevMousePos.y;
        dragDist += Math.hypot(deltaX, deltaY);
        prevMousePos = { x: e.touches[0].clientX, y: e.touches[0].clientY };

        this.spherical.theta -= deltaX * 0.007;
        this.spherical.phi = Math.max(0.2, Math.min(Math.PI - 0.2, this.spherical.phi - deltaY * 0.007));

        this.camera.position.setFromSpherical(this.spherical);
        this.camera.lookAt(0, 0, 0);
      } else if (e.touches.length === 2) {
        // Pinch to zoom trên điện thoại
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (prevTouchDist > 0) {
          const delta = (prevTouchDist - dist) * 0.02;
          this.spherical.radius = Math.max(5.5, Math.min(20.0, this.spherical.radius + delta));
          this.camera.position.setFromSpherical(this.spherical);
          this.camera.lookAt(0, 0, 0);
        }
        prevTouchDist = dist;
      }
    }, { passive: true });

    window.addEventListener('touchend', (e) => {
      if (!isDragging) return;
      isDragging = false;
      prevTouchDist = 0;

      // Xử lý chạm trên màn hình điện thoại nếu không kéo quá 6px
      if (dragDist <= 6) {
        const touch = e.changedTouches && e.changedTouches[0];
        const clientX = touch ? touch.clientX : downPos.x;
        const clientY = touch ? touch.clientY : downPos.y;
        handleDirectClick(clientX, clientY);
      }
    });
  }

  // Hàm zoom theo nấc (+ / -)
  zoom(delta) {
    if (!this.spherical) return;
    this.spherical.radius = Math.max(5.5, Math.min(20.0, this.spherical.radius + delta));
    this.camera.position.setFromSpherical(this.spherical);
    this.camera.lookAt(0, 0, 0);
  }

  loadSavedView() {
    try {
      const saved = localStorage.getItem('rubik_custom_camera_view');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.theta === 'number' && typeof parsed.phi === 'number' && typeof parsed.radius === 'number') {
          this.customView = parsed;
        }
      }
    } catch (e) {
      this.customView = null;
    }
  }

  saveCurrentView() {
    if (!this.spherical) return false;
    this.customView = {
      theta: this.spherical.theta,
      phi: this.spherical.phi,
      radius: this.spherical.radius
    };
    try {
      localStorage.setItem('rubik_custom_camera_view', JSON.stringify(this.customView));
    } catch (e) {}
    return true;
  }

  clearSavedView() {
    this.customView = null;
    try {
      localStorage.removeItem('rubik_custom_camera_view');
    } catch (e) {}
    this.resetCamera(true);
  }

  hasSavedView() {
    return !!this.customView;
  }

  resetCamera(smooth = true) {
    let targetTheta, targetPhi, targetRadius;
    if (this.customView) {
      targetTheta = this.customView.theta;
      targetPhi = this.customView.phi;
      targetRadius = this.customView.radius;
    } else {
      const defSpherical = new THREE.Spherical().setFromVector3(this.defaultCameraPos);
      targetTheta = defSpherical.theta;
      targetPhi = defSpherical.phi;
      targetRadius = defSpherical.radius;
    }

    if (!smooth || !this.spherical) {
      if (this.spherical) {
        this.spherical.theta = targetTheta;
        this.spherical.phi = targetPhi;
        this.spherical.radius = targetRadius;
        this.camera.position.setFromSpherical(this.spherical);
      } else {
        this.camera.position.copy(this.defaultCameraPos);
      }
      this.camera.lookAt(0, 0, 0);
      return;
    }

    const startTheta = this.spherical.theta;
    const startPhi = this.spherical.phi;
    const startRadius = this.spherical.radius;

    // Đường đi ngắn nhất cho góc theta (-PI đến PI)
    let deltaTheta = (targetTheta - startTheta) % (2 * Math.PI);
    if (deltaTheta > Math.PI) deltaTheta -= 2 * Math.PI;
    if (deltaTheta < -Math.PI) deltaTheta += 2 * Math.PI;

    const deltaPhi = targetPhi - startPhi;
    const deltaRadius = targetRadius - startRadius;

    const startTime = performance.now();
    const duration = 280;

    const animateReset = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const ease = 1 - Math.pow(1 - progress, 3);

      this.spherical.theta = startTheta + deltaTheta * ease;
      this.spherical.phi = startPhi + deltaPhi * ease;
      this.spherical.radius = startRadius + deltaRadius * ease;

      this.camera.position.setFromSpherical(this.spherical);
      this.camera.lookAt(0, 0, 0);

      if (progress < 1) {
        requestAnimationFrame(animateReset);
      }
    };
    requestAnimationFrame(animateReset);
  }

  // Thực thi hoạt họa xoay một tầng
  queueMove(move) {
    this.animationQueue.push(move);
    if (!this.isAnimating) {
      this.processNextMove();
    }
  }

  processNextMove() {
    if (this.animationQueue.length === 0) {
      this.isAnimating = false;
      return;
    }

    this.isAnimating = true;
    const move = this.animationQueue.shift();

    if (this.onMoveStart) {
      this.onMoveStart(move, this.animationSpeed);
    }

    // Xác định mặt, trục, và góc xoay
    const faceKey = move[0];
    const isPrime = move.includes("'");
    const isDouble = move.includes('2');
    const turns = isDouble ? 2 : (isPrime ? -1 : 1);

    let axis = new THREE.Vector3();
    let filterFn = null;
    let angleRad = 0;

    switch (faceKey) {
      case 'U':
        axis.set(0, 1, 0);
        filterFn = (c) => c.position.y > 0.5;
        angleRad = -turns * Math.PI / 2;
        break;
      case 'D':
        axis.set(0, 1, 0);
        filterFn = (c) => c.position.y < -0.5;
        angleRad = turns * Math.PI / 2;
        break;
      case 'R':
        axis.set(1, 0, 0);
        filterFn = (c) => c.position.x > 0.5;
        angleRad = -turns * Math.PI / 2;
        break;
      case 'L':
        axis.set(1, 0, 0);
        filterFn = (c) => c.position.x < -0.5;
        angleRad = turns * Math.PI / 2;
        break;
      case 'F':
        axis.set(0, 0, 1);
        filterFn = (c) => c.position.z > 0.5;
        angleRad = -turns * Math.PI / 2;
        break;
      case 'B':
        axis.set(0, 0, 1);
        filterFn = (c) => c.position.z < -0.5;
        angleRad = turns * Math.PI / 2;
        break;
    }

    // Nhóm các khối con của tầng này vào pivot tạm
    const rotatingCubies = this.cubies.filter(filterFn);
    const pivot = new THREE.Group();
    this.scene.add(pivot);

    rotatingCubies.forEach(cubie => {
      pivot.attach(cubie);
    });

    const startTime = performance.now();
    const duration = this.animationSpeed;
    const animVersion = this._syncVersion;

    const animateRotation = (now) => {
      if (animVersion !== this._syncVersion) {
        this.scene.remove(pivot);
        return;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Easing mượt
      const ease = progress < 0.5
        ? 2 * progress * progress
        : -1 + (4 - 2 * progress) * progress;

      const currentAngle = angleRad * ease;
      pivot.setRotationFromAxisAngle(axis, currentAngle);

      if (progress < 1) {
        requestAnimationFrame(animateRotation);
      } else {
        pivot.setRotationFromAxisAngle(axis, angleRad);
        pivot.updateMatrixWorld(true);

        // Tháo các khối con ra khỏi pivot và làm tròn tọa độ tránh sai số dấu phẩy động
        rotatingCubies.forEach(cubie => {
          this.cubeGroup.attach(cubie);
          cubie.position.x = Math.round(cubie.position.x);
          cubie.position.y = Math.round(cubie.position.y);
          cubie.position.z = Math.round(cubie.position.z);
          cubie.updateMatrixWorld(true);
        });

        this.scene.remove(pivot);

        // Áp dụng logic trạng thái toán học
        this.state.applyMove(move);
        this.updateMirrors();

        if (this.onMoveComplete) {
          this.onMoveComplete(move);
        }

        // Xử lý bước tiếp theo trong hàng đợi
        this.processNextMove();
      }
    };

    requestAnimationFrame(animateRotation);
  }

  // Đồng bộ lại toàn bộ khối 3D và gương từ state hiện tại (dùng khi nhập thế cờ thật hoặc đổi bảng màu)
  syncFromState() {
    this._syncVersion++;
    this.animationQueue = [];
    this.isAnimating = false;
    this.resetCube();
    this.updateMirrorChip();
  }

  // Khôi phục lại khối nguyên bản
  resetCube() {
    this.clearFocusVisuals();
    this.cubeGroup.clear();
    this.cubies = [];
    this.createCube();
    this.updateMirrors();
    this.applyFocusVisuals();
  }

  onResize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;

    const aspect = width / height;
    this.camera.aspect = aspect;
    if (aspect < 1) {
      this.camera.fov = 54;
      this.defaultCameraPos.set(6.6, 5.4, 8.0);
    } else {
      this.camera.fov = 42;
      this.defaultCameraPos.set(5.8, 4.8, 7.0);
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  setVisible(visible) {
    this.visible = visible;
    if (visible) {
      setTimeout(() => this.onResize(), 50);
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    if (this.visible !== false) {
      if (this.showPieceFocus && (this.focusMeshes.length > 0 || this.focusTargetMeshes.length > 0 || this.focusMirrorOverlays.length > 0)) {
        const now = performance.now() * 0.006;
        for (const grp of this.focusMeshes) {
          const wave = 0.5 + 0.5 * Math.sin(now - (grp.userData?.phase || 0));
          grp.scale.setScalar(1.0 + 0.022 * wave);
          if (grp.userData?.frameMat) grp.userData.frameMat.opacity = 0.72 + 0.28 * wave;
          if (grp.userData?.shellMat) grp.userData.shellMat.opacity = 0.06 + 0.11 * wave;
        }
        for (const slotGrp of this.focusTargetMeshes) {
          const wave = 0.5 + 0.5 * Math.sin(now - (slotGrp.userData?.phase || 0));
          if (slotGrp.userData?.wireMat) slotGrp.userData.wireMat.opacity = 0.62 + 0.36 * wave;
          if (slotGrp.userData?.padMat) slotGrp.userData.padMat.opacity = 0.10 + 0.16 * wave;
        }
        for (const ov of this.focusMirrorOverlays) {
          const wave = 0.5 + 0.5 * Math.sin(now - (ov.userData?.phase || 0));
          ov.scale.setScalar(1.0 + 0.03 * wave);
        }
      }
      this.updateDynamicMirrors();
      this.renderer.render(this.scene, this.camera);
    }
  }
}
