import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  buyTier,
  removeClip as removeFilmClipFromList,
  sanitizeFilms,
  sanitizePurchases,
  tierRank,
  upsertClip,
  type FilmClip,
  type FilmMap,
  type FilmPurchases,
  type QualityKey,
} from './film';
import { deleteClipMedia, hydrateFilms } from './filmMedia';
import { BUDGET_KEYS, DURATION_KEYS, FITNESS_KEYS, KIND_KEYS, REACH_KEYS, WHO_KEYS, strings, type Strings } from './i18n';
import { DEFAULT_PREFS } from './match';
import { initReminders, remindersSupported, syncReminderPlan } from './notify';
import { sanitizePrep, type QuestPrep } from './prep';
import { quests } from './quests';
import { planSignature, reminderPlan, sanitizeReminders, withoutReminder, type ReminderSetting } from './reminders';
import { palettes, type Colors, type ThemeKey } from './theme';
import type { Lang, Prefs, Quest } from './types';

export type Settings = { lang: Lang; theme: ThemeKey; fontScale: 1 | 1.5 };

const KEYS = {
  settings: 'sidequest.settings.v1',
  prefs: 'sidequest.prefs.v1',
  saved: 'sidequest.saved.v1',
  custom: 'sidequest.custom.v1',
  prep: 'sidequest.prep.v1',
  reminders: 'sidequest.reminders.v1',
  films: 'sidequest.films.v1',
  filmBuys: 'sidequest.filmbuys.v1',
  dismissed: 'sidequest.dismissed.v1',
};
const DEFAULT_SETTINGS: Settings = { lang: 'de', theme: 'dark', fontScale: 1 };

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function readSettings(raw: unknown): Settings {
  const v = (raw ?? {}) as Partial<Settings>;
  return {
    lang: oneOf(v.lang, ['de', 'en'] as const, DEFAULT_SETTINGS.lang),
    theme: oneOf(v.theme, ['light', 'dark'] as const, DEFAULT_SETTINGS.theme),
    fontScale: v.fontScale === 1.5 ? 1.5 : 1,
  };
}

function readPrefs(raw: unknown): Prefs {
  const v = (raw ?? {}) as Partial<Prefs>;
  return {
    who: oneOf(v.who, WHO_KEYS, DEFAULT_PREFS.who),
    duration: oneOf(v.duration, DURATION_KEYS, DEFAULT_PREFS.duration),
    budget: oneOf(v.budget, BUDGET_KEYS, DEFAULT_PREFS.budget),
    reach: oneOf(v.reach, REACH_KEYS, DEFAULT_PREFS.reach),
    kind: oneOf(v.kind, KIND_KEYS, DEFAULT_PREFS.kind),
    fitness: oneOf(v.fitness, FITNESS_KEYS, DEFAULT_PREFS.fitness),
  };
}

function readSaved(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : [];
}

export function isCustomQuest(value: unknown): value is Quest {
  const v = value as Partial<Quest> | null;
  return (
    !!v &&
    typeof v === 'object' &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.region?.de === 'string' &&
    typeof v.region?.en === 'string' &&
    typeof v.teaser?.de === 'string' &&
    typeof v.teaser?.en === 'string' &&
    typeof v.durationLabel?.de === 'string' &&
    typeof v.durationLabel?.en === 'string' &&
    typeof v.season?.de === 'string' &&
    typeof v.season?.en === 'string' &&
    typeof v.days === 'number' &&
    typeof v.cost?.min === 'number' &&
    typeof v.cost?.max === 'number' &&
    typeof v.challenge?.tracking === 'string' &&
    typeof v.challenge?.proof === 'string' &&
    Array.isArray(v.firstSteps) &&
    v.firstSteps.every((step) => typeof step?.de === 'string' && typeof step?.en === 'string')
  );
}

function readCustom(raw: unknown): Quest[] {
  return Array.isArray(raw) ? raw.filter(isCustomQuest).map((quest) => ({ ...quest, custom: true })) : [];
}

