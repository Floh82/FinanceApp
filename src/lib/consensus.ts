/**
 * Konsensbildung über mehrere Datenquellen.
 *
 * Für jede Kennzahl:
 *  1. Werte aller Quellen sammeln (unplausible Werte wie KGV ≤ 0 verwerfen)
 *  2. Ab drei Quellen Ausreißer entfernen (> 50 % Abweichung vom Median)
 *  3. Median der verbleibenden Werte = Konsenswert
 *  4. Übereinstimmung bewerten: hoch / mittel / niedrig / nur eine Quelle
 *
 * Der Konsenswert ersetzt in Value-Score und Filtern den Einzelwert von Yahoo.
 */
import type { Quote } from '@/api/types';
import {
  CONSENSUS_FIELDS,
  type ConsensusField,
  type SourceId,
  type SourceSnapshot,
} from '@/api/sources/types';

export type Agreement = 'high' | 'medium' | 'low' | 'single';

export interface FieldConsensus {
  field: ConsensusField;
  value: number;
  agreement: Agreement;
  /** größte relative Abweichung der berücksichtigten Werte vom Konsens (0,1 = 10 %) */
  spread: number;
  values: { source: SourceId; value: number; outlier: boolean }[];
}

export type ConsensusReport = Partial<Record<ConsensusField, FieldConsensus>>;

/** Kennzahlen, die positiv sein müssen, um sinnvoll zu sein. */
const POSITIVE_ONLY: ConsensusField[] = ['price', 'pe', 'pb', 'bookValue', 'high52', 'low52', 'marketCap'];

/** Bei kleinen Absolutwerten (z. B. Dividende 0,2 % vs. 0,3 %) zählt die absolute Differenz. */
const ABS_TOLERANCE: Partial<Record<ConsensusField, number>> = { dividendYield: 0.3, eps: 0.05 };

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function relDiff(v: number, ref: number, field: ConsensusField): number {
  const abs = Math.abs(v - ref);
  const tol = ABS_TOLERANCE[field];
  if (tol !== undefined && abs <= tol) return 0;
  return ref === 0 ? (abs === 0 ? 0 : 1) : abs / Math.abs(ref);
}

export function consensusForField(field: ConsensusField, snaps: SourceSnapshot[]): FieldConsensus | null {
  const raw = snaps
    .map((s) => ({ source: s.source, value: s[field] }))
    .filter((x): x is { source: SourceId; value: number } => typeof x.value === 'number' && Number.isFinite(x.value))
    .filter((x) => !POSITIVE_ONLY.includes(field) || x.value > 0);
  if (!raw.length) return null;

  if (raw.length === 1) {
    return { field, value: raw[0].value, agreement: 'single', spread: 0, values: [{ ...raw[0], outlier: false }] };
  }

  let m = median(raw.map((r) => r.value));
  let flagged = raw.map((r) => ({ ...r, outlier: false }));
  if (raw.length >= 3) {
    flagged = raw.map((r) => ({ ...r, outlier: relDiff(r.value, m, field) > 0.5 }));
    const kept = flagged.filter((r) => !r.outlier);
    if (kept.length >= 2) m = median(kept.map((r) => r.value));
    else flagged = flagged.map((r) => ({ ...r, outlier: false }));
  }

  const used = flagged.filter((r) => !r.outlier);
  const spread = Math.max(...used.map((r) => relDiff(r.value, m, field)));
  const agreement: Agreement = spread <= 0.05 ? 'high' : spread <= 0.2 ? 'medium' : 'low';
  return { field, value: m, agreement, spread, values: flagged };
}

export function buildConsensus(snaps: SourceSnapshot[]): ConsensusReport {
  const report: ConsensusReport = {};
  for (const f of CONSENSUS_FIELDS) {
    const c = consensusForField(f, snaps);
    if (c) report[f] = c;
  }
  return report;
}

/** Yahoo-Quote als Snapshot darstellen, damit er gleichberechtigt einfließt. */
export function yahooSnapshot(q: Quote, fetchedAt = Date.now()): SourceSnapshot {
  return {
    source: 'yahoo',
    fetchedAt,
    price: q.price,
    changePct: q.changePct,
    pe: q.pe ?? null,
    pb: q.pb ?? null,
    // Bei vollständigen Yahoo-Daten bedeutet „keine Dividende“ 0 %
    dividendYield: q.dividendYield ?? (q.limited ? null : 0),
    eps: q.eps ?? null,
    bookValue: q.bookValue ?? null,
    high52: q.high52 ?? null,
    low52: q.low52 ?? null,
    marketCap: q.marketCap ?? null,
  };
}

/**
 * Ersetzt die Bewertungskennzahlen eines Quotes durch die Konsenswerte.
 * Der Kurs selbst bleibt der aktuellste (Yahoo, meist echtzeitnah), sofern vorhanden.
 */
export function applyConsensus(q: Quote, extra: SourceSnapshot[]): { quote: Quote; report: ConsensusReport; sources: number } {
  const snaps = [yahooSnapshot(q), ...extra];
  const report = buildConsensus(snaps);
  const v = (f: ConsensusField, fallback: number | null | undefined) => report[f]?.value ?? fallback ?? null;
  const usable = extra.length > 0;
  const quote: Quote = usable
    ? {
        ...q,
        price: q.price ?? v('price', null),
        pe: v('pe', q.pe),
        pb: v('pb', q.pb),
        dividendYield: v('dividendYield', q.dividendYield),
        eps: v('eps', q.eps),
        bookValue: v('bookValue', q.bookValue),
        high52: v('high52', q.high52),
        low52: v('low52', q.low52),
        marketCap: v('marketCap', q.marketCap),
        limited: q.limited && !extra.some((s) => s.pe != null || s.pb != null),
      }
    : q;
  const sources = 1 + extra.length;
  return { quote, report, sources };
}

/** Gesamtbewertung der Datenqualität für eine Aktie. */
export function overallAgreement(report: ConsensusReport): Agreement {
  const keys: ConsensusField[] = ['pe', 'pb', 'dividendYield', 'eps'];
  const levels = keys.map((k) => report[k]?.agreement).filter(Boolean) as Agreement[];
  if (!levels.length || levels.every((l) => l === 'single')) return 'single';
  if (levels.includes('low')) return 'low';
  if (levels.includes('medium')) return 'medium';
  return 'high';
}

export const AGREEMENT_LABEL: Record<Agreement, string> = {
  high: 'Quellen einig',
  medium: 'Leichte Abweichungen',
  low: 'Quellen uneinig',
  single: 'Nur eine Quelle',
};
