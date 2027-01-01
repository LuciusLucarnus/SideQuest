// Completeness check for SideQuest: quest data, matching, filters, sorting, quest of the week,
// own quests, share texts, challenge export and the web export.
// Run `npm run check` (typecheck, lint, export, this script).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = process.cwd();
const buildDir = path.join(root, '.verify-build');
const distDir = path.join(root, 'dist');

// Compile the platform-free modules (quests, matching, own quests, i18n) so Node can execute them.
fs.rmSync(buildDir, { recursive: true, force: true });
execFileSync(
  process.execPath,
  [
    path.join(root, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    '--outDir', buildDir,
    '--module', 'node16',
    '--target', 'es2022',
    '--moduleResolution', 'node16',
    '--skipLibCheck',
    '--esModuleInterop',
    '--types',
    'node',
    '--rootDir', path.join(root, 'src'),
    path.join(root, 'src/quests.ts'),
    path.join(root, 'src/match.ts'),
    path.join(root, 'src/challenge.ts'),
    path.join(root, 'src/custom.ts'),
    path.join(root, 'src/prep.ts'),
    path.join(root, 'src/mapLayout.ts'),
    path.join(root, 'src/reminders.ts'),
    path.join(root, 'src/shareCard.ts'),
    path.join(root, 'src/film.ts'),
  ],
  { stdio: 'inherit' },
);

const require = createRequire(import.meta.url);
const { quests, getQuest } = require(path.join(buildDir, 'quests.js'));
const {
  fitQuest,
  rankQuests,
  fitLine,
  questName,
  questToText,
  durationLabel,
  savedToText,
  filterQuests,
  activeFilterCount,
  EMPTY_FILTERS,
  isoWeek,
  questOfWeek,
  DEFAULT_PREFS,
} = require(path.join(buildDir, 'match.js'));
const {
  CHALLENGE_WEB_BASE,
  DEFAULT_CHALLENGE_WEB_BASE,
  CHALLENGE_TRACKING_TYPES,
  CHALLENGE_PROOF_TYPES,
  TRACKING_TO_CHALLENGE,
  PROOF_TO_CHALLENGE,
  challengeAppLink,
  challengeWebLink,
  base64UrlEncode,
  buildChallengeSend,
  buildChallengeFromDraft,
  challengeToText,
} = require(path.join(buildDir, 'challenge.js'));
const { makeCustomQuest, validateCustom, parseSteps, durationForDays } = require(path.join(buildDir, 'custom.js'));
const { money } = require(path.join(buildDir, 'format.js'));
const { strings, KIND_KEYS, AREA_KEYS } = require(path.join(buildDir, 'i18n.js'));
const {
  PACKING_BY_KIND,
  DEFAULT_TIMELINE,
  EMPTY_COSTS,
  defaultPrep,
  ensurePrep,
  itemText,
  togglePacking,
  toggleStep,
  addPacking,
  removePacking,
  prepProgress,
  nextStep,
  nightsFor,
  totalCost,
  budgetCap,
  budgetVerdict,
  parseDateInput,
  formatIsoInput,
  formatDate,
  daysUntil,
  countdownText,
  isQuestPrep,
  sanitizePrep,
  PACKING_CATEGORIES,
  PACKING_TEMPLATES,
  PACKING_TEMPLATE_KEYS,
  guessCategory,
  groupPacking,
  setAllPacking,
  allPackingDone,
  addPackingTemplate,
} = require(path.join(buildDir, 'prep.js'));
const { MAP_WIDTH, MAP_HEIGHT, MAP_ZONES, mapPoints, unmappedQuestCount, zoneFor, zoneCapacity } = require(path.join(buildDir, 'mapLayout.js'));
const {
  DEFAULT_REMINDER,
  REMINDER_DAYS,
  REMINDER_PREFIX,
  parseTimeInput,
  reminderFor,
  reminderDate,
  reminderSlots,
  reminderKey,
  reminderPlan,
  planSignature,
  reconcileReminders,
  withoutReminder,
  sanitizeReminders,
} = require(path.join(buildDir, 'reminders.js'));
const { shareCardData, shareFileName } = require(path.join(buildDir, 'shareCard.js'));
const {
  FILM_TIERS,
  FREE_TIER,
  PAID_TIERS,
  MAX_CLIP_MS,
  tier,
  tierSize,
  usd,
  tierState,
  canExportTier,
  buyTier,
  sanitizePurchases,
  filmSource,
  upscaleInfo,
  checkNewClip,
  upsertClip,
  filmDays,
  filmProgress,
  playbackSteps,
  playbackOrientation,
  backfillDates,
  sanitizeFilms,
  filmFileName,
  filmStats,
} = require(path.join(buildDir, 'film.js'));

// --- Quest data -----------------------------------------------------------
assert.ok(quests.length >= 40, `expected at least 40 quests, got ${quests.length}`);
assert.equal(new Set(quests.map((q) => q.id)).size, quests.length, 'quest ids must be unique');
assert.equal(DEFAULT_PREFS.kind.length > 0, true);

const nonEmpty = (value, where) => assert.ok(typeof value === 'string' && value.trim().length > 0, `empty text: ${where}`);
const loc = (value, where, allowSame = false) => {
  nonEmpty(value?.de, `${where}.de`);
  nonEmpty(value?.en, `${where}.en`);
  if (!allowSame) assert.notEqual(value.de, value.en, `untranslated text: ${where}`);
};

const WHO = ['solo', 'friends', 'bro'];
const DURATIONS = ['weekend', 'week', 'weeks', 'months'];
const BUDGETS = ['low', 'mid', 'high'];
const REACHES = ['near', 'europe', 'world'];
const KINDS = KIND_KEYS;
const AREAS = AREA_KEYS;
const TRACKING = ['distance', 'stages', 'days', 'places'];
const PROOF = ['track', 'photo', 'checkin'];

for (const q of quests) {
  const at = `quest ${q.id}`;
  nonEmpty(q.name, `${at}.name`);
  loc(q.region, `${at}.region`, true);
  assert.ok(AREAS.includes(q.area), `${at}.area`);
  assert.ok(KINDS.includes(q.kind), `${at}.kind`);
  assert.ok(Array.isArray(q.who) && q.who.length > 0 && q.who.every((w) => WHO.includes(w)), `${at}.who`);
  assert.ok(DURATIONS.includes(q.duration), `${at}.duration`);
  assert.ok(Number.isInteger(q.days) && q.days > 0, `${at}.days`);
  loc(q.durationLabel, `${at}.durationLabel`);
  loc(q.distance, `${at}.distance`);
  assert.ok(q.distanceKm > 0, `${at}.distanceKm`);
  assert.ok(REACHES.includes(q.reach), `${at}.reach`);
  assert.ok([1, 2, 3].includes(q.difficulty), `${at}.difficulty`);
  assert.ok([1, 2, 3].includes(q.fitness), `${at}.fitness`);
  loc(q.season, `${at}.season`);
  assert.ok(BUDGETS.includes(q.cost?.level), `${at}.cost.level`);
  assert.ok(q.cost.min >= 0 && q.cost.max > q.cost.min, `${at}.cost range`);
  loc(q.teaser, `${at}.teaser`);
  assert.ok(Array.isArray(q.firstSteps) && q.firstSteps.length >= 3 && q.firstSteps.length <= 5, `${at}.firstSteps count`);
  q.firstSteps.forEach((step, i) => loc(step, `${at}.firstSteps[${i}]`));
  loc(q.packing, `${at}.packing`);
  loc(q.logistics, `${at}.logistics`);
  loc(q.goodToKnow, `${at}.goodToKnow`);
  assert.ok(TRACKING.includes(q.challenge?.tracking), `${at}.challenge.tracking`);
  assert.ok(PROOF.includes(q.challenge?.proof), `${at}.challenge.proof`);
  loc(q.challenge?.goal, `${at}.challenge.goal`);
  assert.equal(getQuest(q.id), q);
}
for (const kind of KINDS) assert.ok(quests.some((q) => q.kind === kind), `no quest of kind ${kind}`);
// --- Library breadth: sixteen kinds, at least ten quests each ------------
const NEW_KINDS = ['randomtrip', 'geocaching', 'cookbattle', 'sunrise', 'nearby', 'creative', 'social', 'dare'];
assert.equal(KINDS.length, 16, 'the library must offer sixteen kinds');
assert.ok(quests.length >= 170, `expected at least 170 quests, got ${quests.length}`);
assert.equal(new Set(quests.map((q) => q.id)).size, quests.length, 'quest ids must stay unique');
assert.deepEqual(Object.keys(strings.de.options.kind).sort(), [...KINDS].sort(), 'every kind needs a DE label');
assert.deepEqual(Object.keys(strings.en.options.kind).sort(), [...KINDS].sort(), 'every kind needs an EN label');
for (const kind of KINDS) {
  const list = quests.filter((q) => q.kind === kind);
  assert.ok(list.length >= 10, `kind ${kind} needs at least ten quests, has ${list.length}`);
  assert.ok(strings.de.options.kind[kind].length > 0 && strings.en.options.kind[kind].length > 0, `kind ${kind} labels must not be empty`);
}
for (const kind of NEW_KINDS) {
  const list = quests.filter((q) => q.kind === kind);
  assert.ok(list.length >= 12, `new kind ${kind} should bring twelve quests`);
  for (const q of list) {
    assert.equal(q.reach, 'near', `${q.id} must be a near quest`);
    assert.equal(q.area, 'dach', `${q.id} needs a DACH area`);
    assert.equal(q.cost.level, 'low', `${q.id} must be low budget`);
    assert.ok(q.cost.max <= 500, `${q.id} must stay affordable`);
  }
}
for (const kind of ['cookbattle', 'social', 'dare']) {
  assert.ok(quests.some((q) => q.kind === kind && q.who.includes('friends')), `kind ${kind} needs quests with friends`);
}
for (const q of quests.filter((item) => item.kind === 'cookbattle')) {
  assert.ok(!q.who.includes('solo'), `${q.id} is a group quest`);
  assert.ok(q.who.includes('friends'), `${q.id} needs friends`);
}
for (const area of AREAS) assert.ok(quests.some((q) => q.area === area), `no quest in area ${area}`);
for (const dur of DURATIONS) assert.ok(quests.some((q) => q.duration === dur), `no quest with duration ${dur}`);
for (const reach of REACHES) assert.ok(quests.some((q) => q.reach === reach), `no quest with reach ${reach}`);
for (const who of WHO) assert.ok(quests.some((q) => q.who.includes(who)), `no quest for ${who}`);
for (const budget of BUDGETS) assert.ok(quests.some((q) => q.cost.level === budget), `no quest at budget ${budget}`);

// --- Matching -------------------------------------------------------------
const FITNESS = { low: 1, mid: 2, high: 3 };
for (const q of quests) {
  const fit = fitQuest(q, DEFAULT_PREFS);
  assert.ok(fit.score >= 0 && fit.score <= 12, `score out of range for ${q.id}`);
  for (const lang of ['de', 'en']) {
    const line = fitLine(fit, DEFAULT_PREFS, strings[lang]);
    assert.ok(line.length > 0, `empty fit line for ${q.id} (${lang})`);
  }
  // A quest must rank first when the prefs describe that quest exactly.
  const own = {
    who: q.who[0],
    duration: q.duration,
    budget: q.cost.level,
    reach: q.reach,
    kind: q.kind,
    fitness: Object.keys(FITNESS).find((key) => FITNESS[key] === q.fitness),
  };
  assert.equal(fitQuest(q, own).score, 12, `perfect fit must score 12 for ${q.id}`);
  const ranked = rankQuests(quests, own);
  const ownRank = ranked.findIndex((entry) => entry.quest.id === q.id);
  assert.ok(ownRank >= 0, `quest ${q.id} missing from ranking`);
  assert.equal(ranked[ownRank].fit.score, ranked[0].fit.score, `quest ${q.id} must sit in the top score group for its own prefs`);
  if (ownRank > 0) assert.equal(ranked[ownRank - 1].quest.difficulty <= q.difficulty, true, `tie-break order wrong for ${q.id}`);
  assert.equal(ranked.length, quests.length);
  for (let i = 1; i < ranked.length; i += 1) {
    assert.ok(ranked[i - 1].fit.score >= ranked[i].fit.score, 'ranking must be sorted by score');
  }
}
// A looser budget must never rank a quest lower, and a very fit person must always be able to do any quest.
const score = (q, patch) => fitQuest(q, { ...DEFAULT_PREFS, ...patch }).score;
for (const q of quests) {
  assert.ok(score(q, { budget: 'low' }) <= score(q, { budget: 'high' }), `budget monotonic ${q.id}`);
  const fitHigh = fitQuest(q, { ...DEFAULT_PREFS, fitness: 'high' });
  assert.ok(!fitHigh.minus.includes('fitnessMiss'), `very fit prefs must clear fitness for ${q.id}`);
  const fitLow = fitQuest(q, { ...DEFAULT_PREFS, fitness: 'low' });
  assert.equal(fitLow.minus.includes('fitnessMiss'), q.fitness > 1, `basic fitness must flag hard quests only: ${q.id}`);
}

// --- Filters and sorting --------------------------------------------------
const RANK = { low: 1, mid: 2, high: 3, near: 1, europe: 2, world: 3 };
assert.equal(activeFilterCount(EMPTY_FILTERS), 0);
assert.deepEqual(filterQuests(quests, EMPTY_FILTERS), quests);
// Every single filter value returns only matching quests and at least one for kinds, areas and durations.
for (const kind of KINDS) {
  const list = filterQuests(quests, { ...EMPTY_FILTERS, kind });
  assert.ok(list.length > 0, `filter kind ${kind} is empty`);
  assert.ok(list.every((q) => q.kind === kind), `filter kind ${kind} leaks other kinds`);
}
for (const area of AREAS) {
  const list = filterQuests(quests, { ...EMPTY_FILTERS, area });
  assert.ok(list.length > 0, `filter area ${area} is empty`);
  assert.ok(list.every((q) => q.area === area), `filter area ${area} leaks other areas`);
}
for (const duration of DURATIONS) {
  const list = filterQuests(quests, { ...EMPTY_FILTERS, duration });
  assert.ok(list.length > 0, `filter duration ${duration} is empty`);
  assert.ok(list.every((q) => q.duration === duration), `filter duration ${duration} leaks other durations`);
}
for (const budget of BUDGETS) {
  const list = filterQuests(quests, { ...EMPTY_FILTERS, budget });
  assert.ok(list.every((q) => RANK[q.cost.level] <= RANK[budget]), `filter budget ${budget} leaks higher budgets`);
}
for (const reach of REACHES) {
  const list = filterQuests(quests, { ...EMPTY_FILTERS, reach });
  assert.ok(list.every((q) => RANK[q.reach] <= RANK[reach]), `filter reach ${reach} leaks farther quests`);
}
const water = filterQuests(quests, { ...EMPTY_FILTERS, kind: 'water', reach: 'europe' });
assert.ok(water.length > 0 && water.every((q) => q.kind === 'water' && RANK[q.reach] <= 2), 'combined filter wrong');
assert.equal(filterQuests(quests, { ...EMPTY_FILTERS, kind: 'water', duration: 'months', area: 'dach' }).length, 0, 'empty filter result expected');
assert.equal(activeFilterCount({ ...EMPTY_FILTERS, kind: 'water', area: 'south' }), 2);
// Own quests have no area, so an area filter hides them and an empty filter shows them.
const customProbe = makeCustomQuest(
  { name: 'Hausboot auf der Müritz', region: 'Mecklenburg', days: 4, costMin: 200, costMax: 400, description: 'Vier Tage auf dem Wasser.', steps: ['Boot buchen'] },
  'custom-probe',
);
assert.deepEqual(filterQuests([...quests, customProbe], EMPTY_FILTERS).slice(-1)[0].id, 'custom-probe');
assert.ok(!filterQuests([...quests, customProbe], { ...EMPTY_FILTERS, area: 'dach' }).some((q) => q.id === 'custom-probe'));

const short = rankQuests(quests, DEFAULT_PREFS, 'short');
assert.equal(short.length, quests.length);
for (let i = 1; i < short.length; i += 1) assert.ok(short[i - 1].quest.days <= short[i].quest.days, 'short sort must order by days');
const cheap = rankQuests(quests, DEFAULT_PREFS, 'cheap');
assert.equal(cheap.length, quests.length);
for (let i = 1; i < cheap.length; i += 1) assert.ok(cheap[i - 1].quest.cost.min <= cheap[i].quest.cost.min, 'cheap sort must order by cost');
assert.deepEqual(rankQuests(quests, DEFAULT_PREFS, 'fit'), rankQuests(quests, DEFAULT_PREFS), 'fit sort must be the default');
assert.deepEqual(new Set(short.map((e) => e.quest.id)), new Set(quests.map((q) => q.id)), 'sorting must keep every quest');

// --- Quest of the week ----------------------------------------------------
assert.deepEqual(isoWeek(new Date(2026, 0, 1)), { year: 2026, week: 1 });
assert.deepEqual(isoWeek(new Date(2026, 11, 28)), { year: 2026, week: 53 });
assert.deepEqual(isoWeek(new Date(2026, 5, 15)), { year: 2026, week: 25 });
const monday = questOfWeek(quests, new Date(2026, 5, 15));
assert.equal(questOfWeek(quests, new Date(2026, 5, 21)).id, monday.id, 'quest of the week must stay stable within the week');
assert.notEqual(questOfWeek(quests, new Date(2026, 5, 22)).id, monday.id, 'quest of the week must change with the next week');
assert.ok(quests.includes(monday), 'quest of the week must come from the catalog');
const seen = new Set();
const start = new Date(2026, 0, 1);
for (let week = 0; week < 53; week += 1) {
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7);
  seen.add(questOfWeek(quests, day).id);
}
assert.ok(seen.size >= 40, `quest of the week should reach most quests in a year, reached ${seen.size}`);
assert.deepEqual(
  Array.from({ length: 53 }, (_, week) => questOfWeek(quests, new Date(2026, 0, 5 + week * 7)).id),
  Array.from({ length: 53 }, (_, week) => questOfWeek(quests, new Date(2026, 0, 5 + week * 7)).id),
  'quest of the week must be deterministic',
);

