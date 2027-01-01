import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export type CaptureView = ComponentRef<typeof View>;

type ShareNavigator = { share?: (data: { title?: string; text?: string }) => Promise<unknown> };

export type ShareResult = 'shared' | 'copied' | 'cancelled';
export type ImageShareResult = 'shared' | 'downloaded' | 'cancelled' | 'failed';

// Uses the system share sheet when the device has one, otherwise copies the text.
export async function shareOrCopy(title: string, text: string): Promise<ShareResult> {
  if (Platform.OS === 'web') {
    const nav = (globalThis as unknown as { navigator?: ShareNavigator }).navigator;
    if (nav?.share) {
      try {
        await nav.share({ title, text });
        return 'shared';
      } catch {
        // User closed the share dialog.
        return 'cancelled';
      }
    }
    await Clipboard.setStringAsync(text);
    return 'copied';
  }
  try {
    await Share.share({ title, message: text });
    return 'shared';
  } catch {
    // User closed the share dialog.
    return 'cancelled';
  }
}

// Web captures go through html2canvas-pro, the renderer view-shot uses on the web.
// Calling it here allows scale 2, so the downloaded PNG is sharp instead of 340 px wide.
async function captureWebImage(target: RefObject<CaptureView | null>): Promise<string> {
  const html2canvas = (await import('html2canvas-pro')).default;
  const element = target.current as unknown as HTMLElement | null;
  if (!element) throw new Error('share card is not mounted');
  const canvas = await html2canvas(element, { scale: 2, useCORS: true, backgroundColor: null });
  return canvas.toDataURL('image/png');
}

function downloadDataUri(uri: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = uri;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// Native: renders the view with react-native-view-shot and opens the system share sheet.
// Web: renders the same card at scale 2 and downloads the PNG.
export async function shareImage(
  target: RefObject<CaptureView | null>,
  options: { title: string; fileName: string },
): Promise<ImageShareResult> {
  try {
    if (Platform.OS === 'web') {
      const uri = await captureWebImage(target);
      downloadDataUri(uri, options.fileName);
      return 'downloaded';
    }
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    const uri = await captureRef(target, { format: 'png', quality: 1, result: 'tmpfile' });
    await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: options.title });
    return 'shared';
  } catch {
    return 'failed';
  }
}
