/**
 * Finnhub (https://finnhub.io) – kostenloser API-Schlüssel, ca. 60 Abfragen/Minute.
 *
 * Endpunkte laut offizieller Spezifikation (finnhub.io/static/swagger.json):
 *   GET /api/v1/quote?symbol=…&token=…          → { c, d, dp, h, l, o, pc }
 *   GET /api/v1/stock/metric?symbol=…&metric=all → { metric: { … }, series: { … } }
 *
 * Die Schlüssel im `metric`-Objekt sind in der Spezifikation nur teilweise
 * dokumentiert (bestätigt: 52WeekHigh, 52WeekLow, marketCapitalization,
 * currentDividendYieldTTM). Für die übrigen Kennzahlen werden mehrere
 * gebräuchliche Schlüssel nacheinander probiert. Unplausible Werte fängt die
 * Konsensbildung ab.
 */
import { SourceError, type SourceSnapshot } from './types';

const BASE = 'https://finnhub.io/api/v1';

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

function first(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const k of keys) {
    const v = num(obj[k]);
    if (v !== null) return v;
  }
  return null;
}

export function parseFinnhub(quote: any, metricResponse: any): Omit<SourceSnapshot, 'fetchedAt'> {
  const m: Record<string, unknown> = metricResponse?.metric ?? {};
  // Finnhub liefert für unbekannte Symbole c = 0
  const price = num(quote?.c) && quote.c !== 0 ? quote.c : null;
  const mcapMio = first(m, ['marketCapitalization']);
  return {
    source: 'finnhub',
    price,
    changePct: num(quote?.dp),
    pe: first(m, ['peTTM', 'peBasicExclExtraTTM', 'peExclExtraTTM', 'peInclExtraTTM']),
    pb: first(m, ['pbQuarterly', 'pbAnnual', 'pb']),
    dividendYield: first(m, ['currentDividendYieldTTM', 'dividendYieldIndicatedAnnual']),
    eps: first(m, ['epsTTM', 'epsBasicExclExtraItemsTTM', 'epsExclExtraItemsTTM', 'epsInclExtraItemsTTM']),
    bookValue: first(m, ['bookValuePerShareQuarterly', 'bookValuePerShareAnnual']),
    high52: first(m, ['52WeekHigh']),
    low52: first(m, ['52WeekLow']),
    // marketCapitalization ist in Millionen angegeben
    marketCap: mcapMio !== null ? mcapMio * 1e6 : null,
    roe: first(m, ['roeTTM', 'roeRfy']),
    debtToEquity: (() => {
      const v = first(m, ['totalDebt/totalEquityQuarterly', 'totalDebt/totalEquityAnnual']);
      return v === null ? null : v * 100; // Verhältnis → Prozent
    })(),
  };
}

async function get(path: string, token: string): Promise<any> {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${BASE}${path}${sep}token=${encodeURIComponent(token)}`);
  if (res.status === 429) throw new SourceError('Finnhub: Abfragelimit erreicht', { limited: true });
  if (res.status === 401) throw new SourceError('Finnhub: API-Schlüssel ungültig');
  if (res.status === 403) throw new SourceError('Finnhub: für dieses Symbol nicht freigeschaltet', { notCovered: true });
  if (!res.ok) throw new SourceError(`Finnhub: HTTP ${res.status}`);
  return res.json();
}

export async function fetchFinnhub(symbol: string, token: string): Promise<SourceSnapshot> {
  const s = encodeURIComponent(symbol);
  const quote = await get(`/quote?symbol=${s}`, token);
  const metric = await get(`/stock/metric?symbol=${s}&metric=all`, token).catch((e) => {
    if (e instanceof SourceError && e.limited) throw e;
    return null; // Kennzahlen optional
  });
  const snap = parseFinnhub(quote, metric);
  if (snap.price === null && snap.pe === null && snap.pb === null) {
    throw new SourceError('Finnhub: keine Daten für dieses Symbol', { notCovered: true });
  }
  return { ...snap, fetchedAt: Date.now() };
}

/** Schlüssel prüfen (für die Einstellungen). */
export async function testFinnhub(token: string): Promise<void> {
  const q = await get('/quote?symbol=AAPL', token);
  if (!num(q?.c)) throw new SourceError('Finnhub: unerwartete Antwort');
}