// --- Own quests -----------------------------------------------------------
assert.deepEqual(parseSteps(' Erster Schritt \n\nZweiter Schritt\n3\n4\n5\n6'), ['Erster Schritt', 'Zweiter Schritt', '3', '4', '5']);
assert.deepEqual(validateCustom({ name: '', region: '', days: 0, costMin: 5, costMax: 1, description: ' ', steps: [] }), [
  'name',
  'region',
  'days',
  'cost',
  'description',
  'steps',
]);
const goodInput = {
  name: 'Hausboot auf der Müritz',
  region: 'Mecklenburg-Vorpommern',
  days: 4,
  costMin: 200,
  costMax: 400,
  description: 'Vier Tage auf dem Wasser, abends Grillen am Steg.',
  steps: ['Boot buchen', 'Route planen', 'Einkaufen'],
};
assert.deepEqual(validateCustom(goodInput), []);
assert.equal(validateCustom({ ...goodInput, days: 1.5 }).includes('days'), true);
assert.equal(validateCustom({ ...goodInput, costMax: 200 }).includes('cost'), true);
assert.equal(validateCustom({ ...goodInput, steps: [] }).includes('steps'), true);
assert.equal(durationForDays(3), 'weekend');
assert.equal(durationForDays(7), 'week');
assert.equal(durationForDays(20), 'weeks');
assert.equal(durationForDays(60), 'months');
const customQuest = makeCustomQuest(goodInput, 'custom-1');
assert.equal(customQuest.custom, true);
assert.equal(customQuest.area, undefined);
assert.equal(customQuest.name, 'Hausboot auf der Müritz');
assert.equal(customQuest.days, 4);
assert.equal(customQuest.duration, 'weekend');
assert.equal(customQuest.cost.level, 'low');
assert.equal(customQuest.firstSteps.length, 3);
loc(customQuest.region, 'custom.region', true);
loc(customQuest.teaser, 'custom.teaser', true);
loc(customQuest.challenge.goal, 'custom.goal', true);
const customRanked = rankQuests([...quests, customQuest], DEFAULT_PREFS, 'fit');
assert.ok(customRanked.some((entry) => entry.quest.id === 'custom-1'), 'own quest must be ranked in the list');
const customFit = fitQuest(customQuest, DEFAULT_PREFS);
assert.ok(customFit.score >= 0 && customFit.score <= 12);
const customSend = buildChallengeSend(customQuest, 'de');
assert.ok(customSend.ok, 'own quests must build a Challenge App payload');
assert.equal(customSend.payload.title, 'Hausboot auf der Müritz');
assert.equal(customSend.payload.tasks[0], 'Boot buchen');
assert.equal(customSend.payload.tracking, 'counter');
assert.equal(customSend.payload.unit, 'Tage');
assert.ok(challengeToText(customSend.payload, strings.de).includes('Hausboot auf der Müritz'));
assert.ok(customSend.json.includes('"source":"sidequest"'));

// --- Challenge App handoff ------------------------------------------------
// Base64 is URL-safe UTF-8, without padding, and matches Node's base64url output.
assert.equal(base64UrlEncode(''), '');
assert.equal(base64UrlEncode('f'), 'Zg');
assert.equal(base64UrlEncode('fo'), 'Zm8');
assert.equal(base64UrlEncode('foo'), 'Zm9v');
assert.equal(base64UrlEncode('foob'), 'Zm9vYg');
assert.equal(base64UrlEncode('fooba'), 'Zm9vYmE');
assert.equal(base64UrlEncode('foobar'), 'Zm9vYmFy');
assert.equal(base64UrlEncode('~~~'), 'fn5-');
assert.equal(base64UrlEncode('???'), 'Pz8_');
assert.equal(base64UrlEncode('ü'), 'w7w');
for (const sample of ['ü', 'Größe', '{"title":"Größe","goal":"Ziel"}', 'Café · 世界']) {
  assert.equal(base64UrlEncode(sample), Buffer.from(sample, 'utf8').toString('base64url'), `base64 sample ${sample}`);
  assert.match(base64UrlEncode(sample), /^[A-Za-z0-9_-]*$/, `base64 sample ${sample} must be URL-safe without padding`);
}

// Link layout for app and web.
assert.equal(challengeAppLink('abc'), 'challengeapp://import?data=abc');
assert.equal(challengeWebLink('abc'), `${CHALLENGE_WEB_BASE}/import?data=abc`);
assert.equal(challengeWebLink('abc', 'https://example.test/'), 'https://example.test/import?data=abc');
assert.equal(challengeWebLink('abc', 'https://example.test/base/'), 'https://example.test/base/import?data=abc');
assert.ok(CHALLENGE_WEB_BASE.startsWith('https://'), 'the configured web base must be an https URL');
// The default web base is the Challenge App preview URL. EXPO_PUBLIC_CHALLENGE_WEB_BASE overrides it at build time.
const CHALLENGE_APP_PREVIEW = 'https://pv-43cdf177b28e-agent37-97759e02-919b-49d9-a9d5-421f2cecf7ff.freebuff.site';
assert.equal(DEFAULT_CHALLENGE_WEB_BASE, CHALLENGE_APP_PREVIEW, 'the default web base must be the Challenge App preview URL');
assert.equal(challengeWebLink('abc', CHALLENGE_APP_PREVIEW), `${CHALLENGE_APP_PREVIEW}/import?data=abc`);
const probeSource = `const c = require(${JSON.stringify(path.join(buildDir, 'challenge.js'))});
const { getQuest } = require(${JSON.stringify(path.join(buildDir, 'quests.js'))});
const r = c.buildChallengeSend(getQuest('west-highland-way'), 'de');
process.stdout.write(JSON.stringify({ ready: c.CHALLENGE_WEB_BASE_READY, base: c.CHALLENGE_WEB_BASE, host: r.webLink.split('/import')[0], link: r.webLink }));`;
const envCheck = JSON.parse(
  execFileSync(process.execPath, ['-e', probeSource], { env: { ...process.env, EXPO_PUBLIC_CHALLENGE_WEB_BASE: 'https://env.example/' } }).toString(),
);
assert.equal(envCheck.ready, true, 'a configured web base must be marked ready');
assert.equal(envCheck.base, 'https://env.example');
assert.equal(envCheck.host, 'https://env.example', 'EXPO_PUBLIC_CHALLENGE_WEB_BASE must override the default web base');
assert.ok(envCheck.link.startsWith('https://env.example/import?data='), 'the override must feed the full web link');
const defaultCheck = JSON.parse(
  execFileSync(process.execPath, ['-e', probeSource], { env: { ...process.env, EXPO_PUBLIC_CHALLENGE_WEB_BASE: '' } }).toString(),
);
assert.equal(defaultCheck.ready, true, 'the default web base must be ready to open');
assert.equal(defaultCheck.base, CHALLENGE_APP_PREVIEW);
assert.equal(defaultCheck.host, CHALLENGE_APP_PREVIEW, 'the default web link must use the Challenge App preview URL');
assert.match(
  defaultCheck.link,
  /^https:\/\/pv-43cdf177b28e-agent37-97759e02-919b-49d9-a9d5-421f2cecf7ff\.freebuff\.site\/import\?data=[A-Za-z0-9_-]+$/,
  'the default web link must be the preview URL plus /import?data=',
);

// Mapping per tracker kind: counter and best carry goal and unit, points and checklist do not.
assert.deepEqual(TRACKING_TO_CHALLENGE, { distance: 'counter', days: 'counter', stages: 'checklist', places: 'checklist' });
assert.deepEqual(PROOF_TO_CHALLENGE, { track: 'required', photo: 'required', checkin: 'optional' });
for (const key of TRACKING) assert.ok(CHALLENGE_TRACKING_TYPES.includes(TRACKING_TO_CHALLENGE[key]), `mapped tracker ${key}`);
const draftBase = {
  questId: 'probe-1',
  title: 'Probe',
  durationDays: 5,
  tracking: 'counter',
  goal: 'Fünf Etappen schaffen',
  unit: 'Etappen',
  tasks: ['Erster Schritt'],
  proof: 'required',
  language: 'de',
};
const GOAL_KINDS = { counter: true, points: false, best: true, checklist: false };
for (const [tracking, withGoal] of Object.entries(GOAL_KINDS)) {
  for (const language of ['de', 'en']) {
    const built = buildChallengeFromDraft({ ...draftBase, tracking, language });
    assert.ok(built.ok, `tracking kind ${tracking} must build`);
    assert.equal(built.payload.source, 'sidequest');
    assert.equal(built.payload.version, 1);
    assert.equal(built.payload.tracking, tracking);
    assert.equal('goal' in built.payload, withGoal, `goal presence for ${tracking}`);
    assert.equal('unit' in built.payload, withGoal, `unit presence for ${tracking}`);
    nonEmpty(strings[language].challengeTracking[tracking], `challengeTracking.${tracking}.${language}`);
  }
}
for (const tracking of ['counter', 'best']) {
  assert.deepEqual(buildChallengeFromDraft({ ...draftBase, tracking, goal: '  ' }), { ok: false, reason: 'goal' });
  assert.deepEqual(buildChallengeFromDraft({ ...draftBase, tracking, unit: '' }), { ok: false, reason: 'unit' });
  assert.deepEqual(buildChallengeFromDraft({ ...draftBase, tracking, goal: undefined, unit: undefined }), { ok: false, reason: 'goal' });
}
for (const tracking of ['points', 'checklist']) {
  const built = buildChallengeFromDraft({ ...draftBase, tracking, goal: '', unit: '' });
  assert.ok(built.ok, `tracking kind ${tracking} needs no goal or unit`);
  assert.equal('goal' in built.payload, false);
  assert.equal('unit' in built.payload, false);
}
for (const proof of CHALLENGE_PROOF_TYPES) {
  const built = buildChallengeFromDraft({ ...draftBase, proof });
  assert.ok(built.ok, `proof level ${proof} must build`);
  assert.equal(built.payload.proof, proof);
  for (const language of ['de', 'en']) nonEmpty(strings[language].challengeProof[proof], `challengeProof.${proof}.${language}`);
}

