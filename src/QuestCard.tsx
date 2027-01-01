import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { ActionButton, Pill, Txt } from './components';
import { costRange } from './format';
import { pick } from './i18n';
import { fitLabel, fitLine, questName, type Fit } from './match';
import { useApp } from './state';
import type { Quest } from './types';

export function QuestCard({ quest, fit, onOpen, onDismiss }: { quest: Quest; fit: Fit; onOpen: () => void; onDismiss?: () => void }) {
  const { colors, t, lang, prefs, saved, toggleSaved, fs } = useApp();
  const isSaved = saved.includes(quest.id);
  const title = questName(quest, lang);
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 26,
      }}
    >
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={({ pressed }) => ({ padding: 20, opacity: pressed ? 0.75 : 1 })}
      >
        <View style={{ paddingRight: 48, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Pill label={fitLabel(fit.score, t)} />
        </View>
        <Txt size={23} weight="800" lead={1.15} style={{ letterSpacing: -0.5, marginTop: 14 }}>
          {title}
        </Txt>
        <Txt size={14} weight="600" color={colors.muted} style={{ marginTop: 6 }}>
          {pick(quest.region, lang)} · {quest.custom ? t.ownQuest : t.options.kind[quest.kind]}
        </Txt>
        <Txt size={15} color={colors.inkSoft} lead={1.5} style={{ marginTop: 12 }}>
          {pick(quest.teaser, lang)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
          <Ionicons name="time-outline" size={fs(16)} color={colors.muted} />
          <Txt size={14} weight="600" style={{ flex: 1 }}>
            {pick(quest.durationLabel, lang)} · {pick(quest.distance, lang)} · {costRange(quest, lang)}
          </Txt>
        </View>
        <Txt size={14} color={colors.muted} style={{ marginTop: 8 }}>
          {fitLine(fit, prefs, t)}
        </Txt>
      </Pressable>
      <Pressable
        onPress={() => toggleSaved(quest.id)}
        accessibilityRole="button"
        accessibilityLabel={isSaved ? t.a11y.bookmarkRemove : t.a11y.bookmarkAdd}
        accessibilityState={{ selected: isSaved }}
        hitSlop={4}
        style={({ pressed }) => ({
          position: 'absolute',
          top: 12,
          right: 10,
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={fs(23)} color={isSaved ? colors.accent : colors.muted} />
      </Pressable>
      {onDismiss ? (
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingBottom: 8, marginTop: -8 }}>
          <Pressable
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={t.dismissA11y(title)}
            hitSlop={4}
            style={({ pressed }) => ({
              minHeight: 48,
              paddingHorizontal: 10,
              borderRadius: 999,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Ionicons name="close-circle-outline" size={fs(17)} color={colors.muted} />
            <Txt size={14} weight="700" color={colors.muted}>
              {t.dismiss}
            </Txt>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

export function WeekCard({ quest, week, onOpen }: { quest: Quest; week: number; onOpen: () => void }) {
  const { colors, t, lang, fs } = useApp();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 28, padding: 22 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Txt size={12} weight="700" color={colors.muted} style={{ letterSpacing: 1.2, textTransform: 'uppercase', flexShrink: 1 }}>
          {t.weekQuest} · {t.weekShort(week)}
        </Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <Ionicons name="pricetag-outline" size={fs(14)} color={colors.muted} />
          <Txt size={12} weight="600" color={colors.muted} style={{ letterSpacing: 0.4, textTransform: 'uppercase' }}>
            {t.options.kind[quest.kind]}
          </Txt>
        </View>
      </View>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${t.weekQuest}: ${questName(quest, lang)}`}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
      >
        <Txt size={31} weight="800" lead={1.1} style={{ letterSpacing: -1, marginTop: 16 }}>
          {questName(quest, lang)}
        </Txt>
        <Txt size={16} color={colors.inkSoft} lead={1.5} style={{ marginTop: 10 }}>
          {pick(quest.teaser, lang)}
        </Txt>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16 }}>
        <Ionicons name="time-outline" size={fs(17)} color={colors.muted} />
        <Txt size={14} weight="600" color={colors.inkSoft} style={{ flex: 1 }}>
          {pick(quest.durationLabel, lang)} · {pick(quest.distance, lang)} · {costRange(quest, lang)}
        </Txt>
      </View>
      <View style={{ marginTop: 20 }}>
        <ActionButton label={t.openQuest} icon="arrow-forward" onPress={onOpen} />
      </View>
    </View>
  );
}
