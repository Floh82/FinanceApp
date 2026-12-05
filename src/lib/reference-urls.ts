/**
 * Links zu externen Analyse-Plattformen.
 *
 * TradingView: Symbolseiten im Format /symbols/{BÖRSE}-{KÜRZEL}/technicals/.
 * Die Börsenkürzel unten wurden am 05.12.2026 einzeln geprüft (HTTP 200,
 * richtige Aktie). US-Kürzel ohne Börse leitet TradingView selbst weiter.
 *
 * Morningstar und Aktienfinder haben keine vorhersagbaren Direktadressen
 * (bzw. blockieren automatische Prüfungen). Dort wird eine DuckDuckGo-Suche
 * mit „!ducky“ verwendet, die direkt zum ersten Treffer springt.
 */

const TV_EXCHANGE: Record<string, string> = {
  VI: 'VIE',
  DE: 'XETR',
  PA: 'EURONEXT',
  AS: 'EURONEXT',
  BR: 'EURONEXT',
  MC: 'BME',
  MI: 'MIL',
  SW: 'SIX',
  CO: 'OMXCOP',
  HE: 'OMXHEX',
};

export function splitSymbol(symbol: string): { ticker: string; suffix: string | null } {
  const i = symbol.lastIndexOf('.');
  if (i <= 0) return { ticker: symbol, suffix: null };
  return { ticker: symbol.slice(0, i), suffix: symbol.slice(i + 1).toUpperCase() };
}

function ducky(query: string): string {
  return `https://duckduckgo.com/?q=${encodeURIComponent(`!ducky ${query}`)}`;
}

/** Firmennamen für Suchanfragen kürzen („OMV Aktiengesellschaft“ → „OMV“). */
export function shortName(name: string): string {
  return name
    .replace(/\b(Aktiengesellschaft|AG|SE|S\.A\.|SA|N\.V\.|NV|plc|PLC|Inc\.?|Corporation|Corp\.?|Incorporated|Holding|Group|A\/S|Oyj|S\.p\.A\.|SpA)\b/g, '')
    .replace(/[,.]+\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function tradingViewUrl(symbol: string, name: string): string {
  const { ticker, suffix } = splitSymbol(symbol.toUpperCase());
  const tvTicker = ticker.replace(/-/g, '_');
  if (!suffix) return `https://www.tradingview.com/symbols/${tvTicker}/technicals/`;
  const ex = TV_EXCHANGE[suffix];
  if (ex) return `https://www.tradingview.com/symbols/${ex}-${tvTicker}/technicals/`;
  return ducky(`site:tradingview.com/symbols ${shortName(name)} ${ticker}`);
}

export function morningstarUrl(symbol: string, name: string): string {
  const { ticker } = splitSymbol(symbol);
  return ducky(`site:morningstar.com/stocks ${shortName(name)} ${ticker}`);
}

export function aktienfinderUrl(name: string): string {
  return ducky(`site:aktienfinder.net aktien-profil ${shortName(name)}`);
}
