import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { ActionButton, Txt } from '../components';
import { parseNumber } from '../custom';
import { money } from '../format';
import { pick } from '../i18n';
import { remindersSupported, requestReminderPermission } from '../notify';
import {
  addPacking,
  addPackingTemplate,
  allPackingDone,
  budgetVerdict,
  countdownText,
  daysUntil,
  ensurePrep,
  formatDate,
  formatIsoInput,
  groupPacking,
  itemText,
  nextStep,
  nightsFor,
  parseDateInput,
  PACKING_TEMPLATE_KEYS,
  prepProgress,
  removePacking,
  setAllPacking,
  togglePacking,
  toggleStep,
  totalCost,
  type CostKey,
  type PackingTemplateKey,
  type QuestPrep,
} from '../prep';
import { parseTimeInput, reminderFor, reminderSlots } from '../reminders';
import { useApp } from '../state';
import { fontBody } from '../theme';
import type { Quest } from '../types';

function newItemId(): string {
  return `c-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

function costValue(text: string): number {
  const value = parseNumber(text);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(Math.round(value), 1_000_000);
}

function CheckRow({
  text,
  meta,
  done,
  onToggle,
  removeLabel,
  onRemove,
}: {
  text: string;
  meta?: string;
  done: boolean;
  onToggle: () => void;
  removeLabel?: string;
  onRemove?: () => void;
}) {
  const { colors, fs, t } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        aria-checked={done}
        accessibilityLabel={meta ? `${meta}: ${text}` : text}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingVertical: 6,
          paddingRight: 4,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 999,
            borderWidth: 2,
            borderColor: done ? colors.accent : colors.line,
            backgroundColor: done ? colors.accent : colors.bg,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {done ? <Ionicons name="checkmark" size={17} color={colors.accentInk} /> : null}
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          {meta ? (
            <Txt size={12} weight={done ? '600' : '700'} color={colors.muted} lead={1.35}>
              {meta}
            </Txt>
          ) : null}
          <Txt
            size={16}
            weight="500"
            lead={1.4}
            color={done ? colors.muted : colors.ink}
            style={done ? { textDecorationLine: 'line-through' } : undefined}
          >
            {text}
          </Txt>
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable
          onPress={onRemove}
          accessibilityRole="button"
          accessibilityLabel={`${t.prepRemove}: ${text}`}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Ionicons name="close-outline" size={fs(22)} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: 26,
          padding: 20,
          gap: 14,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <Txt size={21} weight="800" lead={1.25} style={{ letterSpacing: -0.4 }}>
      {children}
    </Txt>
  );
}

export function PrepScreen({ quest }: { quest: Quest }) {
  const { colors, t, lang, prefs, saved, toggleSaved, prep, savePrep, reminders, setReminder, fs } = useApp();
  const isSaved = saved.includes(quest.id);
  const mine = ensurePrep(prep[quest.id], quest);
  const update = (next: QuestPrep) => savePrep(quest.id, next);
  const progress = prepProgress(mine);
  const nextOpen = nextStep(mine);
  const reminder = reminderFor(reminders, quest.id);

  const [draftDate, setDraftDate] = useState(mine.startDate ? formatIsoInput(mine.startDate) : '');
  const [dateError, setDateError] = useState(false);
  const [draftTime, setDraftTime] = useState(reminder.time);
  const [timeError, setTimeError] = useState(false);
  const [reminderError, setReminderError] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [itemError, setItemError] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [templateNote, setTemplateNote] = useState<string | null>(null);
  const [today, setToday] = useState(() => new Date());

  // The countdown keeps running while the screen stays open.
  useEffect(() => {
    const timer = setInterval(() => setToday(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const changeDate = (value: string) => {
    setDraftDate(value);
    setDateError(false);
    if (value.trim() === '') {
      update({ ...mine, startDate: null });
      return;
    }
    const iso = parseDateInput(value);
    if (iso) update({ ...mine, startDate: iso });
  };

  const blurDate = () => {
    if (draftDate.trim() !== '' && !parseDateInput(draftDate)) setDateError(true);
  };

  const changeTime = (value: string) => {
    setDraftTime(value);
    setTimeError(false);
    const clean = parseTimeInput(value);
    if (clean) setReminder(quest.id, { ...reminder, time: clean });
  };

  const blurTime = () => {
    if (!parseTimeInput(draftTime)) setTimeError(true);
  };

  const toggleReminder = async (next: boolean) => {
    setReminderError(false);
    if (next) {
      const granted = await requestReminderPermission();
      if (!granted) {
        setReminderError(true);
        return;
      }
    }
    setReminder(quest.id, { ...reminder, on: next });
  };

  const days = mine.startDate ? daysUntil(mine.startDate, today) : null;
  const nights = nightsFor(quest.days);
  const total = totalCost(mine.costs, quest.days);
  const verdict = budgetVerdict(total, prefs.budget);
  const slots = mine.startDate && reminder.on ? reminderSlots(mine.startDate, reminder.time, today) : [];
  const costFields: { key: CostKey; label: string }[] = [
    { key: 'travel', label: t.costTravel },
    { key: 'lodgingPerNight', label: t.costLodging },
    { key: 'foodPerDay', label: t.costFood },
    { key: 'gear', label: t.costGear },
    { key: 'buffer', label: t.costBuffer },
  ];
  const breakdown: [string, string][] = [
    [t.costTravel, money(mine.costs.travel, lang)],
    [`${t.costLodging}, ${t.costNights(nights)}`, money(nights * mine.costs.lodgingPerNight, lang)],
    [`${t.costFood}, ${t.costDays(quest.days)}`, money(quest.days * mine.costs.foodPerDay, lang)],
    [t.costGear, money(mine.costs.gear, lang)],
    [t.costBuffer, money(mine.costs.buffer, lang)],
  ];

  const submitItem = () => {
    const clean = newItem.trim();
    if (!clean) {
      setItemError(true);
      return;
    }
    const next = addPacking(mine, clean, newItemId());
    update(next);
    setNewItem('');
    setItemError(false);
  };

  const applyTemplate = (key: PackingTemplateKey) => {
    const result = addPackingTemplate(mine, key, newItemId);
    if (result.added > 0) update(result.prep);
    setTemplateNote(result.added > 0 ? t.packingTemplateAdded(result.added) : t.packingTemplateNone);
  };

  const allDone = allPackingDone(mine);
  const groups = groupPacking(mine.packing, onlyOpen);

  const inputStyle = (invalid?: boolean) => ({
    minHeight: 54,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: invalid ? colors.danger : 'transparent',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: colors.ink,
    fontSize: fs(16),
    fontFamily: fontBody,
  });

  const toolStyle = (active: boolean) => ({
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: active ? colors.accentSoft : colors.surfaceAlt,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
  });

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32, gap: 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 6 }}>
          <Txt size={13} weight="700" color={colors.accent} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>
            {t.prep}
          </Txt>
          <Txt size={32} weight="800" lead={1.1} style={{ letterSpacing: -1 }}>
            {quest.name}
          </Txt>
          <Txt size={15} color={colors.muted}>
            {t.prepProgress(progress.packingDone + progress.stepsDone, progress.packingTotal + progress.stepsTotal)}
          </Txt>
        </View>

        {isSaved ? (
          <>
            <Card>
              <Heading>{t.startTitle}</Heading>
              <View style={{ gap: 6 }}>
                <TextInput
                  value={draftDate}
                  onChangeText={changeDate}
                  onBlur={blurDate}
                  placeholder={t.startPh}
                  placeholderTextColor={colors.muted}
                  accessibilityLabel={t.startLabel}
                  autoCorrect={false}
                  style={inputStyle(dateError)}
                />
                {dateError ? (
                  <Txt size={13} weight="600" color={colors.danger} lead={1.4}>
                    {t.startInvalid}
                  </Txt>
                ) : null}
              </View>
              {mine.startDate && days !== null ? (
                <View style={{ backgroundColor: colors.accentSoft, borderRadius: 18, padding: 16, gap: 4 }}>
                  <Txt size={18} weight="800" color={colors.accent} lead={1.3}>
                    {countdownText(days, t)}
                  </Txt>
                  <Txt size={14} color={colors.inkSoft}>
                    {formatDate(mine.startDate, lang)}
                  </Txt>
                </View>
              ) : (
                <Txt size={14} color={colors.muted} lead={1.45}>
                  {t.startNone}
                </Txt>
              )}

              <View style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, gap: 10 }}>
                <View style={{ gap: 4 }}>
                  <Txt size={13} weight={700} color={colors.accent} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>
                    {t.reminderTitle}
                  </Txt>
                  {remindersSupported ? (
                    <Txt size={14} color={colors.muted} lead={1.45}>
                      {t.reminderHint}
                    </Txt>
                  ) : null}
                </View>
                {remindersSupported ? (
                  <>
                    {/* The whole row is the switch target, so the touch area is at least 48 px high on every platform. */}
                    <Pressable
                      onPress={() => toggleReminder(!reminder.on)}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: reminder.on }}
                      aria-checked={reminder.on}
                      accessibilityLabel={t.reminderToggle}
                      style={({ pressed }) => ({
                        minHeight: 48,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <Txt size={15} weight={600} lead={1.4} style={{ flex: 1 }}>
                        {t.reminderToggle}
                      </Txt>
                      <Switch
                        value={reminder.on}
                        pointerEvents="none"
                        trackColor={{ false: colors.line, true: colors.accent }}
                        thumbColor={reminder.on ? colors.accentInk : colors.surface}
                        ios_backgroundColor={colors.line}
                      />
                    </Pressable>
                    <View style={{ gap: 6, maxWidth: 160 }}>
                      <Txt size={15} weight={700}>
                        {t.reminderTime}
                      </Txt>
                      <TextInput
                        value={draftTime}
                        onChangeText={changeTime}
                        onBlur={blurTime}
                        placeholder="18:00"
                        placeholderTextColor={colors.muted}
                        accessibilityLabel={t.reminderTime}
                        keyboardType="numbers-and-punctuation"
                        maxLength={5}
                        style={inputStyle(timeError)}
                      />
                    </View>
                    {timeError ? (
                      <Txt size={13} weight="600" color={colors.danger} lead={1.4}>
                        {t.reminderTimeInvalid}
                      </Txt>
                    ) : null}
                    {reminderError ? (
                      <Txt size={13} weight="600" color={colors.danger} lead={1.4}>
                        {t.reminderDenied}
                      </Txt>
                    ) : null}
                    {reminder.on ? (
                      <Txt size={14} color={colors.muted} lead={1.45}>
                        {slots.length > 0
                          ? t.reminderPlanned(slots.map((slot) => formatDate(localIso(slot.at), lang)).join(', '), reminder.time)
                          : mine.startDate
                            ? t.reminderNoSlots
                            : t.reminderNeedsDate}
                      </Txt>
                    ) : null}
                  </>
                ) : (
                  <View style={{ backgroundColor: colors.bg, borderRadius: 18, padding: 16 }}>
                    <Txt size={15} weight={600} color={colors.inkSoft} lead={1.45}>
                      {t.reminderWebHint}
                    </Txt>
                  </View>
                )}
              </View>
            </Card>

            <Card>
              <View style={{ gap: 4 }}>
                <Heading>{t.costsTitle}</Heading>
                <Txt size={14} color={colors.muted} lead={1.45}>
                  {t.costsIntro}
                </Txt>
              </View>
              {costFields.map((field) => (
                <View key={field.key} style={{ gap: 6 }}>
                  <Txt size={15} weight="700">
                    {field.label}
                  </Txt>
                  <TextInput
                    value={String(mine.costs[field.key])}
                    onChangeText={(value) => update({ ...mine, costs: { ...mine.costs, [field.key]: costValue(value) } })}
                    keyboardType="number-pad"
                    accessibilityLabel={field.label}
                    style={inputStyle(false)}
                  />
                </View>
              ))}
              <View style={{ gap: 8, backgroundColor: colors.bg, borderRadius: 18, padding: 16 }}>
                {breakdown.map(([label, value]) => (
                  <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <Txt size={14} color={colors.inkSoft} style={{ flexShrink: 1 }}>
                      {label}
                    </Txt>
                    <Txt size={14} weight="600">
                      {value}
                    </Txt>
                  </View>
                ))}
                <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 2 }} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <Txt size={17} weight="800">
                    {t.costTotal}
                  </Txt>
                  <Txt size={17} weight="800">
                    {money(total, lang)}
                  </Txt>
                </View>
                {total > 0 ? (
                  <>
                    <Txt size={14} color={colors.muted} lead={1.45}>
                      {verdict.cap === null
                        ? `${t.budgetFromPrefs}: ${t.budgetNoLimit}`
                        : `${t.budgetFromPrefs}: ${t.budgetCap(t.options.budget[prefs.budget], money(verdict.cap, lang))}`}
                    </Txt>
                    {verdict.state === 'within' ? (
                      <Txt size={15} weight="700" color={colors.accent}>
                        {t.budgetWithin}
                      </Txt>
                    ) : verdict.state === 'over' ? (
                      <Txt size={15} weight="700" color={colors.danger}>
                        {t.budgetOver(money(verdict.diff, lang))}
                      </Txt>
                    ) : null}
                  </>
                ) : (
                  <Txt size={14} color={colors.muted} lead={1.45}>
                    {t.costEmptyHint}
                  </Txt>
                )}
              </View>
            </Card>
          </>
        ) : (
          <Card>
            <Txt size={15} color={colors.inkSoft} lead={1.5}>
              {t.prepHintUnsaved}
            </Txt>
            <ActionButton
              label={isSaved ? t.markedSaved : t.markSaved}
              icon={isSaved ? 'bookmark' : 'bookmark-outline'}
              variant="secondary"
              onPress={() => toggleSaved(quest.id)}
            />
          </Card>
        )}

        <Card>
          <View style={{ gap: 4 }}>
            <Heading>{t.packingTitle}</Heading>
            <Txt size={14} color={colors.muted} lead={1.45}>
              {t.packingHint}
            </Txt>
            <Txt size={13} weight="700" color={colors.accent}>
              {t.prepProgress(progress.packingDone, progress.packingTotal)}
            </Txt>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pressable
              testID="packing-toggle-all"
              onPress={() => update(setAllPacking(mine, !allDone))}
              accessibilityRole="button"
              accessibilityLabel={allDone ? t.packingClearAll : t.packingAll}
              style={({ pressed }) => [toolStyle(false), { opacity: pressed ? 0.65 : 1 }]}
            >
              <Ionicons name={allDone ? 'close-circle-outline' : 'checkmark-done-outline'} size={fs(18)} color={colors.ink} />
              <Txt size={14} weight="700" lead={1.25}>
                {allDone ? t.packingClearAll : t.packingAll}
              </Txt>
            </Pressable>
            <Pressable
              testID="packing-only-open"
              onPress={() => setOnlyOpen((open) => !open)}
              accessibilityRole="button"
              accessibilityLabel={t.packingOnlyOpen}
              accessibilityState={{ selected: onlyOpen }}
              aria-pressed={onlyOpen}
              style={({ pressed }) => [toolStyle(onlyOpen), { opacity: pressed ? 0.65 : 1 }]}
            >
              <Ionicons name={onlyOpen ? 'radio-button-on' : 'radio-button-off'} size={fs(18)} color={onlyOpen ? colors.accent : colors.ink} />
              <Txt size={14} weight="700" lead={1.25} color={onlyOpen ? colors.accent : colors.ink}>
                {t.packingOnlyOpen}
              </Txt>
            </Pressable>
          </View>

          <View style={{ gap: 8 }}>
            <Txt size={13} weight={700} color={colors.muted} style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>
              {t.packingTemplates}
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PACKING_TEMPLATE_KEYS.map((key) => (
                <Pressable
                  key={key}
                  testID={`packing-template-${key}`}
                  onPress={() => applyTemplate(key)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.packingTemplates}: ${t.packingTemplateNames[key]}`}
                  style={({ pressed }) => [toolStyle(false), { opacity: pressed ? 0.65 : 1 }]}
                >
                  <Ionicons name="add" size={fs(18)} color={colors.ink} />
                  <Txt size={14} weight="700" lead={1.25}>
                    {t.packingTemplateNames[key]}
                  </Txt>
                </Pressable>
              ))}
            </View>
            {templateNote ? (
              <View accessibilityLiveRegion="polite">
                <Txt size={13} weight="600" color={colors.accent} lead={1.4}>
                  {templateNote}
                </Txt>
              </View>
            ) : null}
          </View>

          {onlyOpen && groups.length === 0 ? (
            <Txt size={15} weight={600} color={colors.muted} lead={1.45}>
              {t.packingOnlyOpenEmpty}
            </Txt>
          ) : null}

          {groups.map((group) => (
            <View key={group.cat} testID={`packing-group-${group.cat}`} style={{ gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 4 }}>
                <Txt size={12} weight="800" color={colors.muted} lead={1.35} style={{ letterSpacing: 0.8, textTransform: 'uppercase' }}>
                  {t.packingCats[group.cat]}
                </Txt>
                <Txt size={12} weight="700" color={colors.accent} lead={1.35}>
                  {t.prepProgress(group.done, group.total)}
                </Txt>
              </View>
              {group.items.map((item) => (
                <CheckRow
                  key={item.id}
                  text={itemText(item, lang)}
                  done={item.done}
                  onToggle={() => update(togglePacking(mine, item.id))}
                  onRemove={() => update(removePacking(mine, item.id))}
                />
              ))}
            </View>
          ))}

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 8 }}>
              <TextInput
                value={newItem}
                onChangeText={(value) => {
                  setNewItem(value);
                  setItemError(false);
                }}
                onSubmitEditing={submitItem}
                placeholder={t.packingPh}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t.packingPh}
                style={[inputStyle(itemError), { flexGrow: 1, flexBasis: 170 }]}
              />
              <ActionButton label={t.packingAdd} icon="add" variant="secondary" onPress={submitItem} />
            </View>
            {itemError ? (
              <Txt size={13} weight="600" color={colors.danger} lead={1.4}>
                {t.packingInvalid}
              </Txt>
            ) : null}
          </View>
        </Card>

        <Card>
          <View style={{ gap: 4 }}>
            <Heading>{t.timelineTitle}</Heading>
            <Txt size={14} color={colors.muted} lead={1.45}>
              {t.timelineHint}
            </Txt>
            <Txt size={13} weight="700" color={colors.accent}>
              {t.prepProgress(progress.stepsDone, progress.stepsTotal)}
            </Txt>
          </View>
          <View>
            {mine.steps.map((step) => (
              <CheckRow
                key={step.id}
                meta={t.weeksBefore(step.weeksBefore)}
                text={pick({ de: step.de, en: step.en }, lang)}
                done={step.done}
                onToggle={() => update(toggleStep(mine, step.id))}
              />
            ))}
          </View>
          {nextOpen ? (
            <Txt size={14} color={colors.muted} lead={1.45}>
              {t.prepNext}: {t.weeksBefore(nextOpen.weeksBefore)}, {pick({ de: nextOpen.de, en: nextOpen.en }, lang)}
            </Txt>
          ) : null}
        </Card>

        <Txt size={13} color={colors.muted} lead={1.5} style={{ paddingHorizontal: 4 }}>
          {t.prepNote}
        </Txt>
      </ScrollView>
    </View>
  );
}

function localIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
