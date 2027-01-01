// Preparation per quest: packing list, timeline, start date and a rough cost estimate.
// Everything here is pure so the verify script can test it without React.
import type { BudgetKey, Kind, Lang, Localized, Prefs, Quest } from './types';

export type PackingCategory = 'clothing' | 'tech' | 'docs' | 'toiletries' | 'other';
export type PackingSeed = Localized & { cat: PackingCategory };
export type PackingItem = { id: string; de: string; en: string; done: boolean; cat: PackingCategory; custom?: boolean };
export type TimelineStep = { id: string; weeksBefore: number; de: string; en: string; done: boolean };

export const PACKING_CATEGORIES: PackingCategory[] = ['clothing', 'tech', 'docs', 'toiletries', 'other'];
export type PackingTemplateKey = 'city' | 'beach' | 'hike' | 'camp';
export const PACKING_TEMPLATE_KEYS: PackingTemplateKey[] = ['city', 'beach', 'hike', 'camp'];

export type CostPlan = {
  travel: number;
  lodgingPerNight: number;
  foodPerDay: number;
  gear: number;
  buffer: number;
};

export type CostKey = keyof CostPlan;

export type QuestPrep = {
  packing: PackingItem[];
  steps: TimelineStep[];
  startDate: string | null;
  costs: CostPlan;
};

export const EMPTY_COSTS: CostPlan = { travel: 0, lodgingPerNight: 0, foodPerDay: 0, gear: 0, buffer: 0 };

