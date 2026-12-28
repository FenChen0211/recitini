import { isUiLanguage, type UiLanguage } from './types.js';

export function resolveUiLanguage(search: string, fallback: UiLanguage = 'zh'): UiLanguage {
  const lang = new URLSearchParams(search).get('lang');
  if (lang && isUiLanguage(lang)) {
    return lang;
  }
  return fallback;
}

export function withUiLanguageSearch(currentSearch: string, language: UiLanguage): string {
  const params = new URLSearchParams(currentSearch);
  params.set('lang', language);
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}
