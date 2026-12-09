import type { Cefr, Lang } from '../core/types'
import { cefrIndex, SKILL_LABEL, type Skill } from '../core/types'
import { interferes } from '../content/languages'

export interface LangSignal {
  lang: Lang
  priority: number          // 1..5
  current?: Cefr
  target: Cefr
  due: number               // overdue review cards
  avgR: number              // mean retrievability of learned cards (0..1), 1 if none
  daysIdle: number          // days since last session
  errorRate: number         // wrong share of attempts in 14 days (0..1)
  retentionChecks: number   // topics with a due delayed retention check
  weakestSkill?: string
  tracks?: string[]          // chosen learning tracks (several allowed)
  hasDiagnostic: boolean
  nextTopicTitle?: string
  sessionFatigueMin?: number // minutes after which accuracy tends to drop (from analytics)
}

export interface PlanBlock { kind: 'review' | 'lesson' | 'weak' | 'speaking' | 'reading' | 'retention' | 'diagnostic'; minutes: number; why: string }
export interface DayPlan { lang: Lang; minutes: number; need: number; blocks: PlanBlock[]; reasons: string[] }

export interface PlannerOptions { minutesPerDay: number; maxLangsPerDay?: number; dailyReviewCap?: number }

const W = { prio: 0.3, due: 0.2, forget: 0.15, gap: 0.12, idle: 0.13, err: 0.1 }

export function needScore(s: LangSignal, cap: number) {
  const gap = Math.max(0, cefrIndex(s.target) - cefrIndex(s.current ?? 'PreA1')) / 6
  const parts = {
    prio: s.priority / 5,
    due: Math.min(1, s.due / cap),
    forget: 1 - s.avgR,
    gap,
    idle: Math.min(1, s.daysIdle / 7),
    err: Math.min(1, s.errorRate * 2),
  }
  const total = (Object.keys(W) as (keyof typeof W)[]).reduce((a, k) => a + W[k] * parts[k], 0)
  return { total, parts }
}

/**
 * Builds today's plan: reviews first (capped so a long break doesn't avalanche),
 * time split by need, at most 2–3 languages a day, no interfering languages back-to-back.
 */
