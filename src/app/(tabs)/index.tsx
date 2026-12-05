import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StockRow } from '@/components/stock-row';
import { Banner, Button, Card, Chip, EmptyState, Muted, Title } from '@/components/ui';
import { space, tabular, usePalette } from '@/constants/theme';
import { useConsensus } from '@/hooks/use-consensus';
import { useQuotes } from '@/hooks/use-quotes';
import { useEnrichStatus } from '@/lib/enrichment';
import { fmtAgo, fmtPct } from '@/lib/format';
import { valueScore } from '@/lib/valuation';
import { useApp } from '@/store/app-store';

type Order = 'custom' | 'change' | 'score';

export default function WatchlistScreen() {
  const { c } = usePalette();
  const watchlist = useApp((s) => s.watchlist);
  const toggleWatch = useApp((s) => s.toggleWatch);
  const moveWatch = useApp((s) => s.moveWatch);
  const { quotes: rawQuotes, loading, error, refresh, updatedAt } = useQuotes(watchlist);
  // Konsens aus allen aktivierten Quellen (Watchlist nutzt auch das FMP-Kontingent)
  const enriched = useConsensus(rawQuotes, { fmp: true, priority: 3 });
  const quotes = useMemo(() => enriched.map((e) => e.quote), [enriched]);
  const maxSources = enriched.reduce((m, e) => Math.max(m, e.sources), 1);
  const enrichPending = useEnrichStatus((st) => st.pending);
  const [order, setOrder] = useState<Order>('custom');
  const [editing, setEditing] = useState(false);

  const sorted = useMemo(() => {
    const bySymbol = new Map(quotes.map((q) => [q.symbol.toUpperCase(), q]));
    const list = watchlist.map((s) => bySymbol.get(s.toUpperCase())).filter((q) => !!q);
    if (order === 'change') return [...list].sort((a, b) => (b.changePct ?? -999) - (a.changePct ?? -999));
    if (order === 'score')
      return [...list].sort((a, b) => (valueScore(b).total ?? -1) - (valueScore(a).total ?? -1));
    return list;
  }, [quotes, watchlist, order]);

  const summary = useMemo(() => {
    const changes = quotes.map((q) => q.changePct).filter((v): v is number => typeof v === 'number');
    const avg = changes.length ? changes.reduce((s, v) => s + v, 0) / changes.length : null;
    const upCount = changes.filter((v) => v > 0).length;
    const cheap = quotes.filter((q) => (valueScore(q).total ?? 0) >= 65).length;
    return { avg, upCount, downCount: changes.length - upCount, cheap };
  }, [quotes]);

  const limited = quotes.length > 0 && quotes.every((q) => q.limited);

  const header = (
    <View>
      <View style={styles.titleRow}>
        <Title
          sub={`Aktualisiert ${fmtAgo(updatedAt)}${maxSources > 1 ? ` · ${maxSources} Quellen` : ''}${
            enrichPending ? ' · Abgleich läuft …' : ''
          }`}>
          Watchlist
        </Title>
        {watchlist.length > 0 ? (
          <Pressable onPress={() => setEditing((e) => !e)} hitSlop={10} style={{ paddingTop: 10 }}>
            <Text style={{ color: c.accent, fontSize: 16, fontWeight: '600' }}>{editing ? 'Fertig' : 'Bearbeiten'}</Text>
          </Pressable>
        ) : null}
      </View>

      {watchlist.length > 0 ? (
        <Card style={{ marginBottom: space.md }}>
          <View style={{ flexDirection: 'row' }}>
            <SummaryItem
              label="Ø heute"
              value={fmtPct(summary.avg)}
              color={(summary.avg ?? 0) >= 0 ? c.up : c.down}
            />
            <SummaryItem label="Plus / Minus" value={`${summary.upCount} / ${summary.downCount}`} />
            <SummaryItem label="Günstig" value={String(summary.cheap)} color={c.up} />
          </View>
        </Card>
      ) : null}

      {error ? <Banner tone="down" icon="cloud-offline" text={error} /> : null}
      {limited ? (
        <Banner
          icon="information-circle"
          text="Fundamentaldaten (KGV, KBV …) sind derzeit nicht abrufbar – Kurse werden trotzdem angezeigt."
        />
      ) : null}

      {watchlist.length > 1 && !editing ? (
        <View style={{ flexDirection: 'row' }}>
          <Chip label="Eigene" active={order === 'custom'} onPress={() => setOrder('custom')} />
          <Chip label="Tagesänderung" active={order === 'change'} onPress={() => setOrder('change')} />
          <Chip label="Score" active={order === 'score'} onPress={() => setOrder('score')} />
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      {editing ? (
        <FlatList
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          data={watchlist}
          keyExtractor={(s) => s}
          renderItem={({ item, index }) => (
            <View style={[styles.editRow, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={{ color: c.text, fontWeight: '700', flex: 1 }}>
                {quotes.find((q) => q.symbol.toUpperCase() === item.toUpperCase())?.name ?? item}
              </Text>
              <IconBtn name="chevron-up" disabled={index === 0} onPress={() => moveWatch(item, -1)} />
              <IconBtn name="chevron-down" disabled={index === watchlist.length - 1} onPress={() => moveWatch(item, 1)} />
              <IconBtn name="trash-outline" danger onPress={() => toggleWatch(item)} />
            </View>
          )}
        />
      ) : (
        <FlatList
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          data={sorted}
          keyExtractor={(q) => q.symbol}
          renderItem={({ item }) => <StockRow quote={item} />}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.accent} />}
          ListEmptyComponent={
            watchlist.length === 0 ? (
              <EmptyState
                icon="star-outline"
                title="Noch keine Aktien beobachtet"
                text="Suche nach Unternehmen und tippe auf den Stern, um sie hier zu sehen."
                action={<Button label="Aktie suchen" icon="search" onPress={() => router.push('/search')} />}
              />
            ) : loading ? (
              <Muted style={{ textAlign: 'center', marginTop: 32 }}>Kurse werden geladen …</Muted>
            ) : undefined
          }
          ListFooterComponent={
            sorted.length ? (
              <Muted style={{ textAlign: 'center', marginTop: space.md }}>
                Zum Aktualisieren nach unten ziehen · Balken = Position in 52-Wochen-Spanne
              </Muted>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

function SummaryItem({ label, value, color }: { label: string; value: string; color?: string }) {
  const { c } = usePalette();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: c.textMuted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <Text style={[{ color: color ?? c.text, fontSize: 18, fontWeight: '800', marginTop: 4 }, tabular]}>{value}</Text>
    </View>
  );
}

function IconBtn({
  name,
  onPress,
  disabled,
  danger,
}: {
  name: 'chevron-up' | 'chevron-down' | 'trash-outline';
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const { c } = usePalette();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} style={{ padding: 8, opacity: disabled ? 0.3 : 1 }}>
      <Ionicons name={name} size={20} color={danger ? c.down : c.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, paddingBottom: 40 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.md,
    paddingLeft: space.lg,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: space.sm,
  },
});
