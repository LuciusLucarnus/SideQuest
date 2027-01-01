// Pure data for the share image: one quest with its key facts and the state of the preparation.
import { money } from './format';
import { pick, type Strings } from './i18n';
import { durationLabel, questName } from './match';
import {
  budgetVerdict,
  countdownText,
  daysUntil,
  ensurePrep,
  formatDate,
  prepProgress,
  totalCost,
  type QuestPrep,
} from './prep';
import type { Lang, Prefs, Quest } from './types';

export type ShareCardData = {
  brand: string;
  title: string;
  region: string;
  kind: string;
  period: string;
  periodLabel: string;
  startLabel: string;
  startDate: string | null;
  countdownLabel: string;
  countdown: string;
  costLabel: string;
  cost: string;
  costEmpty: boolean;
  costNote: string | null;
  costOver: boolean;
  packingLabel: string;
  packingLine: string;
  packingRatio: number;
  footer: string;
};

export function shareCardData(
  quest: Quest,
  storedPrep: QuestPrep | undefined,
  prefs: Prefs,
  lang: Lang,
  t: Strings,
  today: Date = new Date(),
): ShareCardData {
  const mine = ensurePrep(storedPrep, quest);
  const progress = prepProgress(mine);
  const days = mine.startDate ? daysUntil(mine.startDate, today) : null;
  const total = totalCost(mine.costs, quest.days);
  const verdict = budgetVerdict(total, prefs.budget);
  const costNote =
    total === 0 || verdict.state === 'none'
      ? null
      : verdict.state === 'within'
        ? `${t.budgetWithin} · ${t.budgetFromPrefs}`
        : `${t.budgetOver(money(verdict.diff, lang))} · ${t.budgetFromPrefs}`;
  const startDate = mine.startDate ? formatDate(mine.startDate, lang) : null;
  return {
    brand: t.appName,
    title: questName(quest, lang),
    region: pick(quest.region, lang),
    kind: quest.custom ? t.ownQuest : t.options.kind[quest.kind],
    period: durationLabel(pick(quest.durationLabel, lang), quest.days, t),
    periodLabel: t.sharePeriod,
    startLabel: t.shareStart,
    startDate,
    countdownLabel: t.shareCountdown,
    countdown: days !== null ? countdownText(days, t) : t.shareNoStart,
    costLabel: t.costsTitle,
    cost: total > 0 ? money(total, lang) : t.shareNoCost,
    costEmpty: total === 0,
    costNote,
    costOver: verdict.state === 'over',
    packingLabel: t.sharePacking,
    packingLine: t.prepProgress(progress.packingDone, progress.packingTotal),
    packingRatio: progress.packingTotal > 0 ? progress.packingDone / progress.packingTotal : 0,
    footer: t.tagline,
  };
}

// File name for the downloaded image. ASCII only, so every browser and file system accepts it.
export function shareFileName(quest: Quest): string {
  const base = quest.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `sidequest-${base || 'quest'}.png`;
}