// Required fields, for every quest and both languages.
for (const q of quests) {
  for (const lang of ['de', 'en']) {
    const t = strings[lang];
    const sent = buildChallengeSend(q, lang);
    assert.ok(sent.ok, `${q.id} must build a Challenge App payload (${lang})`);
    const p = sent.payload;
    assert.equal(p.source, 'sidequest');
    assert.equal(p.version, 1);
    assert.equal(p.questId, q.id);
    assert.equal(p.title, questName(q, lang));
    assert.ok(p.title.trim().length > 0, `${q.id} title must always be set`);
    assert.equal(p.durationDays, q.days);
    assert.equal(p.tracking, TRACKING_TO_CHALLENGE[q.challenge.tracking]);
    assert.equal(p.proof, PROOF_TO_CHALLENGE[q.challenge.proof]);
    assert.equal(p.language, lang);
    assert.ok(Array.isArray(p.tasks) && p.tasks.length > 0, `${q.id} tasks must not be empty`);
    assert.ok(p.tasks.every((task) => typeof task === 'string' && task.trim().length > 0), `${q.id} tasks must be text`);
    const withGoal = p.tracking === 'counter' || p.tracking === 'best';
    assert.equal('goal' in p, withGoal, `${q.id} goal field`);
    assert.equal('unit' in p, withGoal, `${q.id} unit field`);
    if (withGoal) {
      nonEmpty(p.goal, `${q.id} goal`);
      nonEmpty(p.unit, `${q.id} unit`);
    }
    const expectedKeys = ['source', 'version', 'questId', 'title', 'durationDays', 'tracking', ...(withGoal ? ['goal', 'unit'] : []), 'tasks', 'proof', 'language'];
    assert.deepEqual(Object.keys(p), expectedKeys, `${q.id} field order and fields`);
    assert.equal(sent.json, JSON.stringify(p));
    assert.deepEqual(JSON.parse(sent.json), p);
    // Encoded data, decoded again, is the exact same payload.
    assert.equal(sent.data, Buffer.from(sent.json, 'utf8').toString('base64url'));
    assert.match(sent.data, /^[A-Za-z0-9_-]+$/, `${q.id} data must be URL-safe without padding`);
    assert.deepEqual(JSON.parse(Buffer.from(sent.data, 'base64url').toString('utf8')), p);
    assert.equal(sent.appLink, `challengeapp://import?data=${sent.data}`);
    assert.equal(sent.webLink, `${CHALLENGE_WEB_BASE}/import?data=${sent.data}`);
    // Text template comes from the same payload.
    const text = challengeToText(p, t);
    assert.ok(text.startsWith(`${t.appName}: ${p.title}`), `${q.id} text header`);
    assert.ok(text.includes(`${t.fieldName}: ${p.title}`), `${q.id} text title`);
    assert.ok(text.includes(`${t.fieldDuration}: ${t.challengeDays(p.durationDays)}`), `${q.id} text duration`);
    assert.ok(text.includes(`${t.fieldTracking}: ${t.challengeTracking[p.tracking]}`), `${q.id} text tracking`);
    assert.ok(text.includes(`${t.fieldProof}: ${t.challengeProof[p.proof]}`), `${q.id} text proof`);
    p.tasks.forEach((task) => assert.ok(text.includes(task), `${q.id} text task`));
    if (withGoal) {
      assert.ok(text.includes(`${t.fieldGoal}: ${p.goal}`), `${q.id} text goal`);
      assert.ok(text.includes(`${t.fieldUnit}: ${p.unit}`), `${q.id} text unit`);
    } else {
      assert.ok(!text.includes(`${t.fieldGoal}:`), `${q.id} text must not show a goal without one`);
      assert.ok(!text.includes(`${t.fieldUnit}:`), `${q.id} text must not show a unit without one`);
    }
  }
}
// A different web base can be configured, and the link follows it.
const customBaseSent = buildChallengeSend(quests[0], 'en', 'https://challenge.example/');
assert.ok(customBaseSent.ok);
assert.equal(customBaseSent.webLink, `https://challenge.example/import?data=${customBaseSent.data}`);

// Missing quest, missing goal and empty tasks do not produce a link or a payload.
assert.deepEqual(buildChallengeSend(null, 'de'), { ok: false, reason: 'no-quest' });
assert.deepEqual(buildChallengeSend(undefined, 'en'), { ok: false, reason: 'no-quest' });
const distanceQuest = quests.find((q) => q.challenge.tracking === 'distance');
const placesQuest = quests.find((q) => q.challenge.tracking === 'places');
const noGoal = { ...distanceQuest, challenge: { ...distanceQuest.challenge, goal: { de: '  ', en: ' ' } } };
assert.deepEqual(buildChallengeSend(noGoal, 'de'), { ok: false, reason: 'goal' });
const checklistNoGoal = { ...placesQuest, challenge: { ...placesQuest.challenge, goal: { de: '', en: '' } } };
const checklistSent = buildChallengeSend(checklistNoGoal, 'de');
assert.ok(checklistSent.ok, 'checklist challenges need no goal');
assert.equal('goal' in checklistSent.payload, false);
assert.deepEqual(buildChallengeSend({ ...distanceQuest, firstSteps: [] }, 'de'), { ok: false, reason: 'tasks' });
assert.deepEqual(buildChallengeSend({ ...distanceQuest, firstSteps: [{ de: '   ', en: '' }] }, 'de'), { ok: false, reason: 'tasks' });
assert.deepEqual(buildChallengeFromDraft({ ...draftBase, title: '  ' }), { ok: false, reason: 'title' });
assert.deepEqual(buildChallengeFromDraft({ ...draftBase, questId: '  ' }), { ok: false, reason: 'no-quest' });
assert.deepEqual(buildChallengeFromDraft({ ...draftBase, durationDays: 0 }), { ok: false, reason: 'duration' });
assert.deepEqual(buildChallengeFromDraft({ ...draftBase, durationDays: 2.5 }), { ok: false, reason: 'duration' });

// Large texts stay URL-safe and survive the encoding.
const longDraft = {
  ...draftBase,
  title: 'Große Quest mit Umlauten: ÄÖÜ äöü ß',
  goal: 'Ein langes Ziel mit Umlauten, Satzzeichen und Emoji 🏔️. '.repeat(12).trim(),
  tasks: Array.from({ length: 5 }, (_, i) => `Aufgabe ${i + 1}: ${'Bergpfad über den Grat und zurück. '.repeat(4).trim()}`),
};
const longSent = buildChallengeFromDraft(longDraft);
assert.ok(longSent.ok);
assert.ok(longSent.data.length > 1000, `large payload should exceed 1000 characters, got ${longSent.data.length}`);
assert.match(longSent.data, /^[A-Za-z0-9_-]+$/);
assert.deepEqual(JSON.parse(Buffer.from(longSent.data, 'base64url').toString('utf8')), longSent.payload);
assert.ok(longSent.appLink.startsWith('challengeapp://import?data='));
assert.ok(longSent.webLink.includes('/import?data='));

// --- Share texts ----------------------------------------------------------
for (const lang of ['de', 'en']) {
  const t = strings[lang];
  for (const q of quests) {
    const text = questToText(q, lang, t);
    assert.ok(text.includes(questName(q, lang)), `${q.id} share text name (${lang})`);
    assert.ok(text.includes(t.firstSteps), `${q.id} share text steps (${lang})`);
    assert.ok(text.includes(t.metaCost), `${q.id} share text cost (${lang})`);
  }
  const sample = [questOfWeek(quests, new Date(2026, 5, 15)), customQuest];
  const list = savedToText(sample, lang, t);
  assert.ok(list.includes(`${t.savedTitle} (2)`), `saved share header (${lang})`);
  assert.ok(list.includes(questName(sample[0], lang)), `saved share first entry (${lang})`);
  assert.ok(list.includes('Hausboot auf der Müritz'), `saved share own quest (${lang})`);
}

// --- Preparation: packing list, timeline, start date, costs ----------------
for (const kind of KINDS) {
  const list = PACKING_BY_KIND[kind];
  assert.ok(Array.isArray(list) && list.length >= 6, `packing proposal for ${kind} needs at least 6 items`);
  list.forEach((item, i) => loc(item, `packing.${kind}[${i}]`));
  assert.equal(new Set(list.map((item) => item.de.toLowerCase())).size, list.length, `duplicate packing items in ${kind}`);
  assert.equal(new Set(list.map((item) => item.en.toLowerCase())).size, list.length, `duplicate EN packing items in ${kind}`);
}
assert.equal(DEFAULT_TIMELINE.length, 5);
DEFAULT_TIMELINE.forEach((step, i) => loc(step, `timeline[${i}]`));
assert.deepEqual(DEFAULT_TIMELINE.map((step) => step.weeksBefore), [8, 6, 4, 2, 1]);
for (let i = 1; i < DEFAULT_TIMELINE.length; i += 1) {
  assert.ok(DEFAULT_TIMELINE[i - 1].weeksBefore > DEFAULT_TIMELINE[i].weeksBefore, 'timeline must count back from the start');
}

for (const q of quests) {
  const prep = defaultPrep(q);
  assert.equal(prep.packing.length, PACKING_BY_KIND[q.kind].length, `default packing size for ${q.id}`);
  assert.equal(new Set(prep.packing.map((item) => item.id)).size, prep.packing.length, `packing ids for ${q.id}`);
  assert.ok(prep.packing.every((item) => item.done === false && item.de && item.en), `packing defaults for ${q.id}`);
  assert.equal(prep.steps.length, DEFAULT_TIMELINE.length, `default timeline size for ${q.id}`);
  assert.ok(prep.steps.every((step) => step.done === false && step.de && step.en && step.weeksBefore > 0), `timeline defaults for ${q.id}`);
  assert.equal(prep.startDate, null);
  assert.deepEqual(prep.costs, EMPTY_COSTS);
  assert.deepEqual(ensurePrep(undefined, q), prep, 'missing prep must fall back to the proposal');
  const stored = { ...prep, startDate: '2027-05-14' };
  assert.equal(ensurePrep(stored, q), stored, 'stored prep must win over the proposal');
}
assert.equal(defaultPrep(customQuest).packing.length, PACKING_BY_KIND.adventure.length, 'own quests use the adventure proposal');
assert.equal(itemText({ de: 'Regenjacke', en: 'Rain jacket' }, 'en'), 'Rain jacket');
let prepA = defaultPrep(quests[0]);
const packingTotal = prepA.packing.length;
prepA = togglePacking(prepA, 'p1');
assert.equal(prepA.packing[0].done, true);
assert.equal(prepA.packing[1].done, false, 'toggling one item must not touch others');
assert.equal(defaultPrep(quests[0]).packing[0].done, false, 'defaults must stay untouched');
assert.equal(prepProgress(prepA).packingDone, 1);
assert.equal(prepProgress(prepA).packingTotal, packingTotal);
prepA = togglePacking(prepA, 'p1');
assert.equal(prepA.packing[0].done, false);
prepA = addPacking(prepA, '  Regenhose   fuer   den Pass  ', 'c-1');
assert.equal(prepA.packing.length, packingTotal + 1);
assert.deepEqual(prepA.packing[prepA.packing.length - 1], { id: 'c-1', de: 'Regenhose fuer den Pass', en: 'Regenhose fuer den Pass', done: false, cat: 'clothing', custom: true });
assert.equal(addPacking(prepA, '   ', 'c-2'), prepA, 'blank packing text must be ignored');
assert.equal(addPacking(prepA, 'regenjacke', 'c-3'), prepA, 'duplicate packing text must be ignored (kind case)');
prepA = togglePacking(prepA, 'c-1');
assert.equal(prepA.packing[prepA.packing.length - 1].done, true);
prepA = removePacking(prepA, 'c-1');
assert.equal(prepA.packing.length, packingTotal, 'own item must be removable');
prepA = removePacking(prepA, 'p1');
assert.equal(prepA.packing.length, packingTotal - 1, 'default item must be removable');

let timeline = defaultPrep(quests[0]);
assert.equal(nextStep(timeline).id, 's1');
timeline = toggleStep(timeline, 's1');
assert.equal(nextStep(timeline).id, 's2', 'next step must move on after ticking');
assert.equal(prepProgress(timeline).stepsDone, 1);
timeline = { ...timeline, steps: timeline.steps.map((step) => ({ ...step, done: true })) };
assert.equal(nextStep(timeline), undefined);
timeline = toggleStep(timeline, 's5');
assert.equal(timeline.steps[4].done, false);
assert.equal(nextStep(timeline).id, 's5');
// A ticked list survives storage as JSON.
const roundTrip = sanitizePrep(JSON.parse(JSON.stringify({ [quests[0].id]: timeline })));
assert.deepEqual(roundTrip[quests[0].id], timeline, 'prep must survive a JSON round trip');