type AppValue = {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  prefs: Prefs;
  updatePrefs: (patch: Partial<Prefs>) => void;
  saved: string[];
  toggleSaved: (id: string) => void;
  dismissed: string[];
  dismissQuest: (id: string) => void;
  restoreDismissed: () => void;
  custom: Quest[];
  saveCustom: (quest: Quest) => void;
  deleteCustom: (id: string) => void;
  prep: Record<string, QuestPrep>;
  savePrep: (id: string, value: QuestPrep) => void;
  reminders: Record<string, ReminderSetting>;
  setReminder: (id: string, value: ReminderSetting) => void;
  films: FilmMap;
  addFilmClip: (questId: string, clip: FilmClip) => void;
  removeFilmClip: (questId: string, date: string) => void;
  filmBuys: FilmPurchases;
  buyFilmTier: (questId: string, tier: QualityKey) => void;
  setFilmBuysForTest: (questId: string, tiers: QualityKey[] | null) => void;
  allQuests: Quest[];
  colors: Colors;
  fs: (size: number) => number;
  t: Strings;
  lang: Lang;
  ready: boolean;
};

const AppContext = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext is missing');
  return value;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [saved, setSaved] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [custom, setCustom] = useState<Quest[]>([]);
  const [prep, setPrep] = useState<Record<string, QuestPrep>>({});
  const [reminders, setReminders] = useState<Record<string, ReminderSetting>>({});
  const [films, setFilms] = useState<FilmMap>({});
  const [filmBuys, setFilmBuys] = useState<FilmPurchases>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.multiGet([
      KEYS.settings,
      KEYS.prefs,
      KEYS.saved,
      KEYS.custom,
      KEYS.prep,
      KEYS.reminders,
      KEYS.films,
      KEYS.filmBuys,
      KEYS.dismissed,
    ])
      .then(async (entries) => {
        if (!alive) return;
        const map = Object.fromEntries(entries);
        // Web object URLs die on reload, so saved clips get fresh ones from IndexedDB first.
        const storedFilms = await hydrateFilms(sanitizeFilms(parse(map[KEYS.films])));
        if (!alive) return;
        setSettings(readSettings(parse(map[KEYS.settings])));
        setPrefs(readPrefs(parse(map[KEYS.prefs])));
        setSaved(readSaved(parse(map[KEYS.saved])));
        setDismissed(readSaved(parse(map[KEYS.dismissed])));
        setCustom(readCustom(parse(map[KEYS.custom])));
        setPrep(sanitizePrep(parse(map[KEYS.prep])));
        setReminders(sanitizeReminders(parse(map[KEYS.reminders])));
        setFilms(storedFilms);
        setFilmBuys(sanitizePurchases(parse(map[KEYS.filmBuys])));
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.settings, JSON.stringify(settings)).catch(() => undefined);
  }, [ready, settings]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.prefs, JSON.stringify(prefs)).catch(() => undefined);
  }, [ready, prefs]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.saved, JSON.stringify(saved)).catch(() => undefined);
  }, [ready, saved]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.dismissed, JSON.stringify(dismissed)).catch(() => undefined);
  }, [ready, dismissed]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.custom, JSON.stringify(custom)).catch(() => undefined);
  }, [ready, custom]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.prep, JSON.stringify(prep)).catch(() => undefined);
  }, [ready, prep]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.reminders, JSON.stringify(reminders)).catch(() => undefined);
  }, [ready, reminders]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.films, JSON.stringify(films)).catch(() => undefined);
  }, [ready, films]);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEYS.filmBuys, JSON.stringify(filmBuys)).catch(() => undefined);
  }, [ready, filmBuys]);

  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...patch })), []);
  const updatePrefs = useCallback((patch: Partial<Prefs>) => setPrefs((prev) => ({ ...prev, ...patch })), []);
  // Removing a quest from the shortlist also turns its reminder off, so no reminder runs
  // for a quest whose reminder switch is no longer visible.
  const toggleSaved = useCallback((id: string) => {
    setSaved((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setReminders((map) => withoutReminder(map, id));
  }, []);
  // "Kein Interesse": the quest leaves the proposals until the reader shows hidden quests again.
  const dismissQuest = useCallback((id: string) => {
    setDismissed((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setReminders((map) => withoutReminder(map, id));
  }, []);
  const restoreDismissed = useCallback(() => setDismissed([]), []);
  const saveCustom = useCallback(
    (quest: Quest) =>
      setCustom((prev) => (prev.some((item) => item.id === quest.id) ? prev.map((item) => (item.id === quest.id ? quest : item)) : [...prev, quest])),
    [],
  );
  const deleteCustom = useCallback(
    (id: string) => {
      for (const clip of films[id] ?? []) void deleteClipMedia(clip.id, clip.uri);
      setCustom((prev) => prev.filter((item) => item.id !== id));
      setSaved((prev) => prev.filter((x) => x !== id));
      setDismissed((prev) => prev.filter((x) => x !== id));
      setPrep((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setReminders((prev) => withoutReminder(prev, id));
      setFilms((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setFilmBuys((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [films],
  );
  const savePrep = useCallback((id: string, value: QuestPrep) => setPrep((prev) => ({ ...prev, [id]: value })), []);
  const setReminder = useCallback((id: string, value: ReminderSetting) => setReminders((prev) => ({ ...prev, [id]: value })), []);
  const addFilmClip = useCallback(
    (questId: string, clip: FilmClip) => {
      const replaced = (films[questId] ?? []).find((item) => item.date === clip.date);
      if (replaced && replaced.id !== clip.id) void deleteClipMedia(replaced.id, replaced.uri);
      setFilms((prev) => ({ ...prev, [questId]: upsertClip(prev[questId] ?? [], clip) }));
    },
    [films],
  );
  const removeFilmClip = useCallback(
    (questId: string, date: string) => {
      const clip = (films[questId] ?? []).find((item) => item.date === date);
      if (clip) void deleteClipMedia(clip.id, clip.uri);
      setFilms((prev) => {
        const list = prev[questId] ?? [];
        const next = removeFilmClipFromList(list, date);
        if (next.length > 0) return { ...prev, [questId]: next };
        const copy = { ...prev };
        delete copy[questId];
        return copy;
      });
    },
    [films],
  );
  const buyFilmTier = useCallback((questId: string, tier: QualityKey) => {
    setFilmBuys((prev) => ({ ...prev, [questId]: buyTier(prev[questId], tier) }));
  }, []);
  // Test switch for the local purchase state: replaces the bought tiers of one film, null resets it.
  const setFilmBuysForTest = useCallback((questId: string, tiers: QualityKey[] | null) => {
    setFilmBuys((prev) => {
      const copy = { ...prev };
      const clean = (tiers ?? []).filter((item) => item !== '720p');
      if (clean.length === 0) delete copy[questId];
      else copy[questId] = [...new Set(clean)].sort((a, b) => tierRank(a) - tierRank(b));
      return copy;
    });
  }, []);

  const allQuests = useMemo(() => [...quests, ...custom], [custom]);
  const plan = useMemo(
    () => reminderPlan(allQuests, prep, reminders, settings.lang, strings[settings.lang]),
    [allQuests, prep, reminders, settings.lang],
  );
  const planKey = useMemo(() => planSignature(plan), [plan]);
  const planRef = useRef(plan);

  useEffect(() => {
    planRef.current = plan;
  }, [plan]);

  // Keep the scheduled reminders in sync with the stored state. Only runs when the plan changes.
  useEffect(() => {
    if (!ready || !remindersSupported) return;
    syncReminderPlan(planRef.current);
  }, [ready, planKey]);

  useEffect(() => {
    if (remindersSupported) initReminders();
  }, []);

  const value = useMemo<AppValue>(() => {
    const scale = settings.fontScale;
    return {
      settings,
      updateSettings,
      prefs,
      updatePrefs,
      saved,
      toggleSaved,
      dismissed,
      dismissQuest,
      restoreDismissed,
      custom,
      saveCustom,
      deleteCustom,
      prep,
      savePrep,
      reminders,
      setReminder,
      films,
      addFilmClip,
      removeFilmClip,
      filmBuys,
      buyFilmTier,
      setFilmBuysForTest,
      allQuests,
      colors: palettes[settings.theme],
      fs: (size: number) => Math.round(size * scale),
      t: strings[settings.lang],
      lang: settings.lang,
      ready,
    };
  }, [
    settings,
    updateSettings,
    prefs,
    updatePrefs,
    saved,
    toggleSaved,
    dismissed,
    dismissQuest,
    restoreDismissed,
    custom,
    saveCustom,
    deleteCustom,
    prep,
    savePrep,
    reminders,
    setReminder,
    films,
    addFilmClip,
    removeFilmClip,
    filmBuys,
    buyFilmTier,
    setFilmBuysForTest,
    allQuests,
    ready,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
