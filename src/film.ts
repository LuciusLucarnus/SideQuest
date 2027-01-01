// Quest film: daily clips, day numbers, quality tiers, prices, purchases and source resolution.
// Pure logic so tests and the verify script can run it without React Native.
import type { Lang } from './types';

export type QualityKey = '720p' | '1080p' | '1440p' | '4K';

export type FilmTier = {
  key: QualityKey;
  label: string;
  // Short side of the output frame in pixels. 720p is 1280 x 720 in landscape.
  shortSide: number;
  longSide: number;
  priceUsd: number;
};

// One-time price per film. 720p stays free for good.
export const FILM_TIERS: readonly FilmTier[] = [
  { key: '720p', label: '720p', shortSide: 720, longSide: 1280, priceUsd: 0 },
  { key: '1080p', label: '1080p', shortSide: 1080, longSide: 1920, priceUsd: 5 },
  { key: '1440p', label: '1440p', shortSide: 1440, longSide: 2560, priceUsd: 10 },
  { key: '4K', label: '4K', shortSide: 2160, longSide: 3840, priceUsd: 20 },
];

export const FREE_TIER: QualityKey = '720p';
export const PAID_TIERS: QualityKey[] = ['1080p', '1440p', '4K'];

export function isQualityKey(value: unknown): value is QualityKey {
  return value === '720p' || value === '1080p' || value === '1440p' || value === '4K';
}

export function tier(key: QualityKey): FilmTier {
  return FILM_TIERS.find((item) => item.key === key) ?? FILM_TIERS[0];
}

export function tierRank(key: QualityKey): number {
  return FILM_TIERS.findIndex((item) => item.key === key);
}

export function tierSize(key: QualityKey, orientation: Orientation): Size {
  const item = tier(key);
  return orientation === 'portrait' ? { width: item.shortSide, height: item.longSide } : { width: item.longSide, height: item.shortSide };
}

export function usd(amount: number): string {
  return `$${amount}`;
}

// --- Purchases (one-time, per film, stored on the device) -----------------

// film key (quest id) -> bought tiers. Tiers covered by a higher purchase stay unlocked too.
export type FilmPurchases = Record<string, QualityKey[]>;

export type TierState = 'free' | 'owned' | 'included' | 'locked';

export function tierState(purchased: QualityKey[] | undefined, key: QualityKey): TierState {
  if (key === FREE_TIER) return 'free';
  const list = purchased ?? [];
  if (list.includes(key)) return 'owned';
  const rank = tierRank(key);
  return list.some((item) => tierRank(item) > rank) ? 'included' : 'locked';
}

export function canExportTier(purchased: QualityKey[] | undefined, key: QualityKey): boolean {
  return tierState(purchased, key) !== 'locked';
}

function sortedTiers(list: QualityKey[]): QualityKey[] {
  return [...new Set(list)].filter(isQualityKey).sort((a, b) => tierRank(a) - tierRank(b));
}

// Buying a tier unlocks it and every lower tier. Buying something already unlocked changes nothing.
export function buyTier(purchased: QualityKey[] | undefined, key: QualityKey): QualityKey[] {
  const list = purchased ?? [];
  if (key === FREE_TIER || tierState(list, key) !== 'locked') return sortedTiers(list);
  return sortedTiers([...list, key]);
}

