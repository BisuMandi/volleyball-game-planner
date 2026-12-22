import { AppDataSnapshot, AppPreferences } from '../types/volleyball';
import { DEFAULT_CHECKLISTS, DEFAULT_DRILLS } from './defaultDrills';

const DB_NAME = 'sideout_volleyball_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'snapshot';
const LS_BACKUP_KEY = 'sideout_volleyball_backup_v1';

export const DEFAULT_PREFERENCES: AppPreferences = {
  system: '5-1',
  rotation: 1,
  phase: 'Serve-Receive',
  courtView: 'full',
  courtOrientation: 'horizontal',
  courtTheme: 'taraflex',
  liberoEnabled: true,
  showZones: true,
  showOverlapOverlay: true,
  overlapCheckEnabled: true,
  showOpponents: true,
  activeTool: 'select',
  arrowStyle: 'solid',
  pathMode: 'straight',
  arrowColor: '#FACC15',
  strokeWidth: 2,
};

export function createDefaultSnapshot(): AppDataSnapshot {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    boards: {},
    savedPlays: [],
    drills: DEFAULT_DRILLS.map((d) => ({ ...d })),
    checklists: DEFAULT_CHECKLISTS.map((c) => ({
      ...c,
      drillIds: [...c.drillIds],
      completedDrillIds: [...c.completedDrillIds],
    })),
    preferences: { ...DEFAULT_PREFERENCES },
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSnapshot(): Promise<AppDataSnapshot> {
  try {
    const db = await openDB();
    const record = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (isValidSnapshot(record)) {
      return mergeSnapshotDefaults(record);
    }
  } catch {
    // Fallback to localStorage seamlessly
  }

  try {
    const raw = localStorage.getItem(LS_BACKUP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidSnapshot(parsed)) {
        return mergeSnapshotDefaults(parsed);
      }
    }
  } catch {
    // Corrupt or blocked localStorage
  }

  return createDefaultSnapshot();
}

export async function saveSnapshot(snapshot: AppDataSnapshot): Promise<void> {
  const stamped: AppDataSnapshot = {
    ...snapshot,
    version: 1,
    exportedAt: new Date().toISOString(),
  };

  // Always mirror to localStorage for instant synchronous safety
  try {
    localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(stamped));
  } catch {
    // Quota exceeded or disabled
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(stamped, STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // IndexedDB unavailable; localStorage already persisted
  }
}

export function isValidSnapshot(value: unknown): value is Partial<AppDataSnapshot> {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  if (obj.version !== undefined && obj.version !== 1) return false;
  if (obj.boards !== undefined && (typeof obj.boards !== 'object' || obj.boards === null || Array.isArray(obj.boards))) {
    return false;
  }
  if (obj.drills !== undefined && !Array.isArray(obj.drills)) return false;
  if (obj.checklists !== undefined && !Array.isArray(obj.checklists)) return false;
  if (obj.savedPlays !== undefined && !Array.isArray(obj.savedPlays)) return false;
  return true;
}

export function mergeSnapshotDefaults(raw: Partial<AppDataSnapshot>): AppDataSnapshot {
  const base = createDefaultSnapshot();
  return {
    version: 1,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    boards: raw.boards && typeof raw.boards === 'object' ? raw.boards : {},
    savedPlays: Array.isArray(raw.savedPlays) ? raw.savedPlays : [],
    drills: Array.isArray(raw.drills) && raw.drills.length >= 0 ? raw.drills : base.drills,
    checklists: Array.isArray(raw.checklists) ? raw.checklists : base.checklists,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(raw.preferences && typeof raw.preferences === 'object' ? raw.preferences : {}),
    },
  };
}

export function downloadSnapshotJSON(snapshot: AppDataSnapshot): void {
  const payload: AppDataSnapshot = {
    ...snapshot,
    version: 1,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sideout-playbook-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedJSON(text: string): { ok: true; data: AppDataSnapshot } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(text);
    if (!isValidSnapshot(parsed)) {
      return {
        ok: false,
        error: 'This file is not a valid Sideout JSON backup.',
      };
    }
    return {
      ok: true,
      data: mergeSnapshotDefaults(parsed),
    };
  } catch {
    return {
      ok: false,
      error: 'Could not read JSON file. Please check that the file is not corrupted.',
    };
  }
}
