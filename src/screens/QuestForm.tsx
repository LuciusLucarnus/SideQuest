import React, { useState } from 'react';
import { ScrollView, TextInput, View, type KeyboardTypeOptions } from 'react-native';
import { ActionButton, Txt } from '../components';
import { parseNumber, parseSteps, validateCustom, type CustomErrorKey, type CustomInput } from '../custom';
import { pick } from '../i18n';
import { useApp } from '../state';
import { fontBody } from '../theme';
import type { Quest } from '../types';

function Input({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  multiline,
  keyboardType,
  hint,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  error?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  hint?: string;
}) {
  const { colors, fs } = useApp();
  return (
    <View style={{ gap: 6 }}>
      <Txt size={15} weight="700">
        {label}
      </Txt>
      {hint ? (
        <Txt size={13} color={colors.muted} lead={1.4}>
          {hint}
        </Txt>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        accessibilityLabel={label}
        style={{
          minHeight: 54,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: error ? colors.danger : 'transparent',
          backgroundColor: colors.surfaceAlt,
          paddingHorizontal: 16,
          paddingVertical: 12,
          color: colors.ink,
          fontSize: fs(16),
          fontFamily: fontBody,
          ...(multiline ? { minHeight: fs(120), textAlignVertical: 'top' as const } : null),
        }}
      />
      {error ? (
        <Txt size={13} weight="600" color={colors.danger} lead={1.4}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

export function QuestFormScreen({ quest, onSave }: { quest?: Quest; onSave: (input: CustomInput) => void }) {
  const { t, colors } = useApp();
  const [name, setName] = useState(quest ? quest.name : '');
  const [region, setRegion] = useState(quest ? pick(quest.region, 'de') : '');
  const [days, setDays] = useState(quest ? String(quest.days) : '');
  const [costMin, setCostMin] = useState(quest ? String(quest.cost.min) : '');
  const [costMax, setCostMax] = useState(quest ? String(quest.cost.max) : '');
  const [description, setDescription] = useState(quest ? pick(quest.teaser, 'de') : '');
  const [steps, setSteps] = useState(quest ? quest.firstSteps.map((step) => pick(step, 'de')).join('\n') : '');
  const [errors, setErrors] = useState<CustomErrorKey[]>([]);

  const has = (key: CustomErrorKey) => errors.includes(key);
  const clear = (key: CustomErrorKey) => {
    if (errors.includes(key)) setErrors(errors.filter((item) => item !== key));
  };

  const submit = () => {
    const input: CustomInput = {
      name,
      region,
      days: parseNumber(days),
      costMin: parseNumber(costMin),
      costMax: parseNumber(costMax),
      description,
      steps: parseSteps(steps),
    };
    const found = validateCustom(input);
    setErrors(found);
    if (found.length === 0) onSave(input);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 32, gap: 18 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 8 }}>
          <Txt size={34} weight="800" lead={1.08} style={{ letterSpacing: -1.1 }}>
            {quest ? t.form.editTitle : t.form.newTitle}
          </Txt>
          <Txt size={15} color={colors.muted} lead={1.5}>
            {t.form.intro}
          </Txt>
        </View>

        <Input
          label={t.form.name}
          value={name}
          onChangeText={(value) => {
            setName(value);
            clear('name');
          }}
          placeholder={t.form.namePh}
          error={has('name') ? t.form.errors.name : undefined}
        />
        <Input
          label={t.form.region}
          value={region}
          onChangeText={(value) => {
            setRegion(value);
            clear('region');
          }}
          placeholder={t.form.regionPh}
          error={has('region') ? t.form.errors.region : undefined}
        />
        <Input
          label={t.form.days}
          value={days}
          onChangeText={(value) => {
            setDays(value);
            clear('days');
          }}
          placeholder={t.form.daysPh}
          keyboardType="number-pad"
          error={has('days') ? t.form.errors.days : undefined}
        />
        <Input
          label={t.form.costMin}
          value={costMin}
          onChangeText={(value) => {
            setCostMin(value);
            clear('cost');
          }}
          placeholder={t.form.costMinPh}
          keyboardType="number-pad"
          error={has('cost') ? t.form.errors.cost : undefined}
        />
        <Input
          label={t.form.costMax}
          value={costMax}
          onChangeText={(value) => {
            setCostMax(value);
            clear('cost');
          }}
          placeholder={t.form.costMaxPh}
          keyboardType="number-pad"
          error={has('cost') ? t.form.errors.cost : undefined}
        />
        <Input
          label={t.form.description}
          value={description}
          onChangeText={(value) => {
            setDescription(value);
            clear('description');
          }}
          placeholder={t.form.descriptionPh}
          multiline
          error={has('description') ? t.form.errors.description : undefined}
        />
        <Input
          label={t.form.steps}
          value={steps}
          onChangeText={(value) => {
            setSteps(value);
            clear('steps');
          }}
          placeholder={t.form.stepsPh}
          hint={t.form.stepsHint}
          multiline
          error={has('steps') ? t.form.errors.steps : undefined}
        />

        <ActionButton label={quest ? t.form.update : t.form.save} icon="checkmark" onPress={submit} />
      </ScrollView>
    </View>
  );
}
