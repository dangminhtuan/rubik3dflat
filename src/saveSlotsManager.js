import { validateFacelets } from './rubikState.js';
import { i18n } from './i18n.js';

export const AUTOSAVE_KEY = 'rubik_autosave_session_v1';
export const SLOTS_KEY = 'rubik_saved_slots_v1';
export const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
export const MAX_SAVED_SLOTS = 50;

export function formatElapsedMs(ms) {
  const safe = Math.max(0, Number(ms) || 0);
  const min = Math.floor(safe / 60000);
  const sec = Math.floor((safe % 60000) / 1000);
  const cs = Math.floor((safe % 1000) / 10);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function makeSlotId() {
  return `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeSlotRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawFacelets = String(raw.facelets || raw.state || '').trim().toUpperCase();
  const res = validateFacelets(rawFacelets);
  if (!res.valid) return null;

  const savedAt = raw.savedAt && !Number.isNaN(Date.parse(raw.savedAt))
    ? new Date(raw.savedAt).toISOString()
    : new Date().toISOString();

  return {
    version: 1,
    app: 'rubik-3d-flat',
    id: String(raw.id || makeSlotId()),
    name: String(raw.name || raw.stageText || 'Rubik Save').trim().slice(0, 120) || 'Rubik Save',
    note: String(raw.note || '').trim().slice(0, 500),
    facelets: rawFacelets,
    moveCount: Math.max(0, Number(raw.moveCount) || 0),
    elapsedMs: Math.max(0, Math.round(Number(raw.elapsedMs) || 0)),
    stage: Number(raw.stage) || 0,
    stageText: String(raw.stageText || '').trim().slice(0, 80),
    savedAt,
  };
}

export function saveAutoSession({ facelets, moveCount = 0, elapsedMs = 0, isScrambled = false }) {
  if (typeof localStorage === 'undefined') return false;
  const cleanFacelets = String(facelets || '').trim().toUpperCase();
  const res = validateFacelets(cleanFacelets);
  if (!res.valid) return false;

  const moves = Math.max(0, Number(moveCount) || 0);
  if (cleanFacelets === SOLVED_FACELETS && !isScrambled && moves === 0) {
    localStorage.removeItem(AUTOSAVE_KEY);
    return true;
  }

  const payload = {
    version: 1,
    app: 'rubik-3d-flat',
    facelets: cleanFacelets,
    moveCount: moves,
    elapsedMs: Math.max(0, Math.round(Number(elapsedMs) || 0)),
    isScrambled: !!isScrambled,
    savedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadAutoSession() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const cleanFacelets = String(parsed.facelets || '').trim().toUpperCase();
    const res = validateFacelets(cleanFacelets);
    if (!res.valid) return null;

    return {
      facelets: cleanFacelets,
      moveCount: Math.max(0, Number(parsed.moveCount) || 0),
      elapsedMs: Math.max(0, Math.round(Number(parsed.elapsedMs) || 0)),
      isScrambled: !!parsed.isScrambled,
      savedAt: parsed.savedAt || null,
    };
  } catch {
    return null;
  }
}

export function clearAutoSession() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {}
}

export function listSavedSlots() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SLOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.slots) ? parsed.slots : []);
    return arr.map(normalizeSlotRecord).filter(Boolean).slice(0, MAX_SAVED_SLOTS);
  } catch {
    return [];
  }
}

function writeSavedSlots(slots) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SLOTS_KEY, JSON.stringify(slots.slice(0, MAX_SAVED_SLOTS)));
  } catch {}
}

export function addSavedSlot({ name, note = '', facelets, moveCount = 0, elapsedMs = 0, stage = 0, stageText = '' }) {
  const slot = normalizeSlotRecord({
    id: makeSlotId(),
    name,
    note,
    facelets,
    moveCount,
    elapsedMs,
    stage,
    stageText,
    savedAt: new Date().toISOString(),
  });
  if (!slot) return null;

  const existing = listSavedSlots();
  const next = [slot, ...existing].slice(0, MAX_SAVED_SLOTS);
  writeSavedSlots(next);
  return slot;
}

export function deleteSavedSlot(id) {
  const targetId = String(id || '');
  const next = listSavedSlots().filter((s) => s.id !== targetId);
  writeSavedSlots(next);
  return next;
}

export function serializeSlotJSON(slot) {
  return JSON.stringify(slot, null, 2);
}

export function serializeBundleJSON(slots) {
  return JSON.stringify({
    version: 1,
    app: 'rubik-3d-flat',
    exportedAt: new Date().toISOString(),
    slots,
  }, null, 2);
}

function stripMarkdownFences(rawText) {
  return String(rawText || '')
    .trim()
    .replace(/^```(?:json|text)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function parseImportedSnapshots(rawText) {
  const cleaned = stripMarkdownFences(rawText);
  if (!cleaned) {
    return { valid: false, errorCode: 'empty' };
  }

  // Hỗ trợ dán trực tiếp chuỗi Kociemba 54 ký tự
  if (/^[URFDLB]{54}$/i.test(cleaned)) {
    const slot = normalizeSlotRecord({ facelets: cleaned.toUpperCase(), name: 'Imported Cube' });
    return slot
      ? { valid: true, slots: [slot] }
      : { valid: false, errorCode: 'invalid_facelets' };
  }

  let parsed = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (match) {
      try {
        parsed = JSON.parse(match[1]);
      } catch {
        parsed = null;
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, errorCode: 'parse_error' };
  }

  let candidates = [];
  if (Array.isArray(parsed)) {
    candidates = parsed;
  } else if (Array.isArray(parsed.slots)) {
    candidates = parsed.slots;
  } else if (parsed.facelets || parsed.state) {
    candidates = [parsed];
  } else {
    return { valid: false, errorCode: 'parse_error' };
  }

  const validSlots = candidates.map(normalizeSlotRecord).filter(Boolean);
  if (validSlots.length === 0) {
    return { valid: false, errorCode: 'invalid_facelets' };
  }

  return { valid: true, slots: validSlots };
}

export function mergeImportedSlots(importedSlots) {
  const existing = listSavedSlots();
  const byId = new Set(existing.map((s) => s.id));
  const bySignature = new Set(existing.map((s) => `${s.facelets}|${s.name}|${s.note}`));

  const toAdd = [];
  for (const item of (importedSlots || [])) {
    const norm = normalizeSlotRecord(item);
    if (!norm) continue;
    const sig = `${norm.facelets}|${norm.name}|${norm.note}`;
    if (byId.has(norm.id) || bySignature.has(sig)) continue;
    byId.add(norm.id);
    bySignature.add(sig);
    toAdd.push(norm);
  }

  const merged = [...toAdd, ...existing].slice(0, MAX_SAVED_SLOTS);
  writeSavedSlots(merged);
  return { added: toAdd.length, total: merged.length, slots: merged, addedSlots: toAdd };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatShortDate(iso) {
  try {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch {
    return '';
  }
}

export class SaveSlotsModal {
  constructor({ getSnapshotContext, onLoadSnapshot, onToast }) {
    this.getSnapshotContext = getSnapshotContext;
    this.onLoadSnapshot = onLoadSnapshot;
    this.onToast = onToast;

    this.overlay = document.getElementById('save-slots-modal');
    this.btnClose = document.getElementById('btn-close-save-modal');
    this.inputName = document.getElementById('input-slot-name');
    this.inputNote = document.getElementById('input-slot-note');
    this.btnSaveCurrent = document.getElementById('btn-save-current-slot');
    this.listEl = document.getElementById('saved-slots-list');
    this.countEl = document.getElementById('saved-slots-count');
    this.btnExport = document.getElementById('btn-export-slots-json');
    this.btnImportFile = document.getElementById('btn-import-slots-file');
    this.fileInput = document.getElementById('input-import-slots-file');
    this.btnTogglePaste = document.getElementById('btn-toggle-paste-slot-json');
    this.pasteArea = document.getElementById('slot-paste-area');
    this.textareaPaste = document.getElementById('textarea-import-slot-json');
    this.btnConfirmPaste = document.getElementById('btn-confirm-paste-slot-json');
    this.importMsgEl = document.getElementById('slot-import-msg');

    this.bindEvents();
  }

  bindEvents() {
    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => this.close());
    }
    if (this.overlay) {
      this.overlay.addEventListener('click', (e) => {
        if (e.target === this.overlay) this.close();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.overlay && this.overlay.style.display !== 'none') {
        this.close();
      }
    });

    if (this.btnSaveCurrent) {
      this.btnSaveCurrent.addEventListener('click', () => this.handleSaveCurrent());
    }
    if (this.inputName) {
      this.inputName.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleSaveCurrent();
        }
      });
    }

    if (this.listEl) {
      this.listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action]');
        if (!btn) return;
        const id = btn.getAttribute('data-id');
        const action = btn.getAttribute('data-action');
        const slots = listSavedSlots();
        const slot = slots.find((s) => s.id === id);
        if (!slot) return;

        if (action === 'load') {
          this.close();
          this.onLoadSnapshot?.(slot);
        } else if (action === 'copy') {
          this.copyText(serializeSlotJSON(slot), i18n.t('save_toast_copied'));
        } else if (action === 'delete') {
          deleteSavedSlot(id);
          this.renderList();
        }
      });
    }

    if (this.btnExport) {
      this.btnExport.addEventListener('click', () => this.handleExportJSON());
    }
    if (this.btnImportFile && this.fileInput) {
      this.btnImportFile.addEventListener('click', () => {
        this.fileInput.value = '';
        this.fileInput.click();
      });
      this.fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => this.handleImportRawText(String(reader.result || ''));
        reader.readAsText(file);
      });
    }

    if (this.btnTogglePaste && this.pasteArea) {
      this.btnTogglePaste.addEventListener('click', () => {
        const isHidden = this.pasteArea.style.display === 'none';
        this.pasteArea.style.display = isHidden ? 'flex' : 'none';
        if (isHidden && this.textareaPaste) {
          this.textareaPaste.focus();
        }
      });
    }

    if (this.btnConfirmPaste && this.textareaPaste) {
      this.btnConfirmPaste.addEventListener('click', () => {
        const text = this.textareaPaste.value;
        const ok = this.handleImportRawText(text);
        if (ok) {
          this.textareaPaste.value = '';
          if (this.pasteArea) this.pasteArea.style.display = 'none';
        }
      });
    }
  }

  open() {
    if (!this.overlay) return;
    const ctx = this.getSnapshotContext?.() || {};
    if (this.inputName) {
      this.inputName.value = ctx.defaultName || '';
    }
    if (this.inputNote) {
      this.inputNote.value = '';
    }
    if (this.importMsgEl) {
      this.importMsgEl.textContent = '';
      this.importMsgEl.className = 'save-import-msg';
    }
    if (this.pasteArea) {
      this.pasteArea.style.display = 'none';
    }
    this.renderList();
    this.overlay.style.display = 'flex';
  }

  close() {
    if (this.overlay) {
      this.overlay.style.display = 'none';
    }
  }

  handleSaveCurrent() {
    const ctx = this.getSnapshotContext?.();
    if (!ctx || !ctx.facelets) return;
    const name = (this.inputName?.value || '').trim() || ctx.defaultName || 'Rubik Save';
    const note = (this.inputNote?.value || '').trim();

    const saved = addSavedSlot({
      name,
      note,
      facelets: ctx.facelets,
      moveCount: ctx.moveCount,
      elapsedMs: ctx.elapsedMs,
      stage: ctx.stage,
      stageText: ctx.stageText,
    });
    if (!saved) {
      this.setImportMessage(i18n.t('save_err_invalid_cube'), 'err');
      return;
    }

    if (this.inputNote) this.inputNote.value = '';
    this.renderList();
    this.onToast?.(i18n.t('save_toast_saved', { name: saved.name }));
  }

  handleExportJSON() {
    let slots = listSavedSlots();
    if (slots.length === 0) {
      const ctx = this.getSnapshotContext?.();
      if (!ctx || !ctx.facelets) return;
      const single = normalizeSlotRecord({
        name: (this.inputName?.value || '').trim() || ctx.defaultName || 'Rubik Save',
        note: (this.inputNote?.value || '').trim(),
        facelets: ctx.facelets,
        moveCount: ctx.moveCount,
        elapsedMs: ctx.elapsedMs,
        stage: ctx.stage,
        stageText: ctx.stageText,
      });
      if (single) slots = [single];
    }

    const content = serializeBundleJSON(slots);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const filename = `rubik-saves-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;

    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    this.onToast?.(i18n.t('save_toast_exported', { count: slots.length }));
  }

  handleImportRawText(rawText) {
    const parsed = parseImportedSnapshots(rawText);
    if (!parsed.valid) {
      const msgKey = parsed.errorCode === 'invalid_facelets' ? 'save_err_invalid_cube' : 'save_err_invalid_json';
      this.setImportMessage(i18n.t(msgKey), 'err');
      return false;
    }

    const res = mergeImportedSlots(parsed.slots);
    this.renderList();
    const msg = i18n.t('save_toast_imported', { count: res.added > 0 ? res.added : parsed.slots.length });
    this.setImportMessage(msg, 'ok');
    this.onToast?.(msg);
    return true;
  }

  setImportMessage(msg, kind = 'ok') {
    if (!this.importMsgEl) return;
    this.importMsgEl.textContent = msg;
    this.importMsgEl.className = `save-import-msg status-${kind}`;
  }

  async copyText(text, toastMsg) {
    try {
      await navigator.clipboard.writeText(text);
      this.onToast?.(toastMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this.onToast?.(toastMsg);
      } catch {}
      document.body.removeChild(ta);
    }
  }

  renderList() {
    if (!this.listEl) return;
    const slots = listSavedSlots();
    if (this.countEl) {
      this.countEl.textContent = String(slots.length);
    }

    if (slots.length === 0) {
      this.listEl.innerHTML = `<div class="saved-slots-empty">${escapeHtml(i18n.t('save_list_empty'))}</div>`;
      return;
    }

    const loadLabel = escapeHtml(i18n.t('save_btn_load'));
    const copyLabel = escapeHtml(i18n.t('save_btn_copy_json'));
    const delTitle = escapeHtml(i18n.t('save_btn_delete'));

    this.listEl.innerHTML = slots.map((slot) => {
      const stagePill = slot.stageText ? `<span class="slot-stage-pill">${escapeHtml(slot.stageText)}</span>` : '';
      const noteHtml = slot.note ? `<div class="saved-slot-note">${escapeHtml(slot.note)}</div>` : '';
      const timeText = formatElapsedMs(slot.elapsedMs);
      const dateText = formatShortDate(slot.savedAt);
      const safeId = escapeHtml(slot.id);

      return `
        <div class="saved-slot-item">
          <div class="saved-slot-top">
            <div class="saved-slot-title-wrap">
              <span class="saved-slot-name">${escapeHtml(slot.name)}</span>
              ${stagePill}
            </div>
            <div class="saved-slot-meta">${slot.moveCount}m · ${timeText} · ${escapeHtml(dateText)}</div>
          </div>
          ${noteHtml}
          <div class="saved-slot-actions">
            <button type="button" class="mini-pill-btn btn-slot-load" data-action="load" data-id="${safeId}">${loadLabel}</button>
            <button type="button" class="mini-pill-btn" data-action="copy" data-id="${safeId}">${copyLabel}</button>
            <button type="button" class="mini-pill-btn btn-slot-del" data-action="delete" data-id="${safeId}" title="${delTitle}">🗑️</button>
          </div>
        </div>
      `;
    }).join('');
  }
}
