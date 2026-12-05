import type { Quote } from '@/api/types';

/** Abgeleitete Kennzahlen, die aus den Rohdaten berechnet werden. */
export interface Derived {
  /** Graham-Zahl = √(22,5 × EPS × Buchwert/Aktie) – fairer Wert nach Benjamin Graham */
  grahamNumber: number | null;
  /** Abstand des Kurses zur Graham-Zahl in % (positiv = Kurs liegt darunter → günstig) */
  grahamUpside: number | null;
  /** Abstand zum 52-Wochen-Hoch in % (z. B. -25 = 25 % unter dem Hoch) */
  fromHigh52: number | null;
  /** Position in der 52-Wochen-Spanne (0 = Tief, 100 = Hoch) */
  rangePos52: number | null;
  /** Abstand zur 200-Tage-Linie in % */
  vsSma200: number | null;
  /** Erwartetes Gewinnwachstum (Forward-EPS vs. TTM-EPS) in % */
  epsGrowth: number | null;
  /** PEG-Näherung = KGV / erwartetes Gewinnwachstum */
  peg: number | null;
}

export function derive(q: Quote): Derived {
  const p = q.price;
  const eps = q.eps ?? null;
  const bv = q.bookValue ?? null;

  const grahamNumber = eps && bv && eps > 0 && bv > 0 ? Math.sqrt(22.5 * eps * bv) : null;
  const grahamUpside = grahamNumber && p ? (grahamNumber / p - 1) * 100 : null;

  const fromHigh52 = p && q.high52 ? (p / q.high52 - 1) * 100 : null;
  const rangePos52 =
    p && q.high52 && q.low52 !== null && q.low52 !== undefined && q.high52 > q.low52
      ? ((p - q.low52) / (q.high52 - q.low52)) * 100
      : null;
  const vsSma200 = p && q.sma200 ? (p / q.sma200 - 1) * 100 : null;

  const epsGrowth =
    eps && q.forwardEps && eps > 0 ? (q.forwardEps / eps - 1) * 100 : null;
  const peg =
    q.pe && q.pe > 0 && epsGrowth !== null && epsGrowth > 0 ? q.pe / epsGrowth : null;

  return { grahamNumber, grahamUpside, fromHigh52, rangePos52, vsSma200, epsGrowth, peg };
}

// ---------------------------------------------------------------------------
// Value-Score (0–100)
// ---------------------------------------------------------------------------

/** Lineare Abbildung: Wert bei `best` → 1, bei `worst` → 0. */
function scale(value: number, best: number, worst: number): number {
  const t = (value - worst) / (best - worst);
  return Math.max(0, Math.min(1, t));
}

export interface ScorePart {
  key: string;
  label: string;
  weight: number;
  score: number | null; // 0–1, null = keine Daten
  detail: string;
}

export interface ValueScore {
  total: number | null; // 0–100
  coverage: number; // Anteil der Gewichte mit Daten (0–1)
  parts: ScorePart[];
}

const f1 = (n: number) => n.toLocaleString('de-AT', { maximumFractionDigits: 1 });

/**
 * Bewertet, wie günstig eine Aktie nach klassischen Value-Kennzahlen ist.
 * Fehlende Kennzahlen werden ausgelassen und die Gewichte neu verteilt.
 */
