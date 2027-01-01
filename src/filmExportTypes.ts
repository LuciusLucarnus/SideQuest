// Shared types for the film exporter. The web build renders the finished film; the native build has no encoder yet.
import type { FilmStep, QualityKey } from './film';

export type FilmExportLabels = {
  brand: string;
  introKicker: string;
  introTitle: string;
  introMeta: string;
  dayLabel: (day: number) => string;
  dateLabel: (date: string) => string;
  gapTitle: (day: number) => string;
  gapSub: string;
  outroTitle: string;
  outroSub: string;
};

export type FilmExportRequest = {
  steps: FilmStep[];
  tier: QualityKey;
  labels: FilmExportLabels;
  onProgress?: (done: number, total: number) => void;
  cancelled?: () => boolean;
};

export type FilmExportResult =
  | { ok: true; blob: Blob; mimeType: string; ext: string; width: number; height: number }
  | { ok: false; reason: 'unsupported' | 'failed' | 'cancelled' };

export type FilmShareResult = 'shared' | 'cancelled' | 'unavailable';