assert.equal(nightsFor(1), 0);
assert.equal(nightsFor(2), 1);
assert.equal(nightsFor(8), 7);
assert.equal(nightsFor(0), 0);
const sampleCosts = { travel: 120, lodgingPerNight: 80, foodPerDay: 30, gear: 150, buffer: 50 };
assert.equal(totalCost(sampleCosts, 5), 120 + 4 * 80 + 5 * 30 + 150 + 50);
assert.equal(totalCost(EMPTY_COSTS, 12), 0);
assert.equal(budgetCap('low'), 500);
assert.equal(budgetCap('mid'), 1500);
assert.equal(budgetCap('high'), null);
assert.deepEqual(budgetVerdict(820, 'low'), { state: 'over', cap: 500, diff: 320 });
assert.deepEqual(budgetVerdict(820, 'mid'), { state: 'within', cap: 1500, diff: 680 });
assert.deepEqual(budgetVerdict(1500, 'mid'), { state: 'within', cap: 1500, diff: 0 });
assert.deepEqual(budgetVerdict(5000, 'high'), { state: 'none', cap: null, diff: 0 });
assert.equal(budgetVerdict(totalCost(sampleCosts, 2), 'low').state, 'within');

assert.equal(parseDateInput('14.05.2027'), '2027-05-14');
assert.equal(parseDateInput(' 2027-05-14 '), '2027-05-14');
assert.equal(parseDateInput('1.5.2027'), '2027-05-01');
for (const bad of ['', 'abc', '31.02.2027', '2027-13-01', '14.05.1999', '14.05.2027x', '14/05/2027', '29.02.2027']) {
  assert.equal(parseDateInput(bad), null, `date input must be rejected: ${bad}`);
}
assert.equal(parseDateInput('29.02.2028'), '2028-02-29', 'leap day must pass');
assert.equal(formatIsoInput('2027-05-14'), '14.05.2027');
assert.equal(formatIsoInput('bad'), '');
assert.equal(daysUntil('2027-05-14', new Date(2027, 4, 1)), 13);
assert.equal(daysUntil('2027-05-14', new Date(2027, 4, 14, 23, 59)), 0, 'countdown must count whole days');
assert.equal(daysUntil('2027-05-10', new Date(2027, 4, 14)), -4);
assert.equal(daysUntil('2027-03-29', new Date(2027, 2, 27)), 2, 'countdown must survive the DST change');
assert.ok(formatDate('2027-05-14', 'de').includes('Mai') && formatDate('2027-05-14', 'de').includes('2027'));
assert.ok(formatDate('2027-05-14', 'en').includes('May') && formatDate('2027-05-14', 'en').includes('2027'));
for (const lang of ['de', 'en']) {
  const t = strings[lang];
  assert.equal(countdownText(12, t), t.countdownFuture(12));
  assert.ok(countdownText(12, t).includes('12'));
  assert.ok(countdownText(1, t).includes('1'));
  assert.equal(countdownText(0, t), t.countdownToday);
  assert.equal(countdownText(-3, t), t.countdownPast(3));
  assert.ok(countdownText(-1, t).includes('1'));
}

assert.equal(isQuestPrep(timeline), true);
assert.equal(isQuestPrep({ ...timeline, startDate: '2027-02-31' }), false, 'impossible start date must fail');
assert.equal(isQuestPrep({ ...timeline, packing: [] }), false);
assert.equal(isQuestPrep({ ...timeline, costs: { ...EMPTY_COSTS, travel: -5 } }), false);
assert.equal(isQuestPrep(null), false);
const dirty = {
  ok: { ...timeline, startDate: '2027-05-14', costs: { ...sampleCosts, travel: 120.4 } },
  broken: { ...timeline, steps: 'x' },
};
const clean = sanitizePrep(dirty);
assert.deepEqual(Object.keys(clean), ['ok'], 'broken prep entries must be dropped');
assert.equal(clean.ok.costs.travel, 120, 'stored costs are rounded euro');
assert.equal(clean.ok.startDate, '2027-05-14');
assert.deepEqual(sanitizePrep(null), {});
assert.deepEqual(sanitizePrep([]), {});

// --- Packing categories and templates --------------------------------------
for (const cat of PACKING_CATEGORIES) {
  nonEmpty(strings.de.packingCats[cat], `packingCats.${cat}.de`);
  nonEmpty(strings.en.packingCats[cat], `packingCats.${cat}.en`);
  assert.notEqual(strings.de.packingCats[cat], strings.en.packingCats[cat], `untranslated category ${cat}`);
}
assert.deepEqual(PACKING_CATEGORIES, ['clothing', 'tech', 'docs', 'toiletries', 'other']);
for (const kind of KINDS) {
  for (const item of PACKING_BY_KIND[kind]) {
    assert.ok(PACKING_CATEGORIES.includes(item.cat), `packing item ${item.de} needs a category`);
    assert.equal(guessCategory(item.de), item.cat, `category lookup DE: ${item.de}`);
    assert.equal(guessCategory(item.en), item.cat, `category lookup EN: ${item.en}`);
  }
}
const kindsWithCategory = new Set(KINDS.flatMap((kind) => PACKING_BY_KIND[kind].map((item) => item.cat)));
for (const cat of PACKING_CATEGORIES) {
  assert.ok(kindsWithCategory.has(cat) || PACKING_TEMPLATE_KEYS.some((key) => PACKING_TEMPLATES[key].items.some((item) => item.cat === cat)), `no default item in category ${cat}`);
}
assert.deepEqual(PACKING_TEMPLATE_KEYS, ['city', 'beach', 'hike', 'camp']);
for (const key of PACKING_TEMPLATE_KEYS) {
  const template = PACKING_TEMPLATES[key];
  loc(template.title, `packingTemplate.${key}.title`, true);
  nonEmpty(strings.de.packingTemplateNames[key], `packingTemplateName.${key}.de`);
  nonEmpty(strings.en.packingTemplateNames[key], `packingTemplateName.${key}.en`);
  assert.equal(strings.de.packingTemplateNames[key], template.title.de, `template name DE: ${key}`);
  assert.equal(strings.en.packingTemplateNames[key], template.title.en, `template name EN: ${key}`);
  assert.ok(template.items.length >= 6, `template ${key} needs at least 6 items`);
  assert.equal(new Set(template.items.map((item) => item.de.toLowerCase())).size, template.items.length, `duplicate DE items in template ${key}`);
  assert.equal(new Set(template.items.map((item) => item.en.toLowerCase())).size, template.items.length, `duplicate EN items in template ${key}`);
  template.items.forEach((item, i) => {
    loc(item, `packingTemplate.${key}[${i}]`);
    assert.ok(PACKING_CATEGORIES.includes(item.cat), `template ${key} item ${i} needs a category`);
  });
}
assert.equal(guessCategory('Regenhose'), 'clothing');
assert.equal(guessCategory('Zahnbürste'), 'toiletries');
assert.equal(guessCategory('Powerbank'), 'tech');
assert.equal(guessCategory('Reisepass'), 'docs');
assert.equal(guessCategory('Kreditkarte'), 'docs', 'credit card is a document, not tech');
assert.equal(guessCategory('Bankkarte'), 'docs');
assert.equal(guessCategory('EC-Karte'), 'docs');
assert.equal(guessCategory('Karte'), 'tech', 'a plain map card stays tech');
assert.equal(guessCategory('Kuscheltier'), 'other');
assert.equal(guessCategory('  WANDERSCHUHE '), 'clothing');

const hikeQuest = quests.find((q) => q.kind === 'thruhike');
let grouped = defaultPrep(hikeQuest);
assert.equal(groupPacking(grouped.packing).reduce((sum, group) => sum + group.total, 0), grouped.packing.length, 'groups must cover every item');
assert.equal(groupPacking(grouped.packing).reduce((sum, group) => sum + group.items.length, 0), grouped.packing.length);
assert.deepEqual(groupPacking(grouped.packing).map((group) => group.cat), PACKING_CATEGORIES.filter((cat) => grouped.packing.some((item) => item.cat === cat)));
const firstItem = grouped.packing[0];
grouped = togglePacking(grouped, firstItem.id);
let groupsOpen = groupPacking(grouped.packing, true);
assert.ok(groupsOpen.every((group) => group.items.every((item) => !item.done)), 'only-open groups must hide ticked items');
const groupOfFirst = groupPacking(grouped.packing).find((group) => group.cat === firstItem.cat);
assert.equal(groupOfFirst.done, 1, 'group counter counts ticked items');
assert.equal(groupOfFirst.total, grouped.packing.filter((item) => item.cat === firstItem.cat).length);
assert.equal(groupPacking(grouped.packing, true).find((group) => group.cat === firstItem.cat).total, groupOfFirst.total, 'only-open keeps the whole category counter');
assert.equal(allPackingDone(grouped), false);
let tickedAll = setAllPacking(grouped, true);
assert.equal(allPackingDone(tickedAll), true);
assert.ok(tickedAll.packing.every((item) => item.done));
assert.deepEqual(groupPacking(tickedAll.packing, true), [], 'only-open is empty when everything is ticked');
assert.equal(groupPacking(tickedAll.packing)[0].done, groupPacking(tickedAll.packing)[0].total);
tickedAll = setAllPacking(tickedAll, false);
assert.equal(allPackingDone(tickedAll), false);
assert.ok(tickedAll.packing.every((item) => !item.done));
assert.equal(allPackingDone({ ...tickedAll, packing: [] }), false, 'an empty list is not done');

let templateIds = 0;
const nextId = () => `t-${(templateIds += 1)}`;
const hikeDefault = defaultPrep(hikeQuest);
const hikeTemplateItems = PACKING_TEMPLATES.hike.items;
const dupInHike = hikeTemplateItems.filter((seed) => hikeDefault.packing.some((item) => item.de.toLowerCase() === seed.de.toLowerCase() || item.en.toLowerCase() === seed.en.toLowerCase())).length;
const hikeAdded = addPackingTemplate(hikeDefault, 'hike', nextId);
assert.equal(hikeAdded.added, hikeTemplateItems.length - dupInHike, 'template must skip items that are already on the list');
assert.ok(hikeAdded.added > 0, 'hike template must add something to a thruhike list');
assert.equal(hikeAdded.prep.packing.length, hikeDefault.packing.length + hikeAdded.added);
assert.equal(new Set(hikeAdded.prep.packing.map((item) => item.id)).size, hikeAdded.prep.packing.length, 'template item ids must be unique');
const deList = hikeAdded.prep.packing.map((item) => item.de.toLowerCase());
const enList = hikeAdded.prep.packing.map((item) => item.en.toLowerCase());
assert.equal(new Set(deList).size, deList.length, 'template must not create duplicate DE items');
assert.equal(new Set(enList).size, enList.length, 'template must not create duplicate EN items');
const hikeAgain = addPackingTemplate(hikeAdded.prep, 'hike', nextId);
assert.equal(hikeAgain.added, 0, 'adding the same template twice adds nothing');
assert.equal(hikeAgain.prep, hikeAdded.prep, 'an empty template add must not change the prep');
for (const kind of KINDS) {
  const base = defaultPrep(quests.find((q) => q.kind === kind));
  for (const key of PACKING_TEMPLATE_KEYS) {
    const once = addPackingTemplate(base, key, nextId);
    const twice = addPackingTemplate(once.prep, key, nextId);
    assert.equal(twice.added, 0, `template ${key} twice on ${kind} must add nothing`);
    for (const field of ['de', 'en']) {
      const texts = once.prep.packing.map((item) => item[field].toLowerCase());
      assert.equal(new Set(texts).size, texts.length, `template ${key} on ${kind} creates duplicate ${field} entries`);
    }
  }
}
// Older stored lists have no category. Sanitizing guesses one so they still group.
const legacyPrep = JSON.parse(JSON.stringify(defaultPrep(hikeQuest)));
for (const item of legacyPrep.packing) delete item.cat;
legacyPrep.packing.push({ id: 'c-old', de: 'Regenhose', en: 'Rain trousers', done: false, custom: true });
legacyPrep.packing.push({ id: 'c-bad', de: 'Zahnbürste', en: 'Toothbrush', done: false, custom: true, cat: 'nonsense' });
const legacyClean = sanitizePrep({ q: legacyPrep }).q;
assert.equal(legacyClean.packing[0].cat, PACKING_BY_KIND.thruhike[0].cat, 'legacy item category must be guessed from text');
assert.equal(legacyClean.packing[1].cat, 'clothing', 'legacy boots must land in clothing');
assert.equal(legacyClean.packing.find((item) => item.id === 'c-old').cat, 'clothing');
assert.equal(legacyClean.packing.find((item) => item.id === 'c-bad').cat, 'toiletries', 'unknown stored category falls back to a guess');
assert.deepEqual(legacyClean.packing.slice(0, PACKING_BY_KIND.thruhike.length).map((item) => item.cat), PACKING_BY_KIND.thruhike.map((item) => item.cat));
const afterTemplateRoundTrip = sanitizePrep(JSON.parse(JSON.stringify({ q: hikeAdded.prep }))).q;
assert.deepEqual(afterTemplateRoundTrip.packing.map((item) => item.cat), hikeAdded.prep.packing.map((item) => item.cat), 'categories must survive storage');
assert.equal(sanitizePrep({ q: { ...defaultPrep(hikeQuest), packing: defaultPrep(hikeQuest).packing.map((item) => ({ ...item, cat: 'unknown' })) } }).q.packing[0].cat, 'other', 'an unknown category without keywords falls back to other');

