import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { SearchResult } from '@/api/types';
import { searchSymbols } from '@/api/yahoo';
import { Banner, Chip, EmptyState, Muted, SectionLabel, Title } from '@/components/ui';
import { radius, space, usePalette } from '@/constants/theme';
import { useApp } from '@/store/app-store';

const SUGGESTIONS = ['OMV', 'Erste Group', 'Verbund', 'Siemens', 'Allianz', 'Nestlé', 'Microsoft', 'ASML'];

export default function SearchScreen() {
  const { c } = usePalette();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const watchlist = useApp((s) => s.watchlist);
  const toggleWatch = useApp((s) => s.toggleWatch);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await searchSymbols(q);
        if (!cancelled) {
          setResults(r);
          setError(null);
        }
      } catch {
        if (!cancelled) setError('Suche fehlgeschlagen. Bitte Internetverbindung prüfen.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const hasQuery = query.trim().length > 0;
  const shown = hasQuery ? results : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg }}>
        <Title sub="Name, Kürzel oder ISIN eingeben">Suche</Title>
        <View style={[styles.searchBox, { backgroundColor: c.card, borderColor: c.border }]}>
          <Ionicons name="search" size={18} color={c.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="z. B. Verbund, SAP, AT0000746409"
            placeholderTextColor={c.textMuted}
            style={[styles.input, { color: c.text }]}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {loading && hasQuery ? <ActivityIndicator size="small" color={c.accent} /> : null}
        </View>
      </View>

      <FlatList
        data={shown}
        keyExtractor={(r) => r.symbol}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }}
        ListHeaderComponent={error && hasQuery ? <Banner tone="down" text={error} /> : undefined}
        renderItem={({ item }) => {
          const watched = watchlist.includes(item.symbol);
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/stock/[symbol]', params: { symbol: item.symbol } })}
              style={({ pressed }) => [
                styles.row,
                { backgroundColor: pressed ? c.cardAlt : c.card, borderColor: c.border },
              ]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>
                  {item.name}
                </Text>
                <Muted>
                  {item.symbol} · {item.exchange} · {item.type}
                </Muted>
              </View>
              <Pressable
                hitSlop={12}
                accessibilityLabel={watched ? 'Von Watchlist entfernen' : 'Zur Watchlist hinzufügen'}
                onPress={() => {
                  toggleWatch(item.symbol);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }}>
                <Ionicons name={watched ? 'star' : 'star-outline'} size={24} color={watched ? c.warn : c.textMuted} />
              </Pressable>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          query.trim() && !loading && !error ? (
            <EmptyState icon="search-outline" title="Nichts gefunden" text="Versuche einen anderen Namen oder das Börsenkürzel." />
          ) : !query.trim() ? (
            <View>
              <SectionLabel>Vorschläge</SectionLabel>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                {SUGGESTIONS.map((s) => (
                  <Chip key={s} label={s} onPress={() => setQuery(s)} />
                ))}
              </View>
              <Muted style={{ marginTop: space.md }}>
                Tipp: Börsenplätze erkennst du am Kürzel – .VI = Wien, .DE = Xetra, ohne Zusatz = USA.
              </Muted>
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: space.md,
    gap: space.sm,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.lg,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: space.sm,
  },
});
