// Unit tests for the quest film: quality tiers, prices, purchase state, source resolution and daily clips.
// `npm test` compiles src/film.ts to .test-build and runs this file with Node's test runner.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const buildDir = process.env.FILM_TEST_BUILD;
assert.ok(buildDir, 'FILM_TEST_BUILD is not set, run `npm test`');
const film = require(path.join(buildDir, 'film.js'));

const {
  FILM_TIERS,
  FREE_TIER,
  PAID_TIERS,
  MAX_CLIP_MS,
  DURATION_SLACK_MS,
  addDays,
  backfillDates,
  buyTier,
  canExportTier,
  checkNewClip,
  clipClock,
  dateKey,
  diffDays,
  filmAnchor,
  filmDateLabel,
  filmDays,
  filmFileName,
  filmProgress,
  filmSource,
  filmStats,
  isValidDateKey,
  missingPastDays,
  playbackOrientation,
  playbackSteps,
  removeClip,
  sanitizeFilms,
  sanitizePurchases,
  sourceLabel,
  tier,
  tierSize,
  tierState,
  todayDay,
  upsertClip,
  upscaleInfo,
  usd,
} = film;

function clip(date, extra = {}) {
  return {
    id: `clip-${date}`,
    date,
    uri: `file:///clips/${date}.mp4`,
    durationMs: 5000,
    width: 1920,
    height: 1080,
    origin: 'camera',
    addedAt: 1,
    ...extra,
  };
}

test('tiers: four stages in order, 720p free, prices in dollars', () => {
  assert.deepEqual(
    FILM_TIERS.map((item) => [item.key, item.priceUsd, item.shortSide, item.longSide]),
    [
      ['720p', 0, 720, 1280],
      ['1080p', 5, 1080, 1920],
      ['1440p', 10, 1440, 2560],
      ['4K', 20, 2160, 3840],
    ],
  );
  assert.equal(FREE_TIER, '720p');
  assert.deepEqual(PAID_TIERS, ['1080p', '1440p', '4K']);
  assert.equal(usd(5), '$5');
  assert.equal(usd(20), '$20');
  assert.equal(tier('1080p').label, '1080p');
  assert.equal(tier('4K').shortSide, 2160);
});

test('tier sizes follow landscape and portrait frames', () => {
  assert.deepEqual(tierSize('720p', 'landscape'), { width: 1280, height: 720 });
  assert.deepEqual(tierSize('720p', 'portrait'), { width: 720, height: 1280 });
  assert.deepEqual(tierSize('1080p', 'portrait'), { width: 1080, height: 1920 });
  assert.deepEqual(tierSize('1440p', 'landscape'), { width: 2560, height: 1440 });
  assert.deepEqual(tierSize('4K', 'landscape'), { width: 3840, height: 2160 });
  assert.deepEqual(tierSize('4K', 'portrait'), { width: 2160, height: 3840 });
});

test('purchase state: free tier is always open, paid tiers start locked', () => {
  assert.equal(tierState(undefined, '720p'), 'free');
  assert.equal(tierState([], '720p'), 'free');
  assert.equal(canExportTier(undefined, '720p'), true);
  assert.equal(canExportTier(undefined, '1080p'), false);
  assert.equal(canExportTier(undefined, '1440p'), false);
  assert.equal(canExportTier(undefined, '4K'), false);
  assert.equal(tierState(undefined, '1080p'), 'locked');
});

test('buying a tier unlocks it for good and can not be charged twice', () => {
  const first = buyTier(undefined, '1080p');
  assert.deepEqual(first, ['1080p']);
  assert.equal(tierState(first, '1080p'), 'owned');
  assert.equal(canExportTier(first, '1080p'), true);
  assert.equal(tierState(first, '1440p'), 'locked');
  assert.equal(tierState(first, '4K'), 'locked');

  const again = buyTier(first, '1080p');
  assert.deepEqual(again, ['1080p']);
  assert.notEqual(again, first, 'buyTier returns a fresh list');

  const free = buyTier(undefined, '720p');
  assert.deepEqual(free, [], 'the free tier is never stored as a purchase');
});

