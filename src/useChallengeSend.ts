import * as Clipboard from 'expo-clipboard';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { CHALLENGE_WEB_BASE_READY, buildChallengeSend, type ChallengeSendResult } from './challenge';
import { shareOrCopy, type ShareResult } from './share';
import type { Lang, Quest } from './types';

// Shared between the detail page and the template sheet: one build result, one open flow, one fallback.
export function useChallengeSend(quest: Quest | null | undefined, lang: Lang) {
  const send: ChallengeSendResult = useMemo(() => buildChallengeSend(quest, lang), [quest, lang]);
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const closeFallback = useCallback(() => setFallbackOpen(false), []);

  const openWeb = useCallback(async (): Promise<boolean> => {
    if (!send.ok || !CHALLENGE_WEB_BASE_READY) return false;
    try {
      if (Platform.OS === 'web') {
        const opened = window.open(send.webLink, '_blank');
        if (opened) return true;
        window.location.assign(send.webLink);
        return true;
      }
      await Linking.openURL(send.webLink);
      return true;
    } catch {
      return false;
    }
  }, [send]);

  const open = useCallback(async () => {
    if (!send.ok) return;
    if (Platform.OS === 'web') {
      const ok = await openWeb();
      if (!ok) setFallbackOpen(true);
      return;
    }
    try {
      await Linking.openURL(send.appLink);
    } catch {
      // The Challenge App is not installed or did not take the link.
      setFallbackOpen(true);
    }
  }, [send, openWeb]);

  const copyLink = useCallback(async (): Promise<boolean> => {
    if (!send.ok) return false;
    try {
      await Clipboard.setStringAsync(send.webLink);
      return true;
    } catch {
      return false;
    }
  }, [send]);

  const shareLink = useCallback(
    async (title: string): Promise<ShareResult> => {
      if (!send.ok) return 'cancelled';
      return shareOrCopy(title, send.webLink);
    },
    [send],
  );

  return { send, open, openWeb, copyLink, shareLink, fallbackOpen, closeFallback, webReady: CHALLENGE_WEB_BASE_READY };
}
