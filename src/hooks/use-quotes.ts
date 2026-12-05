import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { fetchQuotes } from '@/api/yahoo';
import type { Quote } from '@/api/types';
import { useApp } from '@/store/app-store';

interface Options {
  /** Beim Öffnen/Fokussieren automatisch aktualisieren, wenn Daten älter sind als … */
  autoRefresh?: boolean;
}

/**
 * Liefert Kurse für eine Symbol-Liste aus dem Cache und aktualisiert sie
 * bei Bedarf (Fokus, App-Rückkehr, Intervall, Pull-to-Refresh).
 */
export function useQuotes(symbols: string[], { autoRefresh = true }: Options = {}) {
  const key = symbols.join(',');
  const stableSymbols = useMemo(() => symbols, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const upsert = useApp((s) => s.upsertQuotes);
  const refreshMinutes = useApp((s) => s.refreshMinutes);
  const quotes = useApp(
    useShallow((s) => stableSymbols.map((sym) => s.quotes[sym.toUpperCase()]).filter(Boolean) as Quote[]),
  );
  const oldest = useApp((s) => {
    let min = Infinity;
    for (const sym of stableSymbols) min = Math.min(min, s.fetchedAt[sym.toUpperCase()] ?? 0);
    return min === Infinity ? 0 : min;
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current || !stableSymbols.length) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      // In Paketen laden, damit große Listen schrittweise erscheinen
      const batchSize = 40;
      setProgress({ done: 0, total: stableSymbols.length });
      let received = 0;
      for (let i = 0; i < stableSymbols.length; i += batchSize) {
        const part = stableSymbols.slice(i, i + batchSize);
        const result = await fetchQuotes(part);
        received += result.length;
        upsert(result);
        setProgress({ done: Math.min(i + batchSize, stableSymbols.length), total: stableSymbols.length });
      }
      if (received === 0) setError('Keine Kursdaten erhalten. Bitte Internetverbindung prüfen.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unbekannter Fehler beim Laden der Kurse');
    } finally {
      inFlight.current = false;
      setLoading(false);
      setProgress(null);
    }
  }, [stableSymbols, upsert]);

  const staleAfterMs = (refreshMinutes > 0 ? refreshMinutes : 30) * 60 * 1000;
  const isStale = useCallback(
    () => Date.now() - oldestFetch(stableSymbols) > staleAfterMs,
    [stableSymbols, staleAfterMs],
  );

  // Beim Fokussieren des Bildschirms + Intervall, solange er sichtbar ist
  useFocusEffect(
    useCallback(() => {
      if (!autoRefresh) return;
      if (isStale()) refresh();
      if (refreshMinutes <= 0) return;
      const id = setInterval(refresh, refreshMinutes * 60 * 1000);
      return () => clearInterval(id);
    }, [autoRefresh, isStale, refresh, refreshMinutes]),
  );

  // Bei Rückkehr der App in den Vordergrund
  useEffect(() => {
    if (!autoRefresh) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && isStale()) refresh();
    });
    return () => sub.remove();
  }, [autoRefresh, isStale, refresh]);

  return { quotes, loading, error, progress, refresh, updatedAt: oldest };
}

function oldestFetch(symbols: string[]): number {
  const fetchedAt = useApp.getState().fetchedAt;
  let min = Infinity;
  for (const sym of symbols) min = Math.min(min, fetchedAt[sym.toUpperCase()] ?? 0);
  return min === Infinity ? 0 : min;
}
