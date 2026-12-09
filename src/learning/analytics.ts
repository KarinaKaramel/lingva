import { db, now, profileTracks, type Attempt, type Profile, type Session } from '../core/db'
import type { Lang, Skill } from '../core/types'
import { cefrLabel } from '../core/types'
import { COURSES } from '../content/course'
import { CURRICULA } from '../content'
import { isMastered, nextTopic } from './progress'
import { isLearned, retrievability, todayQueue } from './srs'
import type { LangSignal } from './planner'

const DAY = 86400_000

export async function langStats(lang: Lang) {
  const [cards, attempts, sessions, errors, progress, words] = await Promise.all([
    db.cards.where('lang').equals(lang).filter((c) => !c.deleted).toArray(),
    db.attempts.where('lang').equals(lang).toArray(),
    db.sessions.where('lang').equals(lang).toArray(),
    db.errors.where('lang').equals(lang).filter((e) => !e.deleted).toArray(),
    db.topicProgress.where('lang').equals(lang).toArray(),
    db.words.where('lang').equals(lang).filter((w) => !w.deleted).toArray(),
  ])
  const t = now()
  const learned = cards.filter(isLearned)
  const avgR = learned.length ? learned.reduce((a, c) => a + retrievability(c), 0) / learned.length : 1
  const logs = await db.reviewLogs.where('lang').equals(lang).toArray()
  const queue = await todayQueue(lang, cards, logs)
  /** cards for today: due reviews + new cards within the daily limit */
  const due = queue.total
  const reviewsDue = queue.reviews.length
  const newToday = queue.freshCount

  const activeWords = new Set(learned.filter((c) => c.mode === 'recall' || c.mode === 'context').map((c) => c.wordId))
  const passiveWords = new Set(learned.filter((c) => c.mode === 'recognize' || c.mode === 'listen').map((c) => c.wordId))

  // placement tests are built to find the ceiling, so their wrong answers are not "mistakes" in practice
  const recent = attempts.filter((a) => a.at > t - 14 * DAY && !isDiagnosticAttempt(a))
  const accuracy = recent.length ? recent.reduce((a, r) => a + r.score, 0) / recent.length : null
  const errorRate = recent.length ? recent.filter((r) => r.score < 0.5).length / recent.length : 0

  // true retention: reviews of cards with an interval ≥ 1 day that were answered correctly
  const matureLogs = logs.filter((l) => l.at > t - 30 * DAY)
  const retention = matureLogs.length ? matureLogs.filter((l) => l.rating > 1).length / matureLogs.length : null

  const minutes = sessions.reduce((a, s) => a + Math.max(0, (s.end - s.start) / 60000), 0)
  const speakingMin = sessions.filter((s) => s.kind === 'voice' || s.kind === 'tutor').reduce((a, s) => a + (s.end - s.start) / 60000, 0)
  const lastSession = sessions.reduce((a, s) => Math.max(a, s.end), 0)

  const topics = CURRICULA[lang].topics
  const studied = progress.filter((p) => p.stage > 0 || p.known).length
  const mastered = progress.filter(isMastered).length
  const retentionChecks = progress.filter((p) => p.retentionDue && p.retentionDue <= t && !p.retentionPassed).length

  return {
    cards: cards.length, due, reviewsDue, newToday, avgR, activeWords: activeWords.size, passiveWords: passiveWords.size, words: words.length,
    accuracy, errorRate, retention, minutes, speakingMin, lastSession, studied, mastered, totalTopics: topics.length,
    retentionChecks, errors: errors.length, openErrors: errors.filter((e) => e.fixedStreak < 3).length, attempts, sessions,
  }
}

export const isDiagnosticAttempt = (a: Attempt) =>
  a.exType === 'placement' || a.lessonId === 'diagnostic' || (a.exType === 'dictation' && !a.topicId && !a.lessonId)

