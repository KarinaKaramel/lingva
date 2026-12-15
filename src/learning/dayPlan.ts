import type { LessonState, ReviewLogRow, StoredCard } from '../core/db'
import type { Cefr, Lang } from '../core/types'
import { cefrLabel } from '../core/types'
import { COURSES, REVIEW_EVERY, type CourseLesson } from '../content/course'
import { lessonMinutes, sectionMinutes, sectionsOf } from '../content/course/sections'
import { interferes, LANG_META } from '../content/languages'
import { effectiveNewPerDay } from './srs'

/**
 * Day-by-day study plan built from the textbook course.
 * - lessons go strictly in course order inside each language, a course review after every 3 lessons;
 * - a lesson longer than the daily time is split into parts by sections, and the parts go on consecutive study days;
 * - languages alternate lesson by lesson (priority makes a language come back sooner, English and German are not put next to each other);
 * - every study day starts with the flashcards that are due that day (FSRS) plus new cards within the daily limit;
 * - the plan is recomputed from real progress, so a missed day simply shifts everything.
 */

export interface PlanItem {
  key: string
  kind: 'lesson' | 'review' | 'cards'
  lang: Lang
  title: string
  sub: string
  minutes: number
  link: string
  done?: boolean
}
export interface PlanDay { date: Date; rest: boolean; items: PlanItem[]; minutes: number }

export interface PlanInput {
  langs: { lang: Lang; priority: number }[]
  states: LessonState[]
  cards: StoredCard[]
  logs: ReviewLogRow[]
  minutesPerDay: number
  studyDays: number[]
  newPerDay: number
  /** languages whose «today» flashcard session was finished today */
  cardsDoneToday?: Lang[]
  days?: number
  now?: number
}

export const REVIEW_MINUTES = 15
const CARD_SECONDS = 8
const NEW_CARD_SECONDS = 15
/** after the first study a card typically comes back after about 1, 3 and 8 days (FSRS defaults) */
const FOLLOW_UPS = [1, 3, 8]
const DAY = 86400_000
const TOLERANCE = 5

interface Unit {
  kind: 'lesson' | 'review'
  lang: Lang
  id: string
  title: string
  sub: string
  minutes: number
  link: string
  /** this unit finishes the lesson (or is a review) — the language may change after it */
  last: boolean
  /** a lesson part continues an already started lesson */
  started: boolean
  newCards: number
}

const stateId = (lang: Lang, id: string) => `${lang}|${id}`
export const reviewId = (level: Cefr, from: number, to: number) => `review:${level}:${from}-${to}`

/** Splits a lesson into parts of about `budget` minutes, cutting between sections. */
export function lessonParts(l: CourseLesson, budget: number) {
  const secs = sectionsOf(l)
  const mins = secs.map((s) => sectionMinutes(l, s))
  const total = mins.reduce((a, b) => a + b, 0)
  const k = Math.max(1, Math.ceil(total / Math.max(15, budget)))
  const target = total / k
  const parts: { from: number; to: number }[] = []
  let from = 0, acc = 0
  for (let i = 0; i < secs.length; i++) {
    acc += mins[i]
    const left = secs.length - 1 - i
    if (parts.length < k - 1 && acc >= target - mins[i] / 2 && left > 0) { parts.push({ from, to: i }); from = i + 1; acc = 0 }
  }
  parts.push({ from, to: secs.length - 1 })
  return parts.map((p) => ({ ...p, minutes: mins.slice(p.from, p.to + 1).reduce((a, b) => a + b, 0), labels: secs.slice(p.from, p.to + 1).map((s) => s.label) }))
}

/** Remaining course units of a language, in course order. */
export function courseUnits(lang: Lang, states: LessonState[], partBudget: number): Unit[] {
  const out: Unit[] = []
  const lessons = COURSES[lang]
  const levels = [...new Set(lessons.map((l) => l.level))]
  for (const lvl of levels) {
    const list = lessons.filter((l) => l.level === lvl)
    list.forEach((l, i) => {
      const st = states.find((s) => s.id === stateId(lang, l.id))
      if (st?.status !== 'done') {
        const parts = lessonParts(l, partBudget)
        const secs = sectionsOf(l)
        const words = l.words.reduce((a, g) => a + g.items.length, 0)
        parts.forEach((p, pi) => {
          const step = st ? st.step : -1
          if (step > p.to) return
          const startIdx = Math.max(p.from, step)
          const minutes = Math.max(3, Math.round(secs.slice(startIdx, p.to + 1).reduce((a, s) => a + sectionMinutes(l, s), 0)))
          const partLabel = parts.length > 1 ? ` · часть ${pi + 1} из ${parts.length}` : ''
          const from = p.labels[startIdx - p.from], to = p.labels[p.labels.length - 1]
          out.push({
            kind: 'lesson', lang, id: `${l.id}#${pi}`,
            title: `Урок ${l.n}. ${l.title}`,
            sub: `${cefrLabel(l.level)}${partLabel} · ${from === to ? from : `${from} → ${to}`}`,
            minutes, link: `/course/${l.id}`, last: pi === parts.length - 1,
            started: !!st && step >= p.from,
            newCards: p.from <= 1 && p.to >= 1 && step < 1 ? words * 4 : 0,
          })
        })
      }
      if ((i + 1) % REVIEW_EVERY === 0) {
        const from = i + 2 - REVIEW_EVERY, to = i + 1
        const rid = reviewId(lvl, from, to)
        if (states.find((s) => s.id === stateId(lang, rid))?.status !== 'done') {
          out.push({ kind: 'review', lang, id: rid, title: `Повторение: уроки ${from}–${to}`, sub: `${cefrLabel(lvl)} · смешанные задания без подсказок`, minutes: REVIEW_MINUTES, link: `/course-review/${lang}/${lvl}/${from}-${to}`, last: true, started: false, newCards: 0 })
        }
      }
    })
  }
  return out
}

