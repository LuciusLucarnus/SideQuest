// Schematic map layout. No map service: nine region areas sit on a 360 wide canvas, each quest
// gets one point. Points inside an area sit on a 50 unit grid, so the 48 px touch targets do not overlap.
import type { AreaKey, Quest } from './types';

export const MAP_WIDTH = 360;
export const MAP_HEIGHT = 752;
export const MAP_CELL = 50;
export const MAP_PAD = 8;
export const MAP_HEAD = 28;
export const MAP_BOTTOM = 8;

type ZoneDef = { area: AreaKey; x: number; y: number; cols: number; rows: number; minWidth?: number };
export type MapZone = ZoneDef & { width: number; height: number };

// The zones hold 48 points, enough for the big trips. The catalog is larger now, so a zone shows
// its first points in list order; the rest stay in the list only and are counted by unmappedQuestCount.
// Own quests have no area and stay off the map too.
const ZONE_DEFS: ZoneDef[] = [
  { area: 'americas', x: 8, y: 12, cols: 2, rows: 2 },
  { area: 'north', x: 136, y: 12, cols: 4, rows: 2 },
  { area: 'west', x: 8, y: 160, cols: 4, rows: 2 },
  { area: 'asia', x: 236, y: 160, cols: 2, rows: 2 },
  { area: 'dach', x: 8, y: 308, cols: 4, rows: 2 },
  { area: 'south', x: 8, y: 456, cols: 3, rows: 2 },
  { area: 'east', x: 186, y: 456, cols: 3, rows: 1 },
  { area: 'africa', x: 8, y: 604, cols: 3, rows: 2 },
  { area: 'oceania', x: 240, y: 604, cols: 1, rows: 1, minWidth: 112 },
];

export const MAP_ZONES: MapZone[] = ZONE_DEFS.map((zone) => ({
  ...zone,
  width: Math.max(zone.cols * MAP_CELL + MAP_PAD * 2, zone.minWidth ?? 0),
  height: zone.rows * MAP_CELL + MAP_HEAD + MAP_BOTTOM,
}));

export type MapPoint = { id: string; quest: Quest; area: AreaKey; x: number; y: number; slot: number };

export function zoneFor(area: AreaKey | undefined): MapZone | undefined {
  return area ? MAP_ZONES.find((zone) => zone.area === area) : undefined;
}

export function zoneCapacity(zone: MapZone): number {
  return zone.cols * zone.rows;
}

// Center of the grid cell for a slot inside its zone.
export function zoneSlot(zone: MapZone, slot: number): { x: number; y: number } {
  const col = slot % zone.cols;
  const row = Math.floor(slot / zone.cols);
  return {
    x: zone.x + MAP_PAD + MAP_CELL / 2 + col * MAP_CELL,
    y: zone.y + MAP_HEAD + MAP_CELL / 2 + row * MAP_CELL,
  };
}

// One point per quest that has an area. Slots fill from the top left in list order.
export function mapPoints(quests: Quest[]): MapPoint[] {
  const used: Partial<Record<AreaKey, number>> = {};
  const points: MapPoint[] = [];
  for (const quest of quests) {
    const zone = zoneFor(quest.area);
    if (!zone || !quest.area) continue;
    const slot = used[quest.area] ?? 0;
    if (slot >= zoneCapacity(zone)) continue;
    used[quest.area] = slot + 1;
    const { x, y } = zoneSlot(zone, slot);
    points.push({ id: quest.id, quest, area: quest.area, x, y, slot });
  }
  return points;
}

// Quests that a filtered list shows but the map cannot place, because they have no area.
export function unmappedQuestCount(quests: Quest[]): number {
  const capacity: Partial<Record<AreaKey, number>> = {};
  let count = 0;
  for (const quest of quests) {
    const zone = zoneFor(quest.area);
    if (!zone || !quest.area) {
      count += 1;
      continue;
    }
    const slot = capacity[quest.area] ?? 0;
    if (slot >= zoneCapacity(zone)) count += 1;
    else capacity[quest.area] = slot + 1;
  }
  return count;
}