export function valueScore(q: Quote, d: Derived = derive(q)): ValueScore {
  const parts: ScorePart[] = [];
  const add = (key: string, label: string, weight: number, score: number | null, detail: string) =>
    parts.push({ key, label, weight, score, detail });

  // KGV: ≤ 8 sehr günstig, ≥ 30 teuer; negatives KGV (Verlust) = 0
  if (q.eps !== null && q.eps !== undefined && q.eps <= 0) add('pe', 'KGV', 25, 0, 'Verlust (EPS ≤ 0)');
  else if (q.pe) add('pe', 'KGV', 25, scale(q.pe, 8, 30), `KGV ${f1(q.pe)}`);
  else add('pe', 'KGV', 25, null, 'keine Daten');

  // KBV: ≤ 1 sehr günstig, ≥ 5 teuer
  if (q.pb && q.pb > 0) add('pb', 'KBV', 15, scale(q.pb, 1, 5), `KBV ${f1(q.pb)}`);
  else add('pb', 'KBV', 15, null, 'keine Daten');

  // Graham-Zahl: Kurs 30 % darunter = 1, 50 % darüber = 0
  if (d.grahamUpside !== null)
    add('graham', 'Graham-Zahl', 20, scale(d.grahamUpside, 30, -50), `${f1(d.grahamUpside)} % Potenzial`);
  else add('graham', 'Graham-Zahl', 20, null, 'keine Daten');

  // PEG: ≤ 0,8 günstig, ≥ 2,5 teuer
  if (d.peg !== null) add('peg', 'PEG', 15, scale(d.peg, 0.8, 2.5), `PEG ${f1(d.peg)}`);
  else add('peg', 'PEG', 15, null, 'keine Daten');

  // Dividendenrendite: ≥ 5 % = 1, 0 % = 0
  if (q.dividendYield !== null && q.dividendYield !== undefined)
    add('div', 'Dividende', 10, scale(q.dividendYield, 5, 0), `${f1(q.dividendYield)} %`);
  else if (!q.limited) add('div', 'Dividende', 10, 0, 'keine Dividende');
  else add('div', 'Dividende', 10, null, 'keine Daten');

  // Abstand zum 52W-Hoch: 40 % darunter = 1, am Hoch = 0
  if (d.fromHigh52 !== null)
    add('high', 'Abstand 52W-Hoch', 15, scale(d.fromHigh52, -40, 0), `${f1(d.fromHigh52)} %`);
  else add('high', 'Abstand 52W-Hoch', 15, null, 'keine Daten');

  const totalWeight = parts.reduce((s, p) => s + p.weight, 0);
  const withData = parts.filter((p) => p.score !== null);
  const usedWeight = withData.reduce((s, p) => s + p.weight, 0);
  const total =
    usedWeight >= 30
      ? Math.round((withData.reduce((s, p) => s + p.weight * (p.score as number), 0) / usedWeight) * 100)
      : null;

  return { total, coverage: usedWeight / totalWeight, parts };
}

export type ScoreLevel = 'good' | 'neutral' | 'bad' | 'none';

export function scoreLevel(score: number | null): ScoreLevel {
  if (score === null) return 'none';
  if (score >= 65) return 'good';
  if (score >= 40) return 'neutral';
  return 'bad';
}

export function scoreLabel(score: number | null): string {
  switch (scoreLevel(score)) {
    case 'good':
      return 'Günstig';
    case 'neutral':
      return 'Fair';
    case 'bad':
      return 'Teuer';
    default:
      return 'k. A.';
  }
}

// ---------------------------------------------------------------------------
// Filter
// ---------------------------------------------------------------------------

/** Alle Filterkriterien. `null` = Kriterium inaktiv. */
export interface FilterCriteria {
  peMax: number | null;
  forwardPeMax: number | null;
  pbMax: number | null;
  pegMax: number | null;
  dividendMin: number | null;
  grahamUpsideMin: number | null;
  belowHighMin: number | null; // mind. X % unter 52W-Hoch
  marketCapMinBn: number | null; // Mrd. (in Handelswährung)
  scoreMin: number | null;
  profitableOnly: boolean;
  aboveSma200: boolean;
}

export interface FilterPreset {
  id: string;
  name: string;
  description: string;
  builtIn?: boolean;
  criteria: FilterCriteria;
}

export const EMPTY_CRITERIA: FilterCriteria = {
  peMax: null,
  forwardPeMax: null,
  pbMax: null,
  pegMax: null,
  dividendMin: null,
  grahamUpsideMin: null,
  belowHighMin: null,
  marketCapMinBn: null,
  scoreMin: null,
  profitableOnly: false,
  aboveSma200: false,
};

