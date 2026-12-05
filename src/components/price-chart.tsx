import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import type { ChartData, ChartRange } from '@/api/types';
import { tabular, usePalette } from '@/constants/theme';
import { fmtDate, fmtPct, fmtPrice } from '@/lib/format';

interface Props {
  data: ChartData | null;
  range: ChartRange;
  loading?: boolean;
  error?: string | null;
  height?: number;
}

const PAD_Y = 12;

export function PriceChart({ data, range, loading, error, height = 220 }: Props) {
  const { c } = usePalette();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const pts = useMemo(() => data?.points ?? [], [data]);
  const intraday = range === '1d' || range === '5d';
  const base = range === '1d' && data?.previousClose ? data.previousClose : pts[0]?.c;
  const last = pts[pts.length - 1]?.c;
  const up = last !== undefined && base !== undefined ? last >= base : true;
  const color = up ? c.up : c.down;

  const geo = useMemo(() => {
    if (pts.length < 2 || width === 0) return null;
    let min = Infinity;
    let max = -Infinity;
    for (const p of pts) {
      if (p.c < min) min = p.c;
      if (p.c > max) max = p.c;
    }
    if (range === '1d' && base) {
      min = Math.min(min, base);
      max = Math.max(max, base);
    }
    const span = max - min || 1;
    const h = height - PAD_Y * 2;
    const x = (i: number) => (i / (pts.length - 1)) * width;
    const y = (v: number) => PAD_Y + (1 - (v - min) / span) * h;
    let line = '';
    pts.forEach((p, i) => {
      line += `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.c).toFixed(1)}`;
    });
    const area = `${line}L${width},${height}L0,${height}Z`;
    return { line, area, x, y, baseY: base ? y(base) : null };
  }, [pts, width, height, range, base]);

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const pick = (locationX: number) => {
    if (!pts.length || !width) return;
    const i = Math.round((locationX / width) * (pts.length - 1));
    setActive(Math.max(0, Math.min(pts.length - 1, i)));
  };

  const shown = active !== null ? pts[active] : pts[pts.length - 1];
  const shownChange = shown && base ? ((shown.c - base) / base) * 100 : null;

  return (
    <View>
      <View style={styles.header}>
        <Text style={[styles.value, { color: c.text }, tabular]}>
          {shown ? fmtPrice(shown.c, data?.currency) : ' '}
        </Text>
        <Text style={[{ color: (shownChange ?? 0) >= 0 ? c.up : c.down, fontWeight: '700' }, tabular]}>
          {shownChange !== null ? fmtPct(shownChange) : ''}
        </Text>
        <Text style={{ color: c.textMuted, fontSize: 12, marginLeft: 'auto' }}>
          {shown ? fmtDate(shown.t, intraday) : ''}
        </Text>
      </View>

      <View
        style={{ height }}
        onLayout={onLayout}
        // Antippen/Ziehen zeigt den Kurs an der Stelle; vertikales Scrollen bleibt möglich
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        onResponderRelease={() => setActive(null)}
        onResponderTerminate={() => setActive(null)}>
        {geo ? (
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.28} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {geo.baseY !== null && range === '1d' ? (
              <Line
                x1={0}
                x2={width}
                y1={geo.baseY}
                y2={geo.baseY}
                stroke={c.textMuted}
                strokeDasharray="4 4"
                strokeWidth={1}
                opacity={0.5}
              />
            ) : null}
            <Path d={geo.area} fill="url(#fill)" />
            <Path d={geo.line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
            {active !== null ? (
              <>
                <Line
                  x1={geo.x(active)}
                  x2={geo.x(active)}
                  y1={0}
                  y2={height}
                  stroke={c.textMuted}
                  strokeWidth={1}
                />
                <Circle cx={geo.x(active)} cy={geo.y(pts[active].c)} r={5} fill={color} stroke={c.card} strokeWidth={2} />
              </>
            ) : null}
          </Svg>
        ) : (
          <View style={styles.center}>
            {loading ? (
              <ActivityIndicator color={c.accent} />
            ) : (
              <Text style={{ color: c.textMuted }}>{error ?? 'Keine Chartdaten verfügbar'}</Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 8 },
  value: { fontSize: 22, fontWeight: '800' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
