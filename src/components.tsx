import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Image,
  Pressable,
  Text,
  View,
  type PressableStateCallbackType,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useApp } from './state';
import { fontBody } from './theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

type TxtProps = {
  size?: number;
  weight?: TextStyle['fontWeight'];
  color?: string;
  lead?: number;
  // Brand lettering keeps its size when the reader picks the large text setting.
  fixed?: boolean;
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
};

export function Txt({ size = 16, weight = '400', color, lead = 1.45, fixed = false, numberOfLines, style, children }: TxtProps) {
  const { fs, colors } = useApp();
  const px = fixed ? size : fs(size);
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        { fontSize: px, lineHeight: Math.round(px * lead), fontWeight: weight, color: color ?? colors.ink, fontFamily: fontBody },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function pressOpacity({ pressed }: PressableStateCallbackType): ViewStyle {
  return { opacity: pressed ? 0.6 : 1 };
}

export function IconButton({ name, onPress, label, tone = 'plain' }: { name: IconName; onPress: () => void; label: string; tone?: 'plain' | 'surface' }) {
  const { colors, fs } = useApp();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        {
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: tone === 'surface' ? colors.surface : 'transparent',
        },
        { opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={name} size={fs(22)} color={colors.ink} />
    </Pressable>
  );
}

export function Header({ onBack }: { onBack?: () => void }) {
  const { colors, updateSettings, settings, t } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 8,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
        {onBack ? (
          <IconButton name="arrow-back" onPress={onBack} label={t.back} tone="surface" />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
            <Image source={require('../assets/icon.png')} style={{ width: 38, height: 38, borderRadius: 12 }} accessibilityIgnoresInvertColors />
            <Txt size={22} weight="800" lead={1.2} fixed style={{ letterSpacing: -0.6 }}>
              SideQuest
            </Txt>
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          onPress={() => updateSettings({ lang: settings.lang === 'de' ? 'en' : 'de' })}
          accessibilityRole="button"
          accessibilityLabel={t.a11y.language}
          style={({ pressed }) => [
            {
              height: 48,
              paddingHorizontal: 16,
              borderRadius: 999,
              backgroundColor: colors.surface,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            },
            { opacity: pressed ? 0.65 : 1 },
          ]}
        >
          {(['de', 'en'] as const).map((code) => (
            <Txt
              key={code}
              size={13}
              weight="800"
              lead={1.1}
              color={settings.lang === code ? colors.accent : colors.muted}
              style={{ letterSpacing: 0.6 }}
            >
              {code.toUpperCase()}
            </Txt>
          ))}
        </Pressable>
        <IconButton
          name={settings.theme === 'dark' ? 'sunny-outline' : 'moon-outline'}
          onPress={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
          label={t.a11y.theme}
          tone="surface"
        />
      </View>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      style={({ pressed }) => [
        {
          minHeight: 48,
          paddingHorizontal: 20,
          paddingVertical: 10,
          borderRadius: 999,
          backgroundColor: selected ? colors.accent : colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        },
        { opacity: pressed ? 0.72 : 1 },
      ]}
    >
      <Txt size={15} weight="700" lead={1.25} color={selected ? colors.accentInk : colors.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function OptionGroup<T extends string>({
  label,
  hint,
  options,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors } = useApp();
  return (
    <View
      accessibilityRole="radiogroup"
      style={{
        backgroundColor: colors.surface,
        borderRadius: 26,
        padding: 20,
        gap: 14,
      }}
    >
      <View style={{ gap: 5 }}>
        <Txt size={20} weight="800" lead={1.25} style={{ letterSpacing: -0.3 }}>
          {label}
        </Txt>
        {hint ? (
          <Txt size={14} color={colors.muted} lead={1.45}>
            {hint}
          </Txt>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {options.map((option) => (
          <Chip key={option.value} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
        ))}
      </View>
    </View>
  );
}

export function Pill({ label }: { label: string }) {
  const { colors, fs } = useApp();
  return (
    <View
      style={{
        backgroundColor: colors.accentSoft,
        paddingHorizontal: fs(12),
        paddingVertical: fs(6),
        borderRadius: 999,
        alignSelf: 'flex-start',
      }}
    >
      <Txt size={12} weight="800" lead={1.2} color={colors.accent} style={{ letterSpacing: 0.3 }}>
        {label}
      </Txt>
    </View>
  );
}

export function ActionButton({
  label,
  onPress,
  icon,
  variant = 'primary',
  tone = 'default',
  disabled,
  labelSize = 17,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary';
  tone?: 'default' | 'danger';
  disabled?: boolean;
  labelSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, fs } = useApp();
  const danger = tone === 'danger';
  const primary = variant === 'primary' && !danger;
  const labelColor = primary ? colors.accentInk : danger ? colors.danger : colors.ink;
  const background = primary ? colors.accent : colors.surfaceAlt;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        {
          minHeight: 56,
          paddingHorizontal: 22,
          paddingVertical: 12,
          borderRadius: 999,
          backgroundColor: background,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        },
        { opacity: disabled ? 0.4 : pressed ? 0.78 : 1 },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={fs(20)} color={labelColor} /> : null}
      <Txt size={labelSize} weight="800" lead={1.2} color={labelColor} style={{ flexShrink: 1, letterSpacing: -0.1 }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function FilterRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 10 }}>
      <Txt size={17} weight="800" style={{ letterSpacing: -0.2 }}>
        {label}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => (
          <Chip key={option.value} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
        ))}
      </View>
    </View>
  );
}

export function TabBar({ tab, onChange }: { tab: 'explore' | 'saved'; onChange: (tab: 'explore' | 'saved') => void }) {
  const { colors, t, fs } = useApp();
  const items: { key: 'explore' | 'saved'; label: string; icon: IconName; activeIcon: IconName }[] = [
    { key: 'explore', label: t.tabs.explore, icon: 'compass-outline', activeIcon: 'compass' },
    { key: 'saved', label: t.tabs.saved, icon: 'bookmark-outline', activeIcon: 'bookmark' },
  ];
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surface,
        paddingBottom: 8,
        paddingTop: 8,
      }}
    >
      {items.map((item) => {
        const active = tab === item.key;
        return (
          <Pressable
            key={item.key}
            onPress={() => onChange(item.key)}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 4 },
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <View
              style={{
                width: 64,
                height: 34,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? colors.accentSoft : 'transparent',
              }}
            >
              <Ionicons name={active ? item.activeIcon : item.icon} size={fs(22)} color={active ? colors.accent : colors.muted} />
            </View>
            <Txt size={12} weight={active ? '800' : '600'} lead={1.2} color={active ? colors.ink : colors.muted}>
              {item.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
