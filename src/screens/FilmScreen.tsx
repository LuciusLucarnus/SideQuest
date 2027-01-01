// Quest film screen: one clip per quest day, up to 10 seconds, recorded or picked, played and exported.
// Reads the start date for day numbers, but never changes the quest or the preparation.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { ActionButton, Txt } from '../components';
import {
  backfillDates,
  checkNewClip,
  clipClock,
  dateKey,
  filmDateLabel,
  filmDateShort,
  filmStats,
  missingPastDays,
  normalizeClipDuration,
  playbackSteps,
  sourceLabel,
  todayDay,
  validSize,
  type FilmClip,
} from '../film';
import { pickFilmVideo, probeVideo, storeClipMedia } from '../filmMedia';
import { questName } from '../match';
import { ensurePrep, formatDate } from '../prep';
import { useApp } from '../state';
import type { Quest } from '../types';
import { FilmCamera } from './FilmCamera';
import { FilmPlayer } from './FilmPlayer';

type NoteTone = 'ok' | 'error';
type ClipOrigin = 'camera' | 'gallery';
type ClipInput = { uri: string; blob?: Blob | null; durationMs?: number; width?: number; height?: number; mimeType?: string };

// Long quests keep the catch-up lists short; the nearest days come first.
const LIST_LIMIT = 7;

function clipExt(mime: string | undefined, uri: string, origin: ClipOrigin): string {
  const lower = (mime ?? '').toLowerCase();
  if (lower.includes('webm')) return 'webm';
  if (lower.includes('quicktime')) return 'mov';
  if (lower.includes('mp4')) return 'mp4';
  const match = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(uri);
  if (match) return match[1].toLowerCase();
  if (origin === 'camera') return Platform.OS === 'web' ? 'webm' : 'mp4';
  return 'mp4';
}

function DayActions({ dayLabel, onCamera, onGallery }: { dayLabel: string; onCamera: () => void; onGallery: () => void }) {
  const { colors, t, fs } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable
        onPress={onCamera}
        accessibilityRole="button"
        accessibilityLabel={t.film.recordA11y(dayLabel)}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Ionicons name="videocam-outline" size={fs(20)} color={colors.ink} />
      </Pressable>
      <Pressable
        onPress={onGallery}
        accessibilityRole="button"
        accessibilityLabel={t.film.galleryA11y(dayLabel)}
        hitSlop={4}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Ionicons name="images-outline" size={fs(20)} color={colors.accentInk} />
      </Pressable>
    </View>
  );
}