// --- Reminders -------------------------------------------------------------
assert.deepEqual(DEFAULT_REMINDER, { on: false, time: '18:00' });
assert.deepEqual([...REMINDER_DAYS], [14, 1]);
assert.equal(parseTimeInput('18:00'), '18:00');
assert.equal(parseTimeInput('9:30'), '09:30');
assert.equal(parseTimeInput(' 23:59 '), '23:59');
assert.equal(parseTimeInput('00:00'), '00:00');
for (const bad of ['', '24:00', '18:60', '1800', '18', 'ab:cd', '18:0', '1:2', '18:00:00']) {
  assert.equal(parseTimeInput(bad), null, `time input must be rejected: ${bad}`);
}
assert.deepEqual(reminderFor({}, 'q1'), DEFAULT_REMINDER);
assert.deepEqual(reminderFor({ q1: { on: true, time: '07:15' } }, 'q1'), { on: true, time: '07:15' });
const reminderAt = reminderDate('2027-05-14', 14, '18:00');
assert.equal(reminderAt.getFullYear(), 2027);
assert.equal(reminderAt.getMonth(), 3);
assert.equal(reminderAt.getDate(), 30);
assert.equal(reminderAt.getHours(), 18);
assert.equal(reminderAt.getMinutes(), 0);
assert.equal(reminderDate('2027-05-14', 1, '9:30').getHours(), 9);
assert.equal(reminderDate('2027-05-14', 1, '9:30').getDate(), 13);
assert.equal(reminderDate('bad', 1, '18:00'), null);
assert.equal(reminderDate('2027-05-14', 1, '25:00'), null);
const farBefore = new Date(2027, 3, 1, 12, 0);
const twoSlots = reminderSlots('2027-05-14', '18:00', farBefore);
assert.deepEqual(twoSlots.map((slot) => slot.daysBefore), [14, 1]);
assert.equal(twoSlots[0].at.getTime(), reminderDate('2027-05-14', 14, '18:00').getTime());
assert.ok(twoSlots.every((slot) => slot.at.getTime() > farBefore.getTime()));
assert.deepEqual(reminderSlots('2027-05-14', '18:00', new Date(2027, 4, 10, 12)).map((slot) => slot.daysBefore), [1], 'a start in four days has only the one-day reminder');
assert.deepEqual(reminderSlots('2027-05-14', '18:00', new Date(2027, 4, 13, 18, 0)), [], 'a slot exactly now is not scheduled again');
assert.deepEqual(reminderSlots('2027-05-14', '18:00', new Date(2027, 4, 14, 8)), [], 'the start day has no reminder left');
assert.deepEqual(reminderSlots('2027-05-01', '18:00', new Date(2027, 3, 17, 19)).map((slot) => slot.daysBefore), [1], 'a 14-day slot in the past is dropped');
const dstNow = new Date(2027, 2, 1, 12);
const dstSlots = reminderSlots('2027-04-12', '18:00', dstNow);
assert.deepEqual(dstSlots.map((slot) => slot.daysBefore), [14, 1]);
assert.equal(dstSlots[0].at.getHours(), 18, 'reminder keeps its local time across the DST change');
assert.equal(dstSlots[0].at.getDate(), 29);
assert.equal(dstSlots[0].at.getMonth(), 2);
assert.deepEqual(reminderSlots('2027-05-14', '25:00', farBefore), [], 'bad time has no slots');
const keyAt = new Date(2027, 3, 30, 18, 0);
assert.equal(REMINDER_PREFIX, 'sq-rem:');
assert.equal(reminderKey('q-1', 14, keyAt), 'sq-rem:q-1:14:20270430T1800');
assert.ok(reminderKey('q-1', 14, keyAt).startsWith(REMINDER_PREFIX));
assert.notEqual(reminderKey('q-1', 14, keyAt), reminderKey('q-2', 14, keyAt));
assert.notEqual(reminderKey('q-1', 14, keyAt), reminderKey('q-1', 1, keyAt));

const planQuest = quests.find((q) => typeof q.nameEn === 'string' && q.nameEn !== q.name);
assert.ok(planQuest, 'a quest with a different EN name is needed for the reminder tests');
const planPrep = { [planQuest.id]: { ...defaultPrep(planQuest), startDate: '2027-05-14' } };
const planOn = { [planQuest.id]: { on: true, time: '18:00' } };
const planNow = new Date(2027, 3, 1, 12, 0);
const planDe = reminderPlan(quests, planPrep, planOn, 'de', strings.de, planNow);
assert.equal(planDe.length, 2, 'an enabled reminder with a far start plans two notifications');
assert.deepEqual(planDe.map((item) => item.daysBefore), [14, 1]);
assert.equal(new Set(planDe.map((item) => item.identifier)).size, 2);
assert.ok(planDe.every((item) => item.identifier.startsWith('sq-rem:') && item.questId === planQuest.id));
assert.equal(planDe[0].title, questName(planQuest, 'de'));
assert.equal(planDe[0].body, strings.de.reminderBody14);
assert.equal(planDe[1].body, strings.de.reminderBody1);
assert.equal(planDe[0].date.getTime(), reminderDate('2027-05-14', 14, '18:00').getTime());
const planEn = reminderPlan(quests, planPrep, planOn, 'en', strings.en, planNow);
assert.equal(planDe[0].title, planQuest.name);
assert.equal(planEn[0].title, planQuest.nameEn, 'EN plan carries the EN quest name');
assert.notEqual(planEn[0].title, planDe[0].title, 'EN plan carries the EN quest name');
assert.notEqual(planEn[0].body, planDe[0].body, 'EN plan carries the EN body');
assert.notEqual(planSignature(planEn), planSignature(planDe), 'language change changes the plan signature');
assert.equal(planSignature(planDe), planSignature(reminderPlan(quests, planPrep, planOn, 'de', strings.de, new Date(2027, 3, 2, 9))), 'signature is stable on a new day');
assert.notEqual(planSignature(planDe), planSignature(reminderPlan(quests, planPrep, { [planQuest.id]: { on: true, time: '07:00' } }, 'de', strings.de, planNow)), 'time change changes the plan');
assert.notEqual(planSignature(planDe), planSignature(reminderPlan(quests, { [planQuest.id]: { ...planPrep[planQuest.id], startDate: '2027-06-01' } }, planOn, 'de', strings.de, planNow)), 'start date change changes the plan');
assert.equal(reminderPlan(quests, planPrep, { [planQuest.id]: { on: false, time: '18:00' } }, 'de', strings.de, planNow).length, 0, 'off plans nothing');
assert.equal(reminderPlan(quests, planPrep, {}, 'de', strings.de, planNow).length, 0, 'missing setting plans nothing');
assert.equal(reminderPlan(quests, { [planQuest.id]: defaultPrep(planQuest) }, planOn, 'de', strings.de, planNow).length, 0, 'missing start date plans nothing');
assert.equal(reminderPlan(quests, {}, planOn, 'de', strings.de, planNow).length, 0, 'missing prep plans nothing');
const latePlan = reminderPlan(quests, planPrep, planOn, 'de', strings.de, new Date(2027, 4, 10, 12));
assert.deepEqual(latePlan.map((item) => item.daysBefore), [1], 'late start drops the 14-day reminder');
assert.equal(reminderPlan(quests, planPrep, planOn, 'de', strings.de, new Date(2027, 4, 14, 8)).length, 0, 'started quest has no reminders');
const deletedPlan = reminderPlan(quests.filter((q) => q.id !== planQuest.id), planPrep, planOn, 'de', strings.de, planNow);
assert.equal(deletedPlan.length, 0, 'a deleted quest leaves no reminders');

// Sync step: only SideQuest reminders are cancelled, foreign notifications stay, the plan is scheduled fresh.
const scheduledBefore = [
  { identifier: 'other-app:1' },
  { identifier: 'sq-rem:gone:14:20260101T1800' },
  { identifier: planDe[0].identifier },
];
const syncDiff = reconcileReminders(scheduledBefore, planDe);
assert.deepEqual(syncDiff.cancel, ['sq-rem:gone:14:20260101T1800', planDe[0].identifier], 'only SideQuest reminders are cancelled');
assert.equal(syncDiff.schedule, planDe, 'the current plan is scheduled fresh');
const deleteDiff = reconcileReminders(scheduledBefore, deletedPlan);
assert.deepEqual(deleteDiff.cancel, ['sq-rem:gone:14:20260101T1800', planDe[0].identifier], 'deleting a quest cancels its scheduled reminders');
assert.deepEqual(deleteDiff.schedule, [], 'a deleted quest schedules nothing');
assert.deepEqual(reconcileReminders([{ identifier: 'other-app:1' }], []), { cancel: [], schedule: [] }, 'foreign notifications are left alone');
assert.deepEqual(reconcileReminders([], planDe).cancel, []);

// Removing a quest from the shortlist drops its reminder. The old map stays untouched.
const reminderMap = { a: { on: true, time: '18:00' }, b: { on: false, time: '07:00' } };
const mapWithoutA = withoutReminder(reminderMap, 'a');
assert.deepEqual(Object.keys(mapWithoutA), ['b']);
assert.deepEqual(Object.keys(reminderMap), ['a', 'b'], 'withoutReminder must not change the input');
assert.equal(withoutReminder(reminderMap, 'missing'), reminderMap, 'a missing entry returns the same map');
assert.deepEqual(sanitizeReminders(JSON.parse(JSON.stringify(mapWithoutA))), mapWithoutA, 'reminder map survives storage');

const dirtyReminders = {
  ok: { on: true, time: '07:45' },
  off: { on: false, time: '18:00' },
  badTime: { on: true, time: '99:99' },
  junk: 'yes',
  nulled: null,
};
const cleanReminders = sanitizeReminders(dirtyReminders);
assert.deepEqual(Object.keys(cleanReminders).sort(), ['badTime', 'off', 'ok'], 'broken reminder entries must be dropped');
assert.deepEqual(cleanReminders.ok, { on: true, time: '07:45' });
assert.deepEqual(cleanReminders.off, { on: false, time: '18:00' });
assert.deepEqual(cleanReminders.badTime, { on: true, time: '18:00' }, 'a bad stored time falls back to 18:00');
assert.deepEqual(sanitizeReminders({ x: { on: 'yes', time: '07:00' } }), { x: { on: false, time: '07:00' } }, 'a non-boolean switch counts as off');
assert.deepEqual(sanitizeReminders(null), {});
assert.deepEqual(sanitizeReminders([]), {});
assert.deepEqual(sanitizeReminders('nope'), {});

// --- Share card ------------------------------------------------------------
const cardQuest = quests.find((q) => q.kind === 'cities');
const cardPrepBase = defaultPrep(cardQuest);
const cardCosts = { travel: 120, lodgingPerNight: 80, foodPerDay: 30, gear: 150, buffer: 50 };
const cardPrep = { ...cardPrepBase, startDate: '2027-05-14', costs: cardCosts };
const cardTick = togglePacking(cardPrep, cardPrep.packing[0].id);
const cardTotal = totalCost(cardCosts, cardQuest.days);
const cardDay = new Date(2027, 4, 1, 10, 0);
const cardDe = shareCardData(cardQuest, cardTick, { ...DEFAULT_PREFS, budget: 'mid' }, 'de', strings.de, cardDay);
assert.equal(cardDe.brand, 'SideQuest');
assert.equal(cardDe.title, cardQuest.name);
assert.equal(cardDe.region, cardQuest.region.de);
assert.equal(cardDe.kind, strings.de.options.kind[cardQuest.kind]);
assert.equal(cardDe.period, durationLabel(cardQuest.durationLabel.de, cardQuest.days, strings.de));
assert.ok(cardDe.startDate.includes('2027') && cardDe.startDate.includes('Mai'));
assert.equal(cardDe.countdownLabel, strings.de.shareCountdown);
assert.equal(cardDe.countdown, countdownText(13, strings.de));
assert.ok(cardDe.countdown.includes('13'));
assert.equal(cardDe.costLabel, strings.de.costsTitle);
assert.equal(cardDe.cost, money(cardTotal, 'de'));
assert.equal(cardDe.costEmpty, false);
const cardMidVerdict = budgetVerdict(cardTotal, 'mid');
assert.equal(cardDe.costOver, cardMidVerdict.state === 'over');
assert.equal(
  cardDe.costNote,
  cardMidVerdict.state === 'within'
    ? `${strings.de.budgetWithin} · ${strings.de.budgetFromPrefs}`
    : cardMidVerdict.state === 'over'
      ? `${strings.de.budgetOver(money(cardMidVerdict.diff, 'de'))} · ${strings.de.budgetFromPrefs}`
      : null,
);
assert.equal(cardDe.packingLabel, strings.de.sharePacking);
assert.equal(cardDe.packingLine, strings.de.prepProgress(1, cardPrep.packing.length));
assert.equal(cardDe.packingRatio, 1 / cardPrep.packing.length);
assert.equal(cardDe.footer, strings.de.tagline);
const cardEn = shareCardData(cardQuest, cardTick, { ...DEFAULT_PREFS, budget: 'mid' }, 'en', strings.en, cardDay);
assert.equal(cardEn.region, cardQuest.region.en);
assert.equal(cardEn.period, durationLabel(cardQuest.durationLabel.en, cardQuest.days, strings.en));
assert.ok(cardEn.startDate.includes('May'));
assert.equal(cardEn.countdown, countdownText(13, strings.en));
assert.equal(cardEn.cost, money(cardTotal, 'en'));
assert.equal(cardEn.packingLine, strings.en.prepProgress(1, cardPrep.packing.length));
const cardOver = shareCardData(cardQuest, cardTick, { ...DEFAULT_PREFS, budget: 'low' }, 'de', strings.de, cardDay);
assert.equal(cardOver.costOver, cardTotal > 500);
assert.equal(cardOver.costNote, cardTotal > 500 ? `${strings.de.budgetOver(money(cardTotal - 500, 'de'))} · ${strings.de.budgetFromPrefs}` : null);
const cardEmpty = shareCardData(cardQuest, undefined, { ...DEFAULT_PREFS, budget: 'mid' }, 'de', strings.de, cardDay);
assert.equal(cardEmpty.startDate, null, 'without a start date the card shows no start column');
assert.equal(cardEmpty.countdown, strings.de.shareNoStart);
assert.equal('startText' in cardEmpty, false, 'no second field with the same no-start text');
assert.equal(cardEmpty.cost, strings.de.shareNoCost);
assert.equal(cardEmpty.costEmpty, true, 'a card without costs must style the placeholder as text, not as a number');
assert.equal(cardEmpty.costNote, null);
assert.equal(cardEmpty.costOver, false);
assert.equal(cardEmpty.packingLine, strings.de.prepProgress(0, cardPrep.packing.length));
assert.equal(cardEmpty.packingRatio, 0);
const cardDone = shareCardData(cardQuest, setAllPacking(cardPrep, true), { ...DEFAULT_PREFS, budget: 'high' }, 'de', strings.de, cardDay);
assert.equal(cardDone.packingRatio, 1);
assert.equal(cardDone.costNote, null, 'budget high has no limit note');
assert.equal(cardDone.costOver, false);
assert.equal(shareFileName(customQuest), 'sidequest-hausboot-auf-der-muritz.png');
assert.equal(shareFileName({ ...customQuest, name: 'Zugspitze & Ötztal' }), 'sidequest-zugspitze-otztal.png');
assert.equal(shareFileName({ ...customQuest, name: '!!!' }), 'sidequest-quest.png');

