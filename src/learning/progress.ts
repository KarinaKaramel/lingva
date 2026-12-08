import { db, now, uid, type Attempt, type ErrorRow, type TopicProgress } from '../core/db'
import type { Cefr, ErrorType, Lang, Skill, Stage } from '../core/types'
import { cefrIndex } from '../core/types'
import { CURRICULA } from '../content'

export const tpId = (lang: Lang, topicId: string) => `${lang}|${topicId}`

export async function getTopicProgress(lang: Lang, topicId: string): Promise<TopicProgress> {
  return (await db.topicProgress.get(tpId(lang, topicId))) ?? { id: tpId(lang, topicId), lang, topicId, stage: 0, mastery: 0, updatedAt: now() }
}

export const isMastered = (p?: TopicProgress) => !!p && (p.known || (p.stage >= 4 && (p.examBest ?? 0) >= 0.8 && !!p.retentionPassed))

export function masteryScore(p: TopicProgress): number {
  if (p.known) return 1
  const stage = (p.stage / 5) * 0.5
  const exam = (p.examBest ?? 0) * 0.3
  const ret = p.retentionPassed ? 0.2 : 0
  return Math.min(1, stage + exam + ret)
}

/** Raise the ladder stage only when evidence is unaided and correct. */
export async function recordAttempt(a: Omit<Attempt, 'id' | 'updatedAt'>) {
  await db.attempts.put({ ...a, id: uid(), updatedAt: now() })
  if (!a.topicId || !a.stage) return
  const p = await getTopicProgress(a.lang, a.topicId)
  if (a.score >= 1 && !a.hint && a.stage > p.stage) {
    // stage N requires stage N-1 (or N-2 via strong evidence) — avoid jumps from a single lucky answer
    const next = Math.min(a.stage, (p.stage + 2) as Stage) as Stage
    p.stage = next
  }
  p.mastery = masteryScore(p)
  p.updatedAt = now()
  await db.topicProgress.put(p)
}

export async function recordExam(lang: Lang, topicId: string, score: number) {
  const p = await getTopicProgress(lang, topicId)
  p.examBest = Math.max(p.examBest ?? 0, score)
  p.examAt = now()
  if (score >= 0.8 && !p.retentionPassed) p.retentionDue = now() + 3 * 86400_000 // delayed retention check
  if (score >= 0.8 && p.stage < 4) p.stage = 4
  p.mastery = masteryScore(p)
  p.updatedAt = now()
  await db.topicProgress.put(p)
  return p
}

/** A passed textbook lesson credits every topic it teaches; a delayed check is still scheduled to keep it in memory. */
export async function recordCourseLessonPass(lang: Lang, topicIds: string[], score: number) {
  for (const topicId of topicIds) {
    const p = await getTopicProgress(lang, topicId)
    p.examBest = Math.max(p.examBest ?? 0, score)
    p.examAt = p.examAt ?? now()
    if (p.stage < 4) p.stage = 4
    p.known = true
    if (!p.retentionPassed && !p.retentionDue) p.retentionDue = now() + 3 * 86400_000
    p.mastery = masteryScore(p)
    p.updatedAt = now()
    await db.topicProgress.put(p)
  }
}

export async function recordRetention(lang: Lang, topicId: string, score: number) {
  const p = await getTopicProgress(lang, topicId)
  if (score >= 0.8) { p.retentionPassed = true; p.retentionDue = undefined; p.stage = 5 }
  else p.retentionDue = now() + 86400_000 // retry tomorrow, topic goes back to practice
  p.mastery = masteryScore(p)
  p.updatedAt = now()
  await db.topicProgress.put(p)
  return p
}

export async function markKnown(lang: Lang, topicId: string, examScore: number) {
  const p = await getTopicProgress(lang, topicId)
  p.known = examScore >= 0.8
  p.examBest = Math.max(p.examBest ?? 0, examScore)
  p.mastery = masteryScore(p)
  p.updatedAt = now()
  await db.topicProgress.put(p)
  return p
}

export async function logError(e: { lang: Lang; topicId?: string; type: ErrorType; prompt: string; given: string; correct: string; explanation: string }) {
  const key = `${e.lang}|${e.prompt.trim()}|${e.correct.trim()}`.slice(0, 300)
  const existing = await db.errors.get(key)
  const t = now()
  const row: ErrorRow = existing
    ? { ...existing, given: e.given, count: existing.count + 1, lastAt: t, fixedStreak: 0, updatedAt: t, deleted: false }
    : { id: key, ...e, count: 1, firstAt: t, lastAt: t, fixedStreak: 0, updatedAt: t }
  await db.errors.put(row)
}

export async function markErrorFixed(id: string) {
  const e = await db.errors.get(id)
  if (!e) return
  await db.errors.put({ ...e, fixedStreak: e.fixedStreak + 1, updatedAt: now() })
}

export const errorMastered = (e: ErrorRow) => e.fixedStreak >= 3

/** Topics below the learner's level that keep producing errors → personal gap list. */
export async function gapTopics(lang: Lang, overall: Cefr | undefined) {
  const since = now() - 30 * 86400_000
  const errs = await db.errors.where('lang').equals(lang).filter((e) => !e.deleted && e.lastAt > since && !!e.topicId).toArray()
  const counts = new Map<string, number>()
  for (const e of errs) counts.set(e.topicId!, (counts.get(e.topicId!) ?? 0) + e.count)
  const cur = overall ? cefrIndex(overall) : 0
  return CURRICULA[lang].topics.filter((t) => (counts.get(t.id) ?? 0) >= 2 && cefrIndex(t.level) <= cur)
}

export async function skillAccuracy(lang: Lang, days = 30) {
  const since = now() - days * 86400_000
  const rows = await db.attempts.where('[lang+at]').between([lang, since], [lang, Infinity]).toArray()
  const by = new Map<Skill, { n: number; s: number }>()
  for (const r of rows) {
    if (!r.skill) continue
    const v = by.get(r.skill) ?? { n: 0, s: 0 }
    v.n++; v.s += r.score
    by.set(r.skill, v)
  }
  return by
}

/** Next topic: first not-mastered topic at/above the learner's level whose prerequisites are covered. */
export function nextTopic(lang: Lang, progress: TopicProgress[], overall?: Cefr) {
  const cur = overall ? cefrIndex(overall) : 0
  const topics = CURRICULA[lang].topics
  const done = (id: string) => {
    const t = topics.find((x) => x.id === id)
    const p = progress.find((x) => x.topicId === id)
    return isMastered(p) || (!!t && cefrIndex(t.level) < cur)
  }
  return topics.find((t) => cefrIndex(t.level) >= cur && !isMastered(progress.find((p) => p.topicId === t.id)) && t.prereq.every(done))
    ?? topics.find((t) => !isMastered(progress.find((p) => p.topicId === t.id)))
}