const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }

export function buildDayPlan(inp: PlanInput): PlanDay[] {
  const t0 = inp.now ?? Date.now()
  const today = startOfDay(t0)
  const days = inp.days ?? 14
  const cap = 60
  const partBudget = Math.max(20, inp.minutesPerDay - 8)
  const langs = inp.langs.filter((l) => COURSES[l.lang].length || inp.cards.some((c) => c.lang === l.lang))
  const newPerDay = effectiveNewPerDay(inp.newPerDay, inp.minutesPerDay, inp.langs.length)
  const queues = new Map(langs.map((l) => [l.lang, courseUnits(l.lang, inp.states.filter((s) => s.lang === l.lang), partBudget)]))
  const weight = (lang: Lang) => 1 + ((langs.find((l) => l.lang === lang)?.priority ?? 3) - 3) * 0.25

  // when each language last had a lesson (from real history)
  const lastLesson = new Map<Lang, number>()
  for (const l of langs) {
    const ts = inp.states.filter((s) => s.lang === l.lang).map((s) => s.updatedAt)
    lastLesson.set(l.lang, ts.length ? startOfDay(Math.max(...ts)) : today - 30 * DAY)
  }

  // cards forecast per language
  const cardState = new Map(langs.map((l) => {
    const cards = inp.cards.filter((c) => c.lang === l.lang && !c.deleted)
    const logs = inp.logs.filter((g) => g.lang === l.lang)
    const before = new Set(logs.filter((g) => g.at < today).map((g) => g.cardId))
    const todayLogs = logs.filter((g) => g.at >= today)
    const introducedToday = new Set(todayLogs.filter((g) => !before.has(g.cardId)).map((g) => g.cardId)).size
    return [l.lang, {
      cards, todayLogs: todayLogs.length,
      backlogNew: cards.filter((c) => c.fsrs.state === 0).length,
      introducedToday, carry: 0, projected: new Map<number, number>(),
    }]
  }))

  // the language whose lesson was being studied most recently continues first
  const inProgress = inp.states
    .filter((s) => s.status !== 'done' && !s.lessonId.startsWith('review:') && langs.some((l) => l.lang === s.lang))
    .sort((a, b) => b.updatedAt - a.updatedAt)[0]
  let carry: Lang | undefined = inProgress?.lang
  let prevLessonLang: Lang | undefined

  const doneToday: PlanItem[] = []
  for (const s of inp.states) {
    if (s.status !== 'done' || s.updatedAt < today || !langs.some((l) => l.lang === s.lang)) continue
    if (s.lessonId.startsWith('review:')) {
      const [, lvl, range] = s.lessonId.split(':')
      doneToday.push({ key: `done-${s.id}`, kind: 'review', lang: s.lang, title: `Повторение: уроки ${range.replace('-', '–')}`, sub: cefrLabel(lvl as Cefr), minutes: REVIEW_MINUTES, link: `/course-review/${s.lang}/${lvl}/${range}`, done: true })
    } else {
      const l = COURSES[s.lang].find((x) => x.id === s.lessonId)
      if (l) doneToday.push({ key: `done-${s.id}`, kind: 'lesson', lang: s.lang, title: `Урок ${l.n}. ${l.title}`, sub: cefrLabel(l.level), minutes: lessonMinutes(l), link: `/course/${l.id}`, done: true })
    }
  }

  const plan: PlanDay[] = []
  for (let d = 0; d < days; d++) {
    const date = new Date(today + d * DAY + 12 * 3600_000)
    const dayStart = today + d * DAY, dayEnd = dayStart + DAY
    const rest = !inp.studyDays.includes(date.getDay())

    // flashcards due by the end of this day
    const cardItems: PlanItem[] = []
    for (const l of langs) {
      const cs = cardState.get(l.lang)!
      const dueNow = cs.cards.filter((c) => c.fsrs.state !== 0 && c.due < dayEnd && (d === 0 || c.due >= dayStart)).length + (cs.projected.get(d) ?? 0)
      const reviews = Math.min(cap, dueNow + cs.carry)
      const fresh = Math.min(cs.backlogNew, Math.max(0, newPerDay - (d === 0 ? cs.introducedToday : 0)))
      if (rest) { cs.carry = dueNow + cs.carry; continue }
      if (d === 0 && inp.cardsDoneToday?.includes(l.lang)) {
        cardItems.push({ key: `cards-${l.lang}-done`, kind: 'cards', lang: l.lang, title: 'Повторение карточек', sub: `${LANG_META[l.lang].name} · пройдено${cs.todayLogs ? `: ${cs.todayLogs} ответов` : ''}`, minutes: Math.max(1, Math.ceil((cs.todayLogs * CARD_SECONDS) / 60)), link: `/review?lang=${l.lang}`, done: true })
        cs.backlogNew -= fresh
        continue
      }
      cs.carry = dueNow + cs.carry - reviews
      cs.backlogNew -= fresh
      for (const k of FOLLOW_UPS) cs.projected.set(d + k, (cs.projected.get(d + k) ?? 0) + fresh)
      // reviewed cards come back too, a bit later each time
      if (reviews) cs.projected.set(d + 4, (cs.projected.get(d + 4) ?? 0) + Math.round(reviews * 0.6))
      const n = reviews + fresh
      if (n > 0) {
        cardItems.push({ key: `cards-${l.lang}-${d}`, kind: 'cards', lang: l.lang, title: `Повторение карточек`, sub: `${LANG_META[l.lang].name} · ${n} карт.${fresh ? ` (новых ${fresh})` : ''}`, minutes: Math.max(2, Math.ceil((reviews * CARD_SECONDS + fresh * NEW_CARD_SECONDS) / 60)), link: `/review?lang=${l.lang}&start=1` })
      } else if (d === 0 && cs.todayLogs > 0) {
        cardItems.push({ key: `cards-${l.lang}-done`, kind: 'cards', lang: l.lang, title: 'Повторение карточек', sub: `${LANG_META[l.lang].name} · пройдено: ${cs.todayLogs} ответов`, minutes: Math.max(1, Math.ceil((cs.todayLogs * CARD_SECONDS) / 60)), link: `/review?lang=${l.lang}`, done: true })
      }
    }
    if (rest) { plan.push({ date, rest: true, items: [], minutes: 0 }); continue }

    const items: PlanItem[] = [...(d === 0 ? doneToday : []), ...cardItems]
    let used = items.reduce((a, i) => a + i.minutes, 0)
    const budget = inp.minutesPerDay
    let first = true
    /** one language gets a new lesson per day; other languages only review */
    let lessonToday: Lang | undefined

    const pickLang = (exclude?: Lang): Lang | undefined => {
      let best: Lang | undefined, bestScore = -1
      for (const l of langs) {
        const q = queues.get(l.lang)!
        if (!q.length || (l.lang === exclude && langs.filter((x) => queues.get(x.lang)!.length).length > 1)) continue
        let score = weight(l.lang) * ((dayStart - (lastLesson.get(l.lang) ?? 0)) / DAY + 1)
        if (q[0].started) score *= 2
        if (prevLessonLang && interferes(l.lang, prevLessonLang)) score *= 0.7
        if (score > bestScore) { bestScore = score; best = l.lang }
      }
      return best
    }

    while (true) {
      const lang: Lang | undefined = carry ?? pickLang(prevLessonLang)
      if (!lang) break
      const q: Unit[] = queues.get(lang)!
      const u = q[0]
      if (!u) { carry = undefined; if (!langs.some((l) => queues.get(l.lang)!.length)) break; continue }
      const fits = used + u.minutes <= budget + TOLERANCE
      const firstLesson = u.kind === 'lesson' && !lessonToday
      // the first lesson of the day always goes in (unless the day is already full); then only what fits
      // the day's first course item always goes in; the day's new lesson also does if it overruns by at most a quarter of an hour
      const forced = (first && budget - used >= 10) || (firstLesson && used + u.minutes <= budget + 15)
      if (!(fits || forced)) break
      q.shift()
      items.push({ key: `${u.id}-${d}`, kind: u.kind, lang, title: u.title, sub: `${LANG_META[lang].name} · ${u.sub}`, minutes: u.minutes, link: u.link })
      used += u.minutes
      first = false
      if (u.kind === 'lesson') lessonToday = lang
      lastLesson.set(lang, dayStart)
      if (u.newCards) cardState.get(lang)!.backlogNew += u.newCards
      // the next part of this lesson: today if it still fits, otherwise first thing tomorrow
      if (!u.last) { carry = lang; if (q[0] && used + q[0].minutes <= budget + TOLERANCE) continue; break }
      // a course review right after the lesson that completes a block, if it fits
      carry = q[0]?.kind === 'review' ? lang : undefined
      if (u.kind === 'lesson') prevLessonLang = lang
      // after the day's lesson only its course review may follow — no second language
      if (!carry && lessonToday) break
      if (budget - used < 10) break
    }
    plan.push({ date, rest: false, items, minutes: items.reduce((a, i) => a + i.minutes, 0) })
  }
  return plan
}
