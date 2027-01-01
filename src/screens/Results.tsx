import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ActionButton, Chip, FilterRow, Txt } from '../components';
import { AREA_KEYS, BUDGET_KEYS, DURATION_KEYS, KIND_KEYS, REACH_KEYS } from '../i18n';
import { unmappedQuestCount } from '../mapLayout';
import { activeFilterCount, filterQuests, proposeQuests, rankQuests, type Filters, type SortKey } from '../match';
import { QuestCard } from '../QuestCard';
import { useApp } from '../state';
import { MapView } from './MapView';

type Option<T extends string> = { value: T; label: string };

const SORT_KEYS: SortKey[] = ['fit', 'short', 'cheap'];

const pillStyle = (backgroundColor: string, pressed: boolean) => ({
  minHeight: 48,
  paddingHorizontal: 16,
  borderRadius: 999,
  backgroundColor,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  gap: 6,
  opacity: pressed ? 0.7 : 1,
});

export function ResultsScreen({
  onOpen,
  onEdit,
  onCreate,
  filters,
  onChangeFilters,
  onResetFilters,
  filtersOpen,
  onToggleFilters,
  sort,
  onChangeSort,
  showMap,
  onChangeView,
  seed,
  onMix,
}: {
  onOpen: (id: string) => void;
  onEdit: () => void;
  onCreate: () => void;
  filters: Filters;
  onChangeFilters: (filters: Filters) => void;
  onResetFilters: () => void;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  sort: SortKey;
  onChangeSort: (sort: SortKey) => void;
  showMap: boolean;
  onChangeView: (showMap: boolean) => void;
  seed: number;
  onMix: () => void;
}) {
  const { colors, t, prefs, allQuests, fs, saved, dismissed, dismissQuest, restoreDismissed } = useApp();
  const filtered = useMemo(() => filterQuests(allQuests, filters), [allQuests, filters]);
  // Saved and hidden quests stay out of the list; the notes at the end say where they went.
  const available = useMemo(
    () => filtered.filter((quest) => !saved.includes(quest.id) && !dismissed.includes(quest.id)),
    [filtered, saved, dismissed],
  );
  const ranked = useMemo(
    () => (sort === 'fit' ? proposeQuests(available, prefs, seed) : rankQuests(available, prefs, sort)),
    [available, prefs, sort, seed],
  );
  const listed = useMemo(() => ranked.map((entry) => entry.quest), [ranked]);
  const unmapped = useMemo(() => unmappedQuestCount(listed), [listed]);
  const savedHidden = useMemo(() => filtered.filter((quest) => saved.includes(quest.id)).length, [filtered, saved]);
  const dismissedHidden = useMemo(() => filtered.filter((quest) => dismissed.includes(quest.id)).length, [filtered, dismissed]);
  const activeCount = activeFilterCount(filters);
  const summary = [
    t.options.who[prefs.who],
    t.options.duration[prefs.duration],
    t.options.budget[prefs.budget],
    t.options.reach[prefs.reach],
    t.options.kind[prefs.kind],
    t.options.fitness[prefs.fitness],
  ].join(' · ');

  const withAll = <T extends string>(keys: T[], labels: Record<T, string>): Option<T | 'all'>[] => [
    { value: 'all', label: t.all },
    ...keys.map((value) => ({ value, label: labels[value] })),
  ];

  const views: { map: boolean; label: string }[] = [
    { map: false, label: t.viewList },
    { map: true, label: t.viewMap },
  ];

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 28, gap: 14 }} showsVerticalScrollIndicator={false}>
      <View style={{ gap: 8, paddingTop: 6, paddingBottom: 4 }}>
        <Txt size={34} weight="800" lead={1.08} style={{ letterSpacing: -1.1 }}>
          {t.resultsTitle}
        </Txt>
        <Txt size={15} color={colors.muted} lead={1.45}>
          {activeCount > 0 ? t.filteredCount(filtered.length, allQuests.length) : t.resultsSubtitle(ranked.length)}
        </Txt>
      </View>

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 26,
          padding: 20,
          gap: 8,
        }}
      >
        <Txt size={12} weight="800" color={colors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
          {t.forYou}
        </Txt>
        <Txt size={15} weight="600" color={colors.inkSoft} lead={1.45}>
          {summary}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
          <Pressable
            onPress={onEdit}
            accessibilityRole="button"
            accessibilityLabel={t.change}
            style={({ pressed }) => pillStyle(colors.surfaceAlt, pressed)}
          >
            <Ionicons name="create-outline" size={fs(16)} color={colors.ink} />
            <Txt size={14} weight="700" color={colors.ink}>
              {t.change}
            </Txt>
          </Pressable>
          <Pressable
            testID="mix-button"
            onPress={onMix}
            accessibilityRole="button"
            accessibilityLabel={t.mixIdeas}
            style={({ pressed }) => pillStyle(colors.accentSoft, pressed)}
          >
            <Ionicons name="shuffle-outline" size={fs(16)} color={colors.accent} />
            <Txt size={14} weight="700" color={colors.accent}>
              {t.mixIdeas}
            </Txt>
          </Pressable>
        </View>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel={t.viewLabel} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {views.map((view) => {
          const selected = showMap === view.map;
          return (
            <Pressable
              key={view.label}
              onPress={() => onChangeView(view.map)}
              accessibilityRole="radio"
              accessibilityLabel={view.label}
              accessibilityState={{ selected, checked: selected }}
              style={({ pressed }) => ({
                minHeight: 48,
                paddingHorizontal: 20,
                paddingVertical: 10,
                borderRadius: 999,
                backgroundColor: selected ? colors.accent : colors.surfaceAlt,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <Ionicons name={view.map ? 'map-outline' : 'list-outline'} size={fs(18)} color={selected ? colors.accentInk : colors.ink} />
              <Txt size={15} weight="700" lead={1.25} color={selected ? colors.accentInk : colors.ink}>
                {view.label}
              </Txt>
            </Pressable>
          );
        })}
      </View>

      {showMap ? null : (
        <View accessibilityRole="radiogroup" accessibilityLabel={t.sortLabel} style={{ gap: 10 }}>
          <Txt size={12} weight="800" color={colors.muted} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
            {t.sortLabel}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SORT_KEYS.map((key) => (
              <Chip key={key} label={t.sort[key]} selected={sort === key} onPress={() => onChangeSort(key)} />
            ))}
          </View>
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Pressable
          testID="filter-toggle"
          onPress={onToggleFilters}
          accessibilityRole="button"
          accessibilityLabel={t.filter}
          accessibilityState={{ expanded: filtersOpen }}
          aria-expanded={filtersOpen}
          style={({ pressed }) => ({
            minHeight: 48,
            paddingHorizontal: 18,
            paddingVertical: 10,
            borderRadius: 999,
            backgroundColor: activeCount > 0 ? colors.accentSoft : colors.surface,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            opacity: pressed ? 0.72 : 1,
          })}
        >
          <Ionicons name="options-outline" size={fs(18)} color={activeCount > 0 ? colors.accent : colors.ink} />
          <Txt size={15} weight="700" color={activeCount > 0 ? colors.accent : colors.ink}>
            {t.filter}
            {activeCount > 0 ? ` (${activeCount})` : ''}
          </Txt>
        </Pressable>
        {activeCount > 0 ? (
          <Pressable
            onPress={onResetFilters}
            accessibilityRole="button"
            accessibilityLabel={t.resetFilters}
            style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}
          >
            <Txt size={15} weight="700" color={colors.accent} style={{ textDecorationLine: 'underline' }}>
              {t.resetFilters}
            </Txt>
          </Pressable>
        ) : null}
      </View>

      {filtersOpen ? (
        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 26,
            padding: 20,
            gap: 18,
          }}
        >
          <FilterRow
            label={t.filters.kind}
            value={filters.kind}
            options={withAll(KIND_KEYS, t.options.kind)}
            onChange={(kind) => onChangeFilters({ ...filters, kind })}
          />
          <FilterRow
            label={t.filters.duration}
            value={filters.duration}
            options={withAll(DURATION_KEYS, t.options.duration)}
            onChange={(duration) => onChangeFilters({ ...filters, duration })}
          />
          <FilterRow
            label={t.filters.budget}
            value={filters.budget}
            options={withAll(BUDGET_KEYS, t.options.budget)}
            onChange={(budget) => onChangeFilters({ ...filters, budget })}
          />
          <FilterRow
            label={t.filters.reach}
            value={filters.reach}
            options={withAll(REACH_KEYS, t.options.reach)}
            onChange={(reach) => onChangeFilters({ ...filters, reach })}
          />
          <FilterRow
            label={t.filters.area}
            value={filters.area}
            options={withAll(AREA_KEYS, t.area)}
            onChange={(area) => onChangeFilters({ ...filters, area })}
          />
        </View>
      ) : null}

      {ranked.length === 0 ? (
        filtered.length > 0 ? (
          <View
            style={{
              alignItems: 'center',
              paddingVertical: 28,
              paddingHorizontal: 22,
              gap: 8,
              backgroundColor: colors.surface,
              borderRadius: 26,
            }}
          >
            <Txt size={21} weight="800" style={{ textAlign: 'center', letterSpacing: -0.3 }}>
              {t.emptyHiddenTitle}
            </Txt>
            <Txt size={15} color={colors.muted} style={{ textAlign: 'center' }}>
              {t.emptyHiddenHint}
            </Txt>
            {dismissedHidden > 0 ? (
              <View style={{ alignSelf: 'stretch', marginTop: 10 }}>
                <ActionButton label={t.restoreDismissed} onPress={restoreDismissed} />
              </View>
            ) : null}
          </View>
        ) : (
          <View
            style={{
              alignItems: 'center',
              paddingVertical: 28,
              paddingHorizontal: 22,
              gap: 8,
              backgroundColor: colors.surface,
              borderRadius: 26,
            }}
          >
            <Txt size={21} weight="800" style={{ textAlign: 'center', letterSpacing: -0.3 }}>
              {t.noResultsTitle}
            </Txt>
            <Txt size={15} color={colors.muted} style={{ textAlign: 'center' }}>
              {t.noResultsHint}
            </Txt>
            <View style={{ alignSelf: 'stretch', marginTop: 10 }}>
              <ActionButton label={t.resetFilters} onPress={onResetFilters} />
            </View>
          </View>
        )
      ) : showMap ? (
        <>
          <MapView quests={listed} onOpen={onOpen} />
          <Txt size={14} weight="600" color={colors.inkSoft} lead={1.45}>
            {t.mapHint}
          </Txt>
          {unmapped > 0 ? (
            <Txt size={13} color={colors.muted} lead={1.45}>
              {t.mapHidden(unmapped)}
            </Txt>
          ) : null}
          <Txt size={13} color={colors.muted} lead={1.45}>
            {t.mapNote}
          </Txt>
        </>
      ) : (
        ranked.map((entry) => (
          <QuestCard
            key={entry.quest.id}
            quest={entry.quest}
            fit={entry.fit}
            onOpen={() => onOpen(entry.quest.id)}
            onDismiss={() => dismissQuest(entry.quest.id)}
          />
        ))
      )}

      {savedHidden > 0 ? (
        <Txt size={14} weight={600} color={colors.inkSoft} lead={1.45} style={{ paddingHorizontal: 4 }}>
          {t.savedInList(savedHidden)}
        </Txt>
      ) : null}
      {dismissedHidden > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, paddingHorizontal: 4 }}>
          <Txt size={14} weight={600} color={colors.muted} lead={1.45}>
            {t.dismissedCount(dismissedHidden)}
          </Txt>
          <Pressable
            onPress={restoreDismissed}
            accessibilityRole="button"
            accessibilityLabel={t.restoreDismissed}
            style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}
          >
            <Txt size={14} weight="800" color={colors.accent} style={{ textDecorationLine: 'underline' }}>
              {t.restoreDismissed}
            </Txt>
          </Pressable>
        </View>
      ) : null}

      <ActionButton label={t.createQuest} icon="add" variant="secondary" onPress={onCreate} />

      <Txt size={13} color={colors.muted} lead={1.5} style={{ paddingHorizontal: 4 }}>
        {t.disclaimer}
      </Txt>
    </ScrollView>
  );
}