// --- Map ------------------------------------------------------------------
assert.equal(MAP_ZONES.length, AREAS.length);
assert.deepEqual(MAP_ZONES.map((zone) => zone.area).sort(), [...AREAS].sort());
for (const zone of MAP_ZONES) {
  nonEmpty(strings.de.area[zone.area], `map label de ${zone.area}`);
  nonEmpty(strings.en.area[zone.area], `map label en ${zone.area}`);
  assert.ok(zone.x >= 0 && zone.y >= 0, `map zone ${zone.area} starts outside the canvas`);
  assert.ok(zone.x + zone.width <= MAP_WIDTH && zone.y + zone.height <= MAP_HEIGHT, `map zone ${zone.area} leaves the canvas`);
}
for (let i = 0; i < MAP_ZONES.length; i += 1) {
  for (let j = i + 1; j < MAP_ZONES.length; j += 1) {
    const a = MAP_ZONES[i];
    const b = MAP_ZONES[j];
    const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
    assert.ok(apart, `map zones ${a.area} and ${b.area} overlap`);
  }
}
for (const q of quests) assert.ok(zoneFor(q.area), `quest ${q.id} has no map zone`);
const allPoints = mapPoints(quests);
assert.ok(allPoints.length > 0 && allPoints.length < quests.length, 'the catalog is larger than the static map, so only part of it gets points');
assert.equal(new Set(allPoints.map((p) => p.id)).size, allPoints.length, 'map point ids must be unique');
for (const point of allPoints) assert.ok(quests.includes(point.quest), `map point ${point.id} must be a catalog quest`);
for (const zone of MAP_ZONES) {
  const inZone = allPoints.filter((point) => point.area === zone.area);
  assert.ok(inZone.length <= zoneCapacity(zone), `map zone ${zone.area} holds more points than slots`);
  inZone.forEach((point, index) => assert.equal(point.slot, index, `map points in ${zone.area} must fill slots in list order`));
}
for (const point of allPoints) {
  const zone = zoneFor(point.area);
  assert.equal(point.area, point.quest.area, `map point ${point.id} in the wrong area`);
  assert.ok(point.x > zone.x && point.x < zone.x + zone.width, `map point ${point.id} outside its zone (x)`);
  assert.ok(point.y > zone.y + 28 && point.y < zone.y + zone.height, `map point ${point.id} outside its zone (y)`);
}
// Touch targets are 48 px, so points of the whole map must sit at least 48 units apart.
for (let i = 0; i < allPoints.length; i += 1) {
  for (let j = i + 1; j < allPoints.length; j += 1) {
    const a = allPoints[i];
    const b = allPoints[j];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    assert.ok(d >= 48, `map points ${a.id} and ${b.id} sit ${d.toFixed(1)} units apart`);
  }
}
for (const area of AREAS) assert.ok(allPoints.some((point) => point.area === area), `no map point in ${area}`);
assert.deepEqual(mapPoints(quests), allPoints, 'map points must be deterministic');
assert.equal(unmappedQuestCount(quests), quests.length - allPoints.length, 'unmapped count must cover every quest without a slot');
assert.ok(unmappedQuestCount(quests) > 0, 'with a larger catalog some quests stay off the map');
// Filters apply to the map the same way they apply to the list, up to the zone capacity.
for (const filters of [
  { ...EMPTY_FILTERS, kind: 'water' },
  { ...EMPTY_FILTERS, area: 'north' },
  { ...EMPTY_FILTERS, kind: 'thruhike', area: 'north' },
  { ...EMPTY_FILTERS, area: 'dach', reach: 'europe' },
  { ...EMPTY_FILTERS, duration: 'weekend' },
]) {
  const visible = filterQuests(quests, filters);
  const shown = mapPoints(visible);
  assert.ok(shown.every((point) => visible.includes(point.quest)), 'map must only show filtered quests');
  assert.equal(shown.length + unmappedQuestCount(visible), visible.length, 'every filtered quest is either on the map or counted as unmapped');
  let last = -1;
  for (const point of shown) {
    const index = visible.indexOf(point.quest);
    assert.ok(index > last, 'map points keep the list order');
    last = index;
  }
}
const withOwn = [...quests, customQuest];
assert.equal(mapPoints(withOwn).length, allPoints.length, 'own quests without an area stay off the map');
assert.equal(unmappedQuestCount(withOwn), quests.length - allPoints.length + 1);
const northVisible = filterQuests(withOwn, { ...EMPTY_FILTERS, area: 'north' });
assert.ok(!northVisible.some((q) => q.id === customQuest.id), 'an area filter hides own quests from list and map');
assert.equal(mapPoints(northVisible).length + unmappedQuestCount(northVisible), northVisible.length);

// --- Strings --------------------------------------------------------------
assert.equal(Object.keys(strings.de).length, Object.keys(strings.en).length, 'DE and EN strings must have the same keys');
assert.equal(Object.keys(strings.de.form).length, Object.keys(strings.en.form).length, 'DE and EN form strings must have the same keys');
assert.equal(Object.keys(strings.de.area).join(), AREAS.join(), 'every area needs a label');
for (const key of ['prepProgress', 'weeksBefore', 'countdownFuture', 'countdownPast', 'budgetCap', 'budgetOver', 'costNights', 'costDays', 'packingTemplateAdded', 'reminderPlanned']) {
  assert.equal(typeof strings.de[key], 'function', `DE string ${key} must be a function`);
  assert.equal(typeof strings.en[key], 'function', `EN string ${key} must be a function`);
}
assert.notEqual(strings.de.prep, strings.en.prep, 'prep strings must be translated');
assert.notEqual(strings.de.packingTitle, strings.en.packingTitle, 'packing strings must be translated');
for (const key of ['shareTitle', 'shareImage', 'shareDownload', 'sharePacking', 'reminderTitle', 'reminderToggle', 'reminderTime', 'reminderWebHint', 'reminderBody14', 'reminderBody1', 'packingAll', 'packingOnlyOpen', 'packingTemplates']) {
  assert.ok(typeof strings.de[key] === 'string' && strings.de[key].length > 0, `missing DE string ${key}`);
  assert.ok(typeof strings.en[key] === 'string' && strings.en[key].length > 0, `missing EN string ${key}`);
  assert.notEqual(strings.de[key], strings.en[key], `string ${key} must be translated`);
}
assert.ok(strings.de.reminderWebHint.includes('nur in der App'), 'web reminder hint must say app only');
assert.ok(strings.en.packingHint.length > 0 && strings.de.packingHint.length > 0);

