import { VideoProject } from './types';

const LIBRARY_STORAGE_KEY = 'estudio-corto:projects:v1';
const AUDIO_DB_NAME = 'estudio-corto-audio';
const AUDIO_STORE_NAME = 'clips';

function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible'));
      return;
    }
    const req = indexedDB.open(AUDIO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        db.createObjectStore(AUDIO_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveSceneAudio(
  sceneId: string,
  base64: string
): Promise<void> {
  try {
    const db = await openAudioDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      tx.objectStore(AUDIO_STORE_NAME).put(base64, sceneId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Non-fatal: audio remains available in memory during session
  }
}

export async function loadSceneAudio(
  sceneId: string
): Promise<string | undefined> {
  try {
    const db = await openAudioDB();
    const res = await new Promise<string | undefined>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const req = tx.objectStore(AUDIO_STORE_NAME).get(sceneId);
      req.onsuccess = () =>
        resolve(typeof req.result === 'string' ? req.result : undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return undefined;
  }
}

export async function deleteProjectAudio(project: VideoProject): Promise<void> {
  try {
    const db = await openAudioDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite');
      const store = tx.objectStore(AUDIO_STORE_NAME);
      for (const s of project.scenes) {
        store.delete(s.id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage cleanup error
  }
}

function stripAudioForLocalStorage(project: VideoProject): VideoProject {
  return {
    ...project,
    scenes: project.scenes.map(({ audioBase64: _ignored, ...rest }) => rest),
  };
}

export function loadLibraryProjects(): VideoProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as VideoProject[];
  } catch {
    return [];
  }
}

export function saveLibraryProjects(projects: VideoProject[]): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = projects.slice(0, 30).map(stripAudioForLocalStorage);
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // Gracefully skip if quota exceeded
  }
}

export async function hydrateProjectAudio(
  project: VideoProject
): Promise<VideoProject> {
  const scenes = await Promise.all(
    project.scenes.map(async (scene) => {
      if (scene.audioBase64) return scene;
      const stored = await loadSceneAudio(scene.id);
      if (stored) {
        return { ...scene, audioBase64: stored, hasAudio: true };
      }
      return scene;
    })
  );
  return { ...project, scenes };
}