test('a higher tier includes the lower paid tiers', () => {
  const fourK = buyTier(undefined, '4K');
  assert.deepEqual(fourK, ['4K']);
  assert.equal(tierState(fourK, '4K'), 'owned');
  assert.equal(tierState(fourK, '1440p'), 'included');
  assert.equal(tierState(fourK, '1080p'), 'included');
  assert.equal(tierState(fourK, '720p'), 'free');
  assert.equal(canExportTier(fourK, '1080p'), true);
  assert.equal(canExportTier(fourK, '1440p'), true);

  const noDoublePay = buyTier(fourK, '1080p');
  assert.deepEqual(noDoublePay, ['4K'], 'a covered tier is not sold again');

  const upgraded = buyTier(['1080p'], '1440p');
  assert.deepEqual(upgraded, ['1080p', '1440p']);
  assert.equal(tierState(upgraded, '1080p'), 'owned');
  assert.equal(tierState(upgraded, '1440p'), 'owned');
  assert.equal(tierState(upgraded, '4K'), 'locked');
});

test('sanitizePurchases keeps only valid tier keys', () => {
  const cleaned = sanitizePurchases({
    a: ['1080p', 'bogus', '1080p', 7, '4K'],
    b: 'not-a-list',
    c: [],
    d: ['720p', '1440p'],
  });
  assert.deepEqual(cleaned, { a: ['1080p', '4K'], d: ['1440p'] });
  assert.deepEqual(sanitizePurchases(null), {});
  assert.deepEqual(sanitizePurchases(['1080p']), {});
});

test('source resolution reads the short side of a clip', () => {
  assert.equal(sourceLabel({ width: 1280, height: 720 }), '720p');
  assert.equal(sourceLabel({ width: 720, height: 1280 }), '720p');
  assert.equal(sourceLabel({ width: 1920, height: 1080 }), '1080p');
  assert.equal(sourceLabel({ width: 1080, height: 1920 }), '1080p');
  assert.equal(sourceLabel({ width: 2560, height: 1440 }), '1440p');
  assert.equal(sourceLabel({ width: 3840, height: 2160 }), '4K');
  assert.equal(sourceLabel({ width: 2160, height: 3840 }), '4K');
  assert.equal(sourceLabel({ width: 640, height: 360 }), '360p');
});

test('the weakest clip sets the source quality of the film', () => {
  assert.equal(filmSource([]), null);
  assert.equal(filmSource([{ width: 0, height: 0 }]), null);
  assert.deepEqual(filmSource([{ width: 1920, height: 1080 }, { width: 1280, height: 720 }, { width: 0, height: 0 }, { width: 3840, height: 2160 }]), {
    size: { width: 1280, height: 720 },
    label: '720p',
  });
  assert.equal(filmSource([{ width: 1080, height: 1920 }, { width: 1080, height: 1920 }]).label, '1080p');
});

test('upscale info tells the truth for every tier', () => {
  const hd = [{ width: 1280, height: 720 }];
  assert.equal(upscaleInfo('720p', hd).upscaled, false);
  assert.deepEqual(upscaleInfo('720p', hd).output, { width: 1280, height: 720 });

  for (const key of ['1080p', '1440p', '4K']) {
    const info = upscaleInfo(key, hd);
    assert.equal(info.upscaled, true, `${key} needs upscaling from 720p`);
    assert.equal(info.source.label, '720p');
    assert.equal(info.tier.key, key);
  }
  assert.deepEqual(upscaleInfo('1080p', hd).output, { width: 1920, height: 1080 });

  const fullHd = [{ width: 1920, height: 1080 }];
  assert.equal(upscaleInfo('1080p', fullHd).upscaled, false);
  assert.equal(upscaleInfo('1440p', fullHd).upscaled, true);
  assert.equal(upscaleInfo('4K', fullHd).upscaled, true);

  const uhd = [{ width: 3840, height: 2160 }];
  assert.equal(upscaleInfo('4K', uhd).upscaled, false);
  assert.equal(upscaleInfo('1440p', uhd).upscaled, false);

  const portrait = [{ width: 1080, height: 1920 }];
  assert.deepEqual(upscaleInfo('1080p', portrait).output, { width: 1080, height: 1920 });
  assert.equal(upscaleInfo('1440p', portrait).upscaled, true);

  const mixed = [{ width: 3840, height: 2160 }, { width: 1280, height: 720 }];
  assert.equal(upscaleInfo('1080p', mixed).upscaled, true, 'one weak clip makes the film weaker');

  assert.equal(upscaleInfo('1080p', [{ width: 0, height: 0 }]), null);
  assert.equal(upscaleInfo('1080p', []), null);
});

