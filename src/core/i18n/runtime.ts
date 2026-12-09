import { en } from './en';
import { ptBR } from './pt-BR';
import type { TabDockLocale, TabDockLocaleOption, Translations } from './types';

export const DEFAULT_LOCALE: TabDockLocale = 'en';

export const TABDOCK_LOCALES: ReadonlyArray<TabDockLocaleOption> = [
  {
    id: 'pt-BR',
    nativeLabel: 'Português',
    secondaryLabel: {
      en: 'Portuguese (Brazil)',
      'pt-BR': 'Português (Brasil)',
    },
    code: 'PT-BR',
  },
  {
    id: 'en',
    nativeLabel: 'English',
    secondaryLabel: {
      en: 'English (US)',
      'pt-BR': 'Inglês (EUA)',
    },
    code: 'EN',
  },
];

export const TRANSLATIONS: Record<TabDockLocale, Translations> = {
  en,
  'pt-BR': ptBR,
};

const LOCALE_STORAGE_KEY = 'tabdock-locale';
const localeListeners = new Set<(locale: TabDockLocale) => void>();

export function normalizeLocale(raw: unknown): TabDockLocale {
  if (typeof raw !== 'string') return DEFAULT_LOCALE;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'pt' || trimmed === 'pt-br' || trimmed === 'pt-pt' || trimmed.startsWith('pt-')) {
    return 'pt-BR';
  }
  if (trimmed === 'en' || trimmed.startsWith('en-')) {
    return 'en';
  }
  return DEFAULT_LOCALE;
}

export function readTabDockLocale(): TabDockLocale {
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored !== null) {
        return normalizeLocale(stored);
      }
    }
  } catch {
    // Ignore restricted storage errors
  }
  return DEFAULT_LOCALE;
}

export function applyTabDockLocale(locale: TabDockLocale): TabDockLocale {
  const next = normalizeLocale(locale);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LOCALE_STORAGE_KEY, next);
    }
  } catch {
    // Ignore restricted storage errors
  }
  for (const listener of localeListeners) {
    listener(next);
  }
  return next;
}

export function subscribeTabDockLocale(listener: (locale: TabDockLocale) => void): () => void {
  localeListeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) {
      const next = normalizeLocale(event.newValue);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
      listener(next);
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }

  return () => {
    localeListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function getTranslations(locale: TabDockLocale): Translations {
  return TRANSLATIONS[locale] ?? TRANSLATIONS[DEFAULT_LOCALE];
}
