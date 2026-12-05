import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Quote } from '../src/api/types.ts';
import { parseChartMeta, parseFullQuote } from '../src/api/yahoo.ts';
import {
  BUILT_IN_PRESETS,
  EMPTY_CRITERIA,
  checkFilter,
  derive,
  scoreLabel,
  valueScore,
} from '../src/lib/valuation.ts';

const base: Quote = {
  symbol: 'TEST.VI',
  name: 'Test AG',
  currency: 'EUR',
  price: 40,
  change: 0.4,
  changePct: 1,
  previousClose: 39.6,
  marketTime: 0,
  pe: 8,
  forwardPe: 7,
  pb: 0.9,
  eps: 5,
  forwardEps: 5.5,
  bookValue: 44,
  dividendYield: 6,
  high52: 60,
  low52: 35,
  sma200: 45,
  marketCap: 12e9,
};

test('Graham-Zahl und abgeleitete Kennzahlen', () => {
  const d = derive(base);
  // √(22,5 × 5 × 44) = √4950 ≈ 70,36
  assert.ok(Math.abs((d.grahamNumber ?? 0) - 70.356) < 0.01);
  assert.ok(Math.abs((d.grahamUpside ?? 0) - 75.89) < 0.1);
  assert.ok(Math.abs((d.fromHigh52 ?? 0) - -33.33) < 0.01);
  assert.equal(d.rangePos52, 20);
  assert.ok(Math.abs((d.epsGrowth ?? 0) - 10) < 1e-9);
  assert.ok(Math.abs((d.peg ?? 0) - 0.8) < 1e-9);
});

test('Günstige Aktie erhält hohen Value-Score', () => {
  const s = valueScore(base);
  assert.ok((s.total ?? 0) >= 85, `Score war ${s.total}`);
  assert.equal(scoreLabel(s.total), 'Günstig');
  assert.equal(s.coverage, 1);
});

test('Teure Aktie erhält niedrigen Value-Score', () => {
  const s = valueScore({
    ...base,
    pe: 45,
    pb: 12,
    eps: 1,
    bookValue: 3,
    forwardEps: 1.05,
    dividendYield: 0.3,
    price: 59,
  });
  assert.ok((s.total ?? 100) < 20, `Score war ${s.total}`);
  assert.equal(scoreLabel(s.total), 'Teuer');
});

test('Verlustbringende Firma: KGV-Teil = 0, Graham nicht berechenbar', () => {
  const q = { ...base, eps: -2, pe: null };
  const s = valueScore(q);
  assert.equal(s.parts.find((p) => p.key === 'pe')?.score, 0);
  assert.equal(s.parts.find((p) => p.key === 'graham')?.score, null);
});

test('Ohne Fundamentaldaten gibt es keinen Score', () => {
  const q: Quote = { symbol: 'X', name: 'X', price: 10, change: 0, changePct: 0, previousClose: 10, marketTime: 0, limited: true };
  assert.equal(valueScore(q).total, null);
});

test('Filter: Value klassisch', () => {
  const graham = BUILT_IN_PRESETS.find((p) => p.id === 'graham')!.criteria;
  assert.equal(checkFilter(base, graham).passed, true);
  assert.equal(checkFilter({ ...base, pe: 22 }, graham).passed, false);
  // Fehlende Daten gelten als nicht erfüllt
  const r = checkFilter({ ...base, pb: null }, graham);
  assert.equal(r.passed, false);
  assert.equal(r.checks.find((c) => c.label.startsWith('KBV'))?.passed, null);
});

test('Filter: Abstand zum Hoch, Dividende, Trend', () => {
  assert.equal(checkFilter(base, { ...EMPTY_CRITERIA, belowHighMin: 30 }).passed, true);
  assert.equal(checkFilter(base, { ...EMPTY_CRITERIA, belowHighMin: 40 }).passed, false);
  assert.equal(checkFilter(base, { ...EMPTY_CRITERIA, dividendMin: 5 }).passed, true);
  assert.equal(checkFilter({ ...base, dividendYield: null }, { ...EMPTY_CRITERIA, dividendMin: 1 }).passed, false);
  assert.equal(checkFilter(base, { ...EMPTY_CRITERIA, aboveSma200: true }).passed, false);
  assert.equal(checkFilter(base, { ...EMPTY_CRITERIA, marketCapMinBn: 10 }).passed, true);
  assert.equal(checkFilter(base, EMPTY_CRITERIA).passed, true);
});

test('Parsen einer vollständigen Yahoo-Quote', () => {
  const q = parseFullQuote({
    symbol: 'OMV.VI',
    longName: 'OMV Aktiengesellschaft',
    currency: 'EUR',
    regularMarketPrice: 47.1,
    regularMarketChange: -0.5,
    regularMarketChangePercent: -1.05,
    trailingPE: 9.2,
    priceToBook: 0.95,
    trailingAnnualDividendYield: 0.062,
    epsTrailingTwelveMonths: 5.12,
    bookValue: 49.5,
    fiftyTwoWeekHigh: 52,
    fiftyTwoWeekLow: 36,
  });
  assert.equal(q.name, 'OMV Aktiengesellschaft');
  assert.equal(q.pe, 9.2);
  assert.ok(Math.abs((q.dividendYield ?? 0) - 6.2) < 1e-9);
  assert.equal(q.limited, false);
});

test('Parsen der Chart-Metadaten als Fallback', () => {
  const q = parseChartMeta('SAP.DE', { regularMarketPrice: 110, chartPreviousClose: 100, currency: 'EUR' }, [90, 120, 100]);
  assert.equal(q.change, 10);
  assert.equal(q.changePct, 10);
  assert.equal(q.high52, 120);
  assert.equal(q.low52, 90);
  assert.equal(q.limited, true);
});