test('calendar helpers are stable across month, year and leap boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2028-02-29', 1), '2028-03-01');
  assert.equal(diffDays('2026-12-01', '2026-12-21'), 20);
  assert.equal(diffDays('2026-12-31', '2027-01-01'), 1);
  assert.equal(isValidDateKey('2026-12-30'), true);
  assert.equal(isValidDateKey('2026-02-30'), false);
  assert.equal(isValidDateKey('30.12.2026'), false);
  assert.equal(dateKey(new Date(2026, 11, 30, 23, 59)), '2026-12-30');
  assert.equal(addDays('bad', 1), 'bad');
});

test('new clips: max 10 seconds and one clip per calendar day', () => {
  assert.equal(MAX_CLIP_MS, 10_000);
  assert.equal(DURATION_SLACK_MS, 250);

  assert.equal(checkNewClip([], '2026-12-30', 9_800), 'ok');
  assert.equal(checkNewClip([], '2026-12-30', 10_000), 'ok');
  assert.equal(checkNewClip([], '2026-12-30', 10_000 + DURATION_SLACK_MS), 'ok', 'metadata slack is accepted and clamped later');
  assert.equal(checkNewClip([], '2026-12-30', 10_000 + DURATION_SLACK_MS + 1), 'too-long');
  assert.equal(checkNewClip([], '2026-12-30', 12_000), 'too-long');
  assert.equal(checkNewClip([], '2026-12-30', 0), 'bad-duration');
  assert.equal(checkNewClip([], '2026-12-30', Number.NaN), 'bad-duration');
  assert.equal(checkNewClip([], '30.12.2026', 5_000), 'bad-date');

  const existing = [clip('2026-12-30')];
  assert.equal(checkNewClip(existing, '2026-12-30', 5_000), 'day-taken');
  assert.equal(checkNewClip(existing, '2026-12-30', 5_000, true), 'ok', 'replacing the clip of the same day is allowed');
  assert.equal(checkNewClip(existing, '2026-12-29', 5_000), 'ok');
});

test('upsertClip keeps one clip per day, sorted, and never stores more than 10 seconds', () => {
  let clips = [];
  clips = upsertClip(clips, clip('2026-12-30', { id: 'a', durationMs: 10_200 }));
  assert.equal(clips.length, 1);
  assert.equal(clips[0].durationMs, 10_000, 'stored duration is clamped to 10 seconds');

  clips = upsertClip(clips, clip('2026-12-28', { id: 'b' }));
  clips = upsertClip(clips, clip('2026-12-29', { id: 'c' }));
  assert.deepEqual(clips.map((item) => item.date), ['2026-12-28', '2026-12-29', '2026-12-30']);

  clips = upsertClip(clips, clip('2026-12-29', { id: 'd', durationMs: 4_000 }));
  assert.equal(clips.length, 3, 'same day replaces instead of adding');
  assert.equal(clips.find((item) => item.date === '2026-12-29').id, 'd');
  assert.equal(clips.find((item) => item.date === '2026-12-29').durationMs, 4_000);

  const left = removeClip(clips, '2026-12-29');
  assert.deepEqual(left.map((item) => item.date), ['2026-12-28', '2026-12-30']);
});

test('sanitizeFilms drops broken clips and keeps stored films usable', () => {
  const stored = {
    q1: [
      clip('2026-12-30', { id: 'late' }),
      { id: '', date: '2026-12-29', uri: 'x', durationMs: 1000 },
      { id: 'x', date: '2026-12-29', uri: '', durationMs: 1000 },
      { id: 'y', date: 'bad', uri: 'u', durationMs: 1000 },
      { id: 'z', date: '2026-12-28', uri: 'u', durationMs: 0 },
      clip('2026-12-28', { id: 'early', durationMs: 20_000, width: 0, height: -5, origin: 'weird' }),
      clip('2026-12-30', { id: 'replacement' }),
    ],
    q2: 'nope',
    q3: [],
  };
  const cleaned = sanitizeFilms(stored);
  assert.deepEqual(Object.keys(cleaned), ['q1']);
  assert.deepEqual(cleaned.q1.map((item) => [item.id, item.date, item.durationMs, item.width, item.height, item.origin]), [
    ['early', '2026-12-28', 10_000, 0, 0, 'camera'],
    ['replacement', '2026-12-30', 5000, 1920, 1080, 'camera'],
  ]);
  assert.deepEqual(sanitizeFilms(null), {});
  assert.deepEqual(sanitizeFilms([]), {});
});

