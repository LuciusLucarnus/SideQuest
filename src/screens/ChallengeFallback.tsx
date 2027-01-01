import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { ActionButton, IconButton, Txt } from '../components';
import { useApp } from '../state';

type FallbackStatus = 'idle' | 'copied' | 'copyFailed' | 'webFailed';

// Shown when the Challenge App link did not open on the device. Two ways out: copy the link or open the web import page.
export function ChallengeFallback({
  visible,
  webReady,
  onClose,
  onCopy,
  onOpenWeb,
  overlay = false,
}: {
  visible: boolean;
  webReady: boolean;
  onClose: () => void;
  onCopy: () => Promise<boolean>;
  onOpenWeb: () => Promise<boolean>;
  // Inside the template modal the fallback sits on top of the sheet instead of opening a second modal.
  overlay?: boolean;
}) {
  const { colors, t } = useApp();
  const [status, setStatus] = useState<FallbackStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const close = () => {
    setStatus('idle');
    onClose();
  };

  const copy = async () => {
    if (!(await onCopy())) {
      setStatus('copyFailed');
      return;
    }
    setStatus('copied');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus((current) => (current === 'copied' ? 'idle' : current)), 2000);
  };

  const openWeb = async () => {
    if (!(await onOpenWeb())) setStatus('webFailed');
  };

  if (!visible) return null;

  const message =
    status === 'copied'
      ? t.linkCopied
      : status === 'copyFailed'
        ? t.copyFailed
        : status === 'webFailed'
          ? t.challengeWebFailed
          : null;
  const failed = status === 'copyFailed' || status === 'webFailed';

  const content = (
    <View style={{ flex: 1, backgroundColor: colors.scrim }}>
      <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={close} accessibilityRole="button" accessibilityLabel={t.close} />
      <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: 420,
            backgroundColor: colors.surface,
            borderRadius: 28,
            padding: 22,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
            <Txt size={22} weight="800" lead={1.2} style={{ flex: 1, letterSpacing: -0.5 }}>
              {t.challengeAppMissingTitle}
            </Txt>
            <IconButton name="close" onPress={close} label={t.close} />
          </View>
          <Txt size={15} color={colors.inkSoft} lead={1.5}>
            {webReady ? t.challengeAppMissingBody : t.challengeWebNotSet}
          </Txt>
          <View style={{ gap: 10 }}>
            {webReady ? (
              <ActionButton
                label={t.openOnWeb}
                icon="globe-outline"
                onPress={() => {
                  void openWeb();
                }}
              />
            ) : null}
            <ActionButton
              label={t.copyLink}
              icon="link-outline"
              variant={webReady ? 'secondary' : 'primary'}
              onPress={() => {
                void copy();
              }}
            />
          </View>
          {message ? (
            <View accessibilityLiveRegion="polite">
              <Txt size={14} weight="700" color={failed ? colors.danger : colors.accent} style={{ textAlign: 'center' }}>
                {message}
              </Txt>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );

  if (overlay) {
    return <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>{content}</View>;
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      {content}
    </Modal>
  );
}
