import { costRange } from './format';
import { pick, type Strings } from './i18n';
import type {
  AreaKey,
  BudgetKey,
  DurationKey,
  FitnessKey,
  Kind,
  Lang,
  Prefs,
  Quest,
  ReachKey,
} from './types';

export const DEFAULT_PREFS: Prefs = {
  who: 'friends',
  duration: 'week',
  budget: 'mid',
  reach: 'europe',
  kind: 'thruhike',
  fitness: 'mid',
};

const REACH_RANK: Record<ReachKey, number> = { near: 1, europe: 2, world: 3 };
const FITNESS_RANK: Record<FitnessKey, number> = { low: 1, mid: 2, high: 3 };
const BUDGET_RANK: Record<BudgetKey, number> = { low: 1, mid: 2, high: 3 };

export type FitKey =
  | 'who'
  | 'duration'
  | 'budget'
  | 'reach'
  | 'reachCloser'
  | 'kind'
  | 'fitness'
  | 'fitnessEasy'
  | 'whoMiss'
  | 'durationMiss'
  | 'budgetMiss'
  | 'reachMiss'
  | 'kindMiss'
  | 'fitnessMiss';

export type Fit = { score: number; plus: FitKey[]; minus: FitKey[] };

export function fitQuest(quest: Quest, prefs: Prefs): Fit {
  const plus: FitKey[] = [];
  const minus: FitKey[] = [];
  let score = 0;

  if (quest.who.includes(prefs.who)) {
    score += 2;
    plus.push('who');
  } else {
    minus.push('whoMiss');
  }

  if (quest.duration === prefs.duration) {
    score += 2;
    plus.push('duration');
  } else {
    minus.push('durationMiss');
  }

  if (BUDGET_RANK[quest.cost.level] <= BUDGET_RANK[prefs.budget]) {
    score += 2;
    plus.push('budget');
  } else {
    minus.push('budgetMiss');
  }

  const questReach = REACH_RANK[quest.reach];
  const prefReach = REACH_RANK[prefs.reach];
  if (questReach === prefReach) {
    score += 2;
    plus.push('reach');
  } else if (questReach < prefReach) {
    score += 1;
    plus.push('reachCloser');
  } else {
    minus.push('reachMiss');
  }

  if (quest.kind === prefs.kind) {
    score += 2;
    plus.push('kind');
  } else {
    minus.push('kindMiss');
  }

  const prefFitness = FITNESS_RANK[prefs.fitness];
  if (quest.fitness === prefFitness) {
    score += 2;
    plus.push('fitness');
  } else if (quest.fitness < prefFitness) {
    score += 1;
    plus.push('fitnessEasy');
  } else {
    minus.push('fitnessMiss');
  }

  return { score, plus, minus };
}

function phrase(key: FitKey, prefs: Prefs, t: Strings): string {
  switch (key) {
    case 'who':
      return t.options.who[prefs.who];
    case 'duration':
      return t.options.duration[prefs.duration];
    case 'kind':
      return t.options.kind[prefs.kind];
    default:
      return t.fit[key];
  }
}

export function fitLine(fit: Fit, prefs: Prefs, t: Strings): string {
  return [...fit.plus, ...fit.minus].map((key) => phrase(key, prefs, t)).join(' · ');
}

export function fitLabel(score: number, t: Strings): string {
  if (score >= 10) return t.matchStrong;
  if (score >= 7) return t.matchGood;
  return t.matchSome;
}

export type SortKey = 'fit' | 'short' | 'cheap';

export function rankQuests(quests: Quest[], prefs: Prefs, sort: SortKey = 'fit'): { quest: Quest; fit: Fit }[] {
  const ranked = quests
    .map((quest) => ({ quest, fit: fitQuest(quest, prefs) }))
    .sort(
      (a, b) =>
        b.fit.score - a.fit.score ||
        a.quest.difficulty - b.quest.difficulty ||
        a.quest.name.localeCompare(b.quest.name, 'de'),
    );
  if (sort === 'fit') return ranked;
  if (sort === 'short') {
    return [...ranked].sort(
      (a, b) =>
        a.quest.days - b.quest.days ||
        b.fit.score - a.fit.score ||
        a.quest.name.localeCompare(b.quest.name, 'de'),
    );
  }
  return [...ranked].sort(
    (a, b) =>
      a.quest.cost.min - b.quest.cost.min ||
      a.quest.cost.max - b.quest.cost.max ||
      b.fit.score - a.fit.score ||
      a.quest.name.localeCompare(b.quest.name, 'de'),
  );
}

// --- Proposals: weighted random over the fit, mixed across kinds -----------

const KIND_SWITCH_GAP = 2;
const PROPOSAL_SEED_TRIES = 24;

export type Proposal = { quest: Quest; fit: Fit };

