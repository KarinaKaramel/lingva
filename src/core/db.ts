import Dexie, { type EntityTable } from 'dexie'
import type { Card } from 'ts-fsrs'
import type { Cefr, ErrorType, Lang, Skill, Stage, WordEntry, Exercise } from './types'

export interface Base { id: string; updatedAt: number; deleted?: boolean }

export type Track =
  | 'full' | 'restore' | 'maintain' | 'speaking' | 'intensive' | 'vocab' | 'professional' | 'exam' | 'gaps'
export type CorrectionMode = 'immediate' | 'afterTurn' | 'afterTalk' | 'criticalOnly' | 'none'

export interface Profile extends Base {
  lang: Lang
  active: boolean
  priority: 1 | 2 | 3 | 4 | 5
  target: Cefr
  /** legacy single track; use profileTracks() */
  track: Track
  tracks?: Track[]
  variant?: string
  translit?: boolean
  correction: CorrectionMode
  tutorPersona?: string
  /** estimated levels by skill, from diagnostics + practice */
  skills: Partial<Record<Skill, { level: Cefr; confidence: number; tested: boolean; at: number }>>
  overall?: Cefr
  /** where `overall` comes from: chosen by the learner or measured by a diagnostic */
  levelSource?: 'self' | 'diagnostic'
  selfLevel?: Cefr
  currentTopic?: string
  immersion?: boolean
}

export interface TopicProgress extends Base {
  lang: Lang; topicId: string
  stage: Stage | 0
  mastery: number
  examBest?: number
  examAt?: number
  retentionDue?: number
  retentionPassed?: boolean
  known?: boolean // passed a skip test
}

export interface LessonState extends Base {
  lang: Lang; lessonId: string; version: number
  step: number
  duration?: number
  exIdx?: number
  answers: Record<string, { ok: number; given: string }>
  status: 'in_progress' | 'done'
  startedAt: number
  minutes?: number
}

export interface StoredCard extends Base {
  lang: Lang
  wordId: string
  senseId: string
  mode: 'recognize' | 'recall' | 'listen' | 'spell' | 'context'
  fsrs: Card
  due: number
}

export interface ReviewLogRow extends Base {
  lang: Lang; cardId: string; rating: number; ms: number; hint: boolean; at: number; mode: StoredCard['mode']
}

export interface Word extends Base {
  lang: Lang
  lemma: string
  entry: WordEntry
  tags: string[]
  source: 'lesson' | 'reading' | 'manual' | 'import' | 'tutor'
  createdAt: number
}

export interface Attempt extends Base {
  lang: Lang
  topicId?: string
  lessonId?: string
  exType: Exercise['t'] | 'review' | 'placement' | 'exam' | 'feynman'
  skill?: Skill
  stage?: Stage
  score: number      // 0..1 (partial credit)
  hint: boolean
  ms: number
  at: number
  verified: 'auto' | 'ai' | 'self'
}

export interface ErrorRow extends Base {
  lang: Lang
  topicId?: string
  type: ErrorType
  prompt: string
  given: string
  correct: string
  explanation: string
  count: number
  firstAt: number
  lastAt: number
  fixedStreak: number // correct answers on this error since last miss
}

export interface Session extends Base {
  lang: Lang
  kind: 'lesson' | 'review' | 'tutor' | 'voice' | 'reading' | 'writing' | 'exam' | 'diagnostic' | 'weak' | 'intensive'
  start: number
  end: number
  items: number
  correct: number
}

export interface Diagnostic extends Base {
  lang: Lang
  mode: 'quick' | 'deep'
  at: number
  finished: boolean
  sectionsDone: string[]
  overall?: Cefr
  confidence?: number
  skills: Partial<Record<Skill, { level: Cefr; confidence: number; n: number }>>
  untested: Skill[]
  state?: unknown
  strengths?: string[]
  weaknesses?: string[]
}

export interface Writing extends Base {
  lang: Lang; prompt: string; text: string; at: number
  review?: {
    corrected: string; natural: string; formal: string; casual: string
    notes: { frag: string; fix: string; why: string; type: ErrorType }[]
    words: string[]; advice: string[]; score?: number
  }
}

export interface Chat extends Base {
  lang: Lang; mode: string; title: string; at: number
  messages: { role: 'user' | 'tutor'; text: string; at: number; corrections?: { frag: string; fix: string; why: string; kind: 'error' | 'style' }[] }[]
  report?: string
}

export interface AiCache extends Base { key: string; kind: string; data: unknown; at: number }
export interface Setting { key: string; value: unknown }
export interface Favorite extends Base { lang: Lang; kind: 'cheatsheet' | 'resource'; ref: string; at: number }

class LingvaDB extends Dexie {
  settings!: EntityTable<Setting, 'key'>
  profiles!: EntityTable<Profile, 'id'>
  topicProgress!: EntityTable<TopicProgress, 'id'>
  lessonStates!: EntityTable<LessonState, 'id'>
  cards!: EntityTable<StoredCard, 'id'>
  reviewLogs!: EntityTable<ReviewLogRow, 'id'>
  words!: EntityTable<Word, 'id'>
  attempts!: EntityTable<Attempt, 'id'>
  errors!: EntityTable<ErrorRow, 'id'>
  sessions!: EntityTable<Session, 'id'>
  diagnostics!: EntityTable<Diagnostic, 'id'>
  writings!: EntityTable<Writing, 'id'>
  chats!: EntityTable<Chat, 'id'>
  aiCache!: EntityTable<AiCache, 'id'>
  favorites!: EntityTable<Favorite, 'id'>

  constructor() {
    super('lingva')
    this.version(1).stores({
      settings: 'key',
      profiles: 'id, lang',
      topicProgress: 'id, lang, topicId, retentionDue',
      lessonStates: 'id, lang, status',
      cards: 'id, lang, wordId, due, [lang+due]',
      reviewLogs: 'id, lang, cardId, at',
      words: 'id, lang, lemma, [lang+lemma], createdAt',
      attempts: 'id, lang, topicId, at, [lang+at]',
      errors: 'id, lang, type, lastAt, topicId',
      sessions: 'id, lang, start',
      diagnostics: 'id, lang, at',
      writings: 'id, lang, at',
      chats: 'id, lang, at',
      aiCache: 'id, key, kind',
      favorites: 'id, lang, kind',
    })
  }
}

export const db = new LingvaDB()

export const profileTracks = (p?: Pick<Profile, 'track' | 'tracks'>): Track[] => (p?.tracks?.length ? p.tracks : p ? [p.track] : ['full'])

export const SYNC_TABLES = [
  'profiles', 'topicProgress', 'lessonStates', 'cards', 'reviewLogs', 'words', 'attempts',
  'errors', 'sessions', 'diagnostics', 'writings', 'chats', 'favorites',
] as const

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36))

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.settings.get(key)
  return (row?.value as T) ?? fallback
}
export async function setSetting(key: string, value: unknown) {
  await db.settings.put({ key, value })
}

export const now = () => Date.now()
