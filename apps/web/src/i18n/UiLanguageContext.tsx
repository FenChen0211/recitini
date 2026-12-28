import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { formatMessage, type MessageKey } from './messages.js';
import { resolveUiLanguage, withUiLanguageSearch } from './resolve-ui-language.js';
import type { UiLanguage } from './types.js';

interface UiLanguageContextValue {
  readonly language: UiLanguage;
  readonly setLanguage: (language: UiLanguage) => void;
  readonly t: (key: MessageKey, params?: Record<string, string | number>) => string;
}

const UiLanguageContext = createContext<UiLanguageContextValue | null>(null);

export function UiLanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<UiLanguage>(() =>
    resolveUiLanguage(window.location.search),
  );

  const setLanguage = useCallback((next: UiLanguage) => {
    setLanguageState(next);
    const nextSearch = withUiLanguageSearch(window.location.search, next);
    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, []);

  const value = useMemo<UiLanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key, params) => formatMessage(language, key, params),
    }),
    [language, setLanguage],
  );

  return <UiLanguageContext.Provider value={value}>{children}</UiLanguageContext.Provider>;
}

export function useUiLanguage(): UiLanguageContextValue {
  const ctx = useContext(UiLanguageContext);
  if (!ctx) {
    throw new Error('useUiLanguage must be used within UiLanguageProvider');
  }
  return ctx;
}