export function sanitizePurchases(raw: unknown): FilmPurchases {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: FilmPurchases = {};
  for (const [filmId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const tiers = sortedTiers(value.filter((item) => isQualityKey(item) && item !== FREE_TIER));
    if (tiers.length > 0) out[filmId] = tiers;
  }
  return out;
}

// --- Source resolution ----------------------------------------------------

export type Orientation = 'landscape' | 'portrait';
export type Size = { width: number; height: number };

export function validSize(width: number, height: number): boolean {
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
}

export function shortSide(size: Size): number {
  return Math.min(size.width, size.height);
}

export function orientationOf(size: Size): Orientation {
  return size.height > size.width ? 'portrait' : 'landscape';
}

// The short side names the format: 1080 x 1920 and 1920 x 1080 are both 1080p, 3840 x 2160 is 4K.
export function sourceLabel(size: Size): string {
  const side = Math.round(shortSide(size));
  return side >= 2160 ? '4K' : `${side}p`;
}

export type SourceInfo = { size: Size; label: string };

// The weakest clip sets the honest source quality of the whole film.
export function filmSource(clips: { width: number; height: number }[]): SourceInfo | null {
  let weakest: Size | null = null;
  for (const clip of clips) {
    if (!validSize(clip.width, clip.height)) continue;
    if (!weakest || clip.width * clip.height < weakest.width * weakest.height) weakest = { width: clip.width, height: clip.height };
  }
  return weakest ? { size: weakest, label: sourceLabel(weakest) } : null;
}

export type UpscaleInfo = { source: SourceInfo; tier: FilmTier; output: Size; upscaled: boolean };

// Tells whether the chosen tier has more pixels than the clips can fill.
export function upscaleInfo(key: QualityKey, clips: { width: number; height: number }[]): UpscaleInfo | null {
  const source = filmSource(clips);
  if (!source) return null;
  const first = clips.find((clip) => validSize(clip.width, clip.height));
  const orientation = first ? orientationOf({ width: first.width, height: first.height }) : 'landscape';
  const item = tier(key);
  return {
    source,
    tier: item,
    output: tierSize(key, orientation),
    upscaled: shortSide(source.size) < item.shortSide,
  };
}

// --- Calendar days ---------------------------------------------------------

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Day numbers since 1 January 1970, counted in UTC so time zones and DST never shift a day.
function dayIndex(key: string): number | null {
  const match = DATE_RE.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = Date.UTC(year, month - 1, day);
  const check = new Date(time);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return Math.round(time / 86400000);
}

function fromDayIndex(index: number): string {
  const date = new Date(index * 86400000);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function isValidDateKey(key: string): boolean {
  return dayIndex(key) !== null;
}

export function dateKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(key: string, days: number): string {
  const index = dayIndex(key);
  return index === null ? key : fromDayIndex(index + Math.round(days));
}

export function diffDays(from: string, to: string): number {
  const a = dayIndex(from);
  const b = dayIndex(to);
  return a === null || b === null ? NaN : b - a;
}

export function dateFromKey(key: string): Date | null {
  const index = dayIndex(key);
  if (index === null) return null;
  const utc = new Date(index * 86400000);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

// "Mi, 17.12.2026" / "Wed, Dec 17, 2026" for the clip overlay.
export function filmDateLabel(key: string, lang: Lang): string {
  const date = dateFromKey(key);
  if (!date) return key;
  return new Intl.DateTimeFormat(
    lang === 'de' ? 'de-DE' : 'en-US',
    lang === 'de' ? { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' },
  ).format(date);
}

// Short form for compact rows: "Mi, 17.12." / "Wed, Dec 17".
export function filmDateShort(key: string, lang: Lang): string {
  const date = dateFromKey(key);
  if (!date) return key;
  return new Intl.DateTimeFormat(
    lang === 'de' ? 'de-DE' : 'en-US',
    lang === 'de' ? { weekday: 'short', day: '2-digit', month: '2-digit' } : { weekday: 'short', month: 'short', day: 'numeric' },
  ).format(date);
}

export function clipClock(ms: number): string {
  const seconds = Math.max(0, Math.round((Number.isFinite(ms) ? ms : 0) / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

// --- Clips -----------------------------------------------------------------

export type ClipOrigin = 'camera' | 'gallery';

export type FilmClip = {
  id: string;
  // Local calendar day, YYYY-MM-DD. One clip per day.
  date: string;
  uri: string;
  durationMs: number;
  width: number;
  height: number;
  origin: ClipOrigin;
  addedAt: number;
};

export type FilmMap = Record<string, FilmClip[]>;

export const MAX_CLIP_MS = 10_000;
// Camera and gallery metadata often overshoot by a few frames. Anything beyond this is a longer clip.
export const DURATION_SLACK_MS = 250;

export type ClipCheck = 'ok' | 'bad-date' | 'bad-duration' | 'too-long' | 'day-taken';

export function checkNewClip(clips: FilmClip[], date: string, durationMs: number, replace = false): ClipCheck {
  if (!isValidDateKey(date)) return 'bad-date';
  if (!Number.isFinite(durationMs) || durationMs <= 0) return 'bad-duration';
  if (durationMs > MAX_CLIP_MS + DURATION_SLACK_MS) return 'too-long';
  if (!replace && clips.some((clip) => clip.date === date)) return 'day-taken';
  return 'ok';
}

export function normalizeClipDuration(ms: number): number {
  return Math.min(MAX_CLIP_MS, Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0)));
}

// One clip per calendar day: a new clip for the same day replaces the old one.
export function upsertClip(clips: FilmClip[], clip: FilmClip): FilmClip[] {
  const next = { ...clip, durationMs: normalizeClipDuration(clip.durationMs) };
  return [...clips.filter((item) => item.date !== clip.date), next].sort((a, b) => a.date.localeCompare(b.date));
}

export function removeClip(clips: FilmClip[], date: string): FilmClip[] {
  return clips.filter((item) => item.date !== date);
}

export function clipsForQuest(films: FilmMap, questId: string): FilmClip[] {
  return films[questId] ?? [];
}

export function sanitizeFilms(raw: unknown): FilmMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: FilmMap = {};
  for (const [questId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(value)) continue;
    const byDate = new Map<string, FilmClip>();
    for (const item of value) {
      const clip = item as Partial<FilmClip> | null;
      if (!clip || typeof clip !== 'object') continue;
      if (typeof clip.id !== 'string' || !clip.id || typeof clip.uri !== 'string' || !clip.uri) continue;
      if (typeof clip.date !== 'string' || !isValidDateKey(clip.date)) continue;
      if (typeof clip.durationMs !== 'number' || !Number.isFinite(clip.durationMs) || clip.durationMs <= 0) continue;
      const width = typeof clip.width === 'number' && Number.isFinite(clip.width) && clip.width > 0 ? Math.round(clip.width) : 0;
      const height = typeof clip.height === 'number' && Number.isFinite(clip.height) && clip.height > 0 ? Math.round(clip.height) : 0;
      const origin: ClipOrigin = clip.origin === 'gallery' ? 'gallery' : 'camera';
      const addedAt = typeof clip.addedAt === 'number' && Number.isFinite(clip.addedAt) ? clip.addedAt : 0;
      byDate.set(clip.date, { id: clip.id, date: clip.date, uri: clip.uri, durationMs: normalizeClipDuration(clip.durationMs), width, height, origin, addedAt });
    }
    if (byDate.size > 0) out[questId] = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  return out;
}

// --- Day planning ----------------------------------------------------------

// Day 1 is the start date from the preparation when one is set. Without a start date the film
// starts on the day of the earliest clip, or today while the film is still empty.
export function filmAnchor(startDate: string | null | undefined, clips: FilmClip[], todayKey: string): string {
  if (startDate && isValidDateKey(startDate)) return startDate;
  let earliest: string | null = null;
  for (const clip of clips) {
    if (isValidDateKey(clip.date) && (earliest === null || clip.date < earliest)) earliest = clip.date;
  }
  return earliest ?? todayKey;
}

export type FilmDayStatus = 'recorded' | 'missing' | 'today' | 'upcoming';

export type FilmDay = { day: number; date: string; status: FilmDayStatus; clip: FilmClip | null };

export function filmDays(questDays: number, anchor: string, clips: FilmClip[], todayKey: string): FilmDay[] {
  const total = Math.max(1, Math.round(Number.isFinite(questDays) ? questDays : 1));
  const byDate = new Map(clips.map((clip) => [clip.date, clip]));
  const days: FilmDay[] = [];
  for (let day = 1; day <= total; day += 1) {
    const date = addDays(anchor, day - 1);
    const clip = byDate.get(date) ?? null;
    const status: FilmDayStatus = clip ? 'recorded' : date > todayKey ? 'upcoming' : date === todayKey ? 'today' : 'missing';
    days.push({ day, date, status, clip });
  }
  return days;
}

// The slot for today, also when today already has a clip.
export function todayDay(days: FilmDay[], todayKey: string): FilmDay | null {
  return days.find((day) => day.date === todayKey) ?? null;
}

export function missingPastDays(days: FilmDay[]): FilmDay[] {
  return days.filter((day) => day.status === 'missing');
}

export function recordedDays(days: FilmDay[]): FilmDay[] {
  return days.filter((day) => day.clip !== null);
}

export function filmProgress(questDays: number, clips: FilmClip[]): { recorded: number; total: number } {
  const total = Math.max(1, Math.round(Number.isFinite(questDays) ? questDays : 1));
  return { recorded: Math.min(clips.length, total), total };
}

// Only clips inside the film's day range count for progress. Clips outside it (for example after
// a start date change) stay visible so they can be removed, but never count as filmed days.
export function filmStats(
  questDays: number,
  startDate: string | null | undefined,
  clips: FilmClip[],
  todayKey: string,
): { recorded: number; total: number; days: FilmDay[]; outside: FilmClip[] } {
  const days = filmDays(questDays, filmAnchor(startDate, clips, todayKey), clips, todayKey);
  const dates = new Set(days.map((day) => day.date));
  return {
    recorded: days.filter((day) => day.clip !== null).length,
    total: days.length,
    days,
    outside: clips.filter((clip) => !dates.has(clip.date)),
  };
}

// Days before day 1 that can still be caught up when no start date is set. The earliest clip
// becomes day 1, and the quest never reaches further back than its day count.
export function backfillDates(questDays: number, startDate: string | null | undefined, clips: FilmClip[], todayKey: string): string[] {
  if (startDate && isValidDateKey(startDate)) return [];
  const anchor = filmAnchor(startDate, clips, todayKey);
  const total = Math.max(1, Math.round(Number.isFinite(questDays) ? questDays : 1));
  const earliest = addDays(todayKey, -(total - 1));
  const out: string[] = [];
  for (let date = addDays(anchor, -1); date >= earliest; date = addDays(date, -1)) {
    if (date < todayKey) out.push(date);
  }
  return out;
}

// --- Playback and export ---------------------------------------------------

export type FilmStep =
  | { kind: 'clip'; day: number; date: string; clip: FilmClip }
  | { kind: 'missing'; day: number; date: string };

// The film runs through every day up to today (or the last quest day) in order.
// Days without a clip become a short note and are skipped that way.
export function playbackSteps(days: FilmDay[], todayKey: string): FilmStep[] {
  const steps: FilmStep[] = [];
  for (const day of days) {
    if (day.clip) steps.push({ kind: 'clip', day: day.day, date: day.date, clip: day.clip });
    else if (day.date <= todayKey) steps.push({ kind: 'missing', day: day.day, date: day.date });
  }
  return steps;
}

export function playbackOrientation(steps: FilmStep[]): Orientation {
  for (const step of steps) {
    if (step.kind === 'clip' && validSize(step.clip.width, step.clip.height)) {
      return orientationOf({ width: step.clip.width, height: step.clip.height });
    }
  }
  return 'landscape';
}

export function clampDuration(durationMs: number): number {
  return Math.min(MAX_CLIP_MS, Math.max(0, Math.round(Number.isFinite(durationMs) ? durationMs : 0)));
}

export function filmFileName(questName: string, key: QualityKey, ext: string): string {
  const slug =
    questName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/g, '') || 'quest';
  const cleanExt = ext.replace(/^\./, '').toLowerCase() || 'webm';
  return `sidequest-film-${slug}-${key.toLowerCase()}.${cleanExt}`;
}
