import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SOURCE_SHORT, type ConsensusField, type SourceId } from '@/api/sources/types';
import { Card, Muted } from '@/components/ui';
import { space, tabular, usePalette } from '@/constants/theme';
import { AGREEMENT_LABEL, overallAgreement, type Agreement, type ConsensusReport } from '@/lib/consensus';
import { fmtBig, fmtNumber, fmtPct } from '@/lib/format';
import type { RefEntry } from '@/store/app-store';

const ROWS: { field: ConsensusField; label: string; fmt: (v: number) => string }[] = [
  { field: 'price', label: 'Kurs', fmt: (v) => fmtNumber(v, 2) },
  { field: 'pe', label: 'KGV', fmt: (v) => fmtNumber(v, 1) },
  { field: 'pb', label: 'KBV', fmt: (v) => fmtNumber(v, 2) },
  { field: 'dividendYield', label: 'Dividende', fmt: (v) => fmtPct(v, 2, false) },
  { field: 'eps', label: 'Gewinn/Aktie', fmt: (v) => fmtNumber(v, 2) },
  { field: 'bookValue', label: 'Buchwert/Aktie', fmt: (v) => fmtNumber(v, 2) },
  { field: 'high52', label: '52W-Hoch', fmt: (v) => fmtNumber(v, 2) },
  { field: 'marketCap', label: 'Börsenwert', fmt: (v) => fmtBig(v) },
];

interface Props {
  report: ConsensusReport;
  /** Status der Zusatzquellen für dieses Symbol */
  entries: Partial<Record<'finnhub' | 'fmp', RefEntry>>;
  enabled: Record<'finnhub' | 'fmp', boolean>;
}

export function SourceComparison({ report, entries, enabled }: Props) {
  const { c } = usePalette();
  const columns: SourceId[] = ['yahoo', ...(['finnhub', 'fmp'] as const).filter((id) => enabled[id])];
  const overall = overallAgreement(report);
  const tone = agreementColor(overall, c);

  if (columns.length === 1) {
    return (
      <Card>
        <Text style={{ color: c.text, fontWeight: '700' }}>Nur eine Datenquelle aktiv</Text>
        <Muted style={{ marginTop: 4 }}>
          Für zuverlässigere Bewertungen kannst du unter „Mehr → Datenquellen“ kostenlose Schlüssel für Finnhub und
          Financial Modeling Prep hinterlegen. Die App bildet dann aus allen Quellen einen Konsens.
        </Muted>
        <Pressable onPress={() => router.push('/settings')} style={{ marginTop: space.sm }}>
          <Text style={{ color: c.accent, fontWeight: '700' }}>Datenquellen einrichten</Text>
        </Pressable>
      </Card>
    );
  }

  return (
    <Card>
      <View style={[styles.badge, { backgroundColor: tone.bg }]}>
        <Text style={{ color: tone.fg, fontWeight: '800' }}>{AGREEMENT_LABEL[overall]}</Text>
      </View>
      <Muted style={{ marginTop: 6 }}>
        Value-Score und Filter verwenden den Konsens (Median). Abweichungen über 5 % sind markiert, Ausreißer
        durchgestrichen.
      </Muted>

      <View style={[styles.row, styles.head, { borderBottomColor: c.border }]}>
        <Text style={[styles.label, { color: c.textMuted }]}> </Text>
        {columns.map((id) => (
          <Text key={id} style={[styles.cell, styles.headText, { color: c.textMuted }]}>
            {SOURCE_SHORT[id]}
          </Text>
        ))}
        <Text style={[styles.cell, styles.headText, { color: c.text }]}>Konsens</Text>
      </View>

      {ROWS.map((r) => {
        const fc = report[r.field];
        return (
          <View key={r.field} style={[styles.row, { borderBottomColor: c.border }]}>
            <Text style={[styles.label, { color: c.text }]}>{r.label}</Text>
            {columns.map((id) => {
              const v = fc?.values.find((x) => x.source === id);
              if (!v) return <Text key={id} style={[styles.cell, { color: c.textMuted }]}>–</Text>;
              const dev = fc ? Math.abs(v.value - fc.value) / Math.abs(fc.value || 1) : 0;
              const color = v.outlier ? c.down : dev > 0.2 ? c.down : dev > 0.05 ? c.warn : c.text;
              return (
                <Text
                  key={id}
                  style={[
                    styles.cell,
                    tabular,
                    { color, textDecorationLine: v.outlier ? 'line-through' : 'none' },
                  ]}
                  numberOfLines={1}>
                  {r.fmt(v.value)}
                </Text>
              );
            })}
            <Text style={[styles.cell, tabular, { color: c.text, fontWeight: '800' }]} numberOfLines={1}>
              {fc ? r.fmt(fc.value) : '–'}
            </Text>
          </View>
        );
      })}

      <View style={{ marginTop: space.sm, gap: 2 }}>
        {(['finnhub', 'fmp'] as const)
          .filter((id) => enabled[id])
          .map((id) => {
            const e = entries[id];
            const text = !e
              ? 'wird geladen …'
              : e.ok
                ? `Stand ${new Date(e.snap.fetchedAt).toLocaleString('de-AT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
                : e.notCovered
                  ? 'Aktie im Gratis-Tarif nicht verfügbar'
                  : e.message;
            return (
              <Muted key={id} style={{ fontSize: 12 }}>
                {SOURCE_SHORT[id]}: {text}
              </Muted>
            );
          })}
        <Muted style={{ fontSize: 12 }}>
          Hinweis: Kurse und Kennzahlen können je nach Quelle in unterschiedlicher Währung oder Börse notieren.
        </Muted>
      </View>
    </Card>
  );
}

function agreementColor(a: Agreement, c: ReturnType<typeof usePalette>['c']) {
  switch (a) {
    case 'high':
      return { fg: c.up, bg: c.upSoft };
    case 'medium':
      return { fg: c.warn, bg: c.warnSoft };
    case 'low':
      return { fg: c.down, bg: c.downSoft };
    default:
      return { fg: c.textMuted, bg: c.cardAlt };
  }
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { marginTop: space.md },
  headText: { fontSize: 12, fontWeight: '700' },
  label: { flex: 1.3, fontSize: 13, fontWeight: '600' },
  cell: { flex: 1, fontSize: 13, textAlign: 'right' },
});
