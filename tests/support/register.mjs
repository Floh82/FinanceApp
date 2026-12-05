// Löst den Pfad-Alias "@/..." und fehlende ".ts"-Endungen für Node-Tests auf
// und ersetzt React-Native-/Expo-Module, die in Node nicht laufen, durch Attrappen.
import { register } from 'node:module';
register('./resolver.mjs', import.meta.url);
