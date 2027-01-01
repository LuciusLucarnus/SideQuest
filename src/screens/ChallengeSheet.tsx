import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { challengeToText } from '../challenge';
import { ActionButton, IconButton, Txt } from '../components';
import { shareOrCopy } from '../share';
import { useApp } from '../state';
import type { Quest } from '../types';
import { useChallengeSend } from '../useChallengeSend';
import { ChallengeFallback } from './ChallengeFallback';

function Field({ label, value }: { label: string; value: string }) {
  const { colors } = useApp();
  return (
    <View style={{ gap: 3 }}>
      <Txt size={11} weight="800" color={colors.muted} lead={1.3} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
        {label}
      </Txt>
      <Txt size={16} weight="600" lead={1.45}>
        {value}
      </Txt>
    </View>
  );
}

export function ChallengeSheet({ quest, onClose }: { quest: Quest | null; onClose: () => void }) {
  const { colors, t, lang } = useApp();
  const { send, open, openWeb, copyLink, shareLink, fallbackOpen, closeFallback, webReady } = useChallengeSend(quest, lang);
  const text = useMemo(() => (send.ok ? challengeToText(send.payload, t) : ''), [send, t]);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const flash = (message: string) => {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2000);
  };

  const copyText = async (value: string) => {
    try {
      await Clipboard.setStringAsync(value);
      flash(t.copied);
    } catch {
      flash(t.copyFailed);
    }
  };

  const onCopyLink = async () => {
    flash((await copyLink()) ? t.linkCopied : t.copyFailed);
  };

  const onShareLink = async () => {
    if (!send.ok) return;
    const result = await shareLink(send.payload.title);
    if (result === 'shared') flash(t.shared);
    else if (result === 'copied') flash(t.linkCopied);
  };

  const shareTemplate = async () => {
    if (!send.ok) return;
    const result = await shareOrCopy(send.payload.title, text);
    if (result === 'copied') flash(t.copied);
    else if (result === 'shared') flash(t.shared);
  };

  const problem = send.ok
    ? ''
    : send.reason === 'no-quest'
      ? t.challengeNoQuest
      : send.reason === 'goal' || send.reason === 'unit'
        ? t.challengeMissingGoal
        : send.reason === 'tasks'
          ? t.challengeMissingTasks
          : t.challengeIncomplete;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={fallbackOpen ? closeFallback : onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel={t.close} />
        <View
          style={{
            width: '100%',
            maxWidth: 640,
            maxHeight: '90%',
            alignSelf: 'center',
            backgroundColor: colors.surface,
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 10 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt size={24} weight="800" style={{ letterSpacing: -0.6 }}>
                {t.challengeTitle}
              </Txt>
              <Txt size={14} color={colors.muted} lead={1.45}>
                {t.challengeIntro}
              </Txt>
            </View>
            <IconButton name="close" onPress={onClose} label={t.close} />
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16, gap: 14 }} showsVerticalScrollIndicator={false}>
            {send.ok ? (
              <View
                style={{
                  backgroundColor: colors.bg,
                  borderRadius: 22,
                  padding: 18,
                  gap: 12,
                }}
              >
                <Field label={t.fieldName} value={send.payload.title} />
                <Field label={t.fieldDuration} value={t.challengeDays(send.payload.durationDays)} />
                <Field label={t.fieldTracking} value={t.challengeTracking[send.payload.tracking]} />
                {send.payload.goal !== undefined ? <Field label={t.fieldGoal} value={send.payload.goal} /> : null}
                {send.payload.unit !== undefined ? <Field label={t.fieldUnit} value={send.payload.unit} /> : null}
                <View style={{ gap: 6 }}>
                  <Txt size={11} weight="800" color={colors.muted} lead={1.3} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
                    {t.fieldTasks}
                  </Txt>
                  {send.payload.tasks.map((task, index) => (
                    <View key={index} style={{ flexDirection: 'row', gap: 8 }}>
                      <Txt size={15} weight="700" color={colors.accent} lead={1.5}>
                        {index + 1}.
                      </Txt>
                      <Txt size={15} color={colors.inkSoft} style={{ flex: 1 }}>
                        {task}
                      </Txt>
                    </View>
                  ))}
                </View>
                <Field label={t.fieldProof} value={t.challengeProof[send.payload.proof]} />
              </View>
            ) : null}

            <View style={{ gap: 10 }}>
              <ActionButton
                label={t.copyLink}
                icon="link-outline"
                variant="secondary"
                disabled={!send.ok}
                onPress={() => {
                  void onCopyLink();
                }}
              />
              <ActionButton
                label={t.shareLink}
                icon="share-social-outline"
                variant="secondary"
                disabled={!send.ok}
                onPress={() => {
                  void onShareLink();
                }}
              />
              <ActionButton
                label={t.copyText}
                icon="copy-outline"
                variant="secondary"
                disabled={!send.ok}
                onPress={() => {
                  void copyText(text);
                }}
              />
              <ActionButton
                label={t.copyJson}
                icon="code-slash-outline"
                variant="secondary"
                disabled={!send.ok}
                onPress={() => {
                  if (send.ok) void copyText(send.json);
                }}
              />
              <ActionButton
                label={t.shareTemplate}
                icon="share-outline"
                variant="secondary"
                disabled={!send.ok}
                onPress={() => {
                  void shareTemplate();
                }}
              />
            </View>

            <Txt size={13} color={colors.muted} lead={1.5}>
              {t.challengeNote}
            </Txt>
          </ScrollView>

          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: colors.line,
              paddingHorizontal: 20,
              paddingTop: 12,
              paddingBottom: 20,
              gap: 8,
            }}
          >
            <ActionButton
              label={t.openInChallenge}
              icon="open-outline"
              disabled={!send.ok}
              onPress={() => {
                void open();
              }}
            />
            <View accessibilityLiveRegion="polite" style={{ minHeight: 20 }}>
              {toast ? (
                <Txt size={14} weight="700" color={colors.accent} style={{ textAlign: 'center' }}>
                  {toast}
                </Txt>
              ) : (
                <Txt size={13} color={colors.muted} lead={1.45}>
                  {send.ok ? t.challengeOpenHint : problem}
                </Txt>
              )}
            </View>
          </View>
        </View>
        <ChallengeFallback
          overlay
          visible={fallbackOpen}
          webReady={webReady}
          onClose={closeFallback}
          onCopy={copyLink}
          onOpenWeb={openWeb}
        />
      </View>
    </Modal>
  );
}
