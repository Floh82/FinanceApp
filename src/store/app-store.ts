import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { SourceId, SourceSnapshot } from '@/api/sources/types';
import type { Quote } from '@/api/types';
import { DEFAULT_WATCHLIST } from '@/data/universes';
import {
  BUILT_IN_PRESETS,
  type FilterCriteria,
  type FilterPreset,
} from '@/lib/valuation';

export type ThemeMode = 'system' | 'light' | 'dark';
export type ExtraSource = Exclude<SourceId, 'yahoo'>;

/** Ergebnis eines Abrufs bei einer Zusatzquelle (Daten oder Fehlermarkierung). */
export type RefEntry =
  | { ok: true; snap: SourceSnapshot }
  | { ok: false; at: number; notCovered: boolean; message: string };
export type SortKey = 'score' | 'pe' | 'dividend' | 'fromHigh' | 'change' | 'name';

interface AppState {
  // Watchlist
  watchlist: string[];
  toggleWatch: (symbol: string) => void;
  moveWatch: (symbol: string, dir: -1 | 1) => void;

  // Screener
  universeIds: string[];
  customSymbols: string[];
  criteria: FilterCriteria;
  activePresetId: string | null;
  userPresets: FilterPreset[];
  sortKey: SortKey;
  toggleUniverse: (id: string) => void;
  setCustomSymbols: (symbols: string[]) => void;
  setCriteria: (c: FilterCriteria) => void;
  applyPreset: (id: string) => void;
  savePreset: (name: string) => void;
  deletePreset: (id: string) => void;
  setSortKey: (k: SortKey) => void;

  // Kurs-Cache
  quotes: Record<string, Quote>;
  fetchedAt: Record<string, number>;
  upsertQuotes: (qs: Quote[]) => void;
  clearCache: () => void;

  // Zusätzliche Datenquellen
  sourcesEnabled: Record<ExtraSource, boolean>;
  refData: Record<string, Partial<Record<ExtraSource, RefEntry>>>;
  fmpUsage: { day: string; calls: number };
  setSourceEnabled: (id: ExtraSource, on: boolean) => void;
  setRefEntry: (symbol: string, id: ExtraSource, entry: RefEntry) => void;
  addFmpCalls: (n: number) => void;
  clearRefData: () => void;

  // Einstellungen
  themeMode: ThemeMode;
  refreshMinutes: number; // 0 = aus
  setThemeMode: (m: ThemeMode) => void;
  setRefreshMinutes: (m: number) => void;
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      watchlist: DEFAULT_WATCHLIST,
      toggleWatch: (symbol) =>
        set((s) => ({
          watchlist: s.watchlist.includes(symbol)
            ? s.watchlist.filter((x) => x !== symbol)
            : [...s.watchlist, symbol],
        })),
      moveWatch: (symbol, dir) =>
        set((s) => {
          const list = [...s.watchlist];
          const i = list.indexOf(symbol);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= list.length) return s;
          [list[i], list[j]] = [list[j], list[i]];
          return { watchlist: list };
        }),

      universeIds: ['at', 'de'],
      customSymbols: [],
      criteria: BUILT_IN_PRESETS[0].criteria,
      activePresetId: BUILT_IN_PRESETS[0].id,
      userPresets: [],
      sortKey: 'score',
      toggleUniverse: (id) =>
        set((s) => ({
          universeIds: s.universeIds.includes(id)
            ? s.universeIds.filter((x) => x !== id)
            : [...s.universeIds, id],
        })),
      setCustomSymbols: (symbols) => set({ customSymbols: symbols }),
      setCriteria: (criteria) => set({ criteria, activePresetId: null }),
      applyPreset: (id) => {
        const p = [...BUILT_IN_PRESETS, ...get().userPresets].find((x) => x.id === id);
        if (p) set({ criteria: p.criteria, activePresetId: id });
      },
      savePreset: (name) => {
        const id = `user-${Date.now()}`;
        const preset: FilterPreset = {
          id,
          name: name.trim() || 'Eigener Filter',
          description: 'Eigener Filter',
          criteria: get().criteria,
        };
        set((s) => ({ userPresets: [...s.userPresets, preset], activePresetId: id }));
      },
      deletePreset: (id) =>
        set((s) => ({
          userPresets: s.userPresets.filter((p) => p.id !== id),
          activePresetId: s.activePresetId === id ? null : s.activePresetId,
        })),
      setSortKey: (sortKey) => set({ sortKey }),

      quotes: {},
      fetchedAt: {},
      upsertQuotes: (qs) =>
        set((s) => {
          const now = Date.now();
          const quotes = { ...s.quotes };
          const fetchedAt = { ...s.fetchedAt };
          for (const q of qs) {
            const key = q.symbol.toUpperCase();
            // Fundamentaldaten nicht durch eingeschränkte Daten überschreiben
            const prev = quotes[key];
            quotes[key] =
              q.limited && prev && !prev.limited
                ? { ...prev, ...pickPrice(q), limited: false }
                : q;
            fetchedAt[key] = now;
          }
          return { quotes, fetchedAt };
        }),
      clearCache: () => set({ quotes: {}, fetchedAt: {} }),

      sourcesEnabled: { finnhub: false, fmp: false },
      refData: {},
      fmpUsage: { day: '', calls: 0 },
      setSourceEnabled: (id, on) => set((s) => ({ sourcesEnabled: { ...s.sourcesEnabled, [id]: on } })),
      setRefEntry: (symbol, id, entry) =>
        set((s) => {
          const key = symbol.toUpperCase();
          return { refData: { ...s.refData, [key]: { ...s.refData[key], [id]: entry } } };
        }),
      addFmpCalls: (n) =>
        set((s) => {
          const day = utcDay();
          const calls = s.fmpUsage.day === day ? s.fmpUsage.calls + n : n;
          return { fmpUsage: { day, calls } };
        }),
      clearRefData: () => set({ refData: {} }),

      themeMode: 'system',
      refreshMinutes: 5,
      setThemeMode: (themeMode) => set({ themeMode }),
      setRefreshMinutes: (refreshMinutes) => set({ refreshMinutes }),
    }),
    {
      name: 'aktien-radar-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);

export function utcDay(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function pickPrice(q: Quote): Partial<Quote> {
  return {
    price: q.price,
    change: q.change,
    changePct: q.changePct,
    previousClose: q.previousClose,
    marketTime: q.marketTime,
    high52: q.high52,
    low52: q.low52,
  };
}

export const allPresets = (user: FilterPreset[]) => [...BUILT_IN_PRESETS, ...user];
