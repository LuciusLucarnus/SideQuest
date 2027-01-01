export type Lang = 'de' | 'en';
export type Localized = { de: string; en: string };

export const L = (de: string, en: string): Localized => ({ de, en });

export type Who = 'solo' | 'friends' | 'bro';
export type DurationKey = 'weekend' | 'week' | 'weeks' | 'months';
export type BudgetKey = 'low' | 'mid' | 'high';
export type ReachKey = 'near' | 'europe' | 'world';
export type Kind =
  | 'thruhike'
  | 'bike'
  | 'roadtrip'
  | 'water'
  | 'mountains'
  | 'cities'
  | 'nature'
  | 'adventure'
  | 'randomtrip'
  | 'geocaching'
  | 'cookbattle'
  | 'sunrise'
  | 'nearby'
  | 'creative'
  | 'social'
  | 'dare';
export type AreaKey = 'dach' | 'north' | 'west' | 'south' | 'east' | 'americas' | 'asia' | 'africa' | 'oceania';
export type FitnessKey = 'low' | 'mid' | 'high';
export type TrackingKey = 'distance' | 'stages' | 'days' | 'places';
export type ProofKey = 'track' | 'photo' | 'checkin';

export type Prefs = {
  who: Who;
  duration: DurationKey;
  budget: BudgetKey;
  reach: ReachKey;
  kind: Kind;
  fitness: FitnessKey;
};

export type Quest = {
  id: string;
  name: string;
  nameEn?: string;
  region: Localized;
  // Rough region group used by the list filter. Own quests have no area.
  area?: AreaKey;
  kind: Kind;
  who: Who[];
  duration: DurationKey;
  days: number;
  durationLabel: Localized;
  distance: Localized;
  distanceKm: number;
  reach: ReachKey;
  difficulty: 1 | 2 | 3;
  fitness: 1 | 2 | 3;
  season: Localized;
  cost: { level: BudgetKey; min: number; max: number };
  teaser: Localized;
  firstSteps: Localized[];
  packing: Localized;
  logistics: Localized;
  goodToKnow: Localized;
  challenge: { tracking: TrackingKey; goal: Localized; proof: ProofKey };
  custom?: boolean;
};
