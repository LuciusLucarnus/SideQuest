import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ActionButton, Txt } from '../components';
import { fitQuest, savedToText } from '../match';
import { QuestCard } from '../QuestCard';
import { shareOrCopy } from '../share';
import { useApp } from '../state';
import type { Quest } from '../types';

export function SavedScreen({ onOpen, onBrowse }: { onOpen: (id: string) => void; onBrowse: () => void }) {
  const { colors, t, prefs, saved, allQuests, fs, lang } = useApp();
  const items = useMemo(
    () =>
      saved
        .map((id) => allQuests.find((quest) => quest.id === id))
        .filter((quest): quest is Quest => !!quest)
        .map((quest) => ({ quest, fit: fitQuest(quest, prefs) })),
    [saved, allQuests, prefs],
  );
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const shareList = async () => {
    const result = await shareOrCopy(`${t.appName}: ${t.savedTitle}`, savedToText(items.map((item) => item.quest), lang, t));
    if (result === 'cancelled') return;
    setNote(result === 'copied' ? t.copied : t.shared);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 2500);
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 28, gap: 14 }} showsVerticalScrollIndicator={false}>
      <View style={{ gap: 8, paddingTop: 6, paddingBottom: 4 }}>
        <Txt size={34} weight="800" lead={1.08} style={{ letterSpacing: -1.1 }}>
          {t.savedTitle}
        </Txt>
      </View>

      {items.length === 0 ? (
        <View
          style={{
            alignItems: 'center',
            paddingVertical: 32,
            paddingHorizontal: 22,
            gap: 10,
            backgroundColor: colors.surface,
            borderRadius: 26,
          }}
        >
          <View
            style={{
              width: fs(68),
              height: fs(68),
              borderRadius: fs(34),
              backgroundColor: colors.accentSoft,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 4,
            }}
          >
            <Ionicons name="bookmark-outline" size={fs(30)} color={colors.accent} />
          </View>
          <Txt size={22} weight="800" style={{ textAlign: 'center', letterSpacing: -0.3 }}>
            {t.savedEmpty}
          </Txt>
          <Txt size={15} color={colors.muted} style={{ textAlign: 'center' }} lead={1.5}>
            {t.savedEmptyHint}
          </Txt>
          <View style={{ alignSelf: 'stretch', marginTop: 10 }}>
            <ActionButton label={t.browseQuests} onPress={onBrowse} />
          </View>
        </View>
      ) : (
        <>
          <ActionButton label={t.shareSaved} icon="share-outline" variant="secondary" onPress={shareList} />
          {note ? (
            <View accessibilityLiveRegion="polite">
              <Txt size={14} weight="700" color={colors.accent} style={{ textAlign: 'center' }}>
                {note}
              </Txt>
            </View>
          ) : null}
          {items.map(({ quest, fit }) => (
            <QuestCard key={quest.id} quest={quest} fit={fit} onOpen={() => onOpen(quest.id)} />
          ))}
          <Txt size={13} color={colors.muted} lead={1.5} style={{ paddingHorizontal: 4 }}>
            {t.disclaimer}
          </Txt>
        </>
      )}
    </ScrollView>
  );
}
