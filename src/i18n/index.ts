import type { SupportedLanguage } from '../db/schema';
import { en, type TranslationDict } from './en';
import { hi } from './hi';
import { kn } from './kn';

const DICTS: Record<SupportedLanguage, TranslationDict> = { en, hi, kn };

export const LANG_TAGS: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

export function getDict(lang: SupportedLanguage): TranslationDict {
  return DICTS[lang] ?? en;
}