export function FilmScreen({ quest }: { quest: Quest }) {
  const { colors, t, lang, fs, prep, films, addFilmClip, removeFilmClip } = useApp();
  const clips = useMemo(() => films[quest.id] ?? [], [films, quest.id]);
  const startDate = ensurePrep(prep[quest.id], quest).startDate;
  const [now, setNow] = useState(() => new Date());
  const today = dateKey(now);

  // The film keeps counting days while the screen stays open.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const stats = useMemo(() => filmStats(quest.days, startDate, clips, today), [quest.days, startDate, clips, today]);
  const days = stats.days;
  const steps = useMemo(() => playbackSteps(days, today), [days, today]);
  const progress = { recorded: stats.recorded, total: stats.total };
  const nowSlot = todayDay(days, today);
  const missingAll = missingPastDays(days);
  const missing = missingAll.slice(0, LIST_LIMIT);
  const hiddenMissing = missingAll.length - missing.length;
  const recordedPast = days.filter((day) => day.clip !== null && day.date !== today);
  const backfillAll = backfillDates(quest.days, startDate, clips, today);
  const backfill = backfillAll.slice(0, LIST_LIMIT);
  const hiddenBackfill = backfillAll.length - backfill.length;
  const clipSteps = steps.filter((step) => step.kind === 'clip');
  const hasPast = days.some((day) => day.date < today && (day.clip !== null || day.status === 'missing'));

  const [cameraDate, setCameraDate] = useState<string | null>(null);
  const [player, setPlayer] = useState<'play' | 'end' | null>(null);
  const [note, setNote] = useState<{ text: string; tone: NoteTone } | null>(null);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (noteTimer.current) clearTimeout(noteTimer.current);
    },
    [],
  );

  const flash = (text: string, tone: NoteTone = 'ok') => {
    setNote({ text, tone });
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 3500);
  };

  const labelForDate = (date: string): string => {
    const slot = days.find((item) => item.date === date);
    if (slot) return t.film.day(slot.day);
    if (backfill.includes(date)) return t.film.day(1);
    return filmDateShort(date, lang);
  };

  const clipMeta = (clip: FilmClip): string => {
    const resolution = validSize(clip.width, clip.height) ? sourceLabel({ width: clip.width, height: clip.height }) : t.film.resolutionUnknown;
    const origin = clip.origin === 'camera' ? t.film.originCamera : t.film.originGallery;
    return t.film.metaLine(clipClock(clip.durationMs), resolution, origin);
  };

  const saveClip = async (date: string, input: ClipInput, origin: ClipOrigin): Promise<boolean> => {
    const list = films[quest.id] ?? [];
    const probe = await probeVideo(input.uri);
    const durationMs = probe?.durationMs || input.durationMs || 0;
    const width = probe?.width || input.width || 0;
    const height = probe?.height || input.height || 0;
    const check = checkNewClip(list, date, durationMs, true);
    const label = labelForDate(date);
    if (check === 'too-long') {
      flash(t.film.tooLong, 'error');
      return false;
    }
    if (check !== 'ok') {
      flash(t.film.galleryFailed, 'error');
      return false;
    }
    const id = `fc-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    try {
      const stored = await storeClipMedia(id, { uri: input.uri, blob: input.blob, ext: clipExt(input.mimeType, input.uri, origin) });
      const replaced = list.some((clip) => clip.date === date);
      addFilmClip(quest.id, {
        id,
        date,
        uri: stored.uri,
        durationMs: normalizeClipDuration(durationMs),
        width: Math.round(width),
        height: Math.round(height),
        origin,
        addedAt: Date.now(),
      });
      flash(replaced ? t.film.replaced(label) : t.film.saved(label));
      return true;
    } catch {
      flash(t.film.galleryFailed, 'error');
      return false;
    }
  };

  const pickFor = async (date: string) => {
    try {
      const picked = await pickFilmVideo();
      if (!picked) return;
      await saveClip(date, { uri: picked.uri, blob: picked.blob, durationMs: picked.durationMs, width: picked.width, height: picked.height }, 'gallery');
    } catch {
      flash(t.film.galleryFailed, 'error');
    }
  };

  const handleRecorded = async (clip: { uri: string; blob?: Blob | null; durationMs: number; mimeType?: string }) => {
    if (!cameraDate) return;
    const ok = await saveClip(cameraDate, clip, 'camera');
    if (ok) setCameraDate(null);
  };

  const todayClip = nowSlot?.clip ?? null;
  const todayLabel = nowSlot ? t.film.day(nowSlot.day) : '';
  const startLater = !!startDate && startDate > today;

  const trashButton = (label: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Ionicons name="trash-outline" size={fs(20)} color={colors.ink} />
    </Pressable>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 36, gap: 16 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 6, paddingTop: 4 }}>
          <Txt size={12} weight="800" color={colors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
            {t.film.entryEyebrow}
          </Txt>
          <Txt size={32} weight="800" lead={1.1} style={{ letterSpacing: -1 }}>
            {t.film.title}
          </Txt>
          <Txt size={15} color={colors.muted} lead={1.4}>
            {questName(quest, lang)}
          </Txt>
        </View>

        {note ? (
          <View
            accessibilityLiveRegion="polite"
            style={{ backgroundColor: note.tone === 'error' ? colors.surfaceAlt : colors.accentSoft, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12 }}
          >
            <Txt size={14} weight="700" color={note.tone === 'error' ? colors.danger : colors.accent} lead={1.4}>
              {note.text}
            </Txt>
          </View>
        ) : null}

        <View style={{ backgroundColor: colors.surface, borderRadius: 24, padding: 18 }}>
          <Txt size={16} weight="600" lead={1.5}>
            {t.film.entryNote}
          </Txt>
        </View>

        <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
            <Txt size={26} weight="800" lead={1.15} style={{ letterSpacing: -0.6, flexShrink: 1 }}>
              {t.film.progress(progress.recorded, progress.total)}
            </Txt>
            <Txt size={14} weight="600" color={colors.muted}>
              {t.film.clipCount(progress.recorded)}
            </Txt>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {days.map((day) => (
              <View
                key={day.day}
                style={{
                  width: fs(10),
                  height: fs(10),
                  borderRadius: 999,
                  backgroundColor: day.clip ? colors.accent : day.status === 'upcoming' ? colors.line : day.status === 'today' ? 'transparent' : colors.surfaceAlt,
                  borderWidth: day.status === 'today' && !day.clip ? 2 : 0,
                  borderColor: colors.accent,
                }}
              />
            ))}
          </View>
          <View style={{ gap: 10 }}>
            <ActionButton label={t.film.play} icon="play" disabled={clipSteps.length === 0} onPress={() => setPlayer('play')} />
            <ActionButton label={t.film.quality} icon="download-outline" variant="secondary" disabled={clipSteps.length === 0} onPress={() => setPlayer('end')} />
          </View>
          {clipSteps.length === 0 ? (
            <Txt size={14} color={colors.muted} lead={1.45}>
              {t.film.playNeedsClip}
            </Txt>
          ) : null}
        </View>

        {nowSlot ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 12 }}>
            <View style={{ gap: 4 }}>
              <Txt size={12} weight="800" color={colors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
                {t.film.today}
              </Txt>
              <Txt size={24} weight="800" lead={1.15} style={{ letterSpacing: -0.5 }}>
                {t.film.todayHeading(todayLabel)}
              </Txt>
              <Txt size={14} weight={600} color={colors.muted}>
                {filmDateLabel(nowSlot.date, lang)}
              </Txt>
            </View>
            {todayClip ? (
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
                  <Ionicons name="checkmark" size={fs(22)} color={colors.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt size={16} weight="800">
                    {t.film.todayRecorded}
                  </Txt>
                  <Txt size={13} weight={600} color={colors.muted}>
                    {clipMeta(todayClip)}
                  </Txt>
                </View>
                {trashButton(t.film.removeClip(todayLabel), () => removeFilmClip(quest.id, nowSlot.date))}
              </View>
            ) : (
              <>
                <Txt size={15} color={colors.inkSoft} lead={1.45}>
                  {t.film.todayEmpty}
                </Txt>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <ActionButton
                    label={t.film.record}
                    icon="videocam"
                    labelSize={15}
                    onPress={() => setCameraDate(nowSlot.date)}
                    style={{ flex: 1, paddingHorizontal: 10 }}
                  />
                  <ActionButton
                    label={t.film.gallery}
                    icon="images-outline"
                    variant="secondary"
                    labelSize={15}
                    onPress={() => {
                      void pickFor(nowSlot.date);
                    }}
                    style={{ flex: 1, paddingHorizontal: 10 }}
                  />
                </View>
              </>
            )}
          </View>
        ) : (
          <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 6 }}>
            <Txt size={12} weight="800" color={colors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }}>
              {t.film.today}
            </Txt>
            <Txt size={15} weight={600} color={colors.inkSoft} lead={1.45}>
              {startLater && startDate ? t.film.todayFuture(formatDate(startDate, lang)) : t.film.todayEnded}
            </Txt>
          </View>
        )}

        {stats.outside.length > 0 ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 12 }}>
            <View style={{ gap: 4 }}>
              <Txt size={21} weight="800" lead={1.2} style={{ letterSpacing: -0.4 }}>
                {t.film.outsideTitle}
              </Txt>
              <Txt size={14} color={colors.muted} lead={1.45}>
                {t.film.outsideHint}
              </Txt>
            </View>
            {stats.outside.map((clip) => (
              <View key={clip.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <Txt size={16} weight="800">
                    {filmDateShort(clip.date, lang)}
                  </Txt>
                  <Txt size={13} weight={600} color={colors.muted} lead={1.4}>
                    {clipMeta(clip)}
                  </Txt>
                </View>
                {trashButton(t.film.removeClip(filmDateShort(clip.date, lang)), () => removeFilmClip(quest.id, clip.date))}
              </View>
            ))}
          </View>
        ) : null}

        {hasPast || backfill.length > 0 ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 12 }}>
            <View style={{ gap: 4 }}>
              <Txt size={21} weight="800" lead={1.2} style={{ letterSpacing: -0.4 }}>
                {t.film.pastTitle}
              </Txt>
              {missing.length > 0 ? (
                <Txt size={14} color={colors.muted} lead={1.45}>
                  {t.film.pastHint}
                </Txt>
              ) : null}
            </View>
            {missing.length === 0 ? (
              <Txt size={15} weight={600} color={colors.muted} lead={1.45}>
                {t.film.pastEmpty}
              </Txt>
            ) : null}
            {missing.map((day) => (
              <View key={day.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1, gap: 1 }}>
                  <Txt size={16} weight="800">
                    {t.film.day(day.day)}
                  </Txt>
                  <Txt size={13} weight={600} color={colors.muted}>
                    {filmDateShort(day.date, lang)}
                  </Txt>
                </View>
                <DayActions
                  dayLabel={t.film.day(day.day)}
                  onCamera={() => setCameraDate(day.date)}
                  onGallery={() => {
                    void pickFor(day.date);
                  }}
                />
              </View>
            ))}
            {hiddenMissing > 0 ? (
              <Txt size={14} weight={600} color={colors.muted}>
                {t.film.moreDays(hiddenMissing)}
              </Txt>
            ) : null}
            {backfill.length > 0 ? (
              <View
                style={{
                  gap: 10,
                  borderTopWidth: missing.length > 0 ? 1 : 0,
                  borderTopColor: colors.line,
                  paddingTop: missing.length > 0 ? 12 : 0,
                }}
              >
                <View style={{ gap: 4 }}>
                  <Txt size={17} weight="800" style={{ letterSpacing: -0.2 }}>
                    {t.film.backfillTitle}
                  </Txt>
                  <Txt size={14} color={colors.muted} lead={1.45}>
                    {t.film.backfillHint}
                  </Txt>
                </View>
                {backfill.map((date) => (
                  <View key={date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Txt size={15} weight="700">
                        {filmDateShort(date, lang)}
                      </Txt>
                    </View>
                    <DayActions
                      dayLabel={filmDateShort(date, lang)}
                      onCamera={() => setCameraDate(date)}
                      onGallery={() => {
                        void pickFor(date);
                      }}
                    />
                  </View>
                ))}
                {hiddenBackfill > 0 ? (
                  <Txt size={14} weight={600} color={colors.muted}>
                    {t.film.moreDays(hiddenBackfill)}
                  </Txt>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {recordedPast.length > 0 ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: 26, padding: 20, gap: 12 }}>
            <Txt size={21} weight="800" lead={1.2} style={{ letterSpacing: -0.4 }}>
              {t.film.recordedTitle}
            </Txt>
            {recordedPast.map((day) => {
              const clip = day.clip;
              if (!clip) return null;
              return (
                <View key={day.date} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View
                    style={{
                      width: fs(34),
                      height: fs(34),
                      borderRadius: fs(17),
                      backgroundColor: colors.accentSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="checkmark" size={fs(18)} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Txt size={16} weight="800">
                      {t.film.day(day.day)}
                    </Txt>
                    <Txt size={13} weight={600} color={colors.muted} lead={1.4}>
                      {filmDateShort(day.date, lang)} · {clipMeta(clip)}
                    </Txt>
                  </View>
                  {trashButton(t.film.removeClip(t.film.day(day.day)), () => removeFilmClip(quest.id, day.date))}
                </View>
              );
            })}
          </View>
        ) : null}

        <Txt size={13} color={colors.muted} lead={1.5} style={{ paddingHorizontal: 4 }}>
          {t.film.note}
        </Txt>
      </ScrollView>

      {cameraDate ? (
        <FilmCamera
          key={cameraDate}
          dayLabel={labelForDate(cameraDate)}
          dateLabel={filmDateLabel(cameraDate, lang)}
          onClose={() => setCameraDate(null)}
          onClip={handleRecorded}
          onPickGallery={() => {
            const date = cameraDate;
            setCameraDate(null);
            if (date) void pickFor(date);
          }}
        />
      ) : null}

      {player ? (
        <FilmPlayer quest={quest} clips={clips} steps={steps} initialFinished={player === 'end'} onClose={() => setPlayer(null)} />
      ) : null}
    </View>
  );
}