// --- Icon safe zones ------------------------------------------------------
const { PNG } = require('pngjs');
const pngAt = (file) => {
  assert.ok(fs.existsSync(file), `missing image: ${path.relative(root, file)}`);
  return PNG.sync.read(fs.readFileSync(file));
};
const pixel = (png, x, y) => {
  const i = (y * png.width + x) * 4;
  return [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
};
const iconPng = pngAt(path.join(root, 'assets/icon.png'));
assert.equal(iconPng.width, 1024);
assert.equal(iconPng.height, 1024);
const fgPng = pngAt(path.join(root, 'assets/android-icon-foreground.png'));
assert.equal(fgPng.width, 1024);
assert.equal(fgPng.height, 1024);
const SAFE_RADIUS = (66 / 108) * fgPng.width * 0.5;
let iconOutside = 0;
let iconFar = 0;
let iconInk = 0;
for (let y = 0; y < fgPng.height; y += 1) {
  for (let x = 0; x < fgPng.width; x += 1) {
    if (pixel(fgPng, x, y)[3] < 16) continue;
    iconInk += 1;
    const r = Math.hypot(x + 0.5 - fgPng.width / 2, y + 0.5 - fgPng.height / 2);
    if (r > iconFar) iconFar = r;
    if (r > SAFE_RADIUS) iconOutside += 1;
  }
}
assert.ok(iconInk > 20_000, 'icon foreground looks empty');
assert.equal(iconOutside, 0, `icon foreground leaves the 66 dp safe circle (${iconOutside} pixels)`);
// Trimmed icon mark must be centered: ink reaches close to equal distance on all four sides.
const fgBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
for (let y = 0; y < fgPng.height; y += 1) {
  for (let x = 0; x < fgPng.width; x += 1) {
    if (pixel(fgPng, x, y)[3] < 16) continue;
    fgBounds.minX = Math.min(fgBounds.minX, x);
    fgBounds.maxX = Math.max(fgBounds.maxX, x);
    fgBounds.minY = Math.min(fgBounds.minY, y);
    fgBounds.maxY = Math.max(fgBounds.maxY, y);
  }
}
assert.ok(Math.abs((fgBounds.minX + fgBounds.maxX) / 2 - 512) <= 4, 'icon mark must be centered (x)');
assert.ok(Math.abs((fgBounds.minY + fgBounds.maxY) / 2 - 512) <= 4, 'icon mark must be centered (y)');
assert.equal(pngAt(path.join(root, 'assets/android-icon-background.png')).width, 1024);
assert.equal(pngAt(path.join(root, 'assets/favicon.png')).width, 64);
assert.equal(pngAt(path.join(root, 'assets/splash-icon.png')).width, 1024);
const maskRound = pngAt(path.join(root, 'screenshots/r3-icon-mask-round.png'));
const maskSquare = pngAt(path.join(root, 'screenshots/r3-icon-mask-square.png'));
const maskOverlay = pngAt(path.join(root, 'screenshots/r3-icon-mask-overlay.png'));
for (const [name, png] of [['round', maskRound], ['square', maskSquare], ['overlay', maskOverlay]]) {
  assert.equal(png.width, 512, `icon mask image ${name} width`);
  assert.equal(png.height, 512, `icon mask image ${name} height`);
}
// Round mask: corners are backdrop, the center shows the icon.
assert.deepEqual(pixel(maskRound, 8, 8).slice(0, 3), [34, 38, 36], 'round mask corner must be cut away');
assert.notDeepEqual(pixel(maskRound, 256, 256).slice(0, 3), [34, 38, 36], 'round mask center must show the icon');
// Square mask: corners are cut, the area inside the 72 dp square shows the icon.
assert.deepEqual(pixel(maskSquare, 8, 8).slice(0, 3), [34, 38, 36], 'square mask corner must be cut away');
assert.notDeepEqual(pixel(maskSquare, 256, 120).slice(0, 3), [34, 38, 36], 'square mask must show the icon');
// Overlay: the icon is visible and the mask lines draw a different color.
assert.notDeepEqual(pixel(maskOverlay, 256, 256).slice(0, 3), [34, 38, 36], 'overlay must show the icon');
// Every numbered round 4 app screenshot has the requested phone size.
const r4Shots = fs.readdirSync(path.join(root, 'screenshots')).filter((name) => /^r4-\d\d-.*\.png$/.test(name));
assert.ok(r4Shots.length >= 20, `expected at least 20 round 4 screenshots, got ${r4Shots.length}`);
for (const name of r4Shots) {
  const shot = pngAt(path.join(root, 'screenshots', name));
  assert.equal(shot.width, 390, `screenshot ${name} width`);
  assert.equal(shot.height, 844, `screenshot ${name} height`);
}
// Every numbered round 5 app screenshot has the requested phone size.
const r5Shots = fs.readdirSync(path.join(root, 'screenshots')).filter((name) => /^r5-\d\d-.*\.png$/.test(name));
assert.ok(r5Shots.length >= 6, `expected at least 6 round 5 screenshots, got ${r5Shots.length}`);
for (const name of r5Shots) {
  const shot = pngAt(path.join(root, 'screenshots', name));
  assert.equal(shot.width, 390, `screenshot ${name} width`);
  assert.equal(shot.height, 844, `screenshot ${name} height`);
}
// Every numbered round 6 app screenshot has the requested phone size.
const r6Shots = fs.readdirSync(path.join(root, 'screenshots')).filter((name) => /^r6-\d\d-.*\.png$/.test(name));
assert.ok(r6Shots.length >= 20, `expected at least 20 round 6 screenshots, got ${r6Shots.length}`);
for (const name of r6Shots) {
  const shot = pngAt(path.join(root, 'screenshots', name));
  assert.equal(shot.width, 390, `screenshot ${name} width`);
  assert.equal(shot.height, 844, `screenshot ${name} height`);
}
// Round 6 looks: near-black canvas, mint accent, pill buttons and a pill highlight on the active tab.
const themeSource = fs.readFileSync(path.join(root, 'src/theme.ts'), 'utf8');
assert.ok(themeSource.includes("bg: '#0B0B0C'") && themeSource.includes("accent: '#4FE3B4'"), 'dark theme must keep the near-black canvas and mint accent');
const componentsSource = fs.readFileSync(path.join(root, 'src/components.tsx'), 'utf8');
assert.ok(componentsSource.includes('borderRadius: 999'), 'buttons and chips must stay pill shaped');
assert.ok(componentsSource.includes("backgroundColor: active ? colors.accentSoft : 'transparent'"), 'active tab needs its pill highlight');
assert.ok(componentsSource.includes('fixed = false'), 'brand lettering must stay fixed at the large text setting');
const overlayColors = new Set();
for (let y = 0; y < 512; y += 1) {
  for (let x = 0; x < 512; x += 1) {
    const [r, g, b] = pixel(maskOverlay, x, y);
    if ((r === 0x2e && g === 0x5b && b === 0x45) || (r === 0xc9 && g === 0x6a && b === 0x2c)) overlayColors.add(`${r},${g},${b}`);
  }
}
assert.equal(overlayColors.size, 2, 'overlay must draw the safe circle and the square mask outline');

// The filter toggle needs a role and a name for locators; check the source keeps both on one control.
const resultsSource = fs.readFileSync(path.join(root, 'src/screens/Results.tsx'), 'utf8');
const toggleBlock = resultsSource.slice(resultsSource.indexOf('testID="filter-toggle"'), resultsSource.indexOf('accessibilityRole="radio"', resultsSource.indexOf('testID="filter-toggle"')));
assert.ok(toggleBlock.includes('accessibilityRole="button"'), 'filter toggle needs the button role');
assert.ok(toggleBlock.includes('accessibilityLabel={t.filter}'), 'filter toggle needs the Filter label');
assert.ok(toggleBlock.includes('onPress={onToggleFilters}'), 'filter toggle needs the toggle handler');

// --- Quest film: tiers, purchases, source resolution, day clips ------------
assert.deepEqual(
  FILM_TIERS.map((item) => [item.key, item.priceUsd]),
  [
    ['720p', 0],
    ['1080p', 5],
    ['1440p', 10],
    ['4K', 20],
  ],
  'film tiers and one-time USD prices must match the request',
);
assert.equal(FREE_TIER, '720p');
assert.deepEqual(PAID_TIERS, ['1080p', '1440p', '4K']);
assert.equal(tier('720p').priceUsd, 0);
assert.deepEqual(tierSize('720p', 'landscape'), { width: 1280, height: 720 });
assert.deepEqual(tierSize('1080p', 'landscape'), { width: 1920, height: 1080 });
assert.deepEqual(tierSize('1440p', 'landscape'), { width: 2560, height: 1440 });
assert.deepEqual(tierSize('4K', 'landscape'), { width: 3840, height: 2160 });
assert.deepEqual(tierSize('1080p', 'portrait'), { width: 1080, height: 1920 });
assert.equal(usd(5), '$5');
assert.equal(usd(20), '$20');
// 720p is free forever; a purchase is permanent and unlocks lower paid tiers too.
assert.equal(tierState(undefined, '720p'), 'free');
assert.equal(tierState(undefined, '1080p'), 'locked');
assert.equal(canExportTier(undefined, '720p'), true, '720p must always stay exportable');
assert.equal(canExportTier(undefined, '1080p'), false);
assert.deepEqual(buyTier(undefined, '1080p'), ['1080p']);
assert.deepEqual(buyTier(['1080p'], '1080p'), ['1080p'], 'buying twice must not duplicate');
assert.deepEqual(buyTier(['1080p'], '720p'), ['1080p'], 'the free tier cannot be bought');
assert.equal(tierState(['1440p'], '1440p'), 'owned');
assert.equal(tierState(['1440p'], '1080p'), 'included');
assert.equal(tierState(['1440p'], '4K'), 'locked');
assert.deepEqual(sanitizePurchases({ q1: ['1080p', '720p', 'junk', '1080p'], q2: 'nope', q3: [], q4: ['4K'] }), { q1: ['1080p'], q4: ['4K'] });
// The weakest clip decides the source resolution; sharper targets get the honest upscale note.
assert.equal(filmSource([]), null);
assert.equal(filmSource([{ width: 0, height: 0 }]), null);
assert.deepEqual(filmSource([{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]), { size: { width: 1280, height: 720 }, label: '720p' });
assert.equal(upscaleInfo('720p', [{ width: 1280, height: 720 }]).upscaled, false);
assert.equal(upscaleInfo('1080p', [{ width: 1280, height: 720 }]).upscaled, true);
assert.equal(upscaleInfo('1080p', [{ width: 1920, height: 1080 }]).upscaled, false);
assert.equal(upscaleInfo('4K', [{ width: 1280, height: 720 }]).upscaled, true);
assert.equal(upscaleInfo('1080p', [{ width: 1920, height: 1080 }, { width: 3840, height: 2160 }]).upscaled, false);
assert.equal(upscaleInfo('4K', [{ width: 1920, height: 1080 }, { width: 3840, height: 2160 }]).upscaled, true, 'one weaker clip sets the source for the whole film');
assert.deepEqual(upscaleInfo('1080p', [{ width: 1280, height: 720 }]).output, { width: 1920, height: 1080 });
// One clip per calendar day, at most ten seconds, played in day order with gaps noted.
assert.equal(MAX_CLIP_MS, 10_000);
assert.equal(checkNewClip([], '2026-12-22', 2_000), 'ok');
assert.equal(checkNewClip([], '2026-12-22', 10_000), 'ok');
assert.equal(checkNewClip([], '2026-12-22', 10_200), 'ok', 'small recording slack is accepted');
assert.equal(checkNewClip([], '2026-12-22', 10_300), 'too-long');
assert.equal(checkNewClip([], '2026-12-22', 0), 'bad-duration');
assert.equal(checkNewClip([], '22.12.2026', 2_000), 'bad-date');
const filmClipA = { id: 'c-a', date: '2026-12-22', uri: 'blob:a', durationMs: 2_000, width: 1280, height: 720, origin: 'gallery', addedAt: 1 };
assert.equal(checkNewClip([filmClipA], '2026-12-22', 2_000), 'day-taken');
assert.equal(checkNewClip([filmClipA], '2026-12-22', 2_000, true), 'ok');
assert.equal(upsertClip([filmClipA], { ...filmClipA, id: 'c-b', durationMs: 1_500 })[0].id, 'c-b', 'a new clip replaces the clip of the same day');
assert.equal(upsertClip([filmClipA], { ...filmClipA, id: 'c-b', date: '2026-12-23' }).length, 2);
const filmDaysA = filmDays(4, '2026-12-22', [filmClipA], '2026-12-24');
assert.deepEqual(
  filmDaysA.map((day) => [day.day, day.date, day.status]),
  [
    [1, '2026-12-22', 'recorded'],
    [2, '2026-12-23', 'missing'],
    [3, '2026-12-24', 'today'],
    [4, '2026-12-25', 'upcoming'],
  ],
);
assert.deepEqual(filmProgress(4, [filmClipA]), { recorded: 1, total: 4 });
assert.deepEqual(
  playbackSteps(filmDaysA, '2026-12-24').map((step) => [step.kind, step.day]),
  [
    ['clip', 1],
    ['missing', 2],
    ['missing', 3],
  ],
  'future days stay out of the film',
);
assert.equal(playbackOrientation(playbackSteps(filmDaysA, '2026-12-24')), 'landscape');
assert.deepEqual(backfillDates(4, null, [filmClipA], '2026-12-24'), ['2026-12-21'], 'days before day 1 stay open up to the quest length');
assert.deepEqual(backfillDates(4, '2026-12-22', [filmClipA], '2026-12-24'), [], 'a set start date closes the backfill');
assert.deepEqual(sanitizeFilms({ q: [filmClipA, { ...filmClipA, id: 'bad', date: 'x' }], junk: 'no' }), { q: [filmClipA] });
assert.equal(filmFileName('Berlin, Prag, Wien, Budapest', '1080p', 'mp4'), 'sidequest-film-berlin-prag-wien-budapest-1080p.mp4');
// A clip outside the film days (for example after a start date change) stays removable but never counts as filmed.
const filmOutOfRange = filmStats(3, '2026-12-01', [{ ...filmClipA, id: 'late', date: '2026-12-30' }], '2026-12-30');
assert.deepEqual([filmOutOfRange.recorded, filmOutOfRange.total], [0, 3]);
assert.deepEqual(filmOutOfRange.outside.map((item) => item.id), ['late']);
assert.equal(filmStats(3, '2026-12-28', [{ ...filmClipA, date: '2026-12-28' }], '2026-12-30').recorded, 1);
const cameraWebSourceText = fs.readFileSync(path.join(root, 'src/screens/FilmCamera.web.tsx'), 'utf8');
assert.ok(!cameraWebSourceText.includes('mp4a.40.2'), 'the web camera must not request an audio codec Chromium refuses');
// The pricing sentence must be readable before the film starts and on the detail entry, in both languages.
assert.equal(strings.de.film.entryNote, 'Am Ende ist dein Quest-Film in 720p gratis. Schärfere Versionen sind ein einmaliges Upgrade.');
assert.ok(strings.en.film.entryNote.length > 0 && strings.en.film.entryNote !== strings.de.film.entryNote);
assert.equal(Object.keys(strings.de.film).length, Object.keys(strings.en.film).length, 'DE and EN film strings must have the same keys');
const r7Shots = fs.readdirSync(path.join(root, 'screenshots')).filter((name) => /^r7-\d\d-.*\.png$/.test(name));
assert.ok(r7Shots.length >= 20, `expected at least 20 round 7 screenshots, got ${r7Shots.length}`);
for (const name of r7Shots) {
  const shot = pngAt(path.join(root, 'screenshots', name));
  assert.equal(shot.width, 390, `screenshot ${name} width`);
  assert.equal(shot.height, 844, `screenshot ${name} height`);
}

// --- Web export -----------------------------------------------------------
assert.ok(fs.existsSync(distDir), 'dist/ is missing, run `npm run export:web` first');
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const scripts = [...indexHtml.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
assert.ok(scripts.length > 0, 'index.html has no script bundle');
const bundlePaths = scripts.filter((src) => src.endsWith('.js')).map((src) => path.join(distDir, src.replace(/^\//, '')));
for (const file of bundlePaths) {
  assert.ok(fs.existsSync(file), `bundle referenced in index.html is missing: ${file}`);
  const js = fs.readFileSync(file, 'utf8');
  // Metro writes non-ASCII characters as \\xNN or \\uNNNN escapes, so markers are checked against a decoded copy.
  const readable = js.replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  assert.ok(js.length > 500_000, `bundle looks too small (${js.length} bytes)`);
  for (const marker of [
    'challengeapp://import?data=',
    '/import?data=',
    'Open in Challenge App',
    'In Challenge App',
    'Link kopieren',
    'Link teilen',
    'Link kopiert',
    'Copy link',
    'Share link',
    'Punkte-Duell',
    'Bestwert',
    'Checkliste',
    'Challenge App not opened',
    'The web address of the Challenge App is not set yet.',
    'Could not copy.',
    CHALLENGE_WEB_BASE,
    'sidequest.saved.v1',
    'sidequest.custom.v1',
    'Pacific Crest Trail',
    'Laugavegur',
    'Nordkapp mit dem Auto',
    'Als Challenge planen',
    'Plan as challenge',
    'fontScale',
    'Quest der Woche',
    'Eigene Quest',
    'Merkliste teilen',
    'Beste Passung',
    'Donauradweg',
    'Salkantay',
    'Kumano Kodo',
    'sidequest.prep.v1',
    'Vorbereitung planen',
    'Packliste',
    'Zeitachse',
    'Deine Zahlen. Die App rechnet nur zusammen.',
    'Schematische Karte',
    'Tippe auf einen Punkt',
    'Wochen vorher',
    'Im Budget',
    'Heute geht es los',
    'Regenjacke',
    'Packing list',
    'Cost estimate',
    'Tap a point',
    'days to go',
    'filter-toggle',
    'quest-map',
    'sidequest.reminders.v1',
    'Erinnerungen nur in der App.',
    'Nur offene zeigen',
    'Show open only',
    'Alles abhaken',
    'Tick all',
    'packing-toggle-all',
    'packing-only-open',
    'packing-template-',
    'packing-group-',
    'Share quest as image',
    'Download image',
    'No start date yet',
    'share-card',
    'sq-rem:',
    'Countdown',
    'sidequest.films.v1',
    'sidequest.filmbuys.v1',
    'sidequest-films',
    'Am Ende ist dein Quest-Film in 720p gratis. Schärfere Versionen sind ein einmaliges Upgrade.',
    'At the end, your quest film is free in 720p. Sharper versions are a one-time upgrade.',
    'Quest-Film',
    'Quest filmen',
    'Film abspielen',
    'Qualität & Teilen',
    'Aufnahmequalität deiner Clips',
    'Hochgerechnet: sieht nicht schärfer aus als dein Quellmaterial.',
    'Upscaled: it will not look sharper than your source clips.',
    'Testkauf: Es wird nichts berechnet. Der Kauf wird nur auf diesem Gerät gespeichert. Echte In-App-Käufe kommen später.',
    'Alle Stufen freischalten',
    'Käufe zurücksetzen',
    'Herunterladen',
    'Jetzt für ',
    'Kaufen · ',
    'captureStream',
    'createMediaStreamDestination',
    'createConstantSource',
    'video/mp4;codecs=avc1.42E01E',
    'navigator.share',
    'Film fertig',
  ]) {
    assert.ok(readable.includes(marker), `bundle is missing marker: ${marker}`);
  }
}
assert.ok(fs.existsSync(path.join(distDir, 'favicon.ico')) || fs.existsSync(path.join(distDir, 'favicon.png')), 'favicon missing from export');
const assetDir = path.join(distDir, 'assets');
assert.ok(fs.existsSync(assetDir), 'assets/ missing from export');

// Share image and reminder wiring: the sheet captures the card with view-shot, the state syncs reminders.
const shareSheetSource = fs.readFileSync(path.join(root, 'src/screens/ShareSheet.tsx'), 'utf8');
assert.ok(shareSheetSource.includes('shareImage'), 'share sheet must use the image share helper');
assert.ok(shareSheetSource.includes('testID="share-card"'), 'share sheet needs the capture target marker');
const shareSource = fs.readFileSync(path.join(root, 'src/share.ts'), 'utf8');
assert.ok(shareSource.includes('captureRef'), 'share helper must render with react-native-view-shot');
assert.ok(shareSource.includes('Sharing.shareAsync'), 'native image share must open the system share sheet');
assert.ok(shareSource.includes('link.download'), 'web image share needs the download fallback');
assert.ok(shareSource.includes("import('html2canvas-pro')"), 'web image capture must load the renderer lazily');
assert.ok(shareSource.includes('scale: 2'), 'web image capture must render at twice the CSS size');
assert.ok(!shareSource.includes('canShare'), 'the web image button must download, not open a file share dialog');
const detailSource = fs.readFileSync(path.join(root, 'src/screens/Detail.tsx'), 'utf8');
assert.ok(detailSource.includes('onPress={onShare}'), 'detail share button must open the share sheet');
const appSource = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
assert.ok(appSource.includes('onShare={() => setShareOpen(true)}'), 'app must open the share sheet from the detail screen');
assert.ok(appSource.includes('<ShareSheet quest={detailQuest} onClose={shareBack} />'), 'app must render the share sheet above the detail screen');
const stateSource = fs.readFileSync(path.join(root, 'src/state.tsx'), 'utf8');
assert.ok(stateSource.includes('syncReminderPlan'), 'state must sync scheduled reminders');
assert.ok(stateSource.includes('sidequest.reminders.v1'), 'state must persist reminder settings');
const notifyWebSource = fs.readFileSync(path.join(root, 'src/notify.web.ts'), 'utf8');
assert.ok(notifyWebSource.includes('remindersSupported = false'), 'web must disable reminders');
const notifySource = fs.readFileSync(path.join(root, 'src/notify.ts'), 'utf8');
assert.ok(notifySource.includes('reconcileReminders'), 'native sync must use the tested reconcile step');
assert.ok(!notifySource.includes('expo-notifications/build'), 'native sync must not import internal package paths');
const shareCardSource = fs.readFileSync(path.join(root, 'src/screens/ShareCard.tsx'), 'utf8');
assert.ok(shareCardSource.includes('width = SHARE_CARD_WIDTH'), 'share card needs a width prop for narrow screens');
assert.ok(shareCardSource.includes('{data.startDate ? ('), 'share card must hide the start column without a date');
const prepScreenSource = fs.readFileSync(path.join(root, 'src/screens/PrepScreen.tsx'), 'utf8');
assert.ok(prepScreenSource.includes('accessibilityRole="switch"'), 'reminder switch row needs the switch role');
const stateSourceFull = fs.readFileSync(path.join(root, 'src/state.tsx'), 'utf8');
assert.ok(stateSourceFull.includes('withoutReminder(map, id)'), 'un-saving a quest must drop its reminder');
const prepSource = fs.readFileSync(path.join(root, 'src/screens/PrepScreen.tsx'), 'utf8');
assert.ok(prepSource.includes('requestReminderPermission'), 'prep screen must ask for permission when a reminder turns on');
assert.ok(prepSource.includes('reminderWebHint'), 'prep screen must show the web hint');
// Challenge App handoff wiring: one pure builder feeds link, JSON and text; detail and sheet share it.
const challengeSource = fs.readFileSync(path.join(root, 'src/challenge.ts'), 'utf8');
assert.ok(challengeSource.includes('challengeapp://import?data='), 'app link must use the challengeapp scheme');
assert.ok(challengeSource.includes('/import?data='), 'web link must point to the Challenge App import page');
assert.ok(challengeSource.includes("'counter' | 'points' | 'best' | 'checklist'"), 'tracking kinds must match the import format');
assert.ok(challengeSource.includes("'none' | 'optional' | 'required'"), 'proof levels must match the import format');
assert.ok(!challengeSource.includes('sidequest.challenge.v1'), 'old template schema must be gone so template and link cannot diverge');
const sendSource = fs.readFileSync(path.join(root, 'src/useChallengeSend.ts'), 'utf8');
assert.ok(sendSource.includes('Linking.openURL(send.appLink)'), 'device must open the app link with Linking');
assert.ok(sendSource.includes('setFallbackOpen(true)'), 'a failed app open must show the fallback');
assert.ok(sendSource.includes('CHALLENGE_WEB_BASE_READY'), 'the web open must skip a web base that is marked unusable');
assert.ok(sendSource.includes('window.open(send.webLink'), 'the web export must open the web link');
const challengeSheetSource = fs.readFileSync(path.join(root, 'src/screens/ChallengeSheet.tsx'), 'utf8');
assert.ok(challengeSheetSource.includes('useChallengeSend(quest, lang)'), 'sheet must build link and template from the same result');
assert.ok(challengeSheetSource.includes('challengeToText(send.payload, t)'), 'text template must use the link payload');
assert.ok(challengeSheetSource.includes('disabled={!send.ok}'), 'challenge buttons must be disabled without a valid payload');
assert.ok(challengeSheetSource.includes('onCopy={copyLink}') && challengeSheetSource.includes('onOpenWeb={openWeb}'), 'sheet fallback must offer copy and web');
assert.ok(challengeSheetSource.includes('onRequestClose={fallbackOpen ? closeFallback : onClose}'), 'back must close the fallback before the sheet');
assert.ok(challengeSheetSource.includes('webReady={webReady}'), 'sheet fallback must know when the web base is not set');
const fallbackSource = fs.readFileSync(path.join(root, 'src/screens/ChallengeFallback.tsx'), 'utf8');
assert.ok(fallbackSource.includes('t.openOnWeb') && fallbackSource.includes('t.copyLink'), 'fallback must offer two ways out');
assert.ok(detailSource.includes('t.openInChallenge'), 'detail page needs the open in Challenge App button');
assert.ok(detailSource.includes('useChallengeSend(quest, lang)'), 'detail page must share the send logic');
assert.ok(appSource.includes('challengeId ? <ChallengeSheet quest={challengeQuest ?? null}'), 'challenge sheet must render without a quest to show the disabled state');
const bundleText = bundlePaths.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
assert.ok(!bundleText.includes('expo-notifications/build/NotificationChannelManager'), 'web bundle must not pull the native notification channel module');

// --- Quest film wiring -----------------------------------------------------
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const pluginEntries = appJson.expo.plugins ?? [];
const pluginNames = pluginEntries.map((entry) => (Array.isArray(entry) ? entry[0] : entry));
assert.ok(pluginNames.includes('expo-camera'), 'app.json needs the expo-camera plugin for camera and microphone permissions');
assert.ok(pluginNames.includes('expo-image-picker'), 'app.json needs the expo-image-picker plugin for gallery access');
const cameraPlugin = pluginEntries.find((entry) => Array.isArray(entry) && entry[0] === 'expo-camera');
assert.ok(cameraPlugin && cameraPlugin[1].cameraPermission && cameraPlugin[1].microphonePermission, 'the camera plugin needs clear permission texts');
const pickerPlugin = pluginEntries.find((entry) => Array.isArray(entry) && entry[0] === 'expo-image-picker');
assert.ok(pickerPlugin && pickerPlugin[1].photosPermission, 'the image picker plugin needs a clear permission text');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
for (const dep of ['expo-camera', 'expo-image-picker', 'expo-video', 'expo-file-system']) assert.ok(pkg.dependencies[dep], `package.json is missing ${dep}`);
assert.equal(pkg.scripts.test, 'node scripts/test.mjs');
assert.ok(pkg.scripts.check.includes('npm test'), 'npm run check must run the film unit tests');
const filmScreenSource = fs.readFileSync(path.join(root, 'src/screens/FilmScreen.tsx'), 'utf8');
assert.ok(filmScreenSource.includes("from './FilmCamera'") && filmScreenSource.includes("from './FilmPlayer'"), 'film screen must host camera and player');
assert.ok(filmScreenSource.includes('{t.film.entryNote}'), 'film screen must show the pricing sentence before the first clip');
assert.ok(filmScreenSource.includes('t.film.progress(progress.recorded, progress.total)'), 'film screen must show days filmed of quest days');
assert.ok(filmScreenSource.includes('filmStats(') && filmScreenSource.includes('t.film.outsideTitle'), 'film screen must count in-range clips and show out-of-range clips for removal');
assert.ok(filmScreenSource.includes('t.film.moreDays(hiddenMissing)') && filmScreenSource.includes('t.film.moreDays(hiddenBackfill)'), 'long quests must cap the catch-up lists');
assert.ok(!filmScreenSource.includes('saveCustom(') && !filmScreenSource.includes('savePrep('), 'the film screen must not change the quest or the preparation');
assert.ok(appSource.includes('<FilmScreen key={detailQuest.id} quest={detailQuest} />'), 'app must render the film screen above the detail page');
assert.ok(appSource.includes('onFilm={openFilm}'), 'app must pass the film entry to the detail page');
assert.ok(detailSource.includes('onPress={onFilm}') && detailSource.includes('label={t.film.title}'), 'detail page needs the Quest filmen entry');
assert.ok(detailSource.includes('{t.film.entryNote}'), 'detail entry card must show the pricing sentence in body size');
const cameraNativeSource = fs.readFileSync(path.join(root, 'src/screens/FilmCamera.tsx'), 'utf8');
assert.ok(cameraNativeSource.includes("from 'expo-camera'") && cameraNativeSource.includes('recordAsync'), 'native camera must record with expo-camera');
assert.ok(cameraNativeSource.includes('maxDuration: 10'), 'native camera must cap clips at ten seconds');
const cameraWebSource = fs.readFileSync(path.join(root, 'src/screens/FilmCamera.web.tsx'), 'utf8');
assert.ok(cameraWebSource.includes('getUserMedia') && cameraWebSource.includes('MediaRecorder'), 'web camera must record with the browser');
assert.ok(cameraWebSource.includes('onPickGallery'), 'a missing camera must offer the gallery way out');
const exportWebSource = fs.readFileSync(path.join(root, 'src/filmExport.web.ts'), 'utf8');
assert.ok(exportWebSource.includes('captureStream') && exportWebSource.includes('MediaRecorder'), 'web export must record the canvas film');
assert.ok(exportWebSource.includes('video/mp4;codecs=avc1.42E01E'), 'web export must prefer MP4 with H.264');
assert.ok(exportWebSource.includes('createConstantSource'), 'web export must keep the audio track fed so silent parts stay in the film');
assert.ok(exportWebSource.includes('navigator.share'), 'web export must try the system share sheet');
const exportNativeSource = fs.readFileSync(path.join(root, 'src/filmExport.ts'), 'utf8');
assert.ok(exportNativeSource.includes('FILM_EXPORT_SUPPORTED = false'), 'native film export must be marked unsupported');
const filmQualitySource = fs.readFileSync(path.join(root, 'src/screens/FilmQuality.tsx'), 'utf8');
assert.ok(filmQualitySource.includes('tierState(purchased, item.key)') && filmQualitySource.includes('upscaleInfo(item.key, sourceClips)'), 'quality picker must derive tier state and upscale info from the shared film logic');
assert.ok(filmQualitySource.includes('setFilmBuysForTest'), 'quality picker needs the test mode switch');
assert.ok(stateSource.includes('buyFilmTier') && stateSource.includes('setFilmBuysForTest'), 'state must store purchases and offer the test switch');
assert.ok(stateSource.includes('hydrateFilms'), 'state must rehydrate film media on load');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
assert.ok(readme.includes('one-time upgrade per film'), 'README must name the one-time film upgrade');
assert.ok(!/no paywall/i.test(readme), 'README must not claim there is no paywall');

// --- Round 8 wiring: mixed proposals, dismiss, restore ---------------------
assert.ok(resultsSource.includes('t.mixIdeas') && resultsSource.includes('testID="mix-button"'), 'results need the other ideas button');
assert.ok(resultsSource.includes('onPress={onMix}'), 'the other ideas button must call onMix');
assert.ok(resultsSource.includes('proposeQuests(available, prefs, seed)'), 'fit sort must use the mixed proposal');
assert.ok(resultsSource.includes('dismissQuest(entry.quest.id)'), 'result cards must dismiss quests');
assert.ok(resultsSource.includes('t.savedInList') && resultsSource.includes('t.dismissedCount'), 'results must explain hidden saved and dismissed quests');
assert.ok(resultsSource.includes('t.restoreDismissed') && resultsSource.includes('t.emptyHiddenTitle'), 'hidden quests need a way back');
assert.ok(resultsSource.includes('t.mapHidden(unmapped)'), 'map must name quests that do not fit');
const cardSource = fs.readFileSync(path.join(root, 'src/QuestCard.tsx'), 'utf8');
assert.ok(cardSource.includes('t.dismissA11y(title)'), 'dismiss button needs an accessible label');
assert.ok(appSource.includes('nextProposalSeed') && appSource.includes('onMix={mixIdeas}'), 'app owns the seed and passes the mix action');
assert.ok(appSource.includes('setSeed(newSeed())'), 'finding quests again must draw a new seed');
assert.ok(stateSource.includes('sidequest.dismissed.v1') && stateSource.includes('restoreDismissed'), 'state must persist dismissed quests and restore them');
assert.ok(stateSource.includes('dismissQuest') && stateSource.includes('KEYS.dismissed'), 'state must expose dismiss');

console.log(
  `OK: ${quests.length} quests, sixteen kinds, library breadth, matching, proposals and mixing, filters, sorting, quest of the week, own quests, share texts, share card, reminders, challenge templates, Challenge App links, base64, packing categories and templates, timeline, costs, map, icon safe zones, quest film tiers and purchases, film day logic, and web export verified.`,
);
