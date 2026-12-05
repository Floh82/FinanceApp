/**
 * Financial Modeling Prep (https://financialmodelingprep.com) – kostenloser
 * API-Schlüssel, 250 Abfragen pro Tag.
 *
 * Endpunkte und Feldnamen laut offizieller Dokumentation (Stand Dezember 2026):
 *   GET /stable/quote?symbol=…&apikey=…
 *     → [{ symbol, name, price, changePercentage, yearHigh, yearLow, marketCap, … }]
 *   GET /stable/ratios-ttm?symbol=…&apikey=…
 *     → [{ priceToEarningsRatioTTM, priceToBookRatioTTM, dividendYieldTTM,
 *          netIncomePerShareTTM, bookValuePerShareTTM, debtToEquityRatioTTM, … }]
 * Verhältniszahlen wie dividendYieldTTM sind Anteile (0,031 = 3,1 %).
 */
import { SourceError, type SourceSnapshot } from './types';

const BASE = 'https://financialmodelingprep.com/stable';

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export function parseFmp(quote: any, ratios: any): Omit<SourceSnapshot, 'fetchedAt'> {
  const q = Array.isArray(quote) ? quote[0] : quote;
  const r = Array.isArray(ratios) ? ratios[0] : ratios;
  const dy = num(r?.dividendYieldTTM);
  const de = num(r?.debtToEquityRatioTTM);
  return {
    source: 'fmp',
    price: num(q?.price),
    changePct: num(q?.changePercentage),
    pe: num(r?.priceToEarningsRatioTTM),
    pb: num(r?.priceToBookRatioTTM),
    dividendYield: dy === null ? null : dy * 100,
    eps: num(r?.netIncomePerShareTTM),
    bookValue: num(r?.bookValuePerShareTTM),
    high52: num(q?.yearHigh),
    low52: num(q?.yearLow),
    marketCap: num(q?.marketCap),
    debtToEquity: de === null ? null : de * 100,
  };
}

async function get(path: string, apikey: string): Promise<any> {
  const res = await fetch(`${BASE}${path}&apikey=${encodeURIComponent(apikey)}`);
  if (res.status === 429) throw new SourceError('FMP: Tageskontingent erreicht', { limited: true });
  if (res.status === 401) throw new SourceError('FMP: API-Schlüssel ungültig');
  if (res.status === 402 || res.status === 403)
    throw new SourceError('FMP: Symbol nicht im Gratis-Tarif enthalten', { notCovered: true });
  const body = await res.json().catch(() => null);
  if (body && !Array.isArray(body) && body['Error Message']) {
    const msg = String(body['Error Message']);
    if (/limit/i.test(msg)) throw new SourceError('FMP: Tageskontingent erreicht', { limited: true });
    if (/api key/i.test(msg)) throw new SourceError('FMP: API-Schlüssel ungültig');
    throw new SourceError(`FMP: ${msg.slice(0, 80)}`, { notCovered: true });
  }
  if (!res.ok) throw new SourceError(`FMP: HTTP ${res.status}`);
  return body;
}

/** Anzahl der API-Abfragen, die ein Abruf verbraucht (für die Kontingent-Planung). */
export const FMP_CALLS_PER_SYMBOL = 2;

export async function fetchFmp(symbol: string, apikey: string): Promise<SourceSnapshot> {
  const s = encodeURIComponent(symbol);
  const quote = await get(`/quote?symbol=${s}`, apikey);
  if (!Array.isArray(quote) || quote.length === 0) {
    throw new SourceError('FMP: keine Daten für dieses Symbol', { notCovered: true });
  }
  const ratios = await get(`/ratios-ttm?symbol=${s}`, apikey).catch((e) => {
    if (e instanceof SourceError && e.limited) throw e;
    return null;
  });
  return { ...parseFmp(quote, ratios), fetchedAt: Date.now() };
}

export async function testFmp(apikey: string): Promise<void> {
  const q = await get('/quote?symbol=AAPL', apikey);
  if (!Array.isArray(q) || !num(q[0]?.price)) throw new SourceError('FMP: unerwartete Antwort');
}