test('with a start date, day 1 is the start date and days count from there', () => {
  const clips = [clip('2026-12-01'), clip('2026-12-03')];
  const anchor = filmAnchor('2026-12-01', clips, '2026-12-03');
  assert.equal(anchor, '2026-12-01');

  const days = filmDays(5, anchor, clips, '2026-12-03');
  assert.deepEqual(days.map((day) => [day.day, day.date, day.status]), [
    [1, '2026-12-01', 'recorded'],
    [2, '2026-12-02', 'missing'],
    [3, '2026-12-03', 'recorded'],
    [4, '2026-12-04', 'upcoming'],
    [5, '2026-12-05', 'upcoming'],
  ]);
  assert.deepEqual(missingPastDays(days).map((day) => day.day), [2]);
  assert.equal(todayDay(days, '2026-12-03').day, 3);
  assert.equal(todayDay(days, '2026-12-03').status, 'recorded');
  assert.equal(todayDay(days, '2026-12-04').status, 'upcoming');
  assert.equal(todayDay(days, '2026-12-10'), null, 'a day outside the quest has no slot');
  assert.deepEqual(filmProgress(5, clips), { recorded: 2, total: 5 });
});

test('without a start date the film starts today and can be brought forward day by day', () => {
  const today = '2026-12-30';
  const empty = [];
  assert.equal(filmAnchor(null, empty, today), today);

  const fresh = filmDays(3, filmAnchor(null, empty, today), empty, today);
  assert.deepEqual(fresh.map((day) => [day.day, day.date, day.status]), [
    [1, '2026-12-30', 'today'],
    [2, '2026-12-31', 'upcoming'],
    [3, '2027-01-01', 'upcoming'],
  ]);
  assert.equal(todayDay(fresh, today).status, 'today');

  assert.deepEqual(backfillDates(3, null, empty, today), ['2026-12-29', '2026-12-28']);

  // Catch up yesterday first: it becomes day 1 and today moves to day 2.
  const withYesterday = upsertClip(empty, clip('2026-12-29'));
  const shifted = filmDays(3, filmAnchor(null, withYesterday, today), withYesterday, today);
  assert.deepEqual(shifted.map((day) => [day.day, day.date, day.status]), [
    [1, '2026-12-29', 'recorded'],
    [2, '2026-12-30', 'today'],
    [3, '2026-12-31', 'upcoming'],
  ]);
  assert.deepEqual(backfillDates(3, null, withYesterday, today), ['2026-12-28']);

  // A clip from today starts the film on day 1, and yesterday can still be added before it.
  const withToday = upsertClip(empty, clip(today));
  assert.equal(filmAnchor(null, withToday, today), today);
  assert.deepEqual(backfillDates(3, null, withToday, today), ['2026-12-29', '2026-12-28']);
  const earliest = addDays(today, -2);
  const backfilled = upsertClip(withToday, clip(earliest));
  assert.equal(filmAnchor(null, backedfilled, today), earliest, 'the earliest clip becomes day 1');
  assert.equal(filmDays(3, earliest, backfilled, today).find((day) => day.date === today).day, 3);
});

test('with a start date there are no extra backfill days before day 1', () => {
  assert.deepEqual(backfillDates(5, '2026-12-10', [], '2026-12-30'), []);
  assert.deepEqual(backfillDates(5, 'bad-date', [], '2026-12-30'), ['2026-12-29', '2026-12-28', '2026-12-27', '2026-12-26']);
});

test('a quest that starts later has no recordable day yet', () => {
  const days = filmDays(3, '2027-01-10', [], '2026-12-30');
  assert.deepEqual(days.map((day) => day.status), ['upcoming', 'upcoming', 'upcoming']);
  assert.equal(todayDay(days, '2026-12-30'), null);
  assert.deepEqual(playbackSteps(days, '2026-12-30'), [], 'future days are not played as missing');
});

