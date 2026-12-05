/**
 * Datenanbindung an Yahoo Finance.
 *
 * - Kurse & Charts:      /v8/finance/chart   (ohne Anmeldung)
 * - Fundamentaldaten:    /v7/finance/quote   (benötigt Cookie + "Crumb")
 * - Detailkennzahlen:    /v10/finance/quoteSummary (Cookie + Crumb)
 * - Suche:               /v1/finance/search  (ohne Anmeldung)
 *
 * Der Crumb wird automatisch geholt. Für Nutzer:innen in der EU wird bei Bedarf
 * die Yahoo-Zustimmungsseite (Consent) automatisch bestätigt. Gelingt das nicht,
 * fällt die App auf den Chart-Endpunkt zurück: Kurse bleiben dann verfügbar,
 * nur die Fundamentaldaten (KGV, KBV …) fehlen.
 */
import type {
  ChartData,
  ChartRange,
  Fundamentals,
  Quote,
  SearchResult,
} from './types';

const Q1 = 'https://query1.finance.yahoo.com';
const Q2 = 'https://query2.finance.yahoo.com';
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const BASE_HEADERS: Record<string, string> = {
  'User-Agent': UA,
  Accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
  'Accept-Language': 'de-AT,de;q=0.9,en;q=0.8',
};

const TIMEOUT_MS = 15000;

async function http(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      credentials: 'include',
      ...init,
      headers: { ...BASE_HEADERS, ...(init.headers as Record<string, string>) },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await http(url);
  if (!res.ok) throw new HttpError(res.status, url);
  return (await res.json()) as T;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, url: string) {
    super(`HTTP ${status} bei ${url.split('?')[0]}`);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Crumb-Verwaltung
// ---------------------------------------------------------------------------

let crumb: string | null = null;
let crumbPromise: Promise<string | null> | null = null;
let crumbFailedAt = 0;
const CRUMB_RETRY_MS = 10 * 60 * 1000;

function isValidCrumb(text: string): boolean {
  return text.length > 0 && text.length < 40 && !/[<\s{]/.test(text);
}

async function fetchCrumb(): Promise<string | null> {
  const res = await http(`${Q2}/v1/test/getcrumb`);
  if (!res.ok) return null;
  const text = (await res.text()).trim();
  return isValidCrumb(text) ? text : null;
}

/** Standardweg: Cookie über fc.yahoo.com setzen, dann Crumb abholen. */
async function crumbBasic(): Promise<string | null> {
  try {
    await http('https://fc.yahoo.com', { redirect: 'follow' });
  } catch {
    // fc.yahoo.com antwortet oft mit 404 – das Cookie wird trotzdem gesetzt.
  }
  return fetchCrumb();
}

/** EU-Weg: Zustimmungsseite (GUCE) automatisch bestätigen. */
async function crumbConsent(): Promise<string | null> {
  const page = await http('https://guce.yahoo.com/consent');
  const html = await page.text();
  const csrf = /name="csrfToken"\s+value="([^"]+)"/.exec(html)?.[1];
  const session = /name="sessionId"\s+value="([^"]+)"/.exec(html)?.[1];
  if (!csrf || !session) return null;

  const body = [
    ['agree', 'agree'],
    ['agree', 'agree'],
    ['consentUUID', 'default'],
    ['sessionId', session],
    ['csrfToken', csrf],
    ['originalDoneUrl', 'https://www.yahoo.com/'],
    ['namespace', 'yahoo'],
  ]
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  await http(
    `https://consent.yahoo.com/v2/collectConsent?sessionId=${encodeURIComponent(session)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    },
  );
  await http(`https://guce.yahoo.com/copyConsent?sessionId=${encodeURIComponent(session)}`);
  return fetchCrumb();
}

async function getCrumb(force = false): Promise<string | null> {
  if (crumb && !force) return crumb;
  if (!force && crumbFailedAt && Date.now() - crumbFailedAt < CRUMB_RETRY_MS) return null;
  if (crumbPromise) return crumbPromise;

  crumbPromise = (async () => {
    let result: string | null = null;
    try {
      result = await crumbBasic();
    } catch {
      result = null;
    }
    if (!result) {
      try {
        result = await crumbConsent();
      } catch {
        result = null;
      }
    }
    crumb = result;
    crumbFailedAt = result ? 0 : Date.now();
    return result;
  })();

  try {
    return await crumbPromise;
  } finally {
    crumbPromise = null;
  }
}

/** Verbindung zurücksetzen (z. B. aus den Einstellungen). */
export function resetSession() {
  crumb = null;
  crumbFailedAt = 0;
}

