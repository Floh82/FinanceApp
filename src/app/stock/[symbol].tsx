import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { ChartData, ChartRange, Fundamentals } from '@/api/types';
import { fetchChart, fetchFundamentals } from '@/api/yahoo';
import { PriceChart } from '@/components/price-chart';
import { SourceComparison } from '@/components/source-comparison';
import {
  Banner,
  Button,
  Card,
  ChangePill,
  Chip,
  Metric,
  Muted,
  RangeBar,
  ScoreBadge,
  SectionLabel,
} from '@/components/ui';
import { space, tabular, usePalette } from '@/constants/theme';
import { useConsensus } from '@/hooks/use-consensus';
import { useQuotes } from '@/hooks/use-quotes';
import { fmtBig, fmtChange, fmtNumber, fmtPct, fmtPrice, fmtTime } from '@/lib/format';
import { aktienfinderUrl, morningstarUrl, tradingViewUrl } from '@/lib/reference-urls';
import { derive, valueScore } from '@/lib/valuation';
import { useApp } from '@/store/app-store';

const RANGES: { key: ChartRange; label: string }[] = [
  { key: '1d', label: '1T' },
  { key: '5d', label: '1W' },
  { key: '1mo', label: '1M' },
  { key: '6mo', label: '6M' },
  { key: '1y', label: '1J' },
  { key: '5y', label: '5J' },
];

const RECOMMENDATION: Record<string, string> = {
  strong_buy: 'Stark kaufen',
  buy: 'Kaufen',
  hold: 'Halten',
  underperform: 'Untergewichten',
  sell: 'Verkaufen',
  none: '–',
};

const MARKET_STATE: Record<string, string> = {
  REGULAR: 'Börse geöffnet',
  PRE: 'Vorbörslich',
  PREPRE: 'Vorbörslich',
  POST: 'Nachbörslich',
  POSTPOST: 'Nachbörslich',
  CLOSED: 'Börse geschlossen',
};