test('playback goes through every due day in order and notes the gaps', () => {
  const clips = [clip('2026-12-01'), clip('2026-12-03')];
  const days = filmDays(5, '2026-12-01', clips, '2026-12-03');
  const steps = playbackSteps(days, '2026-12-03');
  assert.deepEqual(steps.map((step) => [step.kind, step.day, step.date]), [
    ['clip', 1, '2026-12-01'],
    ['missing', 2, '2026-12-02'],
    ['clip', 3, '2026-12-03'],
  ]);
  assert.equal(steps[0].clip.id, 'clip-2026-12-01');
  assert.equal(steps[1].kind, 'missing');

  // After the quest ended, the remaining gap days are kept in the film with a note.
  const ended = playbackSteps(filmDays(3, '2026-11-01', [clip('2026-11-01')], '2026-12-30'), '2026-12-30');
  assert.deepEqual(ended.map((step) => [step.kind, step.day]), [
    ['clip', 1],
    ['missing', 2],
    ['missing', 3],
  ]);

  // Without a start date the film starts on day 1, so there are no leading gaps.
  const diary = playbackSteps(filmDays(3, '2026-12-29', [clip('2026-12-29')], '2026-12-30'), '2026-12-30');
  assert.deepEqual(diary.map((step) => [step.kind, step.day]), [
    ['clip', 1],
    ['missing', 2],
  ]);
});

test('export orientation follows the first clip', () => {
  const portraitClip = clip('2026-12-01', { width: 1080, height: 1920 });
  const days = filmDays(2, '2026-12-01', [portraitClip], '2026-12-02');
  const steps = playbackSteps(days, '2026-12-02');
  assert.equal(playbackOrientation(steps), 'portrait');
  assert.equal(playbackOrientation([{ kind: 'missing', day: 1, date: '2026-12-01' }]), 'landscape');
});

test('clock, dates and file names for the film', () => {
  assert.equal(clipClock(0), '0:00');
  assert.equal(clipClock(7_400), '0:07');
  assert.equal(clipClock(10_000), '0:10');
  assert.equal(clipClock(65_000), '1:05');
  assert.ok(filmDateLabel('2026-12-30', 'de').includes('2026'));
  assert.ok(filmDateLabel('2026-12-30', 'de').includes('30.12.'));
  assert.ok(filmDateLabel('2026-12-30', 'en').includes('2026'));
  assert.ok(filmDateLabel('2026-12-30', 'en').includes('30'));
  assert.equal(filmDateLabel('bad', 'de'), 'bad');
  assert.equal(filmFileName('Rota Vicentina: Fischerpfad', '1080p', 'webm'), 'sidequest-film-rota-vicentina-fischerpfad-1080p.webm');
  assert.equal(filmFileName('Zugspitze & Großglockner!', '4K', '.mp4'), 'sidequest-film-zugspitze-gro-glockner-4k.mp4');
  assert.equal(filmFileName('   ', '720p', ''), 'sidequest-film-quest-720p.webm');
});

test('progress never reports more days than the quest has', () => {
  const clips = [clip('2026-12-01'), clip('2026-12-02'), clip('2026-12-03')];
  assert.deepEqual(filmProgress(3, clips), { recorded: 3, total: 3 });
  assert.deepEqual(filmProgress(2, clips), { recorded: 2, total: 2 });
  assert.deepEqual(filmProgress(0, []), { recorded: 0, total: 1 });
});

test('clips outside the film range never count as filmed days', () => {
  // A clip from today sits outside the film when the quest started earlier and already ended.
  const late = clip('2026-12-30');
  const ended = filmStats(3, '2026-12-01', [late], '2026-12-30');
  assert.equal(ended.recorded, 0, 'a clip outside the film days must not count as filmed');
  assert.equal(ended.total, 3);
  assert.deepEqual(ended.outside.map((item) => item.id), [late.id]);
  assert.deepEqual(ended.days.map((day) => day.status), ['missing', 'missing', 'missing']);
  assert.equal(playbackSteps(ended.days, '2026-12-30').some((step) => step.kind === 'clip'), false);

  // A clip recorded before a future start date is outside too, and stays visible for removal.
  const early = clip('2026-12-20');
  const future = filmStats(3, '2027-01-10', [early], '2026-12-30');
  assert.equal(future.recorded, 0);
  assert.deepEqual(future.outside.map((item) => item.id), [early.id]);
  assert.equal(todayDay(future.days, '2026-12-30'), null);

  // Inside the range every clip counts, and nothing is outside.
  const inside = filmStats(3, '2026-12-28', [clip('2026-12-28'), clip('2026-12-30')], '2026-12-30');
  assert.equal(inside.recorded, 2);
  assert.equal(inside.total, 3);
  assert.deepEqual(inside.outside, []);

  // Without a start date the earliest clip becomes day 1, so no clip is outside.
  const diary = filmStats(3, null, [clip('2026-12-29')], '2026-12-30');
  assert.equal(diary.recorded, 1);
  assert.deepEqual(diary.outside, []);
});
