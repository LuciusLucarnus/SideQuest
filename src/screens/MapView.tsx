import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { MAP_HEIGHT, MAP_WIDTH, MAP_ZONES, mapPoints } from '../mapLayout';
import { questName } from '../match';
import { useApp } from '../state';
import { fontBody } from '../theme';
import type { Quest } from '../types';

// Own SVG map: nine region areas, one point per quest. No map service, no tiles.
// The SVG draws areas and labels; pressable dots sit above it so every point has a 48 px target.
export function MapView({ quests, onOpen }: { quests: Quest[]; onOpen: (id: string) => void }) {
  const { colors, t, lang, fs } = useApp();
  const [width, setWidth] = useState(0);
  const points = useMemo(() => mapPoints(quests), [quests]);
  const height = width > 0 ? (width * MAP_HEIGHT) / MAP_WIDTH : 0;
  const scale = width / MAP_WIDTH;

  return (
    <View
      testID="quest-map"
      accessibilityLabel={t.viewMap}
      style={{
        backgroundColor: colors.surfaceAlt,
        borderRadius: 26,
        overflow: 'hidden',
      }}
    >
      <View
        style={{ width: '100%', aspectRatio: MAP_WIDTH / MAP_HEIGHT }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <>
            <Svg width={width} height={height} viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} style={{ position: 'absolute', left: 0, top: 0 }}>
              {MAP_ZONES.map((zone) => (
                <React.Fragment key={zone.area}>
                  <Rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx={22}
                    fill={colors.surface}
                    stroke={colors.line}
                    strokeWidth={1}
                  />
                  <SvgText
                    x={zone.x + 14}
                    y={zone.y + 21}
                    fill={colors.muted}
                    fontSize={fs(11)}
                    fontWeight="700"
                    letterSpacing={0.8}
                    fontFamily={fontBody}
                  >
                    {t.area[zone.area].toUpperCase()}
                  </SvgText>
                </React.Fragment>
              ))}
            </Svg>
            {points.map((point) => (
              <Pressable
                key={point.id}
                onPress={() => onOpen(point.id)}
                accessibilityRole="button"
                accessibilityLabel={questName(point.quest, lang)}
                style={({ pressed }) => ({
                  position: 'absolute',
                  left: point.x * scale - 24,
                  top: point.y * scale - 24,
                  width: 48,
                  height: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.5 : 1,
                })}
              >
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: colors.accent,
                    borderWidth: 3,
                    borderColor: colors.surfaceAlt,
                  }}
                />
              </Pressable>
            ))}
          </>
        ) : null}
      </View>
    </View>
  );
}
