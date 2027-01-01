// Web export: draws the film on a canvas at the chosen tier and records it with MediaRecorder.
// Player and exporter share the same playback steps, so the file matches what you watched.
import { MAX_CLIP_MS, clampDuration, playbackOrientation, tierSize, type QualityKey } from './film';
import type { FilmExportLabels, FilmExportRequest, FilmExportResult, FilmShareResult } from './filmExportTypes';
import { filmColors } from './theme';

export const FILM_EXPORT_SUPPORTED = true;

const FPS = 30;
const INTRO_MS = 1400;
const GAP_MS = 1200;
const OUTRO_MS = 1200;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const BITS: Record<QualityKey, number> = { '720p': 4_000_000, '1080p': 8_000_000, '1440p': 16_000_000, '4K': 30_000_000 };

type Format = { mime: string; ext: string };

// MP4 with H.264 plays almost everywhere and carries a duration. WebM covers browsers that cannot record MP4.
// Chromium records Opus audio in MP4 and rejects an audio codec in the mime type, so name the video codec only.
function formats(): Format[] {
  if (typeof MediaRecorder === 'undefined') return [];
  const all: Format[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  return all.filter((item) => MediaRecorder.isTypeSupported(item.mime));
}

class Cancelled extends Error {}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function backdrop(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = filmColors.bg;
  ctx.fillRect(0, 0, width, height);
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawDayOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, dayText: string, dateText: string, k: number): void {
  const margin = 28 * k;
  const pad = 14 * k;
  const pillH = 38 * k;
  const pillPadX = 16 * k;
  const gap = 12 * k;
  const dayFont = `800 ${20 * k}px ${FONT}`;
  const dateFont = `700 ${22 * k}px ${FONT}`;
  const label = dayText.toUpperCase();
  ctx.font = dayFont;
  const dayW = ctx.measureText(label).width;
  ctx.font = dateFont;
  const dateW = ctx.measureText(dateText).width;
  const boxH = pillH + pad * 2;
  const boxW = Math.min(width - margin * 2, pad * 2 + pillPadX * 2 + dayW + gap + dateW);
  const boxX = margin;
  const boxY = height - margin - boxH;
  ctx.fillStyle = 'rgba(11, 11, 12, 0.76)';
  roundRect(ctx, boxX, boxY, boxW, boxH, 18 * k);
  ctx.fill();

  ctx.fillStyle = filmColors.accent;
  roundRect(ctx, boxX + pad, boxY + pad, pillPadX * 2 + dayW, pillH, pillH / 2);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = filmColors.accentInk;
  ctx.font = dayFont;
  ctx.fillText(label, boxX + pad + pillPadX, boxY + pad + pillH / 2 + k);
  ctx.fillStyle = filmColors.ink;
  ctx.font = dateFont;
  ctx.fillText(dateText, boxX + pad + pillPadX * 2 + dayW + gap, boxY + pad + pillH / 2 + k, Math.max(10, width - margin - pad - (boxX + pad + pillPadX * 2 + dayW + gap)));
  ctx.textBaseline = 'alphabetic';
}

function drawClipFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  video: HTMLVideoElement,
  dayText: string,
  dateText: string,
  k: number,
): void {
  backdrop(ctx, width, height);
  const vw = video.videoWidth || width;
  const vh = video.videoHeight || height;
  const scale = Math.min(width / vw, height / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  ctx.drawImage(video, (width - dw) / 2, (height - dh) / 2, dw, dh);
  drawDayOverlay(ctx, width, height, dayText, dateText, k);
}

function drawGapFrame(ctx: CanvasRenderingContext2D, width: number, height: number, labels: FilmExportLabels, day: number, k: number): void {
  backdrop(ctx, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = filmColors.accent;
  ctx.font = `800 ${18 * k}px ${FONT}`;
  ctx.fillText(labels.dayLabel(day).toUpperCase(), width / 2, height / 2 - 58 * k);
  ctx.fillStyle = filmColors.ink;
  ctx.font = `800 ${48 * k}px ${FONT}`;
  ctx.fillText(labels.gapTitle(day), width / 2, height / 2, width - 80 * k);
  ctx.fillStyle = filmColors.muted;
  ctx.font = `600 ${22 * k}px ${FONT}`;
  ctx.fillText(labels.gapSub, width / 2, height / 2 + 56 * k, width - 80 * k);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  brand: string,
  kicker: string,
  title: string,
  meta: string,
  k: number,
): void {
  backdrop(ctx, width, height);
  const padX = 36 * k;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = filmColors.ink;
  ctx.font = `800 ${22 * k}px ${FONT}`;
  const brandY = padX + 22 * k;
  ctx.fillText(brand, padX, brandY);
  const brandW = ctx.measureText(brand).width;
  ctx.fillStyle = filmColors.accent;
  ctx.beginPath();
  ctx.arc(padX + brandW + 9 * k, brandY - 3 * k, 4 * k, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = filmColors.accent;
  ctx.font = `800 ${16 * k}px ${FONT}`;
  ctx.fillText(kicker, padX, height / 2 - 100 * k);

  ctx.fillStyle = filmColors.ink;
  ctx.font = `800 ${54 * k}px ${FONT}`;
  const lines = wrapLines(ctx, title, width - padX * 2).slice(0, 3);
  let y = height / 2 - 36 * k;
  for (const line of lines) {
    ctx.fillText(line, padX, y, width - padX * 2);
    y += 60 * k;
  }

  ctx.fillStyle = filmColors.soft;
  ctx.font = `600 ${20 * k}px ${FONT}`;
  ctx.fillText(meta, padX, Math.min(y + 16 * k, height - padX), width - padX * 2);
}

function waitForVideo(video: HTMLVideoElement, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (video.readyState >= 2) {
      resolve();
      return;
    }
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadeddata', onLoaded);
      video.removeEventListener('error', onError);
    };
    const onLoaded = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('clip could not be loaded'));
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('clip took too long to load'));
    }, timeoutMs);
    video.addEventListener('loadeddata', onLoaded);
    video.addEventListener('error', onError);
  });
}

