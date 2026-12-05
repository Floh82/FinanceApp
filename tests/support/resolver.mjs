import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STUBS = new Set(['expo-secure-store', '@react-native-async-storage/async-storage', 'react-native']);

export async function resolve(specifier, context, next) {
  if (STUBS.has(specifier)) {
    return { url: pathToFileURL(path.join(root, 'tests/support/stub.mjs')).href, shortCircuit: true };
  }
  let target = null;
  if (specifier.startsWith('@/')) target = path.join(root, 'src', specifier.slice(2));
  else if (specifier.startsWith('.') && context.parentURL?.includes('/src/')) {
    target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (target) {
    for (const cand of [target, `${target}.ts`, `${target}.tsx`, path.join(target, 'index.ts')]) {
      if (existsSync(cand) && !cand.endsWith('/')) {
        try {
          if (!(await import('node:fs')).statSync(cand).isDirectory()) {
            return { url: pathToFileURL(cand).href, shortCircuit: true };
          }
        } catch {}
      }
    }
  }
  return next(specifier, context);
}