// Default packing proposal per kind. The user can tick items, add own items and remove any item.
// Every item carries a category, so the list can be grouped.
export const PACKING_BY_KIND: Record<Kind, PackingSeed[]> = {
  thruhike: [
    { de: 'Wanderrucksack, 45 bis 65 Liter', en: 'Hiking backpack, 45 to 65 litres', cat: 'other' },
    { de: 'Wanderschuhe', en: 'Hiking boots', cat: 'clothing' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Wandersocken', en: 'Hiking socks', cat: 'clothing' },
    { de: 'Erste-Hilfe-Set', en: 'First aid kit', cat: 'other' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Stirnlampe', en: 'Headlamp', cat: 'tech' },
    { de: 'Sonnenschutz', en: 'Sun protection', cat: 'toiletries' },
  ],
  bike: [
    { de: 'Fahrrad mit Gepäckträger', en: 'Bike with a rack', cat: 'other' },
    { de: 'Radtaschen', en: 'Panniers', cat: 'other' },
    { de: 'Helm', en: 'Helmet', cat: 'clothing' },
    { de: 'Flickzeug und Pumpe', en: 'Patch kit and pump', cat: 'other' },
    { de: 'Radbekleidung', en: 'Cycling clothes', cat: 'clothing' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Schloss', en: 'Lock', cat: 'other' },
    { de: 'Sonnenbrille', en: 'Sunglasses', cat: 'clothing' },
  ],
  roadtrip: [
    { de: 'Führerschein und Papiere', en: 'Driving licence and papers', cat: 'docs' },
    { de: 'Offline-Karte', en: 'Offline map', cat: 'tech' },
    { de: 'Snacks und Wasser', en: 'Snacks and water', cat: 'other' },
    { de: 'Ladekabel', en: 'Charging cable', cat: 'tech' },
    { de: 'Zelt oder Schlafplatz', en: 'Tent or place to sleep', cat: 'other' },
    { de: 'Reiseapotheke', en: 'Travel first aid kit', cat: 'toiletries' },
    { de: 'Musik oder Hörbuch', en: 'Music or audiobook', cat: 'other' },
    { de: 'Bargeld', en: 'Cash', cat: 'docs' },
  ],
  water: [
    { de: 'Schwimmweste', en: 'Life vest', cat: 'other' },
    { de: 'Trockenbeutel', en: 'Dry bag', cat: 'other' },
    { de: 'Sonnenschutz', en: 'Sun protection', cat: 'toiletries' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Badesachen', en: 'Swimwear', cat: 'clothing' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Erste-Hilfe-Set', en: 'First aid kit', cat: 'other' },
    { de: 'Paddelhandschuhe', en: 'Paddling gloves', cat: 'clothing' },
  ],
  mountains: [
    { de: 'Feste Bergschuhe', en: 'Sturdy mountain boots', cat: 'clothing' },
    { de: 'Wetterschutzjacke', en: 'Weatherproof jacket', cat: 'clothing' },
    { de: 'Stirnlampe', en: 'Headlamp', cat: 'tech' },
    { de: 'Erste-Hilfe-Set', en: 'First aid kit', cat: 'other' },
    { de: 'Wasser und Snacks', en: 'Water and snacks', cat: 'other' },
    { de: 'Offline-Karte', en: 'Offline map', cat: 'tech' },
    { de: 'Handschuhe und Mütze', en: 'Gloves and hat', cat: 'clothing' },
    { de: 'Rettungsdecke', en: 'Emergency blanket', cat: 'other' },
  ],
  cities: [
    { de: 'Bequeme Schuhe', en: 'Comfortable shoes', cat: 'clothing' },
    { de: 'Tagesrucksack', en: 'Daypack', cat: 'other' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Offline-Karte', en: 'Offline map', cat: 'tech' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Bargeld und Karte', en: 'Cash and card', cat: 'docs' },
    { de: 'Ladekabel', en: 'Charging cable', cat: 'tech' },
    { de: 'Reiseführer oder Notizen', en: 'Guide or notes', cat: 'docs' },
  ],
  nature: [
    { de: 'Fernglas', en: 'Binoculars', cat: 'other' },
    { de: 'Wanderschuhe', en: 'Hiking boots', cat: 'clothing' },
    { de: 'Insektenschutz', en: 'Insect repellent', cat: 'toiletries' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Proviant', en: 'Snacks', cat: 'other' },
    { de: 'Stirnlampe', en: 'Headlamp', cat: 'tech' },
    { de: 'Kamera oder Handy', en: 'Camera or phone', cat: 'tech' },
  ],
  adventure: [
    { de: 'Tagesrucksack', en: 'Daypack', cat: 'other' },
    { de: 'Feste Schuhe', en: 'Sturdy shoes', cat: 'clothing' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Erste-Hilfe-Set', en: 'First aid kit', cat: 'other' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Proviant', en: 'Snacks', cat: 'other' },
    { de: 'Stirnlampe', en: 'Headlamp', cat: 'tech' },
    { de: 'Ladekabel', en: 'Charging cable', cat: 'tech' },
  ],
  randomtrip: [
    { de: 'Handy mit vollem Akku', en: 'Phone with a full battery', cat: 'tech' },
    { de: 'Bargeld und Karte', en: 'Cash and card', cat: 'docs' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Bequeme Schuhe', en: 'Comfortable shoes', cat: 'clothing' },
    { de: 'Powerbank', en: 'Power bank', cat: 'tech' },
    { de: 'Kleiner Snack für den Zug', en: 'Small snack for the train', cat: 'other' },
    { de: 'Schirm', en: 'Umbrella', cat: 'clothing' },
  ],
  geocaching: [
    { de: 'Handy mit Geocaching-App', en: 'Phone with a geocaching app', cat: 'tech' },
    { de: 'Stift zum Loggen', en: 'Pen for the logbook', cat: 'other' },
    { de: 'Kleine Tauschgegenstände', en: 'Small trade items', cat: 'other' },
    { de: 'Feste Schuhe', en: 'Sturdy shoes', cat: 'clothing' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Powerbank', en: 'Power bank', cat: 'tech' },
    { de: 'Insektenschutz', en: 'Insect repellent', cat: 'toiletries' },
  ],
  cookbattle: [
    { de: 'Einkaufstüte', en: 'Shopping bag', cat: 'other' },
    { de: 'Schürze', en: 'Apron', cat: 'clothing' },
    { de: 'Gewürze, die niemand kennt', en: 'Spices nobody knows', cat: 'other' },
    { de: 'Schneidebrett und Kochlöffel', en: 'Cutting board and wooden spoon', cat: 'other' },
    { de: 'Zettel und Stift für die Punkte', en: 'Paper and pen for the scores', cat: 'other' },
    { de: 'Timer oder Handy-Wecker', en: 'Timer or phone alarm', cat: 'tech' },
    { de: 'Schwamm und Spülmittel', en: 'Sponge and dish soap', cat: 'other' },
    { de: 'Dosen für Reste', en: 'Containers for leftovers', cat: 'other' },
  ],
  sunrise: [
    { de: 'Stirnlampe mit frischen Batterien', en: 'Headlamp with fresh batteries', cat: 'tech' },
    { de: 'Warme Jacke, Mütze, Handschuhe', en: 'Warm jacket, hat, gloves', cat: 'clothing' },
    { de: 'Feste Schuhe', en: 'Sturdy shoes', cat: 'clothing' },
    { de: 'Thermoskanne mit Tee', en: 'Thermos with tea', cat: 'other' },
    { de: 'Frühstück für den Gipfel', en: 'Breakfast for the summit', cat: 'other' },
    { de: 'Rettungsdecke', en: 'Emergency blanket', cat: 'other' },
    { de: 'Powerbank', en: 'Power bank', cat: 'tech' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
  ],
  nearby: [
    { de: 'Feste Schuhe', en: 'Sturdy shoes', cat: 'clothing' },
    { de: 'Tagesrucksack', en: 'Daypack', cat: 'other' },
    { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Proviant', en: 'Snacks', cat: 'other' },
    { de: 'Taschenlampe', en: 'Torch', cat: 'tech' },
    { de: 'Beutel für Fundstücke', en: 'Bag for finds', cat: 'other' },
    { de: 'Erste-Hilfe-Set', en: 'First aid kit', cat: 'other' },
  ],
  creative: [
    { de: 'Notizbuch oder leeres Blatt', en: 'Notebook or blank sheets', cat: 'other' },
    { de: 'Stift, der gut in der Hand liegt', en: 'Pen that feels good in your hand', cat: 'other' },
    { de: 'Handy für Fotos und Aufnahmen', en: 'Phone for photos and recordings', cat: 'tech' },
    { de: 'Lieblingssong als Inspiration', en: 'Favourite song for inspiration', cat: 'other' },
    { de: 'Timer für 20-Minuten-Einheiten', en: 'Timer for 20-minute blocks', cat: 'tech' },
    { de: 'Kopfhörer', en: 'Headphones', cat: 'tech' },
    { de: 'Getränk und Snack', en: 'Drink and snack', cat: 'other' },
    { de: 'Ruhiger Platz ohne Ablenkung', en: 'Quiet place without distractions', cat: 'other' },
  ],
  social: [
    { de: 'Handy mit geladenem Akku', en: 'Phone with a full battery', cat: 'tech' },
    { de: 'Briefpapier und Briefmarken', en: 'Writing paper and stamps', cat: 'other' },
    { de: 'Zettel für Namen und Termine', en: 'Notepad for names and dates', cat: 'other' },
    { de: 'Kuchen oder Kekse zum Teilen', en: 'Cake or cookies to share', cat: 'other' },
    { de: 'Thermoskanne mit Tee', en: 'Thermos with tea', cat: 'other' },
    { de: 'Bequeme Schuhe', en: 'Comfortable shoes', cat: 'clothing' },
    { de: 'Regenschirm', en: 'Umbrella', cat: 'clothing' },
    { de: 'Kleingeld für den Kaffee', en: 'Change for the coffee', cat: 'docs' },
  ],
  dare: [
    { de: 'Handy mit Timer', en: 'Phone with a timer', cat: 'tech' },
    { de: 'Bequeme Kleidung', en: 'Comfortable clothes', cat: 'clothing' },
    { de: 'Sportschuhe', en: 'Trainers', cat: 'clothing' },
    { de: 'Handtuch für danach', en: 'Towel for after', cat: 'other' },
    { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
    { de: 'Zettel für die Liste', en: 'Note for the list', cat: 'other' },
    { de: 'Etwas Bargeld fürs Restaurant', en: 'Some cash for the restaurant', cat: 'docs' },
    { de: 'Ein Freund, der dich erinnert', en: 'A friend who reminds you', cat: 'other' },
  ],
};

// Optional templates per trip type. Adding one appends only items that are not on the list yet.
export const PACKING_TEMPLATES: Record<PackingTemplateKey, { title: Localized; items: PackingSeed[] }> = {
  city: {
    title: { de: 'Städtetrip', en: 'City trip' },
    items: [
      { de: 'Leichte Jacke', en: 'Light jacket', cat: 'clothing' },
      { de: 'Bequeme Schuhe', en: 'Comfortable shoes', cat: 'clothing' },
      { de: 'Tagesrucksack', en: 'Daypack', cat: 'other' },
      { de: 'Regenschirm', en: 'Umbrella', cat: 'other' },
      { de: 'Powerbank', en: 'Power bank', cat: 'tech' },
      { de: 'Ladekabel', en: 'Charging cable', cat: 'tech' },
      { de: 'Kulturbeutel', en: 'Toiletry bag', cat: 'toiletries' },
      { de: 'Bargeld', en: 'Cash', cat: 'docs' },
    ],
  },
  beach: {
    title: { de: 'Strand', en: 'Beach' },
    items: [
      { de: 'Badekleidung', en: 'Swimwear', cat: 'clothing' },
      { de: 'Sandalen', en: 'Sandals', cat: 'clothing' },
      { de: 'Sonnenhut', en: 'Sun hat', cat: 'clothing' },
      { de: 'Sonnenbrille', en: 'Sunglasses', cat: 'clothing' },
      { de: 'Strandtuch', en: 'Beach towel', cat: 'other' },
      { de: 'Strandtasche', en: 'Beach bag', cat: 'other' },
      { de: 'Trockenbeutel', en: 'Dry bag', cat: 'other' },
      { de: 'Sonnenschutz', en: 'Sun protection', cat: 'toiletries' },
      { de: 'After-Sun-Lotion', en: 'After-sun lotion', cat: 'toiletries' },
    ],
  },
  hike: {
    title: { de: 'Wandern', en: 'Hiking' },
    items: [
      { de: 'Wanderschuhe', en: 'Hiking boots', cat: 'clothing' },
      { de: 'Wandersocken', en: 'Hiking socks', cat: 'clothing' },
      { de: 'Regenjacke', en: 'Rain jacket', cat: 'clothing' },
      { de: 'Trinkflasche', en: 'Water bottle', cat: 'other' },
      { de: 'Proviant', en: 'Snacks', cat: 'other' },
      { de: 'Erste-Hilfe-Set', en: 'First aid kit', cat: 'other' },
      { de: 'Wanderstöcke', en: 'Trekking poles', cat: 'other' },
      { de: 'Offline-Karte', en: 'Offline map', cat: 'tech' },
      { de: 'Stirnlampe', en: 'Headlamp', cat: 'tech' },
      { de: 'Blasenpflaster', en: 'Blister plasters', cat: 'toiletries' },
    ],
  },
  camp: {
    title: { de: 'Camping', en: 'Camping' },
    items: [
      { de: 'Zelt', en: 'Tent', cat: 'other' },
      { de: 'Schlafsack', en: 'Sleeping bag', cat: 'other' },
      { de: 'Isomatte', en: 'Sleeping mat', cat: 'other' },
      { de: 'Campingkocher', en: 'Camping stove', cat: 'other' },
      { de: 'Besteck und Geschirr', en: 'Cutlery and dishes', cat: 'other' },
      { de: 'Müllbeutel', en: 'Bin bags', cat: 'other' },
      { de: 'Feuerzeug', en: 'Lighter', cat: 'other' },
      { de: 'Stirnlampe', en: 'Headlamp', cat: 'tech' },
      { de: 'Powerbank', en: 'Power bank', cat: 'tech' },
      { de: 'Insektenschutz', en: 'Insect repellent', cat: 'toiletries' },
    ],
  },
};

const KNOWN_CATEGORY: Record<string, PackingCategory> = {};
for (const list of Object.values(PACKING_BY_KIND)) {
  for (const item of list) {
    KNOWN_CATEGORY[item.de.toLowerCase()] = item.cat;
    KNOWN_CATEGORY[item.en.toLowerCase()] = item.cat;
  }
}

const CATEGORY_KEYWORDS: [PackingCategory, string[]][] = [
  [
    'clothing',
    ['schuh', 'boot', 'sock', 'jacke', 'hose', 'hemd', 'kleid', 'mütze', 'handschuh', 'bade', 'schal', 'brille', 'sandale', 'helm', 'shoe', 'jacket', 'shirt', 'trouser', 'hat', 'glove', 'swim', 'sandal', 'helmet', 'sunglass', 'towel'],
  ],
  [
    'docs',
    ['kreditkarte', 'bankkarte', 'ec-karte', 'credit card', 'bank card', 'pass', 'ausweis', 'führerschein', 'papiere', 'ticket', 'buchung', 'versicherung', 'bargeld', 'geld', 'reiseführer', 'notizen', 'cash', 'passport', 'licence', 'license', 'document', 'insurance', 'guide', 'notes'],
  ],
  [
    'tech',
    ['kabel', 'lade', 'powerbank', 'kamera', 'handy', 'telefon', 'lampe', 'karte', 'gps', 'akku', 'stirnlampe', 'cable', 'charger', 'camera', 'phone', 'lamp', 'map', 'headlamp', 'battery'],
  ],
  [
    'toiletries',
    ['zahn', 'sonnen', 'creme', 'lotion', 'shampoo', 'dusch', 'seife', 'apotheke', 'pflaster', 'insekt', 'mück', 'kosmetik', 'bürste', 'rasier', 'kulturbeutel', 'toiletr', 'razor', 'brush', 'repellent'],
  ],
];

// Category for an item that has none yet (old stored data or an own item).
export function guessCategory(text: string): PackingCategory {
  const lower = text.trim().toLowerCase();
  const known = KNOWN_CATEGORY[lower];
  if (known) return known;
  for (const [cat, words] of CATEGORY_KEYWORDS) {
    if (words.some((word) => lower.includes(word))) return cat;
  }
  return 'other';
}

// Default timeline: counted back from the chosen start date.
export const DEFAULT_TIMELINE: (Localized & { weeksBefore: number })[] = [
  { weeksBefore: 8, de: 'Urlaub und freie Tage klären', en: 'Sort out leave and days off' },
  { weeksBefore: 6, de: 'Unterkunft und Anreise buchen', en: 'Book lodging and travel' },
  { weeksBefore: 4, de: 'Route und Etappen festlegen', en: 'Set the route and stages' },
  { weeksBefore: 2, de: 'Ausrüstung prüfen und ergänzen', en: 'Check and add gear' },
  { weeksBefore: 1, de: 'Packen und Wetter prüfen', en: 'Pack and check the weather' },
];

export function defaultPrep(quest: Quest): QuestPrep {
  return {
    packing: PACKING_BY_KIND[quest.kind].map((item, index) => ({
      id: `p${index + 1}`,
      de: item.de,
      en: item.en,
      done: false,
      cat: item.cat,
    })),
    steps: DEFAULT_TIMELINE.map((step, index) => ({
      id: `s${index + 1}`,
      weeksBefore: step.weeksBefore,
      de: step.de,
      en: step.en,
      done: false,
    })),
    startDate: null,
    costs: { ...EMPTY_COSTS },
  };
}

// Returns the stored prep, or the default proposal for this quest kind.
export function ensurePrep(stored: QuestPrep | undefined, quest: Quest): QuestPrep {
  return stored ?? defaultPrep(quest);
}

export function itemText(item: { de: string; en: string }, lang: Lang): string {
  return lang === 'en' ? item.en : item.de;
}

export function togglePacking(prep: QuestPrep, id: string): QuestPrep {
  return { ...prep, packing: prep.packing.map((item) => (item.id === id ? { ...item, done: !item.done } : item)) };
}

export function toggleStep(prep: QuestPrep, id: string): QuestPrep {
  return { ...prep, steps: prep.steps.map((step) => (step.id === id ? { ...step, done: !step.done } : step)) };
}

export const MAX_PACKING_TEXT = 80;

// Adds one own item. Blank text and duplicates (ignoring case) do nothing.
export function addPacking(prep: QuestPrep, text: string, id: string): QuestPrep {
  const clean = text.trim().replace(/\s+/g, ' ').slice(0, MAX_PACKING_TEXT);
  if (!clean) return prep;
  const lower = clean.toLowerCase();
  if (prep.packing.some((item) => (item.de.toLowerCase() === lower) || (item.en.toLowerCase() === lower))) return prep;
  return { ...prep, packing: [...prep.packing, { id, de: clean, en: clean, done: false, cat: guessCategory(clean), custom: true }] };
}

// Ticks every open item (done = true) or clears every tick (done = false).
export function setAllPacking(prep: QuestPrep, done: boolean): QuestPrep {
  return { ...prep, packing: prep.packing.map((item) => (item.done === done ? item : { ...item, done })) };
}

export function allPackingDone(prep: QuestPrep): boolean {
  return prep.packing.length > 0 && prep.packing.every((item) => item.done);
}

// Groups the packing list by category in a fixed order. With onlyOpen, ticked items drop out.
// done and total always count the whole category, so the counter does not change while filtering.
export type PackingGroup = { cat: PackingCategory; items: PackingItem[]; done: number; total: number };

export function groupPacking(packing: PackingItem[], onlyOpen = false): PackingGroup[] {
  const groups: PackingGroup[] = [];
  for (const cat of PACKING_CATEGORIES) {
    const all = packing.filter((item) => item.cat === cat);
    if (all.length === 0) continue;
    const items = onlyOpen ? all.filter((item) => !item.done) : all;
    if (items.length === 0) continue;
    groups.push({ cat, items, done: all.filter((item) => item.done).length, total: all.length });
  }
  return groups;
}

// Adds the items of a trip template. Items already on the list (either language, case ignored) are skipped.
export function addPackingTemplate(prep: QuestPrep, key: PackingTemplateKey, makeId: () => string): { prep: QuestPrep; added: number } {
  const packing = [...prep.packing];
  let added = 0;
  for (const seed of PACKING_TEMPLATES[key].items) {
    const de = seed.de.toLowerCase();
    const en = seed.en.toLowerCase();
    if (packing.some((item) => item.de.toLowerCase() === de || item.en.toLowerCase() === de || item.de.toLowerCase() === en || item.en.toLowerCase() === en)) continue;
    packing.push({ id: makeId(), de: seed.de, en: seed.en, done: false, cat: seed.cat });
    added += 1;
  }
  return { prep: added === 0 ? prep : { ...prep, packing }, added };
}

export function removePacking(prep: QuestPrep, id: string): QuestPrep {
  return { ...prep, packing: prep.packing.filter((item) => item.id !== id) };
}

export function prepProgress(prep: QuestPrep): {
  packingDone: number;
  packingTotal: number;
  stepsDone: number;
  stepsTotal: number;
} {
  return {
    packingDone: prep.packing.filter((item) => item.done).length,
    packingTotal: prep.packing.length,
    stepsDone: prep.steps.filter((step) => step.done).length,
    stepsTotal: prep.steps.length,
  };
}

// The open timeline step that comes next, counting back from the start.
export function nextStep(prep: QuestPrep): TimelineStep | undefined {
  return prep.steps.find((step) => !step.done);
}

// --- Costs ----------------------------------------------------------------

// A quest of N days has N - 1 nights. Lodging is paid per night, food per day.
export function nightsFor(days: number): number {
  return Math.max(0, Math.round(days) - 1);
}

export function totalCost(costs: CostPlan, days: number): number {
  return (
    costs.travel +
    nightsFor(days) * costs.lodgingPerNight +
    Math.max(0, Math.round(days)) * costs.foodPerDay +
    costs.gear +
    costs.buffer
  );
}

// Rough cap per budget level, the same thresholds the own quest form uses.
export function budgetCap(budget: BudgetKey): number | null {
  if (budget === 'low') return 500;
  if (budget === 'mid') return 1500;
  return null;
}

export type BudgetVerdict = { state: 'none' | 'within' | 'over'; cap: number | null; diff: number };

export function budgetVerdict(total: number, budget: BudgetKey): BudgetVerdict {
  const cap = budgetCap(budget);
  if (cap === null) return { state: 'none', cap: null, diff: 0 };
  return total <= cap ? { state: 'within', cap, diff: cap - total } : { state: 'over', cap, diff: total - cap };
}

// --- Dates ----------------------------------------------------------------

const pad2 = (value: number) => String(value).padStart(2, '0');

// Accepts 14.05.2027 and 2027-05-14. Returns an ISO date or null for anything that is not a real day.
export function parseDateInput(text: string): string | null {
  const value = text.trim();
  let year = 0;
  let month = 0;
  let day = 0;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(value);
    if (!match) return null;
    day = Number(match[1]);
    month = Number(match[2]);
    year = Number(match[3]);
  }
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function isoToDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

// Shows an ISO date as DD.MM.YYYY for the input field.
export function formatIsoInput(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}

export function formatDate(iso: string, lang: Lang): string {
  const date = isoToDate(iso);
  if (!date) return iso;
  return new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

// Whole days from today to the start date. 0 means today, negative means the start has passed.
export function daysUntil(iso: string, today: Date = new Date()): number {
  const target = isoToDate(iso);
  if (!target) return NaN;
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}

export function countdownText(
  days: number,
  t: { countdownFuture: (days: number) => string; countdownToday: string; countdownPast: (days: number) => string },
): string {
  if (days > 0) return t.countdownFuture(days);
  if (days === 0) return t.countdownToday;
  return t.countdownPast(-days);
}

// --- Storage sanitizing ---------------------------------------------------

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

function readPackingItem(raw: unknown): PackingItem | null {
  const v = raw as Partial<PackingItem> | null;
  if (!v || typeof v !== 'object' || !isText(v.id) || !isText(v.de) || !isText(v.en) || typeof v.done !== 'boolean') return null;
  // Older lists have no category. Guess one from the text so they still group well.
  const cat = PACKING_CATEGORIES.includes(v.cat as PackingCategory) ? (v.cat as PackingCategory) : guessCategory(v.de);
  return { id: v.id, de: v.de, en: v.en, done: v.done, cat, ...(v.custom ? { custom: true } : null) };
}

function readStep(raw: unknown): TimelineStep | null {
  const v = raw as Partial<TimelineStep> | null;
  if (
    !v ||
    typeof v !== 'object' ||
    !isText(v.id) ||
    !isText(v.de) ||
    !isText(v.en) ||
    typeof v.done !== 'boolean' ||
    typeof v.weeksBefore !== 'number' ||
    !Number.isFinite(v.weeksBefore) ||
    v.weeksBefore < 0
  ) {
    return null;
  }
  return { id: v.id, weeksBefore: v.weeksBefore, de: v.de, en: v.en, done: v.done };
}

export function isQuestPrep(raw: unknown): raw is QuestPrep {
  const v = raw as Partial<QuestPrep> | null;
  if (!v || typeof v !== 'object') return false;
  if (!Array.isArray(v.packing) || !Array.isArray(v.steps) || v.packing.length === 0 || v.steps.length === 0) return false;
  if (!v.packing.every((item) => readPackingItem(item) !== null)) return false;
  if (!v.steps.every((step) => readStep(step) !== null)) return false;
  if (v.startDate !== null && (typeof v.startDate !== 'string' || parseDateInput(v.startDate) !== v.startDate)) return false;
  const costs = v.costs as Partial<CostPlan> | undefined;
  if (!costs || typeof costs !== 'object') return false;
  return (Object.keys(EMPTY_COSTS) as CostKey[]).every((key) => isCount(costs[key]));
}

// Keeps only valid quest prep entries from storage. Costs are rounded to whole euro.
export function sanitizePrep(raw: unknown): Record<string, QuestPrep> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, QuestPrep> = {};
  for (const [questId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!questId || !isQuestPrep(value)) continue;
    out[questId] = {
      // readPackingItem fills in a guessed category for older lists and drops an unknown one.
      packing: value.packing.map((item) => readPackingItem(item)).filter((item): item is PackingItem => item !== null),
      steps: value.steps.map((step) => ({ ...step })),
      startDate: value.startDate,
      costs: {
        travel: Math.round(value.costs.travel),
        lodgingPerNight: Math.round(value.costs.lodgingPerNight),
        foodPerDay: Math.round(value.costs.foodPerDay),
        gear: Math.round(value.costs.gear),
        buffer: Math.round(value.costs.buffer),
      },
    };
  }
  return out;
}

// Convenience for screens: the budget level from preferences with a matching label hand-off.
export function budgetForPrefs(prefs: Prefs): { level: BudgetKey; cap: number | null } {
  return { level: prefs.budget, cap: budgetCap(prefs.budget) };
}
