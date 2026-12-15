import { describe, expect, test } from 'vitest'
import { buildDayPlan, courseUnits, lessonParts } from './dayPlan'
import { COURSES } from '../content/course'
import type { LessonState } from '../core/db'

const NOW = new Date('2026-12-14T09:00:00').getTime()
const base = { cards: [], logs: [], minutesPerDay: 45, studyDays: [0, 1, 2, 3, 4, 5, 6], newPerDay: 15, now: NOW }
const st = (lang: 'es' | 'de' | 'pl', id: string, extra: Partial<LessonState> = {}): LessonState =>
  ({ id: `${lang}|${id}`, lang, lessonId: id, version: 1, step: 0, answers: {}, status: 'done', startedAt: NOW - 86400_000 * 3, updatedAt: NOW - 86400_000 * 3, ...extra })

describe('day plan', () => {
  test('lesson parts cover all sections without gaps', () => {
    for (const l of [...COURSES.es, ...COURSES.ar]) {
      const parts = lessonParts(l, 37)
      expect(parts[0].from).toBe(0)
      for (let i = 1; i < parts.length; i++) expect(parts[i].from).toBe(parts[i - 1].to + 1)
      expect(parts.length).toBeGreaterThanOrEqual(2)
    }
    expect(lessonParts(COURSES.es[0], 90)).toHaveLength(1)
  })

  test('units go in course order with a review after every 3 lessons', () => {
    const u = courseUnits('es', [st('es', 'es.a1.01')], 90)
    expect(u.slice(0, 3).map((x) => x.title)).toEqual([expect.stringMatching(/^Урок 2/), expect.stringMatching(/^Урок 3/), 'Повторение: уроки 1–3'])
  })

  test('alternates languages, keeps lesson parts on consecutive days, never exceeds the day much', () => {
    const plan = buildDayPlan({ ...base, langs: [{ lang: 'de', priority: 3 }, { lang: 'es', priority: 5 }, { lang: 'pl', priority: 3 }], states: [st('es', 'es.a1.01')] })
    expect(plan).toHaveLength(14)
    console.log(plan.map((d) => d.date.toDateString().slice(0, 10) + ' ' + d.minutes + "' " + d.items.map((i) => `[${i.lang} ${i.title} | ${i.sub} ${i.minutes}']`).join(' ')).join('\n'))
    const lessonsByDay = plan.map((d) => d.items.filter((i) => i.kind !== 'cards').map((i) => `${i.lang}:${i.title}:${i.sub}`))
    // every day has course work, within 45 + tolerance
    for (const d of plan) { expect(d.items.some((i) => i.kind !== 'cards')).toBe(true); expect(d.minutes).toBeLessThanOrEqual(60) }
    // part 2 directly follows part 1 of the same lesson
    for (let i = 0; i < lessonsByDay.length - 1; i++) {
      const last = lessonsByDay[i].at(-1)!
      if (/часть 1 из 2/.test(last)) expect(lessonsByDay[i + 1][0].split(':').slice(0, 2)).toEqual(last.split(':').slice(0, 2))
    }
    // one language learns a new lesson per day; every study day has one
    for (const d of plan) expect(new Set(d.items.filter((i) => i.kind === 'lesson').map((i) => i.lang)).size).toBeLessThanOrEqual(1)
    expect(plan.filter((d) => d.items.some((i) => i.kind === 'lesson')).length).toBeGreaterThanOrEqual(12)
    // all three languages get lessons within the two weeks
    const langs = new Set(plan.flatMap((d) => d.items.filter((i) => i.kind === 'lesson').map((i) => i.lang)))
    expect([...langs].sort()).toEqual(['de', 'es', 'pl'])
    // within a language, lessons are in course order
    const esTitles = plan.flatMap((d) => d.items.filter((i) => i.lang === 'es' && i.kind === 'lesson').map((i) => i.title))
    const nums = esTitles.map((t) => Number(t.match(/Урок (\d+)/)![1]))
    expect([...nums].sort((a, b) => a - b)).toEqual(nums)
  })

  test('a started lesson continues first; rest days are empty', () => {
    const plan = buildDayPlan({ ...base, studyDays: [1, 2, 3, 4, 5], langs: [{ lang: 'de', priority: 3 }, { lang: 'pl', priority: 3 }], states: [st('pl', 'pl.a1.01', { status: 'in_progress', step: 4, updatedAt: NOW - 3600_000 })] })
    const firstStudy = plan.find((d) => !d.rest)!
    expect(firstStudy.items.find((i) => i.kind === 'lesson')!.title).toMatch(/^Урок 1/)
    expect(firstStudy.items.find((i) => i.kind === 'lesson')!.lang).toBe('pl')
    for (const d of plan) if (d.rest) expect(d.items).toHaveLength(0)
  })
})
