import { db } from '../core/db'
import type { Lang, Lesson } from '../core/types'
import { AUTHORED_LESSONS, authoredLessonForTopic, topicById } from '../content'
import { generateLesson, PROMPT_VERSION } from '../ai/prompts'

export async function cachedAiLesson(topicId: string): Promise<Lesson | undefined> {
  const hit = await db.aiCache.where('key').equals(`lesson:${topicId}:v${PROMPT_VERSION}`).first()
  return hit?.data as Lesson | undefined
}

/** Authored lesson first; otherwise the AI lesson built from the approved curriculum topic. */
export async function lessonForTopic(topicId: string, allowGenerate: boolean): Promise<Lesson | undefined> {
  const a = authoredLessonForTopic(topicId)
  if (a) return a
  const c = await cachedAiLesson(topicId)
  if (c || !allowGenerate) return c
  const topic = topicById(topicId)
  if (!topic) return undefined
  return generateLesson(topic.id.split('.')[0] as Lang, topic)
}

export async function lessonById(id: string): Promise<Lesson | undefined> {
  const a = AUTHORED_LESSONS.find((l) => l.id === id)
  if (a) return a
  const topicId = id.replace(/\.ai\d+$/, '')
  return cachedAiLesson(topicId)
}

export async function allCachedAiLessons(lang?: Lang): Promise<Lesson[]> {
  const rows = await db.aiCache.where('kind').equals('lesson').toArray()
  return rows.map((r) => r.data as Lesson).filter((l) => !lang || l.lang === lang)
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
