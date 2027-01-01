// Small cinema-style pieces for camera, player and quality picker. Fixed film palette in both themes.
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { IconName } from '../components';
import { Txt } from '../components';
import { filmColors, fontBody } from '../theme';

// Lower third of a clip: quest day and calendar date. Same layout as the burned-in frame in the export.
export function FilmTag({ dayText, dateText }: { dayText: string; dateText: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        alignSelf: 'flex-start',
        maxWidth: '100%',
        backgroundColor: 'rgba(11, 11, 12, 0.78)',
        borderRadius: 18,
        padding: 10,
        paddingRight: 16,
      }}
    >
      <View style={{ backgroundColor: filmColors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
        <Text style={{ fontFamily: fontBody, fontSize: 15, fontWeight: '800', color: filmColors.accentInk, letterSpacing: 0.6, textTransform: 'uppercase' }}>
          {dayText}
        </Text>
      </View>
      <Text style={{ fontFamily: fontBody, fontSize: 16, fontWeight: '700', color: filmColors.ink }}>{dateText}</Text>
    </View>
  );
}

export function FilmButton({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  style,
  labelSize = 16,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  labelSize?: number;
}) {
  const primary = variant === 'primary';
  const ink = primary ? filmColors.accentInk : filmColors.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        {
          minHeight: 52,
          paddingHorizontal: 20,
          paddingVertical: 11,
          borderRadius: 999,
          backgroundColor: primary ? filmColors.accent : filmColors.surfaceAlt,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        },
        { opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={19} color={ink} /> : null}
      <Txt size={labelSize} weight="800" lead={1.2} color={ink} style={{ flexShrink: 1, letterSpacing: -0.1 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function FilmRoundButton({
  icon,
  onPress,
  label,
  tone = 'scrim',
  disabled,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  tone?: 'scrim' | 'surface';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tone === 'surface' ? filmColors.surfaceAlt : 'rgba(11, 11, 12, 0.62)',
        opacity: disabled ? 0.4 : pressed ? 0.65 : 1,
      })}
    >
      <Ionicons name={icon} size={22} color={filmColors.ink} />
    </Pressable>
  );
}