export function skillBreakdown(attempts: Attempt[], days = 60) {
  const since = now() - days * DAY
  const by: Partial<Record<Skill, { n: number; score: number }>> = {}
  for (const a of attempts) {
    if (!a.skill || a.at < since) continue
    const v = by[a.skill] ?? { n: 0, score: 0 }
    v.n++; v.score += a.score
    by[a.skill] = v
  }
  return Object.entries(by).map(([skill, v]) => ({ skill: skill as Skill, n: v!.n, acc: v!.score / v!.n }))
}

/** Minutes into a session after which accuracy drops ≥15 points vs its start (needs data). */
export function fatigueMinute(attempts: Attempt[], sessions: Session[]): number | undefined {
  const buckets = new Map<number, { n: number; s: number }>()
  for (const s of sessions) {
    if (s.end - s.start < 15 * 60000) continue
    for (const a of attempts) {
      if (a.at < s.start || a.at > s.end) continue
      const m = Math.floor((a.at - s.start) / 60000 / 5) * 5
      const b = buckets.get(m) ?? { n: 0, s: 0 }
      b.n++; b.s += a.score
      buckets.set(m, b)
    }
  }
  const start = buckets.get(0)
  if (!start || start.n < 10) return undefined
  const base = start.s / start.n
  for (const m of [...buckets.keys()].sort((a, b) => a - b)) {
    const b = buckets.get(m)!
    if (m > 0 && b.n >= 8 && b.s / b.n < base - 0.15) return Math.max(10, m)
  }
  return undefined
}

export function bestHour(attempts: Attempt[]): number | undefined {
  const by = new Map<number, { n: number; s: number }>()
  for (const a of attempts) {
    const h = new Date(a.at).getHours()
    const v = by.get(h) ?? { n: 0, s: 0 }
    v.n++; v.s += a.score
    by.set(h, v)
  }
  let best: number | undefined, bestAcc = -1
  for (const [h, v] of by) if (v.n >= 20 && v.s / v.n > bestAcc) { bestAcc = v.s / v.n; best = h }
  return best
}

export function dailyActivity(sessions: Session[], days = 84) {
  const t0 = new Date(); t0.setHours(0, 0, 0, 0)
  const out: { date: Date; minutes: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(t0.getTime() - i * DAY)
    const e = d.getTime() + DAY
    const m = sessions.filter((s) => s.start >= d.getTime() && s.start < e).reduce((a, s) => a + (s.end - s.start) / 60000, 0)
    out.push({ date: d, minutes: Math.round(m) })
  }
  return out
}

export async function gatherSignal(p: Profile): Promise<LangSignal> {
  const s = await langStats(p.lang)
  const diag = await db.diagnostics.where('lang').equals(p.lang).count()
  const skills = skillBreakdown(s.attempts.filter((a) => !isDiagnosticAttempt(a)), 30).filter((x) => x.n >= 10 && x.acc < 0.8).sort((a, b) => a.acc - b.acc)
  const progress = await db.topicProgress.where('lang').equals(p.lang).toArray()
  const next = nextTopic(p.lang, progress, p.overall)
  // the day plan follows the textbook course; the topic list is only a fallback
  const states = await db.lessonStates.where('lang').equals(p.lang).toArray()
  const nextLesson = COURSES[p.lang].find((l) => states.find((x) => x.id === `${p.lang}|${l.id}`)?.status !== 'done')
  const started = nextLesson && states.some((x) => x.id === `${p.lang}|${nextLesson.id}`)
  const lessonTitle = nextLesson
    ? `${started ? 'Продолжить урок' : 'Урок'} ${nextLesson.n} (${cefrLabel(nextLesson.level)}): ${nextLesson.title}`
    : next?.title
  return {
    lang: p.lang, priority: p.priority, current: p.overall, target: p.target, due: s.due, avgR: s.avgR,
    daysIdle: s.lastSession ? Math.floor((now() - s.lastSession) / DAY) : 0,
    errorRate: s.errorRate, retentionChecks: s.retentionChecks, weakestSkill: skills[0]?.skill,
    hasDiagnostic: diag > 0, nextTopicTitle: lessonTitle, tracks: profileTracks(p),
    sessionFatigueMin: fatigueMinute(s.attempts, s.sessions),
  }
}
