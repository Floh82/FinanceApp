import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseFinnhub } from '../src/api/sources/finnhub.ts';
import { parseFmp } from '../src/api/sources/fmp.ts';
import type { SourceSnapshot } from '../src/api/sources/types.ts';
import type { Quote } from '../src/api/types.ts';
import {
  applyConsensus,
  buildConsensus,
  consensusForField,
  overallAgreement,
} from '../src/lib/consensus.ts';
import { aktienfinderUrl, shortName, tradingViewUrl } from '../src/lib/reference-urls.ts';

const snap = (source: SourceSnapshot['source'], v: Partial<SourceSnapshot>): SourceSnapshot => ({
  source,
  fetchedAt: 0,
  ...v,
});

test('FMP: Beispielantwort aus der offiziellen Dokumentation', () => {
  const quote = [
    {
      symbol: 'AAPL', name: 'Apple Inc.', price: 331.85501, changePercentage: -1.8732, change: -6.33498,
      yearHigh: 344.57, yearLow: 201.5, marketCap: 4874072686740,
    },
  ];
  const ratios = [
    {
      symbol: 'AAPL', priceToEarningsRatioTTM: 40.03076115802171, priceToBookRatioTTM: 45.8426108215453,
      dividendYieldTTM: 0.0031, netIncomePerShareTTM: 8.332360120015895, bookValuePerShareTTM: 7.239007640551603,
      debtToEquityRatioTTM: 0.7954756740006198,
    },
  ];
  const s = parseFmp(quote, ratios);
  assert.equal(s.price, 331.85501);
  assert.equal(s.pe, 40.03076115802171);
  assert.ok(Math.abs((s.dividendYield ?? 0) - 0.31) < 1e-9, 'Anteil → Prozent');
  assert.equal(s.high52, 344.57);
  assert.ok(Math.abs((s.debtToEquity ?? 0) - 79.5475674) < 1e-6);
});

test('Finnhub: Quote-Felder laut Spezifikation, Kennzahlen mit Ausweichschlüsseln', () => {
  const s = parseFinnhub(
    { c: 150.5, d: 1.2, dp: 0.8, h: 151, l: 149, o: 150, pc: 149.3 },
    { metric: { peBasicExclExtraTTM: 22.5, pbAnnual: 3.1, currentDividendYieldTTM: 1.9, '52WeekHigh': 160, '52WeekLow': 120, marketCapitalization: 25000 } },
  );
  assert.equal(s.price, 150.5);
  assert.equal(s.pe, 22.5);
  assert.equal(s.pb, 3.1);
  assert.equal(s.dividendYield, 1.9);
  assert.equal(s.marketCap, 25_000_000_000, 'Millionen → absolut');
  // Unbekanntes Symbol: c = 0
  assert.equal(parseFinnhub({ c: 0 }, null).price, null);
});

test('Konsens: Median, Einigkeit und Ausreißer', () => {
  const c = consensusForField('pe', [
    snap('yahoo', { pe: 12.0 }),
    snap('finnhub', { pe: 12.4 }),
    snap('fmp', { pe: 31.0 }), // Ausreißer
  ]);
  assert.ok(c);
  assert.equal(c.value, 12.2);
  assert.equal(c.values.find((v) => v.source === 'fmp')?.outlier, true);
  assert.equal(c.agreement, 'high');

  const two = consensusForField('pb', [snap('yahoo', { pb: 1.0 }), snap('finnhub', { pb: 1.5 })]);
  assert.equal(two?.value, 1.25);
  assert.equal(two?.agreement, 'medium'); // je 20 % Abweichung vom Median

  // Negative KGV (Verlust) werden ignoriert
  const neg = consensusForField('pe', [snap('yahoo', { pe: -5 }), snap('finnhub', { pe: 9 })]);
  assert.equal(neg?.value, 9);
  assert.equal(neg?.agreement, 'single');
});

test('Konsens: kleine Dividenden-Differenzen gelten als einig', () => {
  const c = consensusForField('dividendYield', [snap('yahoo', { dividendYield: 0.4 }), snap('fmp', { dividendYield: 0.5 })]);
  assert.equal(c?.agreement, 'high');
});

test('applyConsensus ersetzt Kennzahlen, behält aber den Yahoo-Kurs', () => {
  const q: Quote = {
    symbol: 'OMV.VI', name: 'OMV', price: 47, change: 0, changePct: 0, previousClose: 47, marketTime: 0,
    pe: 20, pb: 1, eps: 5, bookValue: 50, dividendYield: 6, limited: false,
  };
  const { quote, report, sources } = applyConsensus(q, [
    snap('finnhub', { price: 46.8, pe: 9.4, pb: 0.95 }),
    snap('fmp', { price: 46.9, pe: 9.2, pb: 0.97 }),
  ]);
  assert.equal(sources, 3);
  assert.equal(quote.price, 47);
  assert.ok(Math.abs((quote.pe ?? 0) - 9.3) < 1e-9, 'Yahoo-Ausreißer 20 verworfen → Median aus 9,2/9,4');
  assert.equal(report.pe?.values.find((v) => v.source === 'yahoo')?.outlier, true);
  assert.equal(overallAgreement(buildConsensus([snap('yahoo', { pe: 10 })])), 'single');
});

test('Referenz-Links: TradingView-Börsen und Namenskürzung', () => {
  assert.equal(tradingViewUrl('OMV.VI', 'OMV'), 'https://www.tradingview.com/symbols/VIE-OMV/technicals/');
  assert.equal(tradingViewUrl('SAP.DE', 'SAP'), 'https://www.tradingview.com/symbols/XETR-SAP/technicals/');
  assert.equal(tradingViewUrl('NOVO-B.CO', 'Novo'), 'https://www.tradingview.com/symbols/OMXCOP-NOVO_B/technicals/');
  assert.equal(tradingViewUrl('AAPL', 'Apple'), 'https://www.tradingview.com/symbols/AAPL/technicals/');
  assert.match(tradingViewUrl('XYZ.L', 'Foo plc'), /duckduckgo/);
  assert.equal(shortName('OMV Aktiengesellschaft'), 'OMV');
  assert.equal(shortName('Apple Inc.'), 'Apple');
  assert.match(aktienfinderUrl('Verbund AG'), /aktienfinder\.net.*Verbund/);
});