// One random value per quest, hashed from the seed and the quest id: one seed gives one order,
// and excluding a quest never moves the others.
function randomFor(seed: number, id: string): number {
  let hash = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193) >>> 0;
  let t = (hash + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Weighted random without replacement: a better fit usually comes first, and every seed gives a new order.
// After that the order switches to another kind whenever a fitting quest of that kind is at most KIND_SWITCH_GAP points weaker.
export function proposeQuests(quests: Quest[], prefs: Prefs, seed: number, exclude: readonly string[] = []): Proposal[] {
  const pool = quests
    .filter((quest) => !exclude.includes(quest.id))
    .map((quest) => {
      const fit = fitQuest(quest, prefs);
      // Efraimidis-Spirakis key: u^(1/w) draws a weighted random order without replacement.
      const weight = Math.exp(fit.score);
      return { quest, fit, key: Math.pow(randomFor(seed, quest.id), 1 / weight) };
    })
    .sort((a, b) => b.key - a.key || a.quest.id.localeCompare(b.quest.id));
  const out: Proposal[] = [];
  while (pool.length > 0) {
    const lastKind = out.length > 0 ? out[out.length - 1].quest.kind : null;
    let index = pool.findIndex((entry) => entry.quest.kind !== lastKind);
    // A much weaker quest of another kind stays behind the best remaining one.
    if (index > 0 && pool[index].fit.score < pool[0].fit.score - KIND_SWITCH_GAP) index = 0;
    if (index < 0) index = 0;
    out.push(pool.splice(index, 1)[0]);
  }
  return out;
}

// Seed for the next round: the first seed whose order differs from the one on screen.
export function nextProposalSeed(
  quests: Quest[],
  prefs: Prefs,
  exclude: readonly string[],
  previousIds: readonly string[],
  startSeed: number,
): number {
  const previous = previousIds.join('|');
  let seed = startSeed >>> 0;
  for (let attempt = 0; attempt < PROPOSAL_SEED_TRIES; attempt += 1) {
    seed = (seed + 1) >>> 0;
    const ids = proposeQuests(quests, prefs, seed, exclude)
      .map((entry) => entry.quest.id)
      .join('|');
    if (ids !== previous) return seed;
  }
  return seed;
}

// --- List filters ---------------------------------------------------------

export type Filters = {
  kind: Kind | 'all';
  duration: DurationKey | 'all';
  budget: BudgetKey | 'all';
  reach: ReachKey | 'all';
  area: AreaKey | 'all';
};

export const EMPTY_FILTERS: Filters = { kind: 'all', duration: 'all', budget: 'all', reach: 'all', area: 'all' };

export function activeFilterCount(filters: Filters): number {
  return (Object.keys(EMPTY_FILTERS) as (keyof Filters)[]).filter((key) => filters[key] !== 'all').length;
}

// Budget and reach work as "up to" limits, the same way the preferences do.
export function filterQuests(quests: Quest[], filters: Filters): Quest[] {
  return quests.filter(
    (quest) =>
      (filters.kind === 'all' || quest.kind === filters.kind) &&
      (filters.duration === 'all' || quest.duration === filters.duration) &&
      (filters.budget === 'all' || BUDGET_RANK[quest.cost.level] <= BUDGET_RANK[filters.budget]) &&
      (filters.reach === 'all' || REACH_RANK[quest.reach] <= REACH_RANK[filters.reach]) &&
      (filters.area === 'all' || quest.area === filters.area),
  );
}

// --- Quest of the week ----------------------------------------------------

export function isoWeek(date: Date): { year: number; week: number } {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return { year: d.getUTCFullYear(), week };
}

// One quest per calendar week, computed on the device. Sorted ids keep it stable across builds.
export function questOfWeek(quests: Quest[], date: Date = new Date()): Quest {
  const sorted = [...quests].sort((a, b) => a.id.localeCompare(b.id));
  const { year, week } = isoWeek(date);
  const index = (((year * 53 + week) % sorted.length) + sorted.length) % sorted.length;
  return sorted[index];
}

// --- Quest names and durations --------------------------------------------

export function questName(quest: Quest, lang: Lang): string {
  return lang === 'en' && quest.nameEn ? quest.nameEn : quest.name;
}

// Labels such as "6 bis 7 Tage" already carry the day count; only add it when they do not.
export function durationLabel(label: string, days: number, t: Strings): string {
  return /tag|day/i.test(label) ? label : `${label}, ${t.days(days)}`;
}

// --- Share texts ----------------------------------------------------------

export function questToText(quest: Quest, lang: Lang, t: Strings): string {
  const name = questName(quest, lang);
  const lines = [
    `${t.appName}: ${name}`,
    `${pick(quest.region, lang)} · ${quest.custom ? t.ownQuest : t.options.kind[quest.kind]}`,
    '',
    `${t.metaDuration}: ${durationLabel(pick(quest.durationLabel, lang), quest.days, t)}`,
    `${t.metaCost}: ${costRange(quest, lang)}`,
    `${t.metaSeason}: ${pick(quest.season, lang)}`,
    '',
    pick(quest.teaser, lang),
    '',
    `${t.firstSteps}:`,
    ...quest.firstSteps.map((step, index) => `${index + 1}. ${pick(step, lang)}`),
  ];
  return lines.join('\n');
}

export function savedToText(list: Quest[], lang: Lang, t: Strings): string {
  const lines = [`${t.appName}: ${t.savedTitle} (${list.length})`, ''];
  list.forEach((quest, index) => {
    lines.push(
      `${index + 1}. ${questName(quest, lang)}: ${pick(quest.region, lang)}, ${pick(quest.durationLabel, lang)}, ${costRange(quest, lang)}`,
    );
  });
  return lines.join('\n');
}
