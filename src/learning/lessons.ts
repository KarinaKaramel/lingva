import { db } from '../core/db'
import type { Lang, Lesson } from '../core/types'
import { AUTHORED_LESSONS, authoredLessonForTopic, topicById } from '../content'
import { generateLesson, generateLessonPart2, lessonKey, LESSON_PARTS } from '../ai/prompts'

export { LESSON_PARTS }
export const PARTS = LESSON_PARTS.length

async function cachedByKey(key: string): Promise<Lesson | undefined> {
  const hit = await db.aiCache.where('key').equals(key).first()
  return hit?.data as Lesson | undefined
}

export const cachedAiLesson = (topicId: string, part = 1) => cachedByKey(lessonKey(topicId, part))

/** Lesson `part` of a topic: authored lesson 1 first, otherwise the cached AI lesson, generated when allowed. */
export async function lessonPart(topicId: string, part: number, allowGenerate: boolean): Promise<Lesson | undefined> {
  if (part === 1) {
    const a = authoredLessonForTopic(topicId)
    if (a) return a
  }
  const c = await cachedAiLesson(topicId, part)
  if (c || !allowGenerate) return c
  const topic = topicById(topicId)
  if (!topic) return undefined
  const lang = topic.id.split('.')[0] as Lang
  if (part === 1) return generateLesson(lang, topic)
  const first = await lessonPart(topicId, 1, false)
  return generateLessonPart2(lang, topic, first)
}

/** Kept for existing callers: lesson 1 of a topic. */
export const lessonForTopic = (topicId: string, allowGenerate: boolean) => lessonPart(topicId, 1, allowGenerate)

export async function lessonById(id: string): Promise<Lesson | undefined> {
  const a = AUTHORED_LESSONS.find((l) => l.id === id)
  if (a) return a
  const m = id.match(/^(.*)\.ai(\d+)$/)
  if (!m) return undefined
  return cachedAiLesson(m[1], Number(m[2]))
}

export async function allCachedAiLessons(lang?: Lang): Promise<Lesson[]> {
  const rows = await db.aiCache.where('kind').equals('lesson').toArray()
  return rows.map((r) => r.data as Lesson).filter((l) => !lang || l.lang === lang)
}

/** topicId → number of ready lessons (authored lesson 1 counts). */
export async function readyLessons(lang: Lang): Promise<Map<string, Set<number>>> {
  const m = new Map<string, Set<number>>()
  const add = (t: string, n: number) => { if (!m.has(t)) m.set(t, new Set()); m.get(t)!.add(n) }
  for (const l of AUTHORED_LESSONS) if (l.lang === lang) add(l.topicId, 1)
  for (const l of await allCachedAiLessons(lang)) { const n = Number(l.id.match(/\.ai(\d+)$/)?.[1] ?? 1); add(l.topicId, n) }
  return m
}

/** Topic exam over the whole series: easier half from lesson 1, harder half from lesson 2. */
export function seriesExamLesson(first: Lesson, second?: Lesson): Lesson {
  if (!second) return first
  return { ...first, exam: [...first.exam.slice(0, 5), ...second.exam.slice(-5)], exercises: [...first.exercises, ...second.exercises] }
}

export type Duration = 5 | 15 | 30 | 60 | 120
export type StepKind = 'goal' | 'review' | 'intro' | 'grammar' | 'vocab' | 'examples' | 'dialogue' | 'exercises' | 'speaking' | 'writing' | 'exam' | 'errors' | 'feynman' | 'cheatsheet' | 'plan'
export const STEP_LABEL: Record<StepKind, string> = {
  goal: 'Цель урока', review: 'Вспомним', intro: 'Введение', grammar: 'Объяснение', vocab: 'Новая лексика', examples: 'Примеры',
  dialogue: 'Диалог', exercises: 'Практика', speaking: 'Разговорная практика', writing: 'Письменное задание', exam: 'Проверка знаний',
  errors: 'Работа над ошибками', feynman: 'Объясни своими словами', cheatsheet: 'Шпаргалка', plan: 'План повторения',
}

/** Lesson structure adapts to the chosen duration; mastery still requires the exam. */
export function stepsFor(l: Lesson, d: Duration): StepKind[] {
  const all: StepKind[] = ['goal', 'review', 'intro', 'grammar', 'vocab', 'examples', 'dialogue', 'exercises', 'speaking', 'writing', 'exam', 'errors', 'feynman', 'cheatsheet', 'plan']
  const pick: Record<Duration, StepKind[]> = {
    5: ['goal', 'cheatsheet', 'exercises', 'plan'],
    15: ['goal', 'grammar', 'vocab', 'exercises', 'errors', 'plan'],
    30: ['goal', 'review', 'intro', 'grammar', 'vocab', 'examples', 'dialogue', 'exercises', 'exam', 'errors', 'cheatsheet', 'plan'],
    60: all,
    120: all,
  }
  return pick[d].filter((s) => {
    if (s === 'review') return !!l.review
    if (s === 'dialogue') return !!l.dialogue
    if (s === 'speaking') return l.speaking.length > 0
    if (s === 'writing') return !!l.writing
    if (s === 'feynman') return !!l.feynman
    return true
  })
}

/** For a 5-minute micro-lesson use only a few exercises. */
export function exercisesFor(l: Lesson, d: Duration) {
  if (d === 5) return l.exercises.filter((e) => e.t === 'mcq' || e.t === 'gap').slice(0, 4)
  if (d === 15) return l.exercises.filter((e) => e.t !== 'speak').slice(0, 8)
  return l.exercises
}
