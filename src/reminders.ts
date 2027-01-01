// Reminder settings per quest and the pure plan that feeds the local notifications.
// Pure so the verify script can test it without React or the notification module.
import { isoToDate, type QuestPrep } from './prep';
import { questName } from './match';
import type { Strings } from './i18n';
import type { Lang, Quest } from './types';

export type ReminderSetting = { on: boolean; time: string };

export const DEFAULT_REMINDER: ReminderSetting = { on: false, time: '18:00' };

// Two reminders per quest: two weeks ahead and the day before the start.
export const REMINDER_DAYS: readonly number[] = [14, 1];

// Accepts 18:00 or 9:30 and returns HH:MM. Anything else is null.
export function parseTimeInput(text: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

export function reminderFor(reminders: Record<string, ReminderSetting>, questId: string): ReminderSetting {
  const stored = reminders[questId];
  return stored ? { ...stored } : { ...DEFAULT_REMINDER };
}

// Local date at the given time, daysBefore days before the start date. Null for a bad date or time.
export function reminderDate(startIso: string, daysBefore: number, time: string): Date | null {
  const start = isoToDate(startIso);
  const clean = parseTimeInput(time);
  if (!start || !clean) return null;
  const [hours, minutes] = clean.split(':').map(Number);
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() - daysBefore, hours, minutes, 0, 0);
}

export type ReminderSlot = { daysBefore: number; at: Date };

// Only slots that still lie in the future. A start in five days yields just the one-day reminder.
export function reminderSlots(startIso: string, time: string, now: Date = new Date()): ReminderSlot[] {
  const slots: ReminderSlot[] = [];
  for (const daysBefore of REMINDER_DAYS) {
    const at = reminderDate(startIso, daysBefore, time);
    if (at && at.getTime() > now.getTime()) slots.push({ daysBefore, at });
  }
  return slots;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

// Every SideQuest reminder id starts with this prefix. Other notifications stay untouched.
export const REMINDER_PREFIX = 'sq-rem:';

// Stable id for one reminder, so a reschedule replaces the right notification.
export function reminderKey(questId: string, daysBefore: number, at: Date): string {
  return `${REMINDER_PREFIX}${questId}:${daysBefore}:${at.getFullYear()}${pad2(at.getMonth() + 1)}${pad2(at.getDate())}T${pad2(at.getHours())}${pad2(at.getMinutes())}`;
}

export type ReminderPlanItem = {
  identifier: string;
  questId: string;
  daysBefore: number;
  date: Date;
  title: string;
  body: string;
};

// What should be scheduled right now: on, start date set, slot in the future.
export function reminderPlan(
  quests: Quest[],
  preps: Record<string, QuestPrep>,
  reminders: Record<string, ReminderSetting>,
  lang: Lang,
  t: Strings,
  now: Date = new Date(),
): ReminderPlanItem[] {
  const plan: ReminderPlanItem[] = [];
  for (const quest of quests) {
    const setting = reminders[quest.id];
    if (!setting?.on) continue;
    const startDate = preps[quest.id]?.startDate;
    if (!startDate) continue;
    const title = questName(quest, lang);
    for (const slot of reminderSlots(startDate, setting.time, now)) {
      plan.push({
        identifier: reminderKey(quest.id, slot.daysBefore, slot.at),
        questId: quest.id,
        daysBefore: slot.daysBefore,
        date: slot.at,
        title,
        body: slot.daysBefore === 1 ? t.reminderBody1 : t.reminderBody14,
      });
    }
  }
  return plan;
}

// Changes when the plan changes, so the sync effect does not run on unrelated ticks.
export function planSignature(plan: ReminderPlanItem[]): string {
  return plan.map((item) => `${item.identifier}|${item.title}|${item.body}`).join('\n');
}

// Which scheduled notifications to cancel and which ones to schedule now.
// Only SideQuest reminders are cancelled. Everything in the current plan is scheduled fresh,
// so a changed title or body (language, quest name) replaces the old notification.
export function reconcileReminders(
  scheduled: { identifier: string }[],
  plan: ReminderPlanItem[],
): { cancel: string[]; schedule: ReminderPlanItem[] } {
  return {
    cancel: scheduled.filter((item) => item.identifier.startsWith(REMINDER_PREFIX)).map((item) => item.identifier),
    schedule: plan,
  };
}

// Drops the reminder of one quest. Returns the same map when there is nothing to drop.
export function withoutReminder(map: Record<string, ReminderSetting>, questId: string): Record<string, ReminderSetting> {
  if (!(questId in map)) return map;
  const next = { ...map };
  delete next[questId];
  return next;
}

// Keeps only valid reminder entries from storage. A bad time falls back to 18:00.
export function sanitizeReminders(raw: unknown): Record<string, ReminderSetting> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, ReminderSetting> = {};
  for (const [questId, value] of Object.entries(raw as Record<string, unknown>)) {
    const v = value as Partial<ReminderSetting> | null;
    if (!questId || !v || typeof v !== 'object') continue;
    out[questId] = { on: v.on === true, time: parseTimeInput(typeof v.time === 'string' ? v.time : '') ?? DEFAULT_REMINDER.time };
  }
  return out;
}
