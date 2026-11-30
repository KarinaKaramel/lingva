import type { Lang } from '../core/types'

export interface LangMeta {
  code: Lang
  name: string        // ru
  nameUk: string
  native: string
  flag: string        // short badge text
  dir: 'ltr' | 'rtl'
  tts: string         // BCP-47 default voice
  variants: { id: string; label: string; tts: string }[]
  chars: string[]     // quick-insert characters for typing
  color: string
  /** languages that interfere most with this one for a Russian/Ukrainian speaker */
  close: (Lang | 'ru' | 'uk')[]
}

export const LANG_META: Record<Lang, LangMeta> = {
  en: {
    code: 'en', name: 'Английский', nameUk: 'Англійська', native: 'English', flag: 'EN', dir: 'ltr', tts: 'en-US',
    variants: [{ id: 'us', label: 'Американский', tts: 'en-US' }, { id: 'gb', label: 'Британский', tts: 'en-GB' }],
    chars: [], color: '#2f6fdf', close: ['de'],
  },
  de: {
    code: 'de', name: 'Немецкий', nameUk: 'Німецька', native: 'Deutsch', flag: 'DE', dir: 'ltr', tts: 'de-DE',
    variants: [{ id: 'de', label: 'Германия', tts: 'de-DE' }, { id: 'at', label: 'Австрия', tts: 'de-AT' }, { id: 'ch', label: 'Швейцария', tts: 'de-CH' }],
    chars: ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'], color: '#d4573b', close: ['en'],
  },
  es: {
    code: 'es', name: 'Испанский', nameUk: 'Іспанська', native: 'Español', flag: 'ES', dir: 'ltr', tts: 'es-ES',
    variants: [{ id: 'es', label: 'Испания', tts: 'es-ES' }, { id: 'mx', label: 'Латинская Америка (Мексика)', tts: 'es-MX' }],
    chars: ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'], color: '#e0a21b', close: [],
  },
  pl: {
    code: 'pl', name: 'Польский', nameUk: 'Польська', native: 'Polski', flag: 'PL', dir: 'ltr', tts: 'pl-PL',
    variants: [{ id: 'pl', label: 'Польша', tts: 'pl-PL' }],
    chars: ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'], color: '#c23a5a', close: ['ru', 'uk'],
  },
  ar: {
    code: 'ar', name: 'Арабский', nameUk: 'Арабська', native: 'العربية', flag: 'AR', dir: 'rtl', tts: 'ar-SA',
    variants: [
      { id: 'msa', label: 'Литературный (MSA)', tts: 'ar-SA' },
      { id: 'egy', label: 'Египетский диалект', tts: 'ar-EG' },
      { id: 'lev', label: 'Левантийский диалект', tts: 'ar-SA' },
      { id: 'gulf', label: 'Заливный диалект', tts: 'ar-AE' },
    ],
    chars: ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي', 'ة', 'ء', 'أ', 'إ', 'آ', 'ى', 'َ', 'ُ', 'ِ', 'ْ', 'ّ'],
    color: '#1f8a70', close: [],
  },
}

export const langName = (l: Lang) => LANG_META[l].name
export const isRtl = (l: Lang) => LANG_META[l].dir === 'rtl'

/** Pairs that should not be studied back-to-back (interference). */
export function interferes(a: Lang, b: Lang) {
  return LANG_META[a].close.includes(b) || LANG_META[b].close.includes(a)
}