export default function StockScreen() {
  const { symbol: raw } = useLocalSearchParams<{ symbol: string }>();
  const symbol = String(raw ?? '').toUpperCase();
  const { c } = usePalette();

  const { quotes, loading, refresh } = useQuotes([symbol]);
  // Konsens aus allen aktivierten Quellen (höchste Priorität, inkl. FMP)
  const [enriched] = useConsensus(quotes, { fmp: true, priority: 5 });
  const q = enriched?.quote;
  const refEntries = useApp((s) => s.refData[symbol]) ?? {};
  const sourcesEnabled = useApp((s) => s.sourcesEnabled);

  const watched = useApp((s) => s.watchlist.includes(symbol));
  const toggleWatch = useApp((s) => s.toggleWatch);
  const inCustom = useApp((s) => s.customSymbols.includes(symbol));
  const customSymbols = useApp((s) => s.customSymbols);
  const setCustomSymbols = useApp((s) => s.setCustomSymbols);

  const [range, setRange] = useState<ChartRange>('6mo');
  const [chartState, setChartState] = useState<{ key: string; data: ChartData | null; error: string | null } | null>(
    null,
  );
  const chartKey = `${symbol}|${range}`;
  const chartLoading = chartState?.key !== chartKey;
  const chart = chartLoading ? null : chartState.data;
  const chartError = chartLoading ? null : chartState.error;
  const [fund, setFund] = useState<Fundamentals | null>(null);
  const [showAbout, setShowAbout] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const key = `${symbol}|${range}`;
    fetchChart(symbol, range)
      .then((data) => !cancelled && setChartState({ key, data, error: null }))
      .catch(() => !cancelled && setChartState({ key, data: null, error: 'Chart konnte nicht geladen werden' }));
    return () => {
      cancelled = true;
    };
  }, [symbol, range]);

  useEffect(() => {
    let cancelled = false;
    fetchFundamentals(symbol)
      .then((f) => !cancelled && setFund(f))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol]);

  const d = q ? derive(q) : null;
  const vs = q && d ? valueScore(q, d) : null;
  const target = fund?.targetMeanPrice ?? null;
  const targetUpside = target && q?.price ? (target / q.price - 1) * 100 : null;
  const peg = fund?.pegRatio ?? d?.peg ?? null;

  const onToggleWatch = () => {
    toggleWatch(symbol);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: symbol,
          headerRight: () => (
            <Pressable onPress={onToggleWatch} hitSlop={12} accessibilityLabel="Watchlist umschalten">
              <Ionicons name={watched ? 'star' : 'star-outline'} size={24} color={watched ? c.warn : c.accent} />
            </Pressable>
          ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={c.accent} />}>
        {/* Kopfbereich */}
        <Text style={[styles.name, { color: c.text }]}>{q?.name ?? symbol}</Text>
        <Muted>
          {[q?.exchange, q?.currency, fund?.sector].filter(Boolean).join(' · ') || ' '}
        </Muted>
        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: c.text }, tabular]}>{fmtPrice(q?.price, q?.currency)}</Text>
          <ChangePill pct={q?.changePct} text={`${fmtChange(q?.change)}  (${fmtPct(q?.changePct)})`} />
        </View>
        <Muted>
          {q?.marketState ? `${MARKET_STATE[q.marketState] ?? q.marketState} · ` : ''}
          Kurs vom {fmtTime(q?.marketTime)}
        </Muted>

        {/* Chart */}
        <Card style={{ marginTop: space.lg }}>
          <PriceChart data={chart} range={range} loading={chartLoading} error={chartError} />
          <View style={styles.ranges}>
            {RANGES.map((r) => (
              <Pressable
                key={r.key}
                onPress={() => setRange(r.key)}
                style={[styles.rangeBtn, range === r.key && { backgroundColor: c.accentSoft }]}>
                <Text style={{ color: range === r.key ? c.accent : c.textMuted, fontWeight: '700' }}>{r.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        {q?.limited ? (
          <View style={{ marginTop: space.md }}>
            <Banner text="Für diese Aktie sind aktuell nur Kursdaten verfügbar. Bewertungskennzahlen fehlen daher teilweise." />
          </View>
        ) : null}

        {/* Value-Score */}
        {vs ? (
          <>
            <SectionLabel>Bewertung</SectionLabel>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <ScoreBadge score={vs.total} size="lg" />
                <View style={{ flex: 1, marginLeft: space.lg }}>
                  <Text style={{ color: c.text, fontWeight: '800', fontSize: 17 }}>Value-Score</Text>
                  <Muted style={{ marginTop: 4 }}>
                    0 = teuer, 100 = sehr günstig. Berechnet aus {vs.parts.filter((p) => p.score !== null).length} von{' '}
                    {vs.parts.length} Kennzahlen.
                  </Muted>
                </View>
              </View>
              <View style={{ marginTop: space.lg, gap: 10 }}>
                {vs.parts.map((p) => (
                  <View key={p.key}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: c.text, fontWeight: '600' }}>{p.label}</Text>
                      <Text style={{ color: c.textMuted }}>{p.detail}</Text>
                    </View>
                    <View style={[styles.bar, { backgroundColor: c.cardAlt }]}>
                      {p.score !== null ? (
                        <View
                          style={{
                            width: `${Math.max(3, p.score * 100)}%`,
                            height: '100%',
                            borderRadius: 3,
                            backgroundColor: p.score >= 0.65 ? c.up : p.score >= 0.4 ? c.warn : c.down,
                          }}
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          </>
        ) : null}

        {/* Kennzahlen */}
        {q && d ? (
          <>
            <SectionLabel>Kennzahlen</SectionLabel>
            <View style={styles.grid}>
              <Metric label="KGV" value={fmtNumber(q.pe, 1)} hint="letzte 12 Monate" />
              <Metric label="KGV erwartet" value={fmtNumber(q.forwardPe, 1)} hint="nächste 12 Monate" />
              <Metric label="KBV" value={fmtNumber(q.pb, 2)} hint="Kurs / Buchwert" />
              <Metric label="PEG" value={fmtNumber(peg, 2)} hint="KGV / Wachstum" />
              <Metric
                label="Dividendenrendite"
                value={q.dividendYield !== null && q.dividendYield !== undefined ? fmtPct(q.dividendYield, 2, false) : '–'}
                hint={fund?.payoutRatio ? `Ausschüttung ${fmtNumber(fund.payoutRatio, 0)} % des Gewinns` : undefined}
              />
              <Metric
                label="Graham-Zahl"
                value={fmtPrice(d.grahamNumber, q.currency)}
                hint={d.grahamUpside !== null ? `${fmtPct(d.grahamUpside, 0)} zum Kurs` : 'fairer Wert nach Graham'}
                tone={d.grahamUpside === null ? undefined : d.grahamUpside > 0 ? 'up' : 'down'}
              />
              <Metric label="Börsenwert" value={fmtBig(q.marketCap, q.currency)} />
              <Metric
                label="200-Tage-Linie"
                value={fmtPrice(q.sma200, q.currency)}
                hint={d.vsSma200 !== null ? `Kurs ${fmtPct(d.vsSma200, 1)}` : undefined}
                tone={d.vsSma200 === null ? undefined : d.vsSma200 >= 0 ? 'up' : 'down'}
              />
            </View>

            <Card style={{ marginTop: space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <View>
                  <Muted>52W-Tief</Muted>
                  <Text style={[{ color: c.text, fontWeight: '700' }, tabular]}>{fmtPrice(q.low52, q.currency)}</Text>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Muted>Abstand Hoch</Muted>
                  <Text style={[{ color: c.text, fontWeight: '700' }, tabular]}>{fmtPct(d.fromHigh52, 1)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Muted>52W-Hoch</Muted>
                  <Text style={[{ color: c.text, fontWeight: '700' }, tabular]}>{fmtPrice(q.high52, q.currency)}</Text>
                </View>
              </View>
              <RangeBar pos={d.rangePos52} />
            </Card>
          </>
        ) : null}

        {/* Datenqualität & Quellenvergleich */}
        {enriched ? (
          <>
            <SectionLabel>Datenqualität & Quellen</SectionLabel>
            <SourceComparison report={enriched.report} entries={refEntries} enabled={sourcesEnabled} />
          </>
        ) : null}

        {/* Analysten & Qualität */}
        {fund ? (
          <>
            <SectionLabel>Analysten</SectionLabel>
            <View style={styles.grid}>
              <Metric
                label="Ø Kursziel"
                value={fmtPrice(target, q?.currency)}
                hint={targetUpside !== null ? `${fmtPct(targetUpside, 1)} Potenzial` : undefined}
                tone={targetUpside === null ? undefined : targetUpside >= 0 ? 'up' : 'down'}
              />
              <Metric
                label="Empfehlung"
                value={RECOMMENDATION[fund.recommendationKey ?? 'none'] ?? fund.recommendationKey ?? '–'}
                hint={fund.numberOfAnalysts ? `${fund.numberOfAnalysts} Analysten` : undefined}
              />
            </View>

            <SectionLabel>Qualität</SectionLabel>
            <View style={styles.grid}>
              <Metric label="Eigenkapitalrendite" value={fmtPct(fund.returnOnEquity, 1, false)} tone={tone(fund.returnOnEquity, 15, 5)} />
              <Metric label="Gewinnmarge" value={fmtPct(fund.profitMargin, 1, false)} tone={tone(fund.profitMargin, 15, 3)} />
              <Metric label="Umsatzwachstum" value={fmtPct(fund.revenueGrowth, 1)} tone={tone(fund.revenueGrowth, 5, 0)} />
              <Metric
                label="Verschuldung"
                value={fund.debtToEquity !== null && fund.debtToEquity !== undefined ? `${fmtNumber(fund.debtToEquity, 0)} %` : '–'}
                hint="Fremd- zu Eigenkapital"
                tone={fund.debtToEquity == null ? undefined : fund.debtToEquity < 80 ? 'up' : fund.debtToEquity > 200 ? 'down' : 'warn'}
              />
              <Metric label="EV / EBITDA" value={fmtNumber(fund.evToEbitda, 1)} />
              <Metric label="Beta" value={fmtNumber(fund.beta, 2)} hint="Schwankung ggü. Markt" />
            </View>

            {fund.description ? (
              <>
                <SectionLabel>Über das Unternehmen</SectionLabel>
                <Card>
                  {fund.industry ? (
                    <Text style={{ color: c.text, fontWeight: '700', marginBottom: 6 }}>
                      {[fund.sector, fund.industry].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                  <Muted style={{ fontSize: 14, lineHeight: 20 }}>
                    {showAbout ? fund.description : `${fund.description.slice(0, 260)}${fund.description.length > 260 ? ' …' : ''}`}
                  </Muted>
                  {fund.description.length > 260 ? (
                    <Pressable onPress={() => setShowAbout((v) => !v)} style={{ marginTop: 8 }}>
                      <Text style={{ color: c.accent, fontWeight: '600' }}>{showAbout ? 'Weniger' : 'Mehr lesen'}</Text>
                    </Pressable>
                  ) : null}
                </Card>
              </>
            ) : null}
          </>
        ) : null}

        {/* Externe Analyse-Plattformen */}
        {q ? (
          <>
            <SectionLabel>Weitere Analysen</SectionLabel>
            <Card style={{ paddingVertical: space.xs }}>
              <LinkRow
                icon="pulse-outline"
                title="TradingView"
                sub="Technische Analyse: Kauf-/Verkaufssignale aus Indikatoren"
                onPress={() => WebBrowser.openBrowserAsync(tradingViewUrl(q.symbol, q.name))}
              />
              <LinkRow
                icon="star-half-outline"
                title="Morningstar"
                sub="Fair Value, Sterne-Rating, Burggraben (teils mit Konto)"
                onPress={() => WebBrowser.openBrowserAsync(morningstarUrl(q.symbol, q.name))}
              />
              <LinkRow
                icon="ribbon-outline"
                title="Aktienfinder"
                sub="Gewinnstabilität, Dividendenhistorie, Qualitätsprofil"
                onPress={() => WebBrowser.openBrowserAsync(aktienfinderUrl(q.name))}
                last
              />
            </Card>
          </>
        ) : null}

        <View style={{ marginTop: space.xl, gap: space.sm }}>
          <Button
            label={watched ? 'Von Watchlist entfernen' : 'Zur Watchlist hinzufügen'}
            icon={watched ? 'star' : 'star-outline'}
            variant={watched ? 'secondary' : 'primary'}
            onPress={onToggleWatch}
          />
          <Button
            label={inCustom ? 'Aus eigener Screener-Liste entfernen' : 'Zur eigenen Screener-Liste'}
            icon="list-outline"
            variant="secondary"
            onPress={() =>
              setCustomSymbols(inCustom ? customSymbols.filter((s) => s !== symbol) : [...customSymbols, symbol])
            }
          />
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: space.lg }}>
          {q?.analystRating ? <Chip label={`Analysten-Rating: ${q.analystRating}`} icon="people-outline" /> : null}
        </View>
        <Muted style={{ textAlign: 'center', marginTop: space.sm }}>
          Kurse: Yahoo Finance, teilweise zeitverzögert. Kennzahlen: Konsens aller aktiven Quellen. Keine Anlageberatung.
        </Muted>
      </ScrollView>
    </>
  );
}

function LinkRow({
  icon,
  title,
  sub,
  onPress,
  last,
}: {
  icon: 'pulse-outline' | 'star-half-outline' | 'ribbon-outline';
  title: string;
  sub: string;
  onPress: () => void;
  last?: boolean;
}) {
  const { c } = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => [
        styles.linkRow,
        { opacity: pressed ? 0.6 : 1 },
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
      ]}>
      <View style={[styles.linkIcon, { backgroundColor: c.accentSoft }]}>
        <Ionicons name={icon} size={18} color={c.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{title}</Text>
        <Muted style={{ fontSize: 12 }}>{sub}</Muted>
      </View>
      <Ionicons name="open-outline" size={18} color={c.textMuted} />
    </Pressable>
  );
}

function tone(v: number | null | undefined, good: number, bad: number): 'up' | 'down' | 'warn' | undefined {
  if (v === null || v === undefined) return undefined;
  if (v >= good) return 'up';
  if (v <= bad) return 'down';
  return 'warn';
}

const styles = StyleSheet.create({
  name: { fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md, marginBottom: 4 },
  price: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  ranges: { flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md },
  rangeBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  linkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: space.md },
  linkIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 6, borderRadius: 3, marginTop: 4, overflow: 'hidden' },
});
