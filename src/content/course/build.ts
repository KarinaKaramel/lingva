import type { Cefr, Exercise, Lang, Skill, VocabItem } from '../../core/types'

/**
 * Textbook-style course: a level is a sequence of lessons (units), like in English File, Netzwerk neu,
 * Aula internacional, Polski krok po kroku and Alif Baa. Every lesson is written in advance:
 * situation → words → dialogue → grammar with practice → phrases → reading → speaking/writing → self-check → summary.
 */
export interface CourseLesson {
  id: string
  lang: Lang
  level: Cefr
  n: number
  title: string          // Russian title
  titleT: string         // title in the target language
  intro: string          // markdown: situation and what the lesson is about
  goals: string[]        // «ты научишься…»
  covers: string[]       // curriculum topic ids this lesson teaches (full ids)
  words: { title: string; items: VocabItem[] }[]
  dialogue: { title: string; lines: { who: string; t: string; tr: string }[] }
  listen: Exercise[]     // questions about the dialogue
  grammar: { title: string; md: string; ex: Exercise[] }[]
  phrases: { t: string; tr: string }[]
  reading?: { title: string; text: string; tr: string; ex: Exercise[] }
  pron?: { md: string; say: string[] }
  culture?: string
  /** «Живой язык»: phrasal verbs, colloquial and modern words with register notes */
  live?: { intro: string; items: VocabItem[]; ex: Exercise[] }
  speaking: string[]
  writing: { prompt: string; minWords: number; model?: string }
  check: Exercise[]
  summary: string        // markdown, one-page summary
}

// ---------- compact authoring helpers ----------

/** 'der Tisch, -e = стол // note' ; Arabic: 'كِتاب [kitāb] = книга' */
export function W(...rows: string[]): VocabItem[] {
  return rows.map((r) => {
    const [main, note] = r.split(' // ')
    const eq = main.indexOf(' = ')
    let w = main.slice(0, eq).trim()
    const tr = main.slice(eq + 3).trim()
    let translit: string | undefined
    const m = w.match(/^(.*?)\s*\[([^\]]+)\]$/)
    if (m) { w = m[1]; translit = m[2] }
    return { w, tr, ...(note ? { note } : {}), ...(translit ? { translit } : {}) }
  })
}

/** 'A: Hello! = Привет!' */
export function D(title: string, ...lines: string[]) {
  return {
    title,
    lines: lines.map((l) => {
      const c = l.indexOf(': ')
      const rest = l.slice(c + 2)
      const eq = rest.lastIndexOf(' = ')
      return { who: l.slice(0, c), t: rest.slice(0, eq).trim(), tr: rest.slice(eq + 3).trim() }
    }),
  }
}

/** 'Nice to meet you. = Приятно познакомиться.' */
export const P = (...rows: string[]) => rows.map((r) => { const eq = r.lastIndexOf(' = '); return { t: r.slice(0, eq).trim(), tr: r.slice(eq + 3).trim() } })

export type Draft = Exercise extends infer E ? (E extends unknown ? Omit<E, 'id'> : never) : never
const arr = (a: string | string[]) => (Array.isArray(a) ? a : [a])
const sk = (s?: Skill) => (s ? { skill: s } : {})

export const mcq = (q: string, opts: string[], a: number, why?: string, skill: Skill = 'grammar'): Draft => ({ t: 'mcq', q, opts, a, stage: 1, ...sk(skill), ...(why ? { why } : {}) })
export const gap = (q: string, a: string | string[], why?: string, hint?: string): Draft => ({ t: 'gap', q, a: arr(a), stage: 3, skill: 'grammar', ...(why ? { why } : {}), ...(hint ? { hint } : {}) })
export const match = (...pairs: [string, string][]): Draft => ({ t: 'match', pairs, stage: 2, skill: 'vocabPassive' })
export const tr = (src: string, a: string | string[], why?: string): Draft => ({ t: 'translate', dir: 'to', src, a: arr(a), stage: 4, skill: 'grammar', ...(why ? { why } : {}) })
export const fix = (q: string, a: string | string[], why?: string): Draft => ({ t: 'fix', q, a: arr(a), stage: 3, skill: 'grammar', ...(why ? { why } : {}) })
export const tf = (q: string, instr: string, a: string | string[], why?: string): Draft => ({ t: 'transform', q, instr, a: arr(a), stage: 4, skill: 'grammar', ...(why ? { why } : {}) })
export const lis = (text: string, q: string, opts: string[], a: number): Draft => ({ t: 'listen', text, q, opts, a, stage: 2, skill: 'listening' })
export const dict = (text: string): Draft => ({ t: 'dictation', text, stage: 4, skill: 'listening' })
export const say = (prompt: string, target?: string): Draft => ({ t: 'speak', prompt, ...(target ? { target } : {}), stage: 5, skill: 'speaking' })

/** Word-order task: the words are shuffled deterministically. Extra accepted variants after the first. */
export function ord(sentence: string | string[], trans?: string): Draft {
  const a = arr(sentence)
  const words = a[0].replace(/[.?!]$/, '').split(/\s+/)
  const shuffled = words.map((w, i) => [((i * 7919 + w.length * 31) % 101), w] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1])
  if (shuffled.join(' ') === words.join(' ')) shuffled.reverse()
  return { t: 'order', words: shuffled, a, stage: 3, skill: 'grammar', ...(trans ? { tr: trans } : {}) }
}

export interface LessonDraft extends Omit<CourseLesson, 'id' | 'lang' | 'level' | 'n' | 'covers' | 'listen' | 'grammar' | 'reading' | 'check'> {
  covers: string[]                       // topic id suffixes, e.g. 'a1.be'
  listen: Draft[]
  grammar: { title: string; md: string; ex: Draft[] }[]
  reading?: { title: string; text: string; tr: string; ex: Draft[] }
  check: Draft[]
}

/** Gives exercises stable ids and fills in lesson metadata. */
export function course(lang: Lang, level: Cefr, drafts: LessonDraft[]): CourseLesson[] {
  return drafts.map((d, i) => {
    const n = i + 1
    const id = `${lang}.${level.toLowerCase()}.${String(n).padStart(2, '0')}`
    let k = 0
    const ids = (xs: Draft[], p: string) => xs.map((x) => ({ ...x, id: `${id}.${p}${++k}` }) as Exercise)
    return {
      ...d, id, lang, level, n,
      covers: d.covers.map((c) => `${lang}.${c}`),
      listen: ids(d.listen, 'l'),
      grammar: d.grammar.map((g, gi) => ({ ...g, ex: ids(g.ex, `g${gi + 1}-`) })),
      reading: d.reading ? { ...d.reading, ex: ids(d.reading.ex, 'r') } : undefined,
      check: ids(d.check, 'c'),
    }
  })
}

/**
 * Live-language item: 'hang out = тусоваться // с друзьями || Do you want to hang out tonight? = Хочешь потусить вечером?'
 */
export function LV(...rows: string[]): VocabItem[] {
  return rows.map((r) => {
    const [head, example] = r.split(' || ')
    const [v] = W(head)
    if (example) {
      const eq = example.lastIndexOf(' = ')
      return { ...v, ex: example.slice(0, eq).trim(), exTr: example.slice(eq + 3).trim() }
    }
    return v
  })
}
export interface LiveDraft { intro: string; items: VocabItem[]; ex: Draft[] }
