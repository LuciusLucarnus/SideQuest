import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { ActionButton, Txt } from '../components';
import { dateKey, filmStats } from '../film';
import { costRange, whoList } from '../format';
import { FITNESS_KEYS, pick } from '../i18n';
import { durationLabel, fitLine, fitQuest, questName } from '../match';
import { countdownText, daysUntil, ensurePrep, nextStep, prepProgress } from '../prep';
import { useApp } from '../state';
import type { Quest } from '../types';
import { useChallengeSend } from '../useChallengeSend';
import { ChallengeFallback } from './ChallengeFallback';

function MetaTile({ label, value }: { label: string; value: string }) {
  const { colors } = useApp();
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: '46%',
        minWidth: 130,
        backgroundColor: colors.surface,
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 5,
      }}
    >
      <Txt size={11} weight="700" color={colors.muted} lead={1.3} style={{ textTransform: 'uppercase', letterSpacing: 0.9 }}>
        {label}
      </Txt>
      <Txt size={16} weight="600" lead={1.35}>
        {value}
      </Txt>
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Txt size={21} weight="800" lead={1.25} style={{ letterSpacing: -0.4 }}>
      {children}
    </Txt>
  );
}

export function DetailScreen({
  quest,
  onChallenge,
  onPrep,
  onShare,
  onFilm,
  onEdit,
  onDelete,
}: {
  quest: Quest;
  onChallenge: () => void;
  onPrep: () => void;
  onShare: () => void;
  onFilm: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const { colors, t, lang, prefs, saved, toggleSaved, prep, films, fs } = useApp();
  const fit = useMemo(() => fitQuest(quest, prefs), [quest, prefs]);
  const isSaved = saved.includes(quest.id);
  const mine = ensurePrep(prep[quest.id], quest);
  const progress = prepProgress(mine);
  const film = filmStats(quest.days, mine.startDate, films[quest.id] ?? [], dateKey(new Date()));
  const startDays = mine.startDate ? daysUntil(mine.startDate) : null;
  const nextOpen = nextStep(mine);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const challengeSend = useChallengeSend(quest, lang);

  const meta: [string, string][] = [
    [t.metaDuration, durationLabel(pick(quest.durationLabel, lang), quest.days, t)],
    [t.metaDistance, pick(quest.distance, lang)],
    [t.metaDifficulty, t.difficulty[quest.difficulty]],
    [t.metaSeason, pick(quest.season, lang)],
    [t.metaCost, costRange(quest, lang)],
    [t.metaWho, whoList(quest, t)],
    [t.metaFitness, t.options.fitness[FITNESS_KEYS[quest.fitness - 1]]],
    [t.metaKind, quest.custom ? t.ownQuest : t.options.kind[quest.kind]],
  ];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 28, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 10 }}>
          <Txt size={12} weight="800" color={colors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
            {quest.custom ? t.ownQuest : t.options.kind[quest.kind]} · {pick(quest.region, lang)}
          </Txt>
          <Txt size={34} weight="800" lead={1.08} style={{ letterSpacing: -1.1 }}>
            {questName(quest, lang)}
          </Txt>
          <Txt size={17} color={colors.inkSoft} lead={1.55}>
            {pick(quest.teaser, lang)}
          </Txt>
        </View>

        <View style={{ backgroundColor: colors.accentSoft, borderRadius: 22, padding: 18, gap: 6 }}>
          <Txt size={12} weight="800" color={colors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
            {t.whyFits}
          </Txt>
          <Txt size={15} weight="600" lead={1.5}>
            {fitLine(fit, prefs, t)}
          </Txt>
        </View>

        {quest.custom ? (
          confirmDelete ? (
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 24,
                padding: 18,
                gap: 10,
              }}
            >
              <Txt size={19} weight="800" style={{ letterSpacing: -0.3 }}>
                {t.deleteConfirm}
              </Txt>
              <Txt size={14} color={colors.muted} lead={1.45}>
                {t.deleteNote}
              </Txt>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                <ActionButton label={t.cancel} variant="secondary" onPress={() => setConfirmDelete(false)} style={{ flex: 1 }} />
                <ActionButton label={t.delete} tone="danger" onPress={() => onDelete?.()} style={{ flex: 1 }} />
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <ActionButton label={t.edit} icon="create-outline" variant="secondary" onPress={onEdit ?? (() => undefined)} style={{ flex: 1 }} />
              <ActionButton
                label={t.delete}
                icon="trash-outline"
                variant="secondary"
                tone="danger"
                onPress={() => setConfirmDelete(true)}
                style={{ flex: 1 }}
              />
            </View>
          )
        ) : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {meta.map(([label, value]) => (
            <MetaTile key={label} label={label} value={value} />
          ))}
        </View>

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 26,
            padding: 20,
            gap: 14,
          }}
        >
          <View style={{ gap: 5 }}>
            <Heading>{t.prep}</Heading>
            <Txt size={15} color={colors.inkSoft} lead={1.45}>
              {t.prepPackingLine}: {t.prepProgress(progress.packingDone, progress.packingTotal)}
            </Txt>
            <Txt size={15} color={colors.inkSoft} lead={1.45}>
              {t.prepTimelineLine}: {t.prepProgress(progress.stepsDone, progress.stepsTotal)}
            </Txt>
            {startDays !== null ? (
              <Txt size={17} weight="800" color={colors.accent} lead={1.3} style={{ marginTop: 4 }}>
                {countdownText(startDays, t)}
              </Txt>
            ) : null}
            {nextOpen ? (
              <Txt size={14} color={colors.muted} lead={1.45} style={{ marginTop: 2 }}>
                {t.prepNext}: {t.weeksBefore(nextOpen.weeksBefore)}, {pick({ de: nextOpen.de, en: nextOpen.en }, lang)}
              </Txt>
            ) : null}
          </View>
          <ActionButton label={t.prepOpen} icon="list-outline" variant="secondary" onPress={onPrep} />
        </View>

        <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View
              style={{
                width: fs(44),
                height: fs(44),
                borderRadius: fs(22),
                backgroundColor: colors.accentSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="videocam" size={fs(21)} color={colors.accent} />
            </View>
            <Txt size={21} weight="800" lead={1.2} style={{ letterSpacing: -0.4, flex: 1 }}>
              {t.film.entryEyebrow}
            </Txt>
          </View>
          <Txt size={15} weight={film.recorded > 0 ? '700' : '600'} color={film.recorded > 0 ? colors.ink : colors.muted} lead={1.4}>
            {film.recorded > 0 ? t.film.entryProgress(film.recorded, film.total) : t.film.entryEmpty}
          </Txt>
          <Txt size={16} weight={600} color={colors.inkSoft} lead={1.5}>
            {t.film.entryNote}
          </Txt>
          <ActionButton label={t.film.title} icon="videocam-outline" variant="secondary" onPress={onFilm} />
        </View>

        <View style={{ gap: 14 }}>
          <Heading>{t.firstSteps}</Heading>
          {quest.firstSteps.map((step, index) => (
            <View key={index} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
              <View
                style={{
                  width: fs(30),
                  height: fs(30),
                  borderRadius: fs(15),
                  backgroundColor: colors.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 1,
                }}
              >
                <Txt size={14} weight="800" lead={1.1} color={colors.accent}>
                  {index + 1}
                </Txt>
              </View>
              <Txt size={16} color={colors.inkSoft} lead={1.5} style={{ flex: 1 }}>
                {pick(step, lang)}
              </Txt>
            </View>
          ))}
        </View>

        <View style={{ gap: 8 }}>
          <Heading>{t.packing}</Heading>
          <Txt size={16} color={colors.inkSoft} lead={1.6}>
            {pick(quest.packing, lang)}
          </Txt>
        </View>

        <View style={{ gap: 8 }}>
          <Heading>{t.logistics}</Heading>
          <Txt size={16} color={colors.inkSoft} lead={1.6}>
            {pick(quest.logistics, lang)}
          </Txt>
        </View>

        <View style={{ gap: 8 }}>
          <Heading>{t.goodToKnow}</Heading>
          <Txt size={16} color={colors.inkSoft} lead={1.6}>
            {pick(quest.goodToKnow, lang)}
          </Txt>
        </View>

        <Txt size={13} color={colors.muted} lead={1.5} style={{ paddingHorizontal: 4 }}>
          {t.disclaimer}
        </Txt>
      </ScrollView>

      <View
        style={{
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: 12,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          backgroundColor: colors.bg,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            onPress={() => toggleSaved(quest.id)}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? t.a11y.bookmarkRemove : t.a11y.bookmarkAdd}
            accessibilityState={{ selected: isSaved }}
            style={({ pressed }) => ({
              width: 54,
              height: 54,
              borderRadius: 999,
              backgroundColor: isSaved ? colors.accentSoft : colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={fs(22)} color={isSaved ? colors.accent : colors.ink} />
          </Pressable>
          <Pressable
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel={t.shareQuest}
            style={({ pressed }) => ({
              width: 54,
              height: 54,
              borderRadius: 999,
              backgroundColor: colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Ionicons name="share-outline" size={fs(22)} color={colors.ink} />
          </Pressable>
          <ActionButton label={t.planChallenge} icon="flag-outline" variant="secondary" labelSize={15} onPress={onChallenge} style={{ flex: 1, paddingHorizontal: 10 }} />
        </View>
        <ActionButton
          label={t.openInChallenge}
          icon="open-outline"
          disabled={!challengeSend.send.ok}
          onPress={() => {
            void challengeSend.open();
          }}
        />
      </View>
      <ChallengeFallback
        visible={challengeSend.fallbackOpen}
        webReady={challengeSend.webReady}
        onClose={challengeSend.closeFallback}
        onCopy={challengeSend.copyLink}
        onOpenWeb={challengeSend.openWeb}
      />
    </View>
  );
}
