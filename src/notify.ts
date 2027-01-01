// Local reminders on iOS and Android. The web build swaps this file for notify.web.ts.
import * as Notifications from 'expo-notifications';
import type { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import { reconcileReminders, type ReminderPlanItem } from './reminders';

export const remindersSupported = true;

const CHANNEL = 'reminders';
// Enum values from the public expo-notifications types. Numeric on purpose, so no deep import is needed.
const IMPORTANCE_DEFAULT = 5 as AndroidImportance;
const IOS_PROVISIONAL = 3 as IosAuthorizationStatus;

export async function initReminders(): Promise<void> {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'SideQuest',
        importance: IMPORTANCE_DEFAULT,
        sound: 'default',
      });
    }
  } catch {
    // The app works without reminders. The prep data is already saved.
  }
}

// Called only when the user switches a reminder on, so the system dialog shows at that moment.
export async function requestReminderPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted || current.ios?.status === IOS_PROVISIONAL) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted || asked.ios?.status === IOS_PROVISIONAL;
  } catch {
    return false;
  }
}

// Replaces every SideQuest reminder with the current plan. A changed start date, time,
// quest name, language or a deleted quest therefore cancels or updates the old notifications.
export async function syncReminderPlan(plan: ReminderPlanItem[]): Promise<void> {
  try {
    await initReminders();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const diff = reconcileReminders(scheduled, plan);
    for (const identifier of diff.cancel) await Notifications.cancelScheduledNotificationAsync(identifier);
    for (const item of diff.schedule) {
      await Notifications.scheduleNotificationAsync({
        identifier: item.identifier,
        content: {
          title: item.title,
          body: item.body,
          sound: 'default',
          data: { questId: item.questId, daysBefore: item.daysBefore },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.date,
          channelId: Platform.OS === 'android' ? CHANNEL : undefined,
        },
      });
    }
  } catch {
    // Reminders stay best effort. A failure never blocks the prep screen.
  }
}
