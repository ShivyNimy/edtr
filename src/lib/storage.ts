import { getProjectDuration } from '@/lib/timeline';
import type { MediaAsset, Project, ProjectSummary } from '@/types/editor';

const PROJECT_KEY = 'edtr:project:v1';
const ASSETS_KEY = 'edtr:assets:v1';
const LIBRARY_INDEX_KEY = 'edtr:library:index:v1';
const LIBRARY_ITEM_PREFIX = 'edtr:library:proj:';
const DB_NAME = 'edtr_media_db';
const DB_VERSION = 1;
const BLOB_STORE = 'blobs';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

function openDb(): Promise<IDBDatabase | null> {
  if (!isBrowser() || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(BLOB_STORE)) {
          db.createObjectStore(BLOB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveMediaBlob(assetId: string, blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).put(blob, assetId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadMediaBlob(assetId: string): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BLOB_STORE, 'readonly');
      const req = tx.objectStore(BLOB_STORE).get(assetId);
      req.onsuccess = () => {
        db.close();
        resolve(req.result instanceof Blob ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteMediaBlob(assetId: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).delete(assetId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function saveProjectSnapshot(project: Project, assets: Record<string, MediaAsset>): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(PROJECT_KEY, JSON.stringify(project));
    const slimAssets: Record<string, MediaAsset> = {};
    for (const [id, asset] of Object.entries(assets)) {
      if (asset.isStarter) continue;
      slimAssets[id] = {
        ...asset,
        filmstrip: asset.filmstrip?.slice(0, 6),
      };
    }
    window.localStorage.setItem(ASSETS_KEY, JSON.stringify(slimAssets));
  } catch {
    try {
      window.localStorage.setItem(PROJECT_KEY, JSON.stringify(project));
      const minimal: Record<string, MediaAsset> = {};
      for (const [id, asset] of Object.entries(assets)) {
        if (asset.isStarter) continue;
        minimal[id] = { ...asset, filmstrip: undefined };
      }
      window.localStorage.setItem(ASSETS_KEY, JSON.stringify(minimal));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  saveProjectToLibrary(project);
}

export function loadProjectSnapshot(): {
  project: Project | null;
  assets: Record<string, MediaAsset>;
} {
  if (!isBrowser()) return { project: null, assets: {} };
  try {
    const rawProject = window.localStorage.getItem(PROJECT_KEY);
    const rawAssets = window.localStorage.getItem(ASSETS_KEY);
    const project = rawProject ? (JSON.parse(rawProject) as Project) : null;
    const assets = rawAssets ? (JSON.parse(rawAssets) as Record<string, MediaAsset>) : {};
    if (project && Array.isArray(project.tracks) && Array.isArray(project.clips)) {
      return { project, assets };
    }
  } catch {
    // Ignore corrupt state
  }
  return { project: null, assets: {} };
}

export function listSavedProjects(): ProjectSummary[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(LIBRARY_INDEX_KEY);
    const parsed = raw ? (JSON.parse(raw) as ProjectSummary[]) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveProjectToLibrary(project: Project): void {
  if (!isBrowser()) return;
  try {
    // Keep up to 16 projects saved in the browser library
    window.localStorage.setItem(`${LIBRARY_ITEM_PREFIX}${project.id}`, JSON.stringify(project));
    const existing = listSavedProjects().filter((p) => p.id !== project.id);
    const summary: ProjectSummary = {
      id: project.id,
      name: project.name,
      aspectRatio: project.aspectRatio,
      clipCount: project.clips.length,
      duration: getProjectDuration(project.clips),
      updatedAt: project.updatedAt || Date.now(),
    };
    const next = [summary, ...existing].slice(0, 16);
    window.localStorage.setItem(LIBRARY_INDEX_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export function loadProjectById(projectId: string): Project | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(`${LIBRARY_ITEM_PREFIX}${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Project;
    if (parsed && Array.isArray(parsed.tracks) && Array.isArray(parsed.clips)) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function deleteSavedProject(projectId: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(`${LIBRARY_ITEM_PREFIX}${projectId}`);
    const next = listSavedProjects().filter((p) => p.id !== projectId);
    window.localStorage.setItem(LIBRARY_INDEX_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export interface ProjectBackupPayload {
  format: 'edtr-project';
  version: 1;
  exportedAt: number;
  project: Project;
}

export function serializeProjectBackup(project: Project): string {
  const payload: ProjectBackupPayload = {
    format: 'edtr-project',
    version: 1,
    exportedAt: Date.now(),
    project,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseProjectBackup(raw: string): Project {
  const data = JSON.parse(raw) as Partial<ProjectBackupPayload> & Partial<Project>;
  const candidate = data.format === 'edtr-project' && data.project ? data.project : (data as Project);
  if (
    !candidate ||
    typeof candidate.name !== 'string' ||
    !Array.isArray(candidate.tracks) ||
    !Array.isArray(candidate.clips)
  ) {
    throw new Error('That file does not look like a valid edtr project backup.');
  }
  return candidate;
}
