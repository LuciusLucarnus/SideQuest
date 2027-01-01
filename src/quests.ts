import { QUESTS_A } from './data/questsA';
import { QUESTS_B } from './data/questsB';
import { QUESTS_C } from './data/questsC';
import { QUESTS_D } from './data/questsD';
import { QUESTS_E } from './data/questsE';
import { QUESTS_F } from './data/questsF';
import { QUESTS_G } from './data/questsG';
import { QUESTS_H } from './data/questsH';
import { QUESTS_I } from './data/questsI';
import { QUESTS_J } from './data/questsJ';
import { QUESTS_K } from './data/questsK';
import { QUESTS_L } from './data/questsL';
import type { Quest } from './types';

export const quests: Quest[] = [
  ...QUESTS_A,
  ...QUESTS_B,
  ...QUESTS_C,
  ...QUESTS_D,
  ...QUESTS_E,
  ...QUESTS_F,
  ...QUESTS_G,
  ...QUESTS_H,
  ...QUESTS_I,
  ...QUESTS_J,
  ...QUESTS_K,
  ...QUESTS_L,
];

export const getQuest = (id: string): Quest | undefined => quests.find((quest) => quest.id === id);
