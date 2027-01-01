// Film player: plays all clips of a quest in order, notes missing days and ends in the quality picker.
// Fixed cinema palette, so the film looks the same in light and dark theme.
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, SafeAreaView, ScrollView, View } from 'react-native';
import { Txt } from '../components';
import { FilmClipVideo } from '../filmClipVideo';
import { clampDuration, filmDateLabel, filmProgress, type FilmClip, type FilmStep } from '../film';
import { questName } from '../match';
import { useApp } from '../state';
import { filmColors } from '../theme';
import type { Quest } from '../types';
import { FilmQuality } from './FilmQuality';
import { FilmButton, FilmRoundButton, FilmTag } from './FilmUi';

const GAP_MS = 1500;

export function FilmPlayer({
  quest,
  clips,
  steps,
  initialFinished = false,
  onClose,
}: {
  quest: Quest;
  clips: FilmClip[];
  steps: FilmStep[];
  initialFinished?: boolean;
  onClose: () => void;
}) {
  const { t, lang } = useApp();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!initialFinished);
  const [finished, setFinished] = useState(initialFinished);

  const safeIndex = Math.min(index, Math.max(0, steps.length - 1));
  const step = steps.length > 0 ? steps[safeIndex] : null;
  const clipCount = steps.filter((item) => item.kind === 'clip').length;
  const missingCount = steps.length - clipCount;
  const title = questName(quest, lang);
  const progress = filmProgress(quest.days, clips);
  const clipIndex = steps.slice(0, safeIndex + 1).filter((item) => item.kind === 'clip').length;

  const advance = useCallback(() => {
    if (safeIndex + 1 < steps.length) setIndex(safeIndex + 1);
    else {
      setFinished(true);
      setPlaying(false);
    }
  }, [safeIndex, steps.length]);

  // Missing days hold for a moment, then the film moves on to the next day.
  useEffect(() => {
    if (finished || !step || step.kind !== 'missing' || !playing) return;
    const timer = setTimeout(advance, GAP_MS);
    return () => clearTimeout(timer);
  }, [finished, step, playing, advance]);

  const replay = () => {
    setIndex(0);
    setFinished(false);
    setPlaying(true);
  };

  const skipEnd = () => {
    setFinished(true);
    setPlaying(false);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: filmColors.bg }}>
        <SafeAreaView style={{ flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8 }}>
            <FilmRoundButton icon="close" onPress={onClose} label={t.close} />
            <View style={{ flex: 1, gap: 1 }}>
              <Txt size={11} weight="800" color={filmColors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }} numberOfLines={1}>
                {t.film.playerTitle}
              </Txt>
              <Txt size={16} weight="700" color={filmColors.ink} numberOfLines={1}>
                {title}
              </Txt>
            </View>
            {!finished ? <FilmRoundButton icon="play-skip-forward" onPress={skipEnd} label={t.film.skipEnd} /> : null}
          </View>

          {finished || !step ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 36, gap: 16 }} showsVerticalScrollIndicator={false}>
              <View style={{ backgroundColor: filmColors.surface, borderRadius: 26, padding: 22, gap: 8, alignItems: 'flex-start' }}>
                <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: filmColors.accent }} />
                <Txt size={26} weight="800" color={filmColors.ink} lead={1.15} style={{ letterSpacing: -0.5 }}>
                  {t.film.finishedTitle}
                </Txt>
                <Txt size={15} weight={600} color={filmColors.soft} lead={1.45}>
                  {t.film.finishedSub(clipCount, missingCount)}
                </Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, alignSelf: 'stretch' }}>
                  <FilmButton label={t.film.replay} icon="refresh" variant="secondary" labelSize={15} onPress={replay} style={{ flexGrow: 1 }} />
                </View>
              </View>
              <FilmQuality quest={quest} clips={clips} steps={steps} />
            </ScrollView>
          ) : (
            <>
              <View style={{ flex: 1, backgroundColor: '#000' }}>
                {step.kind === 'clip' ? (
                  <>
                    <FilmClipVideo key={step.clip.id} uri={step.clip.uri} playing={playing} onEnded={advance} />
                    <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 16 }}>
                      <FilmTag dayText={t.film.day(step.day)} dateText={filmDateLabel(step.date, lang)} />
                    </View>
                  </>
                ) : (
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }}>
                    <Txt size={13} weight="800" color={filmColors.accent} style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>
                      {t.film.day(step.day)}
                    </Txt>
                    <Txt size={28} weight="800" color={filmColors.ink} lead={1.15} style={{ textAlign: 'center', letterSpacing: -0.5 }}>
                      {t.film.missingTitle(t.film.day(step.day))}
                    </Txt>
                    <Txt size={15} weight={600} color={filmColors.muted} style={{ textAlign: 'center' }}>
                      {t.film.missingSub}
                    </Txt>
                  </View>
                )}
              </View>

              <View style={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 12, gap: 14 }}>
                <View style={{ flexDirection: 'row', gap: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  {steps.map((item, i) => {
                    const weight = item.kind === 'clip' ? Math.max(1, clampDuration(item.clip.durationMs) / 1000) : 1.2;
                    const color =
                      i === safeIndex
                        ? filmColors.accent
                        : i < safeIndex
                          ? item.kind === 'clip'
                            ? 'rgba(79, 227, 180, 0.5)'
                            : filmColors.muted
                          : filmColors.surfaceAlt;
                    return <View key={`${item.kind}-${item.day}`} style={{ flex: weight, height: 6, borderRadius: 3, backgroundColor: color }} />;
                  })}
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt size={17} weight="800" color={filmColors.ink} lead={1.25} numberOfLines={1}>
                      {t.film.dayOf(step.day, progress.total)}
                    </Txt>
                    <Txt size={14} weight={600} color={filmColors.muted} numberOfLines={1}>
                      {step.kind === 'clip' ? `${t.film.clipOf(clipIndex, clipCount)} · ${filmDateLabel(step.date, lang)}` : filmDateLabel(step.date, lang)}
                    </Txt>
                  </View>
                  <Pressable
                    onPress={() => setPlaying((value) => !value)}
                    accessibilityRole="button"
                    accessibilityLabel={playing ? t.film.pause : t.film.resume}
                    style={({ pressed }) => ({
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      backgroundColor: filmColors.accent,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: pressed ? 0.75 : 1,
                    })}
                  >
                    <Ionicons name={playing ? 'pause' : 'play'} size={28} color={filmColors.accentInk} style={playing ? undefined : { marginLeft: 3 }} />
                  </Pressable>
                </View>
              </View>
            </>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
