// Web film media: clips live in IndexedDB as blobs and get a fresh object URL on every load.
// Object URLs from a previous session stop working after a reload, so the film state is rehydrated.
import * as ImagePicker from 'expo-image-picker';
import type { FilmClip, FilmMap } from './film';

const DB_NAME = 'sidequest-films';
const STORE = 'clips';

export type ClipProbe = { width: number; height: number; durationMs: number };

export type PickedVideo = { uri: string; blob: File | null; width: number; height: number; durationMs: number };

export type ClipSourceInput = { uri: string; blob?: Blob | File | null; ext: string };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB did not open'));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
    });
  } finally {
    db.close();
  }
}

export function probeVideo(uri: string): Promise<ClipProbe | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let done = false;
    const finish = (probe: ClipProbe | null) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      video.removeAttribute('src');
      try {
        video.load();
      } catch {
        // Nothing to clean up.
      }
      resolve(probe);
    };
    const timer = window.setTimeout(() => finish(null), 6000);
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      // Recordings made in the browser can report Infinity here. The caller has the wall clock length then.
      const seconds = video.duration;
      finish(width > 0 && height > 0 ? { width, height, durationMs: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0 } : null);
    };
    video.onerror = () => finish(null);
    video.src = uri;
  });
}

export async function pickFilmVideo(): Promise<PickedVideo | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsEditing: false, quality: 1 });
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return null;
  // The web picker reports the video length in seconds, the native picker in milliseconds.
  return {
    uri: asset.uri,
    blob: asset.file ?? null,
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    durationMs: Math.round((asset.duration ?? 0) * 1000),
  };
}

export async function storeClipMedia(id: string, source: ClipSourceInput): Promise<{ uri: string }> {
  let blob = source.blob ?? null;
  if (!blob) {
    const response = await fetch(source.uri);
    blob = await response.blob();
  }
  try {
    await withStore('readwrite', (store) => store.put(blob, id));
  } catch {
    // No IndexedDB (for example a private window). The clip still works until the page reloads.
  }
  return { uri: URL.createObjectURL(blob) };
}

export async function deleteClipMedia(id: string, _uri: string): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.delete(id));
  } catch {
    // The clip blob is already gone.
  }
}

export async function hydrateFilms(films: FilmMap): Promise<FilmMap> {
  const out: FilmMap = {};
  for (const [questId, clips] of Object.entries(films)) {
    const kept: FilmClip[] = [];
    for (const clip of clips) {
      try {
        const blob = await withStore<Blob | undefined>('readonly', (store) => store.get(clip.id) as IDBRequest<Blob | undefined>);
        if (!blob) continue;
        kept.push({ ...clip, uri: URL.createObjectURL(blob) });
      } catch {
        kept.push(clip);
      }
    }
    if (kept.length > 0) out[questId] = kept;
  }
  return out;
}
