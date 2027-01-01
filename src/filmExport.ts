// Native builds record clips and play the film, but Expo ships no video encoder for a finished film file.
// The web build draws the film on a canvas and records it with MediaRecorder (see filmExport.web.ts).
import type { FilmExportRequest, FilmExportResult, FilmShareResult } from './filmExportTypes';

export const FILM_EXPORT_SUPPORTED = false;

export async function exportFilm(_request: FilmExportRequest): Promise<FilmExportResult> {
  return { ok: false, reason: 'unsupported' };
}

export function deliverFilm(_blob: Blob, _fileName: string): void {
  // No encoded file to hand to the browser.
}

export async function shareFilmFile(_blob: Blob, _fileName: string, _title: string): Promise<FilmShareResult> {
  return 'unavailable';
}