export const BUILT_IN_PRESETS: FilterPreset[] = [
  {
    id: 'graham',
    name: 'Value klassisch',
    description: 'Niedriges KGV und KBV, profitabel – angelehnt an Benjamin Graham.',
    builtIn: true,
    criteria: { ...EMPTY_CRITERIA, peMax: 15, pbMax: 1.5, profitableOnly: true },
  },
  {
    id: 'dividend',
    name: 'Dividenden-Perlen',
    description: 'Hohe Dividendenrendite bei moderater Bewertung.',
    builtIn: true,
    criteria: { ...EMPTY_CRITERIA, dividendMin: 3.5, peMax: 20, profitableOnly: true },
  },
  {
    id: 'fallen',
    name: 'Gefallene Qualität',
    description: 'Deutlich unter dem 52-Wochen-Hoch, aber mit vernünftigem Forward-KGV.',
    builtIn: true,
    criteria: { ...EMPTY_CRITERIA, belowHighMin: 20, forwardPeMax: 18, profitableOnly: true },
  },
  {
    id: 'garp',
    name: 'Wachstum zum fairen Preis',
    description: 'PEG unter 1,2 und intakter Aufwärtstrend (über 200-Tage-Linie).',
    builtIn: true,
    criteria: { ...EMPTY_CRITERIA, pegMax: 1.2, aboveSma200: true, profitableOnly: true },
  },
  {
    id: 'score',
    name: 'Top Value-Score',
    description: 'Alle Aktien mit einem Value-Score ab 60.',
    builtIn: true,
    criteria: { ...EMPTY_CRITERIA, scoreMin: 60 },
  },
];

export interface FilterCheck {
  label: string;
  passed: boolean | null; // null = keine Daten
}

/** Prüft eine Aktie gegen die Kriterien. Fehlende Daten gelten als „nicht erfüllt“. */
export function checkFilter(
  q: Quote,
  c: FilterCriteria,
  d: Derived = derive(q),
  score: number | null = valueScore(q, d).total,
): { passed: boolean; checks: FilterCheck[] } {
  const checks: FilterCheck[] = [];
  const max = (label: string, v: number | null | undefined, limit: number | null, positive = true) => {
    if (limit === null) return;
    if (v === null || v === undefined || (positive && v <= 0)) checks.push({ label, passed: null });
    else checks.push({ label, passed: v <= limit });
  };
  const min = (label: string, v: number | null | undefined, limit: number | null) => {
    if (limit === null) return;
    if (v === null || v === undefined) checks.push({ label, passed: null });
    else checks.push({ label, passed: v >= limit });
  };

  max(`KGV ≤ ${c.peMax}`, q.pe, c.peMax);
  max(`Forward-KGV ≤ ${c.forwardPeMax}`, q.forwardPe, c.forwardPeMax);
  max(`KBV ≤ ${c.pbMax}`, q.pb, c.pbMax);
  max(`PEG ≤ ${c.pegMax}`, d.peg, c.pegMax);
  min(`Dividende ≥ ${c.dividendMin} %`, q.limited ? q.dividendYield : (q.dividendYield ?? 0), c.dividendMin);
  min(`Graham-Potenzial ≥ ${c.grahamUpsideMin} %`, d.grahamUpside, c.grahamUpsideMin);
  min(
    `≥ ${c.belowHighMin} % unter 52W-Hoch`,
    d.fromHigh52 === null ? null : -d.fromHigh52,
    c.belowHighMin,
  );
  min(
    `Börsenwert ≥ ${c.marketCapMinBn} Mrd.`,
    q.marketCap ? q.marketCap / 1e9 : null,
    c.marketCapMinBn,
  );
  min(`Value-Score ≥ ${c.scoreMin}`, score, c.scoreMin);

  if (c.profitableOnly)
    checks.push({
      label: 'Profitabel',
      passed: q.eps === null || q.eps === undefined ? null : q.eps > 0,
    });
  if (c.aboveSma200)
    checks.push({
      label: 'Über 200-Tage-Linie',
      passed: d.vsSma200 === null ? null : d.vsSma200 > 0,
    });

  return { passed: checks.every((ch) => ch.passed === true), checks };
}

export function activeCriteriaCount(c: FilterCriteria): number {
  return Object.entries(c).filter(([, v]) => v !== null && v !== false).length;
}
