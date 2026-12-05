import { useEffect, useMemo } from 'react';

import type { SourceSnapshot } from '@/api/sources/types';
import type { Quote } from '@/api/types';
import { applyConsensus, type ConsensusReport } from '@/lib/consensus';
import { enqueue } from '@/lib/enrichment';
import { useApp } from '@/store/app-store';

export interface EnrichedQuote {
  quote: Quote;
  /** Rohdaten von Yahoo (vor dem Konsens) */
  raw: Quote;
  report: ConsensusReport;
  sources: number;
  extra: SourceSnapshot[];
}

interface Options {
  /** Auch FMP abfragen (knappes Tageskontingent) */
  fmp?: boolean;
  /** Symbole, für die zusätzlich FMP genutzt wird (z. B. Screener-Treffer) */
  fmpSymbols?: string[];
  priority?: number;
}

/**
 * Führt die Yahoo-Kurse mit den Daten weiterer Quellen zu Konsenswerten zusammen
 * und stößt das Nachladen fehlender Quellen im Hintergrund an.
 */
export function useConsensus(quotes: Quote[], { fmp = false, fmpSymbols, priority = 1 }: Options = {}) {
  const refData = useApp((s) => s.refData);
  const enabled = useApp((s) => s.sourcesEnabled);

  const symbolKey = quotes.map((q) => q.symbol).join(',');
  const fmpKey = fmpSymbols?.join(',') ?? '';

  useEffect(() => {
    if (!enabled.finnhub && !enabled.fmp) return;
    const symbols = symbolKey ? symbolKey.split(',') : [];
    enqueue(symbols, { fmp, priority });
    if (fmpKey) enqueue(fmpKey.split(','), { fmp: true, priority: priority + 1 });
  }, [symbolKey, fmpKey, fmp, priority, enabled.finnhub, enabled.fmp]);

  return useMemo(() => {
    const list: EnrichedQuote[] = quotes.map((q) => {
      const entries = refData[q.symbol.toUpperCase()] ?? {};
      const extra: SourceSnapshot[] = [];
      if (enabled.finnhub && entries.finnhub?.ok) extra.push(entries.finnhub.snap);
      if (enabled.fmp && entries.fmp?.ok) extra.push(entries.fmp.snap);
      const { quote, report, sources } = applyConsensus(q, extra);
      return { quote, raw: q, report, sources, extra };
    });
    return list;
  }, [quotes, refData, enabled.finnhub, enabled.fmp]);
}