async function recordFilm(request: FilmExportRequest, format: Format): Promise<FilmExportResult> {
  const steps = request.steps;
  const size = tierSize(request.tier, playbackOrientation(steps));
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, reason: 'failed' };
  // Overlay and card text scale with the short side, so 720p and 4K carry the same layout.
  const k = Math.min(size.width, size.height) / 720;
  const total = steps.length;
  const cancelled = () => request.cancelled?.() === true;
  const raf = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const stream = canvas.captureStream(FPS);
  // Clip sound goes through one audio track, so the film is not silent.
  // A silent source keeps that track fed from the first frame. Without it the recorder drops the intro
  // and every other silent stretch while it waits for audio, and a suspended context would stall it entirely.
  let audio: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let silent: AudioScheduledSourceNode | null = null;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      const context = new Ctor();
      if (context.state === 'suspended') await context.resume().catch(() => undefined);
      if (context.state === 'running') {
        audio = context;
        audioDest = context.createMediaStreamDestination();
        const mute = context.createGain();
        mute.gain.value = 0;
        mute.connect(audioDest);
        silent = typeof context.createConstantSource === 'function' ? context.createConstantSource() : context.createOscillator();
        silent.connect(mute);
        silent.start();
        for (const track of audioDest.stream.getAudioTracks()) stream.addTrack(track);
      } else {
        await context.close().catch(() => undefined);
      }
    }
  } catch {
    audio = null;
    audioDest = null;
  }

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: format.mime, videoBitsPerSecond: BITS[request.tier], audioBitsPerSecond: 128_000 });
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    await audio?.close().catch(() => undefined);
    return { ok: false, reason: 'failed' };
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });
  let current: HTMLVideoElement | null = null;

  const hold = async (paint: () => void, ms: number) => {
    const start = performance.now();
    while (performance.now() - start < ms) {
      if (cancelled()) throw new Cancelled();
      paint();
      await raf();
    }
  };

  try {
    recorder.start(500);
    const labels = request.labels;
    await hold(() => drawCard(ctx, size.width, size.height, labels.brand, labels.introKicker, labels.introTitle, labels.introMeta, k), INTRO_MS);

    for (let index = 0; index < steps.length; index += 1) {
      if (cancelled()) throw new Cancelled();
      const step = steps[index];
      request.onProgress?.(index + 1, total);

      if (step.kind === 'missing') {
        await hold(() => drawGapFrame(ctx, size.width, size.height, labels, step.day, k), GAP_MS);
        continue;
      }

      const video = document.createElement('video');
      current = video;
      video.playsInline = true;
      video.preload = 'auto';
      video.muted = false;
      video.src = step.clip.uri;
      await waitForVideo(video, 8000);

      let node: MediaElementAudioSourceNode | null = null;
      if (audio && audioDest) {
        try {
          node = audio.createMediaElementSource(video);
          node.connect(audioDest);
        } catch {
          node = null;
        }
      }
      try {
        await video.play();
      } catch {
        // Browsers that block audio without a fresh tap still play the clip muted.
        video.muted = true;
        await video.play().catch(() => {
          throw new Error('clip could not start');
        });
      }

      const limitMs = clampDuration(step.clip.durationMs) || MAX_CLIP_MS;
      const started = performance.now();
      const dayText = labels.dayLabel(step.day);
      const dateText = labels.dateLabel(step.date);
      while (!video.ended && performance.now() - started < limitMs + 150) {
        if (cancelled()) throw new Cancelled();
        if (video.readyState >= 2) drawClipFrame(ctx, size.width, size.height, video, dayText, dateText, k);
        await raf();
      }
      video.pause();
      if (node) {
        try {
          node.disconnect();
        } catch {
          // The node was already detached.
        }
      }
      video.removeAttribute('src');
      video.load();
      current = null;
    }

    await hold(
      () => drawCard(ctx, size.width, size.height, labels.brand, labels.introKicker, labels.outroTitle, labels.outroSub, k),
      OUTRO_MS,
    );
    if (cancelled()) throw new Cancelled();
    recorder.stop();
    await stopped;

    const blob = new Blob(chunks, { type: recorder.mimeType || format.mime });
    if (blob.size === 0) return { ok: false, reason: 'failed' };
    return { ok: true, blob, mimeType: blob.type, ext: format.ext, width: size.width, height: size.height };
  } catch (error) {
    try {
      if (recorder.state !== 'inactive') recorder.stop();
    } catch {
      // Recorder was already stopped.
    }
    await stopped.catch(() => undefined);
    return { ok: false, reason: error instanceof Cancelled ? 'cancelled' : 'failed' };
  } finally {
    try {
      current?.pause();
    } catch {
      // Video was already released.
    }
    try {
      silent?.stop();
    } catch {
      // The source was already stopped.
    }
    stream.getTracks().forEach((track) => track.stop());
    await audio?.close().catch(() => undefined);
  }
}

export async function exportFilm(request: FilmExportRequest): Promise<FilmExportResult> {
  const options = formats();
  if (options.length === 0 || typeof HTMLCanvasElement === 'undefined') return { ok: false, reason: 'unsupported' };
  let last: FilmExportResult = { ok: false, reason: 'failed' };
  for (const format of options) {
    if (request.cancelled?.()) return { ok: false, reason: 'cancelled' };
    last = await recordFilm(request, format);
    if (last.ok || last.reason === 'cancelled') return last;
  }
  return last;
}

export function deliverFilm(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function shareFilmFile(blob: Blob, fileName: string, title: string): Promise<FilmShareResult> {
  try {
    const file = new File([blob], fileName, { type: blob.type || 'video/mp4' });
    if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return 'shared';
    }
  } catch (error) {
    if ((error as DOMException | null)?.name === 'AbortError') return 'cancelled';
  }
  return 'unavailable';
}
