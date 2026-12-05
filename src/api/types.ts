/** Normalisierte Kursdaten einer Aktie (unabhängig von der Datenquelle). */
export interface Quote {
  symbol: string;
  name: string;
  exchange?: string;
  currency?: string;
  price: number | null;
  change: number | null;
  changePct: number | null;
  previousClose: number | null;
  marketTime: number | null; // Unix-Sekunden des letzten Kurses
  marketState?: string; // REGULAR, CLOSED, PRE, POST …

  marketCap?: number | null;
  volume?: number | null;

  // Fundamentaldaten (nur verfügbar, wenn der volle Quote-Endpunkt erreichbar ist)
  pe?: number | null; // KGV (trailing)
  forwardPe?: number | null; // KGV (erwartet)
  pb?: number | null; // KBV
  eps?: number | null; // Gewinn je Aktie (TTM)
  forwardEps?: number | null;
  bookValue?: number | null; // Buchwert je Aktie
  dividendYield?: number | null; // in Prozent, z. B. 3.2
  high52?: number | null;
  low52?: number | null;
  sma50?: number | null;
  sma200?: number | null;
  analystRating?: string | null; // z. B. "2.1 - Buy"

  /** true, wenn nur Kursdaten (ohne Fundamentaldaten) geladen werden konnten */
  limited?: boolean;
}

export interface ChartPoint {
  t: number; // Unix-Sekunden
  c: number; // Schlusskurs
}

export interface ChartData {
  symbol: string;
  currency?: string;
  points: ChartPoint[];
  previousClose?: number | null;
}

export type ChartRange = '1d' | '5d' | '1mo' | '6mo' | '1y' | '5y';

export interface SearchResult {
  symbol: string;
  name: string;
  exchange: string;
  type: string;
}

/** Zusätzliche Kennzahlen für die Detailansicht. */
export interface Fundamentals {
  sector?: string;
  industry?: string;
  description?: string;
  targetMeanPrice?: number | null;
  recommendationKey?: string | null;
  numberOfAnalysts?: number | null;
  returnOnEquity?: number | null; // Prozent
  profitMargin?: number | null; // Prozent
  revenueGrowth?: number | null; // Prozent
  earningsGrowth?: number | null; // Prozent
  debtToEquity?: number | null;
  pegRatio?: number | null;
  evToEbitda?: number | null;
  payoutRatio?: number | null; // Prozent
  beta?: number | null;
  freeCashflow?: number | null;
}
