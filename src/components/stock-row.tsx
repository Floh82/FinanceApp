import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Quote } from '@/api/types';
import { ChangePill, RangeBar, ScoreBadge } from '@/components/ui';
import { space, tabular, usePalette } from '@/constants/theme';
import { fmtNumber, fmtPct, fmtPrice } from '@/lib/format';
import { derive, valueScore } from '@/lib/valuation';

interface Props {
  quote: Quote;
  /** Zusatzinfo unter dem Namen (z. B. Kennzahlen im Screener) */
  extra?: string;
  showScore?: boolean;
}

function StockRowBase({ quote: q, extra, showScore = true }: Props) {
  const { c } = usePalette();
  const d = derive(q);
  const score = valueScore(q, d).total;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/stock/[symbol]', params: { symbol: q.symbol } })}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.cardAlt : c.card, borderColor: c.border }]}
      accessibilityRole="button"
      accessibilityLabel={`${q.name}, Kurs ${fmtPrice(q.price, q.currency)}, ${fmtPct(q.changePct)}`}>
      {showScore ? <ScoreBadge score={score} /> : null}
      <View style={{ flex: 1, marginLeft: showScore ? space.md : 0, marginRight: space.sm }}>
        <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>
          {q.name}
        </Text>
        <Text style={[styles.meta, { color: c.textMuted }]} numberOfLines={1}>
          {q.symbol}
          {extra ? `  ·  ${extra}` : q.pe ? `  ·  KGV ${fmtNumber(q.pe, 1)}` : ''}
        </Text>
        <View style={{ marginTop: 8, marginRight: space.lg }}>
          <RangeBar pos={d.rangePos52} compact />
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.price, { color: c.text }, tabular]}>{fmtPrice(q.price, q.currency)}</Text>
        <View style={{ marginTop: 4 }}>
          <ChangePill pct={q.changePct} text={fmtPct(q.changePct)} />
        </View>
      </View>
    </Pressable>
  );
}

export const StockRow = memo(StockRowBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: space.sm,
  },
  name: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 13, marginTop: 2 },
  price: { fontSize: 16, fontWeight: '700' },
});
