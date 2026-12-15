export type Lang = 'en' | 'de' | 'ar' | 'es' | 'pl'
export const LANGS: Lang[] = ['en', 'de', 'es', 'pl', 'ar']

export type Cefr = 'PreA1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export const CEFR: Cefr[] = ['PreA1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']
export const cefrLabel = (c: Cefr) => (c === 'PreA1' ? 'Pre-A1' : c)
export const cefrIndex = (c: Cefr) => CEFR.indexOf(c)

export type Skill =
  | 'vocabActive' | 'vocabPassive' | 'grammar' | 'reading' | 'listening' | 'writing'
  | 'speaking' | 'pronunciation' | 'naturalSpeech' | 'expression' | 'idioms'

export const SKILL_LABEL: Record<Skill, string> = {
  vocabActive: 'Активный словарь', vocabPassive: 'Пассивный словарь', grammar: 'Грамматика',
  reading: 'Чтение', listening: 'Аудирование', writing: 'Письмо', speaking: 'Разговор',
  pronunciation: 'Произношение', naturalSpeech: 'Понимание живой речи',
  expression: 'Формулирование мыслей', idioms: 'Идиомы и разговорные выражения',
}

export type ErrorType =
  | 'grammar' | 'vocab' | 'pronunciation' | 'spelling' | 'wordOrder' | 'context'
  | 'government' | 'style' | 'literal' | 'langMix' | 'falseFriend'

export const ERROR_LABEL: Record<ErrorType, string> = {
  grammar: 'Грамматика', vocab: 'Лексика', pronunciation: 'Произношение', spelling: 'Орфография',
  wordOrder: 'Порядок слов', context: 'Неверный контекст', government: 'Управление',
  style: 'Стилистика', literal: 'Буквальный перевод', langMix: 'Смешение языков',
  falseFriend: 'Ложный друг переводчика',
}

export type TopicKind = 'grammar' | 'vocab' | 'skill' | 'script' | 'pronunciation' | 'communication'

export interface Topic {
  id: string
  level: Cefr
  module: string
  title: string
  kind: TopicKind
  summary: string
  prereq: string[]
  cando: string
}

export interface Curriculum {
  lang: Lang
  version: number
  modules: { id: string; level: Cefr; title: string }[]
  topics: Topic[]
}

/** Stage on the topic ladder (not CEFR): 1 recognise … 5 free use */
export type Stage = 1 | 2 | 3 | 4 | 5

interface ExBase { id: string; why?: string; skill?: Skill; stage?: Stage; err?: ErrorType }
export type Exercise =
  | (ExBase & { t: 'mcq'; q: string; opts: string[]; a: number })
  | (ExBase & { t: 'gap'; q: string; a: string[]; hint?: string })
  | (ExBase & { t: 'order'; words: string[]; a: string[]; tr?: string })
  | (ExBase & { t: 'match'; pairs: [string, string][] })
  | (ExBase & { t: 'translate'; src: string; a: string[]; dir: 'to' | 'from' })
  | (ExBase & { t: 'fix'; q: string; a: string[] })
  | (ExBase & { t: 'transform'; q: string; instr: string; a: string[] })
  | (ExBase & { t: 'dictation'; text: string; a?: string[] })
  | (ExBase & { t: 'listen'; text: string; q: string; opts: string[]; a: number })
  | (ExBase & { t: 'speak'; prompt: string; target?: string })
  | (ExBase & { t: 'write'; prompt: string; minWords: number })

export interface VocabItem {
  w: string            // written form
  tr: string           // main translation (ru)
  pos?: string
  note?: string        // usage, gender, plural, register
  ex?: string          // example in target language
  exTr?: string
  translit?: string
}

export interface Lesson {
  id: string
  topicId: string
  lang: Lang
  version: number
  source: 'authored' | 'ai'
  title: string
  goal: string
  outcome: string[]
  review?: string        // markdown: what to recall first
  intro: string          // markdown
  grammar: string        // markdown (detailed)
  vocab: VocabItem[]
  examples: { t: string; tr: string; note?: string }[]
  dialogue?: { title: string; lines: { who: string; t: string; tr: string }[] }
  exercises: Exercise[]
  speaking: string[]
  writing?: { prompt: string; minWords: number }
  feynman?: string
  exam: Exercise[]
  cheatsheet: string     // markdown, 1 page
}

export interface PlacementItem {
  id: string
  level: Cefr
  skill: Skill
  ex: Exercise
}

export interface WordSense {
  id: string
  meaning: string        // ru
  pos?: string
  register?: string      // formal / informal / slang / professional / dated / rare
  frequent?: boolean
  examples?: { t: string; tr: string }[]
  collocations?: string[]
}

export interface WordEntry {
  lemma: string
  forms?: string
  ipa?: string
  stress?: string
  translit?: string
  pos?: string
  cefr?: Cefr
  frequency?: string
  senses: WordSense[]
  idioms?: { t: string; tr: string }[]
  synonyms?: { w: string; diff: string }[]
  antonyms?: string[]
  family?: string[]
  government?: string
  mistakes?: string[]
  regional?: string
  sources?: string[]
  aiGenerated?: boolean
  /** a lesson word completed with the full dictionary card (all meanings, forms, synonyms…) */
  enriched?: boolean
  /** related words from this card (family, synonyms, antonyms, idioms) were added to the dictionary */
  relatedAdded?: boolean
  /** this word was taken from another word's card (lemma of that word) */
  fromCard?: string
}
