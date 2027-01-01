// Native film media: probe clips, copy recordings and gallery picks into app storage, keep films on reload.
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { createVideoPlayer } from 'expo-video';
import type { FilmMap } from './film';

const FILM_DIR = 'sidequest-films';

function ensureFilmDirectory(): Directory {
  const dir = new Directory(Paths.document, FILM_DIR);
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

export type ClipProbe = { width: number; height: number; durationMs: number };

export type PickedVideo = { uri: string; blob: File | null; width: number; height: number; durationMs: number };

export type ClipSourceInput = { uri: string; blob?: Blob | File | null; ext: string };

// Reads size and length from the clip header, so the quality check uses real numbers.
export function probeVideo(uri: string): Promise<ClipProbe | null> {
  return new Promise((resolve) => {
    let player: ReturnType<typeof createVideoPlayer> | null = null;
    let sub: { remove: () => void } | null = null;
    let done = false;
    const finish = (probe: ClipProbe | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      sub?.remove();
      try {
        player?.release();
      } catch {
        // The player was already released.
      }
      resolve(probe);
    };
    const read = () => {
      if (!player) return;
      const track = player.videoTrack ?? player.availableVideoTracks?.[0] ?? null;
      const size = track?.size;
      if (!size || !(size.width > 0) || !(size.height > 0)) return;
      const seconds = player.duration;
      finish({
        width: Math.round(size.width),
        height: Math.round(size.height),
        durationMs: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0,
      });
    };
    const timer = setTimeout(() => finish(null), 6000);
    try {
      player = createVideoPlayer(uri);
      sub = player.addListener('statusChange', (event) => {
        if (event.status === 'readyToPlay') read();
        else if (event.status === 'error') finish(null);
      });
      if (player.status === 'readyToPlay') read();
    } catch {
      finish(null);
    }
  });
}

export async function pickFilmVideo(): Promise<PickedVideo | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsEditing: false, quality: 1 });
  const asset = result.canceled ? null : result.assets?.[0];
  if (!asset) return null;
  // The native picker reports the video length in milliseconds.
  return {
    uri: asset.uri,
    blob: null,
    width: asset.width ?? 0,
    height: asset.height ?? 0,
    durationMs: Math.round(asset.duration ?? 0),
  };
}

// Camera recordings and gallery picks land in a cache folder first. Copy them to the document
// folder so the film still has its clips after the system cleans the cache.
export async function storeClipMedia(id: string, source: ClipSourceInput): Promise<{ uri: string }> {
  const dir = ensureFilmDirectory();
  const target = new File(dir, `${id}.${source.ext || 'mp4'}`);
  if (target.exists) target.delete();
  await new File(source.uri).copy(target);
  return { uri: target.uri };
}

export async function deleteClipMedia(_id: string, uri: string): Promise<void> {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The file is already gone.
  }
}

// Files in the document folder keep their URI across app starts.
export async function hydrateFilms(films: FilmMap): Promise<FilmMap> {
  return films;
}
