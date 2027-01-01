// Reminders exist only in the iOS and Android app. On the web the prep screen shows a hint instead.
import type { ReminderPlanItem } from './reminders';

export const remindersSupported = false;

export async function initReminders(): Promise<void> {
  // Nothing to set up on the web.
}

export async function requestReminderPermission(): Promise<boolean> {
  return false;
}

export async function syncReminderPlan(plan: ReminderPlanItem[]): Promise<void> {
  void plan;
}