/** Status für die Einstellungsseite. */
export function hasFundamentalAccess(): boolean | null {
  if (crumb) return true;
  if (crumbFailedAt) return false;
  return null;
}

async function withCrumb<T>(build: (c: string) => string): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const c = await getCrumb(attempt > 0);
    if (!c) return null;
    const res = await http(build(c));
    if (res.status === 401 || res.status === 403) {
      crumb = null;
      continue;
    }
    if (!res.ok) throw new HttpError(res.status, build(''));
    return (await res.json()) as T;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (v && typeof v === 'object' && 'raw' in v) return num((v as { raw: unknown }).raw);
  return null;
};

const pct = (v: unknown): number | null => {
  const n = num(v);
  return n === null ? null : n * 100;
};

function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Führt asynchrone Aufgaben mit begrenzter Parallelität aus. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------------------
// Kurse (Quotes)
// ---------------------------------------------------------------------------

export function parseFullQuote(r: any): Quote {
  const price = num(r.regularMarketPrice);
  const dy =
    num(r.dividendYield) ?? // bereits in Prozent
    (num(r.trailingAnnualDividendYield) !== null
      ? num(r.trailingAnnualDividendYield)! * 100
      : null);
  return {
    symbol: r.symbol,
    name: r.longName || r.shortName || r.displayName || r.symbol,
    exchange: r.fullExchangeName || r.exchange,
    currency: r.currency,
    price,
    change: num(r.regularMarketChange),
    changePct: num(r.regularMarketChangePercent),
    previousClose: num(r.regularMarketPreviousClose),
    marketTime: num(r.regularMarketTime),
    marketState: r.marketState,
    marketCap: num(r.marketCap),
    volume: num(r.regularMarketVolume),
    pe: num(r.trailingPE),
    forwardPe: num(r.forwardPE),
    pb: num(r.priceToBook),
    eps: num(r.epsTrailingTwelveMonths),
    forwardEps: num(r.epsForward),
    bookValue: num(r.bookValue),
    dividendYield: dy,
    high52: num(r.fiftyTwoWeekHigh),
    low52: num(r.fiftyTwoWeekLow),
    sma50: num(r.fiftyDayAverage),
    sma200: num(r.twoHundredDayAverage),
    analystRating: r.averageAnalystRating ?? null,
    limited: false,
  };
}

export function parseChartMeta(symbol: string, meta: any, closes: number[]): Quote {
  const price = num(meta?.regularMarketPrice) ?? (closes.length ? closes[closes.length - 1] : null);
  const prev = num(meta?.previousClose) ?? num(meta?.chartPreviousClose);
  const change = price !== null && prev ? price - prev : null;
  return {
    symbol,
    name: meta?.longName || meta?.shortName || symbol,
    exchange: meta?.fullExchangeName || meta?.exchangeName,
    currency: meta?.currency,
    price,
    change,
    changePct: change !== null && prev ? (change / prev) * 100 : null,
    previousClose: prev,
    marketTime: num(meta?.regularMarketTime),
    high52: num(meta?.fiftyTwoWeekHigh) ?? (closes.length ? Math.max(...closes) : null),
    low52: num(meta?.fiftyTwoWeekLow) ?? (closes.length ? Math.min(...closes) : null),
    volume: num(meta?.regularMarketVolume),
    limited: true,
  };
}

async function quoteViaChart(symbol: string): Promise<Quote | null> {
  try {
    const data = await getJson<any>(
      `${Q1}/v8/finance/chart/${encodeURIComponent(symbol)}?range=1y&interval=1d`,
    );
    const result = data?.chart?.result?.[0];
    if (!result) return null;
    const closes: number[] = (result.indicators?.quote?.[0]?.close ?? []).filter(
      (c: unknown) => typeof c === 'number',
    );
    const q = parseChartMeta(symbol, result.meta, closes);
    // Gleitende Durchschnitte aus der Kurshistorie berechnen
    if (closes.length >= 50) q.sma50 = avg(closes.slice(-50));
    if (closes.length >= 200) q.sma200 = avg(closes.slice(-200));
    return q;
  } catch {
    return null;
  }
}

const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

/**
 * Lädt Kurse und – wenn möglich – Fundamentaldaten für mehrere Symbole.
 * Symbole, die nicht gefunden werden, fehlen im Ergebnis.
 */
