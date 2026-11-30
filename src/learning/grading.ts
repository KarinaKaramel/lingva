import type { Lang } from '../core/types'

export interface Grade {
  score: number                 // 0..1
  verdict: 'correct' | 'partial' | 'wrong'
  note?: string
  best?: string                 // closest accepted answer
}

const AR_HARAKAT = /[ً-ْٰـ]/g
const EN_CONTRACTIONS: [RegExp, string][] = [
  [/\bwon't\b/g, 'will not'], [/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bshan't\b/g, 'shall not'],
  [/n't\b/g, ' not'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'], [/'d\b/g, ' would'], [/\bi'm\b/g, 'i am'],
  [/\b(it|he|she|that|there|what|who|where)'s\b/g, '$1 is'],
]

export function normalize(s: string, lang: Lang): string {
  let t = s.normalize('NFC').toLowerCase().trim()
  t = t.replace(/[’‘`´]/g, "'").replace(/[“”«»„"]/g, '')
  if (lang === 'ar') t = t.replace(AR_HARAKAT, '').replace(/[،؛؟]/g, ' ')
  if (lang === 'en') for (const [re, rep] of EN_CONTRACTIONS) t = t.replace(re, rep)
  t = t.replace(/[.,!?¿¡;:()\[\]/|…–—-]/g, ' ')
  if (lang !== 'en') t = t.replace(/'/g, ' ')
  return t.replace(/\s+/g, ' ').trim()
}

export function stripDiacritics(s: string, lang: Lang): string {
  if (lang === 'ar' && /[\u0600-\u06FF]/.test(s)) return s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[ʿʾ'’]/g, '').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/Ł/g, 'l')
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  const m = a.length, n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}

/** Deterministic check against several accepted answers with partial credit. */
export function gradeText(given: string, accepted: string[], lang: Lang): Grade {
  const g = normalize(given, lang)
  const acc = accepted.map((a) => ({ raw: a, n: normalize(a, lang) }))
  if (acc.some((a) => a.n === g)) return { score: 1, verdict: 'correct', best: acc.find((a) => a.n === g)!.raw }

  // Latin transliteration of Arabic or missing diacritics
  const gs = stripDiacritics(g, lang)
  const dia = acc.find((a) => stripDiacritics(a.n, lang) === gs)
  if (dia) {
    const latinTranslit = lang === 'ar' && /^[a-z\s]+$/.test(gs)
    if (latinTranslit) return { score: 1, verdict: 'correct', best: dia.raw }
    return {
      score: 0.7, verdict: 'partial', best: dia.raw,
      note: lang === 'ar' ? `Проверь хамзу / та марбуту: правильно «${dia.raw}».` : `Почти верно — диакритические знаки: правильно «${dia.raw}».`,
    }
  }

  let best = acc[0]
  let bestD = Infinity
  for (const a of acc) {
    const d = levenshtein(a.n, g)
    if (d < bestD) { bestD = d; best = a }
  }
  if (best && g.length >= 4) {
    const tolerance = Math.max(1, Math.floor(best.n.length / 12))
    if (bestD <= tolerance) return { score: 0.8, verdict: 'partial', best: best.raw, note: `Похоже на опечатку: правильно «${best.raw}».` }
  }
  return { score: 0, verdict: 'wrong', best: best?.raw }
}

/** Word-level accuracy for dictation (0..1) and a diff list. */
export function dictationScore(given: string, target: string, lang: Lang) {
  const a = normalize(target, lang).split(' ')
  const b = normalize(given, lang).split(' ')
  // LCS on words
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0))
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
  const lcs = dp[a.length][b.length]
  const missed = a.filter((w) => !b.includes(w))
  return { score: lcs / Math.max(a.length, b.length), missed }
}

export function gradeOrder(given: string[], accepted: string[], lang: Lang): Grade {
  return gradeText(given.join(' '), accepted, lang).verdict === 'correct'
    ? { score: 1, verdict: 'correct' }
    : { score: 0, verdict: 'wrong', best: accepted[0] }
}
