import React, { useMemo, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import type { ComponentRef } from 'react';
import { ActionButton, IconButton, Txt } from '../components';
import { questName, questToText } from '../match';
import { shareImage as renderAndShareImage, shareOrCopy } from '../share';
import { shareCardData, shareFileName } from '../shareCard';
import { useApp } from '../state';
import type { Quest } from '../types';
import { ShareCard, SHARE_CARD_WIDTH } from './ShareCard';

export function ShareSheet({ quest, onClose }: { quest: Quest; onClose: () => void }) {
  const { colors, t, lang, prefs, prep } = useApp();
  const cardRef = useRef<ComponentRef<typeof View> | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [noteTone, setNoteTone] = useState<'ok' | 'error'>('ok');
  const [busy, setBusy] = useState(false);
  // The card follows the available width below 340, so it never gets clipped on small phones.
  const [cardWidth, setCardWidth] = useState(SHARE_CARD_WIDTH);
  const data = useMemo(() => shareCardData(quest, prep[quest.id], prefs, lang, t), [quest, prep, prefs, lang, t]);
  const web = Platform.OS === 'web';

  const measureCard = (width: number) => {
    const rounded = Math.round(width);
    if (rounded > 0 && rounded !== cardWidth) setCardWidth(rounded);
  };

  const flash = (message: string, tone: 'ok' | 'error' = 'ok') => {
    setNote(message);
    setNoteTone(tone);
  };

  const shareImage = async () => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    const result = await renderAndShareImage(cardRef, { title: questName(quest, lang), fileName: shareFileName(quest) });
    setBusy(false);
    if (result === 'shared') flash(t.shared);
    else if (result === 'downloaded') flash(t.shareDownloaded);
    else if (result === 'failed') flash(t.shareImageFailed, 'error');
  };

  const shareText = async () => {
    const result = await shareOrCopy(questName(quest, lang), questToText(quest, lang, t));
    if (result === 'cancelled') return;
    flash(result === 'copied' ? t.copied : t.shared);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel={t.close} />
        <View
          style={{
            width: '100%',
            maxWidth: 640,
            maxHeight: '94%',
            alignSelf: 'center',
            backgroundColor: colors.surface,
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 10 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
          </View>

          {/* The actions stay at the bottom while the preview scrolls. */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 10 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Txt size={24} weight="800" style={{ letterSpacing: -0.6 }}>
                {t.shareTitle}
              </Txt>
              <Txt size={14} color={colors.muted} lead={1.45}>
                {t.shareIntro}
              </Txt>
            </View>
            <IconButton name="close" onPress={onClose} label={t.close} />
          </View>

          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 2, paddingBottom: 12, alignItems: 'center' }}
            showsVerticalScrollIndicator={false}
          >
            <View
              ref={cardRef}
              collapsable={false}
              testID="share-card"
              onLayout={(event) => measureCard(event.nativeEvent.layout.width)}
              style={{ width: '100%', maxWidth: SHARE_CARD_WIDTH, borderRadius: 32 }}
            >
              <ShareCard data={data} width={cardWidth} />
            </View>
          </ScrollView>

          <View
            style={{
              paddingHorizontal: 20,
              paddingTop: 10,
              paddingBottom: 16,
              borderTopWidth: 1,
              borderTopColor: colors.line,
              gap: 10,
            }}
          >
            {note ? (
              <View accessibilityLiveRegion="polite">
                <Txt size={14} weight="700" color={noteTone === 'error' ? colors.danger : colors.accent} style={{ textAlign: 'center' }}>
                  {note}
                </Txt>
              </View>
            ) : null}
            <ActionButton
              label={web ? t.shareDownload : t.shareImage}
              icon={web ? 'download-outline' : 'share-outline'}
              onPress={shareImage}
              disabled={busy}
            />
            <ActionButton label={t.shareText} icon="document-text-outline" variant="secondary" onPress={shareText} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
