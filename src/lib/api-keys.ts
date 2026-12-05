/**
 * API-Schlüssel der zusätzlichen Datenquellen.
 * Gespeichert im verschlüsselten Schlüsselspeicher des Geräts (iOS Keychain /
 * Android Keystore) über expo-secure-store. Im Web nur im Arbeitsspeicher.
 */
import * as SecureStore from 'expo-secure-store';

import type { SourceId } from '@/api/sources/types';
import { useApp } from '@/store/app-store';

export type KeyedSource = Exclude<SourceId, 'yahoo'>;

const STORE_KEY: Record<KeyedSource, string> = {
  finnhub: 'apikey_finnhub',
  fmp: 'apikey_fmp',
};

const memory: Partial<Record<KeyedSource, string>> = {};
let loaded: Promise<void> | null = null;

async function secureAvailable(): Promise<boolean> {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Lädt die gespeicherten Schlüssel einmalig in den Speicher. */
export function loadKeys(): Promise<void> {
  if (!loaded) {
    loaded = (async () => {
      if (!(await secureAvailable())) return;
      for (const id of Object.keys(STORE_KEY) as KeyedSource[]) {
        const v = await SecureStore.getItemAsync(STORE_KEY[id]).catch(() => null);
        if (v) memory[id] = v;
      }
      useApp.getState().setSourceEnabled('finnhub', !!memory.finnhub);
      useApp.getState().setSourceEnabled('fmp', !!memory.fmp);
    })();
  }
  return loaded;
}

export function getKey(id: KeyedSource): string | undefined {
  return memory[id];
}

export async function setKey(id: KeyedSource, value: string): Promise<void> {
  const v = value.trim();
  if (v) memory[id] = v;
  else delete memory[id];
  if (await secureAvailable()) {
    if (v) await SecureStore.setItemAsync(STORE_KEY[id], v);
    else await SecureStore.deleteItemAsync(STORE_KEY[id]);
  }
  useApp.getState().setSourceEnabled(id, !!v);
}

/** Schlüssel für die Anzeige maskieren (z. B. „abcd••••wxyz“). */
export function maskKey(key: string | undefined): string {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}
