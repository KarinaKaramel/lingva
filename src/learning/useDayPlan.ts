import { useLiveQuery } from 'dexie-react-hooks'
import { useApp } from '../core/app'
import { db, getSetting } from '../core/db'
import { buildDayPlan, type PlanDay } from './dayPlan'

/** Live day-by-day plan for the active languages; recomputed whenever progress, cards or settings change. */
export function useDayPlan(days = 14): PlanDay[] | undefined {
  const { active } = useApp()
  const key = active.map((p) => p.lang + p.priority).join()
  return useLiveQuery(async () => {
    const langs = active.map((p) => ({ lang: p.lang, priority: p.priority }))
    const ls = langs.map((l) => l.lang)
    const [states, cards, logs, minutesPerDay, studyDays, newPerDay] = await Promise.all([
      db.lessonStates.filter((s) => !s.deleted && ls.includes(s.lang)).toArray(),
      db.cards.filter((c) => !c.deleted && ls.includes(c.lang)).toArray(),
      db.reviewLogs.filter((l) => ls.includes(l.lang) && l.at > Date.now() - 40 * 86400_000).toArray(),
      getSetting('minutesPerDay', 45),
      getSetting<number[]>('studyDays', [0, 1, 2, 3, 4, 5, 6]),
      getSetting('newPerDay', 15),
    ])
    const todayStr = new Date().toDateString()
    const cardsDoneToday = (await Promise.all(ls.map(async (l) => ((await getSetting<string>(`cardsDone:${l}`, '')) === todayStr ? l : null)))).filter((x): x is typeof ls[number] => !!x)
    return buildDayPlan({ langs, states, cards, logs, minutesPerDay: minutesPerDay as number, studyDays, newPerDay: newPerDay as number, cardsDoneToday, days })
  }, [key, days])
}
