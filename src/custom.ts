import { L, type BudgetKey, type DurationKey, type Quest } from './types';

export type CustomInput = {
  name: string;
  region: string;
  days: number;
  costMin: number;
  costMax: number;
  description: string;
  steps: string[];
};

export type CustomErrorKey = 'name' | 'region' | 'days' | 'cost' | 'description' | 'steps';

export const MAX_STEPS = 5;

// One step per line, blank lines dropped, at most five steps.
export function parseSteps(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, MAX_STEPS);
}

export function parseNumber(text: string): number {
  const trimmed = text.trim();
  if (trimmed.length === 0) return NaN;
  return Number(trimmed.replace(',', '.'));
}

export function validateCustom(input: CustomInput): CustomErrorKey[] {
  const errors: CustomErrorKey[] = [];
  if (!input.name.trim()) errors.push('name');
  if (!input.region.trim()) errors.push('region');
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > 365) errors.push('days');
  const costOk =
    Number.isFinite(input.costMin) &&
    Number.isFinite(input.costMax) &&
    input.costMin >= 0 &&
    input.costMax > input.costMin &&
    input.costMax <= 100000;
  if (!costOk) errors.push('cost');
  if (!input.description.trim()) errors.push('description');
  if (input.steps.length < 1 || input.steps.length > MAX_STEPS || input.steps.some((step) => !step.trim())) {
    errors.push('steps');
  }
  return errors;
}

export function durationForDays(days: number): DurationKey {
  if (days <= 4) return 'weekend';
  if (days <= 10) return 'week';
  if (days <= 35) return 'weeks';
  return 'months';
}

export function budgetForCost(max: number): BudgetKey {
  if (max <= 500) return 'low';
  if (max <= 1500) return 'mid';
  return 'high';
}

// Turns the form input into a full quest that ranking, detail page, shortlist and challenge export can use.
export function makeCustomQuest(input: CustomInput, id: string): Quest {
  const name = input.name.trim();
  const region = input.region.trim();
  const description = input.description.trim();
  const steps = input.steps.map((step) => step.trim()).filter((step) => step.length > 0).slice(0, MAX_STEPS);
  const days = Math.round(input.days);
  return {
    id,
    name,
    region: L(region, region),
    kind: 'adventure',
    who: ['solo', 'friends', 'bro'],
    duration: durationForDays(days),
    days,
    durationLabel: L(days === 1 ? '1 Tag' : `${days} Tage`, days === 1 ? '1 day' : `${days} days`),
    distance: L('Eigene Route', 'Your own route'),
    distanceKm: 1,
    reach: 'near',
    difficulty: 2,
    fitness: 2,
    season: L('Ganzjährig planbar', 'Plan it any time of year'),
    cost: { level: budgetForCost(input.costMax), min: Math.round(input.costMin), max: Math.round(input.costMax) },
    teaser: L(description, description),
    firstSteps: steps.map((step) => L(step, step)),
    packing: L(
      'Eigene Packliste ergänzen. Nimm mit, was Route und Wetter brauchen.',
      'Add your own packing list. Bring what the route and weather need.',
    ),
    logistics: L(
      'Ablauf selbst festlegen und die Etappen vorher notieren.',
      'Set the plan yourself and write down the stages in advance.',
    ),
    goodToKnow: L(
      'Kosten und Dauer sind deine eigenen Schätzungen.',
      'Cost and duration are your own estimates.',
    ),
    challenge: { tracking: 'days', goal: L(name, name), proof: 'photo' },
    custom: true,
  };
}
