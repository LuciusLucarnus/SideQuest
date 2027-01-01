// The image that gets shared: a calm, dark card with big type and the key facts of one quest.
// Colors and sizes are fixed, so the PNG looks the same in light and dark theme and at 150 % text.
import React from 'react';
import { Text, View, type StyleProp, type TextStyle } from 'react-native';
import type { ShareCardData } from '../shareCard';
import { fontBody } from '../theme';

export const SHARE_CARD_WIDTH = 340;

const C = {
  bg: '#0B0B0C',
  surface: '#1A1A1C',
  line: '#2A2A2E',
  ink: '#F4F4F2',
  soft: '#CFCFCC',
  muted: '#98989D',
  accent: '#4FE3B4',
  accentInk: '#06251C',
  danger: '#FF8B7A',
  track: '#2A2A2E',
};

function CardText({
  children,
  style,
  size = 15,
  weight = '400',
  color = C.ink,
  lead = 1.35,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
  size?: number;
  weight?: TextStyle['fontWeight'];
  color?: string;
  lead?: number;
}) {
  return (
    <Text
      style={[
        { fontSize: size, lineHeight: Math.round(size * lead), fontWeight: weight, color, fontFamily: fontBody, letterSpacing: size >= 24 ? -0.6 : 0 },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

function Label({ children, color = C.muted }: { children: string; color?: string }) {
  return (
    <CardText size={11} weight="700" color={color} lead={1.3} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>
      {children}
    </CardText>
  );
}

export function ShareCard({ data, width = SHARE_CARD_WIDTH }: { data: ShareCardData; width?: number }) {
  const barWidth = Math.round(Math.max(0, Math.min(1, data.packingRatio)) * 100);
  return (
    <View
      style={{
        width,
        backgroundColor: C.bg,
        borderRadius: 32,
        padding: 26,
        gap: 18,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <CardText size={19} weight="800" lead={1.2}>
            {data.brand}
          </CardText>
          <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.accent, marginLeft: 3, marginBottom: 4 }} />
        </View>
        <View style={{ backgroundColor: C.accentInk, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: C.line }}>
          <CardText size={11} weight="700" color={C.accent} lead={1.2} style={{ letterSpacing: 0.6, textTransform: 'uppercase' }}>
            {data.kind}
          </CardText>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <CardText size={32} weight="800" lead={1.1}>
          {data.title}
        </CardText>
        <CardText size={15} weight="600" color={C.soft}>
          {data.region}
        </CardText>
      </View>

      <View style={{ height: 1, backgroundColor: C.line }} />

      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Label>{data.periodLabel}</Label>
          <CardText size={16} weight="700" lead={1.3}>
            {data.period}
          </CardText>
        </View>
        {data.startDate ? (
          <View style={{ flex: 1, gap: 4 }}>
            <Label>{data.startLabel}</Label>
            <CardText size={16} weight="700" lead={1.3}>
              {data.startDate}
            </CardText>
          </View>
        ) : null}
      </View>

              <View style={{ backgroundColor: C.surface, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 16, gap: 4 }}>
        <Label color={C.accent}>{data.countdownLabel}</Label>
        <CardText size={19} weight="800" lead={1.3} color={C.accent}>
          {data.countdown}
        </CardText>
      </View>

      <View style={{ gap: 4 }}>
        <Label>{data.costLabel}</Label>
        <CardText
          size={data.costEmpty ? 18 : 32}
          weight={data.costEmpty ? '600' : '800'}
          lead={data.costEmpty ? 1.35 : 1.15}
          color={data.costEmpty ? C.muted : data.costNote && data.costOver ? C.danger : C.ink}
        >
          {data.cost}
        </CardText>
        {data.costNote ? (
          <CardText size={13} weight="600" color={data.costOver ? C.danger : C.accent}>
            {data.costNote}
          </CardText>
        ) : null}
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <Label>{data.packingLabel}</Label>
          <CardText size={14} weight="700" color={C.ink}>
            {data.packingLine}
          </CardText>
        </View>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: C.track }}>
          <View style={{ height: 8, borderRadius: 4, width: `${barWidth}%`, backgroundColor: barWidth > 0 ? C.accent : 'transparent' }} />
        </View>
      </View>

      <View style={{ height: 1, backgroundColor: C.line }} />

      <CardText size={13} color={C.muted} lead={1.4}>
        {data.footer}
      </CardText>
    </View>
  );
}