export function planDay(signals: LangSignal[], opt: PlannerOptions): DayPlan[] {
  const cap = opt.dailyReviewCap ?? 60
  const maxLangs = opt.maxLangsPerDay ?? (opt.minutesPerDay >= 75 ? 3 : opt.minutesPerDay >= 30 ? 2 : 1)
  const scored = signals.map((s) => ({ s, ...needScore(s, cap) })).sort((a, b) => b.total - a.total)

  // languages with overdue reviews or pending retention checks are pulled in even if not top by need
  const chosen = scored.slice(0, maxLangs)
  const totalNeed = chosen.reduce((a, c) => a + c.total, 0) || 1

  const plans: DayPlan[] = chosen.map(({ s, total, parts }) => {
    let minutes = Math.max(10, Math.round((opt.minutesPerDay * total) / totalNeed / 5) * 5)
    const blocks: PlanBlock[] = []
    const reasons: string[] = []
    if (parts.prio >= 0.8) reasons.push('высокий приоритет')
    if (parts.due > 0) reasons.push(`${s.due} карточек на сегодня`)
    if (parts.forget > 0.2) reasons.push('часть материала начинает забываться')
    if (parts.idle >= 0.4) reasons.push(`${s.daysIdle} дн. без занятий`)
    if (parts.err >= 0.4) reasons.push('выросла доля ошибок')
    if (parts.gap > 0.4) reasons.push('большой разрыв до цели')

    if (!s.hasDiagnostic) blocks.push({ kind: 'diagnostic', minutes: 10, why: 'Сначала быстрая диагностика — без неё программа не персональная.' })
    if (s.due > 0) {
      const reviewShare = (s.tracks ?? []).some((t) => t === 'vocab' || t === 'maintain' || t === 'restore') ? 0.6 : 0.4
      const reviewMin = Math.min(Math.ceil(Math.min(s.due, cap) / 6), Math.round(minutes * reviewShare))
      blocks.push({ kind: 'review', minutes: Math.max(3, reviewMin), why: `Повторить ${Math.min(s.due, cap)} карт.${s.due > cap ? ` (ещё ${s.due - cap} распределены на следующие дни)` : ''}` })
    }
    if (s.retentionChecks > 0) blocks.push({ kind: 'retention', minutes: 5, why: `Отсроченная проверка ${s.retentionChecks} тем(ы) — подтверждает реальное усвоение.` })
    const tr = s.tracks ?? []
    if (s.errorRate >= 0.25 || tr.includes('gaps')) blocks.push({ kind: 'weak', minutes: 8, why: tr.includes('gaps') ? 'Траектория «грамматические пробелы»: тренировка ошибок.' : 'Тренировка повторяющихся ошибок.' })
    const used = blocks.reduce((a, b) => a + b.minutes, 0)
    const rest = Math.max(0, minutes - used)
    if (rest >= 5) {
      const fatigue = s.sessionFatigueMin ?? 25
      const lessonMin = Math.min(rest, fatigue)
      blocks.push({ kind: 'lesson', minutes: lessonMin, why: s.nextTopicTitle ?? 'Следующий урок курса' })
      const left = rest - lessonMin
      if (left >= 5) {
        const kind = tr.includes('speaking') ? 'speaking' : s.weakestSkill === 'speaking' || s.weakestSkill === 'pronunciation' ? 'speaking' : s.weakestSkill === 'reading' || s.weakestSkill === 'listening' ? 'reading' : 'speaking'
        blocks.push({ kind, minutes: left, why: tr.includes('speaking') ? 'Траектория «разговорная речь»' : s.weakestSkill ? `Слабее всего сейчас: ${SKILL_LABEL[s.weakestSkill as Skill] ?? s.weakestSkill}` : 'Применение в речи' })
      }
    }
    minutes = blocks.reduce((a, b) => a + b.minutes, 0)
    return { lang: s.lang, minutes, need: Math.round(total * 100) / 100, blocks, reasons }
  })
  return orderAvoidingInterference(plans)
}

/** Reorder so that interfering languages (en↔de) are not adjacent, when possible. */
export function orderAvoidingInterference(plans: DayPlan[]): DayPlan[] {
  if (plans.length < 3) return plans
  const out = [plans[0]]
  const rest = plans.slice(1)
  while (rest.length) {
    const last = out[out.length - 1].lang
    const idx = rest.findIndex((p) => !interferes(p.lang, last))
    out.push(rest.splice(idx >= 0 ? idx : 0, 1)[0])
  }
  return out
}

/** Languages left out today — rotate them so none is neglected for long. */
export function restingLanguages(signals: LangSignal[], plans: DayPlan[]) {
  return signals.filter((s) => !plans.some((p) => p.lang === s.lang)).map((s) => s.lang)
}

/** 7-day rotation: simulates days so that resting languages accumulate idle time and come back. */
export function planWeek(signals: LangSignal[], opt: PlannerOptions & { studyDays?: number[] }, start = new Date()) {
  const days: { date: Date; plans: DayPlan[] }[] = []
  let sig = signals.map((s) => ({ ...s }))
  for (let d = 0; d < 7; d++) {
    const date = new Date(start.getTime() + d * 86400_000)
    if (opt.studyDays && !opt.studyDays.includes(date.getDay())) {
      days.push({ date, plans: [] })
      sig = sig.map((s) => ({ ...s, daysIdle: s.daysIdle + 1 }))
      continue
    }
    const plans = planDay(sig, opt)
    days.push({ date, plans })
    sig = sig.map((s) => (plans.some((p) => p.lang === s.lang)
      ? { ...s, daysIdle: 0, due: Math.max(0, s.due - (opt.dailyReviewCap ?? 60)), avgR: Math.min(1, s.avgR + 0.05) }
      : { ...s, daysIdle: s.daysIdle + 1, avgR: Math.max(0, s.avgR - 0.02) }))
  }
  return days
}
