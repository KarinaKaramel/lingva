import type { Cefr, Curriculum, Lang, Topic, TopicKind } from '../../core/types'
import { cefrLabel } from '../../core/types'

/** Topic row: [id-suffix, level, kind, title, summary, can-do, prereq suffixes?] */
export type TopicRow = [string, Cefr, TopicKind, string, string, string, string[]?]
/** Unit header: ['#', level, unit title] — starts a thematic unit (module) inside a level. */
export type UnitRow = ['#', Cefr, string]
export type Row = TopicRow | UnitRow

const isUnit = (r: Row): r is UnitRow => r[0] === '#'

/**
 * Builds a course: Level → thematic Unit → Topics. Topic ids never change (progress references them).
 * Default dependency of a topic = the previous topic of the same unit, unless prereqs are given.
 */
export function buildCurriculum(lang: Lang, version: number, rows: Row[]): Curriculum {
  const modules: Curriculum['modules'] = []
  const topics: Topic[] = []
  const unitNo: Partial<Record<Cefr, number>> = {}
  let current: { id: string; level: Cefr } | null = null
  let prevInUnit: { unit: string; id: string } | null = null

  for (const r of rows) {
    if (isUnit(r)) {
      const [, level, title] = r
      const n: number = (unitNo[level] = (unitNo[level] ?? 0) + 1)
      current = { id: `${lang}.${level}.u${n}`, level }
      modules.push({ id: current.id, level, title: `${cefrLabel(level)} · ${n}. ${title}` })
      continue
    }
    const [id, level, kind, title, summary, cando, prereq] = r
    if (!current || current.level !== level) {
      // topic without a unit header: put it into a default unit of its level
      const n: number = (unitNo[level] = (unitNo[level] ?? 0) + 1)
      current = { id: `${lang}.${level}.u${n}`, level }
      modules.push({ id: current.id, level, title: `${cefrLabel(level)} · ${n}` })
    }
    const fullId = `${lang}.${id}`
    topics.push({
      id: fullId, level, module: current.id, kind, title, summary, cando,
      prereq: prereq ? prereq.map((p) => `${lang}.${p}`) : prevInUnit && prevInUnit.unit === current.id ? [prevInUnit.id] : [],
    })
    prevInUnit = { unit: current.id, id: fullId }
  }
  return { lang, version, modules, topics }
}
