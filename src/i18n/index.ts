import { nb } from './nb';

export type Strings = typeof nb;

// Only Norwegian (bokmål) for now. Add `en: Strings` here to support English.
const dictionaries = { nb } as const;
export type Locale = keyof typeof dictionaries;

let current: Locale = 'nb';

export function setLocale(l: Locale): void {
  current = l;
}

/** Strings for the active locale. Usable outside React (e.g. PDF export). */
export function strings(): Strings {
  return dictionaries[current];
}

export function useT(): Strings {
  return dictionaries[current];
}
