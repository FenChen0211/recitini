export type UiLanguage = 'zh' | 'en';

export function isUiLanguage(value: string): value is UiLanguage {
  return value === 'zh' || value === 'en';
}
