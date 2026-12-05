import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { radius, space, tabular, usePalette } from '@/constants/theme';
import { scoreLabel, scoreLevel } from '@/lib/valuation';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>
      {children}
    </View>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: string }) {
  const { c } = usePalette();
  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={[styles.title, { color: c.text }]}>{children}</Text>
      {sub ? <Text style={[styles.sub, { color: c.textMuted }]}>{sub}</Text> : null}
    </View>
  );
}

export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const { c } = usePalette();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.section, { color: c.textMuted }]}>{children}</Text>
      {right}
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const { c } = usePalette();
  return <Text style={[{ color: c.textMuted, fontSize: 13, lineHeight: 18 }, style]}>{children}</Text>;
}

export function Chip({
  label,
  active,
  onPress,
  icon,
  onLongPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  icon?: IconName;
}) {
  const { c } = usePalette();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: active ? c.accent : c.card,
          borderColor: active ? c.accent : c.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}>
      {icon ? (
        <Ionicons name={icon} size={14} color={active ? '#fff' : c.textMuted} style={{ marginRight: 4 }} />
      ) : null}
      <Text style={{ color: active ? '#fff' : c.text, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  loading,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = usePalette();
  const bg = variant === 'primary' ? c.accent : variant === 'danger' ? c.downSoft : c.cardAlt;
  const fg = variant === 'primary' ? '#fff' : variant === 'danger' ? c.down : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : icon ? (
        <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 8 }} />
      ) : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: 15, marginLeft: loading ? 8 : 0 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChangePill({ pct, text }: { pct: number | null | undefined; text: string }) {
  const { c } = usePalette();
  const up = (pct ?? 0) > 0;
  const down = (pct ?? 0) < 0;
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: up ? c.upSoft : down ? c.downSoft : c.cardAlt },
      ]}>
      <Text
        style={[
          { color: up ? c.up : down ? c.down : c.textMuted, fontWeight: '700', fontSize: 13 },
          tabular,
        ]}>
        {text}
      </Text>
    </View>
  );
}

export function ScoreBadge({ score, size = 'sm' }: { score: number | null; size?: 'sm' | 'lg' }) {
  const { c } = usePalette();
  const level = scoreLevel(score);
  const fg = level === 'good' ? c.up : level === 'neutral' ? c.warn : level === 'bad' ? c.down : c.textMuted;
  const bg = level === 'good' ? c.upSoft : level === 'neutral' ? c.warnSoft : level === 'bad' ? c.downSoft : c.cardAlt;
  if (size === 'lg') {
    return (
      <View style={[styles.scoreLg, { backgroundColor: bg }]}>
        <Text style={[{ color: fg, fontSize: 34, fontWeight: '800' }, tabular]}>{score ?? '–'}</Text>
        <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{scoreLabel(score)}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.scoreSm, { backgroundColor: bg }]}>
      <Text style={[{ color: fg, fontSize: 13, fontWeight: '800' }, tabular]}>{score ?? '–'}</Text>
    </View>
  );
}

/** Balken für die Position des Kurses in der 52-Wochen-Spanne. */
export function RangeBar({ pos, compact }: { pos: number | null; compact?: boolean }) {
  const { c } = usePalette();
  if (pos === null) return <View style={{ height: compact ? 4 : 6 }} />;
  const p = Math.max(0, Math.min(100, pos));
  return (
    <View style={{ height: compact ? 4 : 6, borderRadius: 3, backgroundColor: c.cardAlt, justifyContent: 'center' }}>
      <View style={{ width: `${p}%`, height: '100%', borderRadius: 3, backgroundColor: c.accentSoft }} />
      <View
        style={{
          position: 'absolute',
          left: `${p}%`,
          marginLeft: -(compact ? 4 : 6),
          width: compact ? 8 : 12,
          height: compact ? 8 : 12,
          borderRadius: 6,
          backgroundColor: c.accent,
          borderWidth: 2,
          borderColor: c.card,
        }}
      />
    </View>
  );
}

export function Metric({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'up' | 'down' | 'warn';
}) {
  const { c } = usePalette();
  const color = tone === 'up' ? c.up : tone === 'down' ? c.down : tone === 'warn' ? c.warn : c.text;
  return (
    <View style={[styles.metric, { backgroundColor: c.cardAlt }]}>
      <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <Text style={[{ color, fontSize: 17, fontWeight: '700', marginTop: 2 }, tabular]} numberOfLines={1}>
        {value}
      </Text>
      {hint ? <Text style={{ color: c.textMuted, fontSize: 11, marginTop: 1 }}>{hint}</Text> : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  const { c } = usePalette();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}>
        <Ionicons name={icon} size={28} color={c.accent} />
      </View>
      <Text style={{ color: c.text, fontSize: 17, fontWeight: '700', marginTop: space.md }}>{title}</Text>
      <Text style={{ color: c.textMuted, fontSize: 14, textAlign: 'center', marginTop: 6, lineHeight: 20 }}>
        {text}
      </Text>
      {action ? <View style={{ marginTop: space.lg, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Banner({ text, tone = 'warn', icon }: { text: string; tone?: 'warn' | 'down' | 'info'; icon?: IconName }) {
  const { c } = usePalette();
  const bg = tone === 'down' ? c.downSoft : tone === 'info' ? c.accentSoft : c.warnSoft;
  const fg = tone === 'down' ? c.down : tone === 'info' ? c.accent : c.warn;
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <Ionicons name={icon ?? 'information-circle'} size={18} color={fg} style={{ marginRight: 8 }} />
      <Text style={{ color: fg, flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  sub: { fontSize: 14, marginTop: 2 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.lg,
    marginBottom: space.sm,
  },
  section: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginRight: space.sm,
    marginBottom: space.sm,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: radius.md,
  },
  pill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, minWidth: 78, alignItems: 'center' },
  scoreSm: { width: 38, height: 26, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  scoreLg: { width: 96, height: 96, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  metric: { flexBasis: '47%', flexGrow: 1, borderRadius: radius.md, padding: space.md },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, padding: space.md, marginBottom: space.md },
});
