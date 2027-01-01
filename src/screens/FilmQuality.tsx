// Quality picker for the finished film: four tiers, honest upscale notes, one-time paywall and export.
// The purchase state is local (no real payment yet). 720p always downloads for free.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Txt } from '../components';
import { FILM_EXPORT_SUPPORTED, deliverFilm, exportFilm, shareFilmFile } from '../filmExport';
import {
  FILM_TIERS,
  filmDateLabel,
  filmFileName,
  filmProgress,
  filmSource,
  tier,
  tierSize,
  tierState,
  upscaleInfo,
  usd,
  type FilmClip,
  type FilmStep,
  type QualityKey,
} from '../film';
import { questName } from '../match';
import { useApp } from '../state';
import { filmColors } from '../theme';
import type { Quest } from '../types';
import { FilmButton } from './FilmUi';

type ExportState =
  | { status: 'idle' }
  | { status: 'running'; tier: QualityKey; done: number; total: number }
  | { status: 'done'; tier: QualityKey; fileName: string }
  | { status: 'error'; tier: QualityKey; reason: 'failed' | 'unsupported' };

export function FilmQuality({ quest, clips, steps }: { quest: Quest; clips: FilmClip[]; steps: FilmStep[] }) {
  const { t, lang, fs, filmBuys, buyFilmTier, setFilmBuysForTest } = useApp();
  const purchased = filmBuys[quest.id];
  const [payTier, setPayTier] = useState<QualityKey | null>(null);
  const [exportState, setExportState] = useState<ExportState>({ status: 'idle' });
  const [note, setNote] = useState<string | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const cancelRef = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelRef.current = true;
    };
  }, []);

  const clipSteps = useMemo(() => steps.filter((step): step is Extract<FilmStep, { kind: 'clip' }> => step.kind === 'clip'), [steps]);
  const orderedClips = useMemo(() => clipSteps.map((step) => step.clip), [clipSteps]);
  const sourceClips = orderedClips.length > 0 ? orderedClips : clips;
  const source = useMemo(() => filmSource(sourceClips), [sourceClips]);
  const progress = filmProgress(quest.days, orderedClips);
  const title = questName(quest, lang);
  const running = exportState.status === 'running';

  const exportLabels = useMemo(
    () => ({
      brand: t.appName,
      introKicker: t.film.introKicker,
      introTitle: title,
      introMeta: t.film.exportMeta(clipSteps.length, progress.recorded, progress.total),
      dayLabel: t.film.day,
      dateLabel: (date: string) => filmDateLabel(date, lang),
      gapTitle: (day: number) => t.film.missingTitle(t.film.day(day)),
      gapSub: t.film.missingSub,
      outroTitle: title,
      outroSub: t.film.exportMeta(clipSteps.length, progress.recorded, progress.total),
    }),
    [t, lang, title, clipSteps.length, progress.recorded, progress.total],
  );

  const startExport = async (key: QualityKey) => {
    if (running || !FILM_EXPORT_SUPPORTED) return;
    cancelRef.current = false;
    blobRef.current = null;
    setNote(null);
    setExportState({ status: 'running', tier: key, done: 0, total: steps.length });
    const result = await exportFilm({
      steps,
      tier: key,
      labels: exportLabels,
      onProgress: (done, total) => {
        if (mounted.current) setExportState({ status: 'running', tier: key, done, total });
      },
      cancelled: () => cancelRef.current,
    });
    if (!mounted.current) return;
    if (result.ok) {
      const fileName = filmFileName(title, key, result.ext);
      blobRef.current = result.blob;
      deliverFilm(result.blob, fileName);
      setExportState({ status: 'done', tier: key, fileName });
      return;
    }
    if (result.reason === 'cancelled') {
      setExportState({ status: 'idle' });
      return;
    }
    setExportState({ status: 'error', tier: key, reason: result.reason });
  };

  const share = async () => {
    if (exportState.status !== 'done' || !blobRef.current) return;
    const outcome = await shareFilmFile(blobRef.current, exportState.fileName, title);
    if (outcome === 'shared') setNote(t.film.exportShared);
    else if (outcome === 'unavailable') setNote(t.film.exportShareUnavailable);
  };

  const buy = (key: QualityKey) => {
    buyFilmTier(quest.id, key);
    setPayTier(null);
    setNote(t.film.payDone(tier(key).label));
  };

  const unlockAll = () => {
    setFilmBuysForTest(quest.id, ['1080p', '1440p', '4K']);
    setNote(t.film.testUnlocked);
  };

  const resetPurchases = () => {
    setFilmBuysForTest(quest.id, null);
    setPayTier(null);
    setNote(t.film.testResetDone);
  };

  const payItem = payTier ? tier(payTier) : null;
  const payInfo = payTier ? upscaleInfo(payTier, sourceClips) : null;

  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <Txt size={22} weight="800" color={filmColors.ink} lead={1.2} style={{ letterSpacing: -0.4 }}>
          {t.film.qualityTitle}
        </Txt>
        <Txt size={15} weight={600} color={filmColors.soft} lead={1.45}>
          {t.film.qualityIntro}
        </Txt>
      </View>

      {note ? (
        <View accessibilityLiveRegion="polite">
          <Txt size={14} weight="700" color={filmColors.accent} lead={1.4}>
            {note}
          </Txt>
        </View>
      ) : null}

      {exportState.status === 'running' ? (
        <View style={{ backgroundColor: filmColors.surface, borderRadius: 22, padding: 16, gap: 10 }} accessibilityLiveRegion="polite">
          <Txt size={15} weight="800" color={filmColors.ink}>
            {exportState.done > 0 ? t.film.exporting(exportState.done, exportState.total) : t.film.exportingIntro}
          </Txt>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: filmColors.surfaceAlt }}>
            <View
              style={{
                height: 8,
                borderRadius: 4,
                backgroundColor: filmColors.accent,
                width: `${Math.max(4, Math.round((exportState.done / Math.max(1, exportState.total)) * 100))}%`,
              }}
            />
          </View>
          <Txt size={13} color={filmColors.muted} lead={1.4}>
            {t.film.exportWait}
          </Txt>
          <FilmButton
            label={t.film.exportCancel}
            variant="secondary"
            labelSize={14}
            onPress={() => {
              cancelRef.current = true;
            }}
          />
        </View>
      ) : null}

      {exportState.status === 'done' ? (
        <View style={{ backgroundColor: filmColors.accentSoft, borderRadius: 22, padding: 16, gap: 12 }} accessibilityLiveRegion="polite">
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Ionicons name="checkmark-circle" size={fs(20)} color={filmColors.accent} style={{ marginTop: 1 }} />
            <Txt size={15} weight={700} color={filmColors.ink} lead={1.4} style={{ flex: 1 }}>
              {t.film.exportReady(exportState.fileName, tier(exportState.tier).label)}
            </Txt>
          </View>
          <FilmButton
            label={t.film.exportShare}
            icon="share-social-outline"
            labelSize={15}
            onPress={() => {
              void share();
            }}
          />
          <FilmButton
            label={t.film.exportAgain}
            icon="download-outline"
            variant="secondary"
            labelSize={15}
            onPress={() => {
              if (exportState.status === 'done' && blobRef.current) deliverFilm(blobRef.current, exportState.fileName);
            }}
          />
        </View>
      ) : null}

      {exportState.status === 'error' ? (
        <View style={{ backgroundColor: filmColors.surfaceAlt, borderRadius: 22, padding: 16 }} accessibilityLiveRegion="polite">
          <Txt size={15} weight={700} color={filmColors.ink} lead={1.4}>
            {exportState.reason === 'unsupported' ? t.film.exportUnsupported : t.film.exportFailed}
          </Txt>
        </View>
      ) : null}

      {payItem ? (
        <View style={{ backgroundColor: filmColors.surface, borderRadius: 26, padding: 20, gap: 14 }}>
          <Pressable
            onPress={() => setPayTier(null)}
            accessibilityRole="button"
            accessibilityLabel={t.film.payClose}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 44, opacity: pressed ? 0.65 : 1 })}
          >
            <Ionicons name="chevron-back" size={fs(18)} color={filmColors.soft} />
            <Txt size={15} weight={700} color={filmColors.soft}>
              {t.film.payClose}
            </Txt>
          </Pressable>

          <View style={{ gap: 4 }}>
            <Txt size={26} weight="800" color={filmColors.ink} lead={1.15} style={{ letterSpacing: -0.5 }}>
              {t.film.payTitle(payItem.label)}
            </Txt>
            <Txt size={15} weight={600} color={filmColors.soft}>
              {t.film.payOneTime}
            </Txt>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <Txt size={44} weight="800" color={filmColors.ink} lead={1.05} style={{ letterSpacing: -1.2 }}>
              {usd(payItem.priceUsd)}
            </Txt>
            <Txt size={14} weight={600} color={filmColors.muted}>
              {payInfo
                ? `${payInfo.output.width} × ${payInfo.output.height}`
                : `${tierSize(payItem.key, 'landscape').width} × ${tierSize(payItem.key, 'landscape').height}`}
            </Txt>
          </View>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <Ionicons name="checkmark" size={fs(18)} color={filmColors.accent} style={{ marginTop: 2 }} />
            <Txt size={15} weight={600} color={filmColors.soft} lead={1.45} style={{ flex: 1 }}>
              {t.film.payIncludes}
            </Txt>
          </View>

          {payInfo?.upscaled ? (
            <View style={{ backgroundColor: filmColors.accentSoft, borderRadius: 18, padding: 14 }}>
              <Txt size={15} weight={600} color={filmColors.ink} lead={1.45}>
                {t.film.upscaleLong(
                  payInfo.source.label,
                  Math.round(payInfo.source.size.width),
                  Math.round(payInfo.source.size.height),
                  payInfo.tier.label,
                  payInfo.output.width,
                  payInfo.output.height,
                )}
              </Txt>
            </View>
          ) : null}

          <View style={{ backgroundColor: filmColors.surfaceAlt, borderRadius: 18, padding: 14 }}>
            <Txt size={14} weight={500} color={filmColors.soft} lead={1.45}>
              {t.film.payTestNote}
            </Txt>
          </View>

          <FilmButton label={t.film.payConfirm(usd(payItem.priceUsd))} icon="lock-open-outline" onPress={() => buy(payItem.key)} />
          <FilmButton label={t.film.payClose} variant="secondary" onPress={() => setPayTier(null)} />
        </View>
      ) : (
        <>
          <View style={{ backgroundColor: filmColors.surface, borderRadius: 22, padding: 16, gap: 4 }}>
            <Txt size={11} weight="700" color={filmColors.muted} style={{ letterSpacing: 0.9, textTransform: 'uppercase' }}>
              {t.film.sourceLabel}
            </Txt>
            <Txt size={16} weight="800" color={filmColors.ink} lead={1.35}>
              {source ? t.film.sourceValue(source.label, Math.round(source.size.width), Math.round(source.size.height)) : t.film.sourceUnknown}
            </Txt>
          </View>

          {!FILM_EXPORT_SUPPORTED ? (
            <View style={{ backgroundColor: filmColors.surfaceAlt, borderRadius: 18, padding: 14 }}>
              <Txt size={14} weight={500} color={filmColors.soft} lead={1.45}>
                {t.film.exportNative}
              </Txt>
            </View>
          ) : null}

          {FILM_TIERS.map((item) => {
            const state = tierState(purchased, item.key);
            const info = upscaleInfo(item.key, sourceClips);
            const dims = info ? info.output : tierSize(item.key, 'landscape');
            const exporting = exportState.status === 'running' && exportState.tier === item.key;
            return (
              <View key={item.key} style={{ backgroundColor: filmColors.surface, borderRadius: 22, padding: 16, gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt size={20} weight="800" color={filmColors.ink} lead={1.2} style={{ letterSpacing: -0.2 }}>
                      {item.label}
                    </Txt>
                    <Txt size={13} weight={600} color={filmColors.muted}>
                      {`${dims.width} × ${dims.height}`}
                    </Txt>
                  </View>
                  {state === 'free' ? (
                    <Txt size={16} weight="800" color={filmColors.accent}>
                      {t.film.free}
                    </Txt>
                  ) : null}
                  {state === 'owned' ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons name="checkmark-circle" size={fs(17)} color={filmColors.accent} />
                      <Txt size={15} weight="800" color={filmColors.accent}>
                        {t.film.owned}
                      </Txt>
                    </View>
                  ) : null}
                  {state === 'included' ? (
                    <Txt size={14} weight={700} color={filmColors.soft}>
                      {t.film.included}
                    </Txt>
                  ) : null}
                  {state === 'locked' ? (
                    <Txt size={20} weight="800" color={filmColors.ink}>
                      {usd(item.priceUsd)}
                    </Txt>
                  ) : null}
                </View>

                {info?.upscaled ? (
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                    <Ionicons name="information-circle-outline" size={fs(16)} color={filmColors.accent} style={{ marginTop: 2 }} />
                    <Txt size={13} weight={600} color={filmColors.soft} lead={1.42} style={{ flex: 1 }}>
                      {t.film.upscaleShort}
                    </Txt>
                  </View>
                ) : null}

                {FILM_EXPORT_SUPPORTED ? (
                  state === 'locked' ? (
                    <FilmButton
                      label={t.film.buy(usd(item.priceUsd))}
                      icon="pricetag-outline"
                      variant="secondary"
                      labelSize={15}
                      disabled={running}
                      onPress={() => {
                        setPayTier(item.key);
                        setNote(null);
                      }}
                    />
                  ) : (
                    <FilmButton
                      label={exporting ? t.film.exportingIntro : t.film.download}
                      icon={exporting ? 'hourglass-outline' : 'download-outline'}
                      variant={state === 'free' ? 'primary' : 'secondary'}
                      labelSize={15}
                      disabled={running}
                      onPress={() => {
                        void startExport(item.key);
                      }}
                    />
                  )
                ) : null}
              </View>
            );
          })}
        </>
      )}

      <View style={{ gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: filmColors.line }}>
        <Txt size={11} weight="800" color={filmColors.muted} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>
          {t.film.testMode}
        </Txt>
        <Txt size={13} weight={500} color={filmColors.muted} lead={1.45}>
          {t.film.testHint}
        </Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <FilmButton label={t.film.testUnlockAll} variant="secondary" labelSize={13} disabled={running} onPress={unlockAll} style={{ minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 }} />
          <FilmButton label={t.film.testReset} variant="secondary" labelSize={13} disabled={running} onPress={resetPurchases} style={{ minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 }} />
        </View>
      </View>
    </View>
  );
}
