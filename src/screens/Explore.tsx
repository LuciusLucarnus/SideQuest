import React, { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { ActionButton, Chip, OptionGroup, Txt } from '../components';
import { BUDGET_KEYS, DURATION_KEYS, FITNESS_KEYS, KIND_KEYS, REACH_KEYS, WHO_KEYS } from '../i18n';
import { isoWeek, questOfWeek } from '../match';
import { WeekCard } from '../QuestCard';
import { quests } from '../quests';
import { useApp } from '../state';

export function ExploreScreen({
  onFind,
  onOpen,
  onCreate,
}: {
  onFind: () => void;
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  const { colors, t } = useApp();
  const { prefs, updatePrefs, settings, updateSettings } = useApp();
  const week = useMemo(() => {
    const now = new Date();
    return { quest: questOfWeek(quests, now), week: isoWeek(now).week };
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 24, gap: 14 }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingTop: 6, paddingBottom: 4, gap: 8 }}>
          <Txt size={34} weight="800" lead={1.08} style={{ letterSpacing: -1.1 }}>
            {t.exploreTitle}
          </Txt>
          <Txt size={16} color={colors.muted} lead={1.5}>
            {t.exploreSubtitle}
          </Txt>
        </View>

        <WeekCard quest={week.quest} week={week.week} onOpen={() => onOpen(week.quest.id)} />

        <ActionButton label={t.createQuest} icon="add" variant="secondary" onPress={onCreate} />

        <OptionGroup
          label={t.questionWho}
          value={prefs.who}
          onChange={(who) => updatePrefs({ who })}
          options={WHO_KEYS.map((value) => ({ value, label: t.options.who[value] }))}
        />
        <OptionGroup
          label={t.questionDuration}
          value={prefs.duration}
          onChange={(duration) => updatePrefs({ duration })}
          options={DURATION_KEYS.map((value) => ({ value, label: t.options.duration[value] }))}
        />
        <OptionGroup
          label={t.questionBudget}
          hint={t.hintBudget}
          value={prefs.budget}
          onChange={(budget) => updatePrefs({ budget })}
          options={BUDGET_KEYS.map((value) => ({ value, label: t.options.budget[value] }))}
        />
        <OptionGroup
          label={t.questionReach}
          value={prefs.reach}
          onChange={(reach) => updatePrefs({ reach })}
          options={REACH_KEYS.map((value) => ({ value, label: t.options.reach[value] }))}
        />
        <OptionGroup
          label={t.questionKind}
          value={prefs.kind}
          onChange={(kind) => updatePrefs({ kind })}
          options={KIND_KEYS.map((value) => ({ value, label: t.options.kind[value] }))}
        />
        <OptionGroup
          label={t.questionFitness}
          hint={t.hintFitness}
          value={prefs.fitness}
          onChange={(fitness) => updatePrefs({ fitness })}
          options={FITNESS_KEYS.map((value) => ({ value, label: t.options.fitness[value] }))}
        />

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 26,
            padding: 20,
            gap: 14,
          }}
        >
          <View style={{ gap: 5 }}>
            <Txt size={20} weight="800" lead={1.25} style={{ letterSpacing: -0.3 }}>
              {t.appearance}
            </Txt>
            <Txt size={14} color={colors.muted} lead={1.45}>
              {t.textSize}
            </Txt>
          </View>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <Chip label={t.textNormal} selected={settings.fontScale === 1} onPress={() => updateSettings({ fontScale: 1 })} />
            <Chip label={t.textLarge} selected={settings.fontScale === 1.5} onPress={() => updateSettings({ fontScale: 1.5 })} />
          </View>
        </View>

        <Txt size={13} color={colors.muted} lead={1.5} style={{ paddingHorizontal: 4 }}>
          {t.offlineNote}
        </Txt>
      </ScrollView>

      <View style={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 10, backgroundColor: colors.bg }}>
        <ActionButton label={t.findQuests} icon="arrow-forward" onPress={onFind} />
      </View>
    </View>
  );
}
