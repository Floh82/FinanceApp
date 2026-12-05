/** Kennung einer Datenquelle. */
export type SourceId = 'yahoo' | 'finnhub' | 'fmp';

export const SOURCE_NAMES: Record<SourceId, string> = {
  yahoo: 'Yahoo Finance',
  finnhub: 'Finnhub',
  fmp: 'Financial Modeling Prep',
};

export const SOURCE_SHORT: Record<SourceId, string> = {
  yahoo: 'Yahoo',
  finnhub: 'Finnhub',
  fmp: 'FMP',
};

/**
 * Momentaufnahme der Kennzahlen einer Aktie aus genau einer Quelle.
 * Alle Prozentwerte in Prozent (z. B. 3,2 = 3,2 %).
 */
export interface SourceSnapshot {
  source: SourceId;
  fetchedAt: number; // ms
  price?: number | null;
  changePct?: number | null;
  pe?: number | null;
  pb?: number | null;
  dividendYield?: number | null;
  eps?: number | null;
  bookValue?: number | null;
  high52?: number | null;
  low52?: number | null;
  marketCap?: number | null;
  roe?: number | null;
  debtToEquity?: number | null;
}

/** Kennzahlen, für die ein Konsens über mehrere Quellen gebildet wird. */
export const CONSENSUS_FIELDS = [
  'price',
  'pe',
  'pb',
  'dividendYield',
  'eps',
  'bookValue',
  'high52',
  'low52',
  'marketCap',
] as const;

export type ConsensusField = (typeof CONSENSUS_FIELDS)[number];

export class SourceError extends Error {
  /** true = Symbol bei dieser Quelle nicht verfügbar (z. B. nicht im Gratis-Tarif) */
  notCovered: boolean;
  /** true = Kontingent/Rate-Limit erreicht */
  limited: boolean;
  constructor(message: string, opts: { notCovered?: boolean; limited?: boolean } = {}) {
    super(message);
    this.notCovered = !!opts.notCovered;
    this.limited = !!opts.limited;
  }
}
