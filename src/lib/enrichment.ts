/**
 * Ergänzt Kursdaten im Hintergrund um Werte weiterer Quellen.
 *
 * - Finnhub: max. ~50 Abfragen/Minute (Gratis-Limit 60), 2 Abfragen je Aktie
 * - FMP:     max. 240 Abfragen/Tag (Gratis-Limit 250), 2 Abfragen je Aktie
 * - Fundamentaldaten ändern sich langsam → Zwischenspeicher 12 Stunden
 * - „Nicht abgedeckt“-Ergebnisse werden 7 Tage gemerkt, damit das
 *   Kontingent nicht für Symbole verbraucht wird, die eine Quelle nicht führt.
 */
import { create } from 'zustand';

import { fetchFinnhub } from '@/api/sources/finnhub';
import { FMP_CALLS_PER_SYMBOL, fetchFmp } from '@/api/sources/fmp';
import { SourceError } from '@/api/sources/types';
import { getKey, loadKeys } from '@/lib/api-keys';
import { useApp, utcDay, type ExtraSource } from '@/store/app-store';

const FRESH_MS = 12 * 60 * 60 * 1000;
const NOT_COVERED_MS = 7 * 24 * 60 * 60 * 1000;
const ERROR_RETRY_MS = 30 * 60 * 1000;
const FINNHUB_INTERVAL_MS = 2500; // 2 Abfragen je 2,5 s ≈ 48/Min.
const FMP_DAILY_BUDGET = 240;

interface Job {
  symbol: string;
  sources: ExtraSource[];
  priority: number; // höher = früher
}

interface EnrichStatus {
  pending: number;
  active: string | null;
  pausedUntil: Partial<Record<ExtraSource, number>>;
}

export const useEnrichStatus = create<EnrichStatus>(() => ({ pending: 0, active: null, pausedUntil: {} }));

const queue = new Map<string, Job>();
let running = false;
let lastFinnhub = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Muss für diese Quelle/dieses Symbol neu geladen werden? */
export function needsFetch(symbol: string, id: ExtraSource, now = Date.now()): boolean {
  const e = useApp.getState().refData[symbol.toUpperCase()]?.[id];
  if (!e) return true;
  if (e.ok) return now - e.snap.fetchedAt > FRESH_MS;
  return now - e.at > (e.notCovered ? NOT_COVERED_MS : ERROR_RETRY_MS);
}

function fmpBudgetLeft(): number {
  const u = useApp.getState().fmpUsage;
  return u.day === utcDay() ? FMP_DAILY_BUDGET - u.calls : FMP_DAILY_BUDGET;
}

/**
 * Symbole zur Ergänzung vormerken.
 * @param fmp  ob auch FMP (knappes Tageskontingent) genutzt werden soll
 */
export function enqueue(symbols: string[], opts: { fmp: boolean; priority?: number }) {
  const s = useApp.getState();
  const enabled: ExtraSource[] = [];
  if (s.sourcesEnabled.finnhub) enabled.push('finnhub');
  if (s.sourcesEnabled.fmp && opts.fmp) enabled.push('fmp');
  if (!enabled.length) return;

  const prio = opts.priority ?? 1;
  for (const raw of symbols) {
    const symbol = raw.toUpperCase();
    const sources = enabled.filter((id) => needsFetch(symbol, id));
    if (!sources.length) continue;
    const existing = queue.get(symbol);
    queue.set(symbol, {
      symbol,
      sources: [...new Set([...(existing?.sources ?? []), ...sources])],
      priority: Math.max(prio, existing?.priority ?? 0),
    });
  }
  useEnrichStatus.setState({ pending: queue.size });
  void run();
}

function nextJob(): Job | undefined {
  let best: Job | undefined;
  for (const j of queue.values()) if (!best || j.priority > best.priority) best = j;
  return best;
}

async function run() {
  if (running) return;
  running = true;
  await loadKeys();
  try {
    let job: Job | undefined;
    while ((job = nextJob())) {
      queue.delete(job.symbol);
      useEnrichStatus.setState({ pending: queue.size + 1, active: job.symbol });
      for (const id of job.sources) await fetchOne(job.symbol, id);
    }
  } finally {
    running = false;
    useEnrichStatus.setState({ pending: queue.size, active: null });
  }
}

async function fetchOne(symbol: string, id: ExtraSource) {
  const app = useApp.getState();
  const key = getKey(id);
  if (!key || !needsFetch(symbol, id)) return;
  const paused = useEnrichStatus.getState().pausedUntil[id] ?? 0;
  if (Date.now() < paused) return;

  try {
    if (id === 'finnhub') {
      const wait = lastFinnhub + FINNHUB_INTERVAL_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastFinnhub = Date.now();
      const snap = await fetchFinnhub(symbol, key);
      app.setRefEntry(symbol, id, { ok: true, snap });
    } else {
      if (fmpBudgetLeft() < FMP_CALLS_PER_SYMBOL) return;
      app.addFmpCalls(FMP_CALLS_PER_SYMBOL);
      const snap = await fetchFmp(symbol, key);
      app.setRefEntry(symbol, id, { ok: true, snap });
    }
  } catch (e) {
    const err = e instanceof SourceError ? e : new SourceError(e instanceof Error ? e.message : 'Netzwerkfehler');
    if (err.limited) {
      // Finnhub: eine Minute Pause; FMP: bis Mitternacht UTC
      const until =
        id === 'finnhub' ? Date.now() + 65_000 : new Date(`${utcDay()}T23:59:59Z`).getTime() + 1000;
      useEnrichStatus.setState((s) => ({ pausedUntil: { ...s.pausedUntil, [id]: until } }));
      return;
    }
    app.setRefEntry(symbol, id, { ok: false, at: Date.now(), notCovered: err.notCovered, message: err.message });
  }
}

/** Für Tests/Einstellungen: Warteschlange leeren. */
export function clearQueue() {
  queue.clear();
  useEnrichStatus.setState({ pending: 0, active: null, pausedUntil: {} });
}