export async function fetchQuotes(symbols: string[]): Promise<Quote[]> {
  const unique = [...new Set(symbols.map((s) => s.trim().toUpperCase()).filter(Boolean))];
  if (!unique.length) return [];

  const found = new Map<string, Quote>();

  // 1) Voller Quote-Endpunkt in Paketen zu 40 Symbolen
  try {
    for (const group of chunk(unique, 40)) {
      const data = await withCrumb<any>(
        (c) =>
          `${Q1}/v7/finance/quote?symbols=${encodeURIComponent(group.join(','))}` +
          `&lang=de-DE&region=AT&crumb=${encodeURIComponent(c)}`,
      );
      if (!data) break; // kein Crumb → Fallback
      for (const r of data?.quoteResponse?.result ?? []) {
        if (r?.symbol) found.set(String(r.symbol).toUpperCase(), parseFullQuote(r));
      }
    }
  } catch {
    // Fallback unten
  }

  // 2) Fehlende Symbole über den Chart-Endpunkt nachladen
  const missing = unique.filter((s) => !found.has(s));
  if (missing.length) {
    const fallback = await mapLimit(missing, 4, quoteViaChart);
    fallback.forEach((q) => q && found.set(q.symbol.toUpperCase(), q));
  }

  return unique.map((s) => found.get(s)).filter((q): q is Quote => !!q);
}

// ---------------------------------------------------------------------------
// Charts
// ---------------------------------------------------------------------------

const RANGE_INTERVAL: Record<ChartRange, string> = {
  '1d': '5m',
  '5d': '30m',
  '1mo': '1d',
  '6mo': '1d',
  '1y': '1d',
  '5y': '1wk',
};

export async function fetchChart(symbol: string, range: ChartRange): Promise<ChartData> {
  const data = await getJson<any>(
    `${Q1}/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}` +
      `&interval=${RANGE_INTERVAL[range]}&includePrePost=false`,
  );
  const result = data?.chart?.result?.[0];
  if (!result) throw new Error(data?.chart?.error?.description ?? 'Keine Chartdaten');
  const ts: number[] = result.timestamp ?? [];
  const closes: (number | null)[] = result.indicators?.quote?.[0]?.close ?? [];
  const points = ts
    .map((t, i) => ({ t, c: closes[i] as number }))
    .filter((p) => typeof p.c === 'number' && Number.isFinite(p.c));
  return {
    symbol,
    currency: result.meta?.currency,
    points,
    previousClose: num(result.meta?.chartPreviousClose) ?? num(result.meta?.previousClose),
  };
}

// ---------------------------------------------------------------------------
// Suche
// ---------------------------------------------------------------------------

export async function searchSymbols(query: string): Promise<SearchResult[]> {
  const q = query.trim();
  if (q.length < 1) return [];
  const data = await getJson<any>(
    `${Q2}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0` +
      `&listsCount=0&lang=de-DE&region=AT`,
  );
  return (data?.quotes ?? [])
    .filter((r: any) => r?.symbol && ['EQUITY', 'ETF'].includes(r.quoteType))
    .map((r: any) => ({
      symbol: r.symbol,
      name: r.longname || r.shortname || r.symbol,
      exchange: r.exchDisp || r.exchange || '',
      type: r.quoteType === 'ETF' ? 'ETF' : 'Aktie',
    }));
}

// ---------------------------------------------------------------------------
// Detail-Kennzahlen
// ---------------------------------------------------------------------------

export async function fetchFundamentals(symbol: string): Promise<Fundamentals | null> {
  const modules = 'assetProfile,financialData,defaultKeyStatistics,summaryDetail';
  const data = await withCrumb<any>(
    (c) =>
      `${Q2}/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${modules}` +
      `&lang=de-DE&region=AT&crumb=${encodeURIComponent(c)}`,
  ).catch(() => null);
  const r = data?.quoteSummary?.result?.[0];
  if (!r) return null;
  const fd = r.financialData ?? {};
  const ks = r.defaultKeyStatistics ?? {};
  const sd = r.summaryDetail ?? {};
  const ap = r.assetProfile ?? {};
  return {
    sector: ap.sector,
    industry: ap.industry,
    description: ap.longBusinessSummary,
    targetMeanPrice: num(fd.targetMeanPrice),
    recommendationKey: fd.recommendationKey ?? null,
    numberOfAnalysts: num(fd.numberOfAnalystOpinions),
    returnOnEquity: pct(fd.returnOnEquity),
    profitMargin: pct(fd.profitMargins),
    revenueGrowth: pct(fd.revenueGrowth),
    earningsGrowth: pct(fd.earningsGrowth),
    debtToEquity: num(fd.debtToEquity),
    pegRatio: num(ks.pegRatio) ?? num(ks.trailingPegRatio),
    evToEbitda: num(ks.enterpriseToEbitda),
    payoutRatio: pct(sd.payoutRatio),
    beta: num(sd.beta) ?? num(ks.beta),
    freeCashflow: num(fd.freeCashflow),
  };
}
