import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Alert, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Quote } from '@/api/types';
import { StockRow } from '@/components/stock-row';
import { Banner, Button, Card, Chip, EmptyState, Muted, SectionLabel, Title } from '@/components/ui';
import { space, usePalette } from '@/constants/theme';
import { UNIVERSES } from '@/data/universes';
import { useConsensus } from '@/hooks/use-consensus';
import { useQuotes } from '@/hooks/use-quotes';
import { enqueue, useEnrichStatus } from '@/lib/enrichment';
import { describeCriteria } from '@/lib/criteria-text';
import { fmtAgo, fmtNumber, fmtPct } from '@/lib/format';
import {
  activeCriteriaCount,
  checkFilter,
  derive,
  valueScore,
} from '@/lib/valuation';
import { allPresets, useApp, type SortKey } from '@/store/app-store';

interface Row {
  quote: Quote;
  score: number | null;
  fromHigh: number | null;
}

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'score', label: 'Value-Score' },
  { key: 'pe', label: 'KGV' },
  { key: 'dividend', label: 'Dividende' },
  { key: 'fromHigh', label: 'Abstand Hoch' },
  { key: 'change', label: 'Heute' },
];

export default function ScreenerScreen() {
  const { c } = usePalette();
  const s = useApp();
  const presets = allPresets(s.userPresets);

  const symbols = useMemo(() => {
    const set = new Set<string>();
    for (const id of s.universeIds) {
      if (id === 'watch') s.watchlist.forEach((x) => set.add(x));
      else if (id === 'custom') s.customSymbols.forEach((x) => set.add(x));
      else UNIVERSES.find((u) => u.id === id)?.symbols.forEach((x) => set.add(x));
    }
    return [...set];
  }, [s.universeIds, s.watchlist, s.customSymbols]);

  const { quotes: rawQuotes, loading, error, progress, refresh, updatedAt } = useQuotes(symbols);
  // Konsens: Finnhub für alle Aktien, FMP (Tageskontingent) nur für die Treffer
  const enriched = useConsensus(rawQuotes, { fmp: false, priority: 1 });
  const quotes = useMemo(() => enriched.map((e) => e.quote), [enriched]);
  const enrichPending = useEnrichStatus((st) => st.pending);

  const rows = useMemo(() => {
    const out: Row[] = [];
    for (const q of quotes) {
      const d = derive(q);
      const score = valueScore(q, d).total;
      if (checkFilter(q, s.criteria, d, score).passed) out.push({ quote: q, score, fromHigh: d.fromHigh52 });
    }
    const val = (r: Row): number => {
      switch (s.sortKey) {
        case 'score':
          return -(r.score ?? -1);
        case 'pe':
          return r.quote.pe && r.quote.pe > 0 ? r.quote.pe : 9999;
        case 'dividend':
          return -(r.quote.dividendYield ?? 0);
        case 'fromHigh':
          return r.fromHigh ?? 0;
        case 'change':
          return -(r.quote.changePct ?? -999);
        default:
          return 0;
      }
    };
    return out.sort((a, b) => val(a) - val(b));
  }, [quotes, s.criteria, s.sortKey]);

  const hitKey = rows
    .slice(0, 40)
    .map((r) => r.quote.symbol)
    .join(',');
  useEffect(() => {
    if (hitKey) enqueue(hitKey.split(','), { fmp: true, priority: 2 });
  }, [hitKey]);

  const limited = quotes.length > 0 && quotes.filter((q) => q.limited).length > quotes.length / 2;
  const activePreset = presets.find((p) => p.id === s.activePresetId);

  const confirmDelete = (id: string, name: string) =>
    Alert.alert('Filter löschen?', `„${name}“ wird entfernt.`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: () => s.deletePreset(id) },
    ]);

  const header = (
    <View>
      <Title sub="Günstige und unterbewertete Aktien finden">Screener</Title>

      <SectionLabel>Märkte</SectionLabel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscroll}>
        <Chip label="⭐ Watchlist" active={s.universeIds.includes('watch')} onPress={() => s.toggleUniverse('watch')} />
        {UNIVERSES.map((u) => (
          <Chip
            key={u.id}
            label={`${u.flag} ${u.name}`}
            active={s.universeIds.includes(u.id)}
            onPress={() => s.toggleUniverse(u.id)}
          />
        ))}
        {s.customSymbols.length ? (
          <Chip
            label={`📝 Eigene Liste (${s.customSymbols.length})`}
            active={s.universeIds.includes('custom')}
            onPress={() => s.toggleUniverse('custom')}
          />
        ) : null}
      </ScrollView>

      <SectionLabel>Strategie</SectionLabel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscroll}>
        {presets.map((p) => (
          <Chip
            key={p.id}
            label={p.name}
            icon={p.builtIn ? undefined : 'bookmark'}
            active={s.activePresetId === p.id}
            onPress={() => s.applyPreset(p.id)}
            onLongPress={p.builtIn ? undefined : () => confirmDelete(p.id, p.name)}
          />
        ))}
      </ScrollView>

      <Card style={{ marginTop: space.xs }}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>
          {activePreset ? activePreset.name : 'Eigene Kriterien'}
        </Text>
        {activePreset ? <Muted style={{ marginTop: 2 }}>{activePreset.description}</Muted> : null}
        <View style={[styles.wrap, { marginTop: space.md }]}>
          {describeCriteria(s.criteria).map((t) => (
            <View key={t} style={[styles.tag, { backgroundColor: c.accentSoft }]}>
              <Text style={{ color: c.accent, fontSize: 12, fontWeight: '700' }}>{t}</Text>
            </View>
          ))}
          {activeCriteriaCount(s.criteria) === 0 ? <Muted>Keine Kriterien aktiv – alle Aktien werden angezeigt.</Muted> : null}
        </View>
        <Button
          label="Filter anpassen"
          icon="options-outline"
          variant="secondary"
          onPress={() => router.push('/filters')}
          style={{ marginTop: space.sm }}
        />
      </Card>

      {error ? <View style={{ marginTop: space.md }}><Banner tone="down" icon="cloud-offline" text={error} /></View> : null}
      {limited ? (
        <View style={{ marginTop: space.md }}>
          <Banner text="Fundamentaldaten sind derzeit nur eingeschränkt verfügbar. Kriterien wie KGV oder KBV können nicht geprüft werden." />
        </View>
      ) : null}

      <SectionLabel
        right={
          <Muted>
            {progress
              ? `Lade ${progress.done} / ${progress.total} …`
              : enrichPending
                ? `Quellenabgleich: noch ${enrichPending}`
                : `Stand ${fmtAgo(updatedAt)}`}
          </Muted>
        }>
        {symbols.length ? `${rows.length} Treffer von ${quotes.length}` : 'Ergebnisse'}
      </SectionLabel>

      {rows.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hscroll}>
          {SORTS.map((o) => (
            <Chip key={o.key} label={o.label} active={s.sortKey === o.key} onPress={() => s.setSortKey(o.key)} />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <FlatList
        contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }}
        ListHeaderComponent={header}
        data={rows}
        keyExtractor={(r) => r.quote.symbol}
        renderItem={({ item }) => <StockRow quote={item.quote} extra={rowExtra(item, s.sortKey)} />}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.accent} />}
        ListEmptyComponent={
          !symbols.length ? (
            <EmptyState icon="globe-outline" title="Kein Markt gewählt" text="Wähle oben mindestens einen Markt aus." />
          ) : loading ? (
            <Muted style={{ textAlign: 'center', marginTop: 24 }}>Aktien werden analysiert …</Muted>
          ) : (
            <EmptyState
              icon="funnel-outline"
              title="Keine Treffer"
              text="Keine Aktie erfüllt alle Kriterien. Lockere die Filter oder wähle weitere Märkte."
            />
          )
        }
        ListFooterComponent={
          rows.length ? (
            <Muted style={{ textAlign: 'center', marginTop: space.md }}>
              Keine Anlageberatung. Kennzahlen dienen der Orientierung und ersetzen keine eigene Analyse.
            </Muted>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

function rowExtra(r: Row, sort: SortKey): string {
  const q = r.quote;
  const parts: string[] = [];
  if (sort === 'dividend') parts.push(`Div. ${fmtNumber(q.dividendYield ?? 0, 1)} %`);
  if (sort === 'fromHigh') parts.push(`${fmtPct(r.fromHigh, 0)} v. Hoch`);
  if (q.pe) parts.push(`KGV ${fmtNumber(q.pe, 1)}`);
  if (q.pb && parts.length < 2) parts.push(`KBV ${fmtNumber(q.pb, 1)}`);
  if (q.dividendYield && parts.length < 2) parts.push(`Div. ${fmtNumber(q.dividendYield, 1)} %`);
  return parts.slice(0, 2).join(' · ');
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  hscroll: { marginHorizontal: -space.lg, paddingLeft: space.lg, flexGrow: 0 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginRight: 6, marginBottom: 6 },
});
