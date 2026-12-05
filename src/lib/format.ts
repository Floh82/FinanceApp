const LOCALE = 'de-AT';

const cache = new Map<string, Intl.NumberFormat>();
function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = cache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: min, maximumFractionDigits: max });
    cache.set(key, f);
  }
  return f;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export const DASH = '–';

export function fmtNumber(v: number | null | undefined, digits = 2): string {
  return isNum(v) ? nf(digits, digits).format(v) : DASH;
}

const CURRENCY_SYMBOL: Record<string, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  GBp: 'p',
  CHF: 'CHF',
  JPY: '¥',
};

export function fmtPrice(v: number | null | undefined, currency?: string): string {
  if (!isNum(v)) return DASH;
  const digits = v >= 1000 ? 2 : v < 1 ? 4 : 2;
  const sym = currency ? (CURRENCY_SYMBOL[currency] ?? currency) : '';
  return `${nf(digits, digits).format(v)}${sym ? ` ${sym}` : ''}`;
}

export function fmtChange(v: number | null | undefined, digits = 2): string {
  if (!isNum(v)) return DASH;
  return `${v > 0 ? '+' : v < 0 ? '−' : '±'}${nf(digits, digits).format(Math.abs(v))}`;
}

export function fmtPct(v: number | null | undefined, digits = 2, signed = true): string {
  if (!isNum(v)) return DASH;
  return signed ? `${fmtChange(v, digits)} %` : `${nf(digits, digits).format(v)} %`;
}

export function fmtBig(v: number | null | undefined, currency?: string): string {
  if (!isNum(v)) return DASH;
  const abs = Math.abs(v);
  const sym = currency ? ` ${CURRENCY_SYMBOL[currency] ?? currency}` : '';
  if (abs >= 1e12) return `${nf(2, 2).format(v / 1e12)} Bio.${sym}`;
  if (abs >= 1e9) return `${nf(1, 1).format(v / 1e9)} Mrd.${sym}`;
  if (abs >= 1e6) return `${nf(1, 1).format(v / 1e6)} Mio.${sym}`;
  return `${nf(0, 0).format(v)}${sym}`;
}

export function fmtTime(unixSeconds: number | null | undefined): string {
  if (!isNum(unixSeconds)) return DASH;
  const d = new Date(unixSeconds * 1000);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
  return sameDay ? `heute ${time}` : `${d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' })} ${time}`;
}

export function fmtAgo(ms: number | null | undefined): string {
  if (!isNum(ms) || ms === 0) return 'noch nie';
  const diff = Math.max(0, Date.now() - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.floor(min / 60);
  if (h < 24) return `vor ${h} Std.`;
  return new Date(ms).toLocaleDateString(LOCALE);
}

export function fmtDate(unixSeconds: number, withTime: boolean): string {
  const d = new Date(unixSeconds * 1000);
  return withTime
    ? d.toLocaleString(LOCALE, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' });
}
