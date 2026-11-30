import type { Cefr, Curriculum, Lang, Topic, TopicKind } from '../../core/types'

/** Compact row: [id-suffix, level, kind, title, summary, can-do, prereq suffixes] */
export type Row = [string, Cefr, TopicKind, string, string, string, string[]?]

const MODULE_TITLE: Record<Cefr, string> = {
  PreA1: 'Старт: звуки, письмо, первые фразы',
  A1: 'A1 — базовое общение',
  A2: 'A2 — повседневные ситуации',
  B1: 'B1 — самостоятельность',
  B2: 'B2 — свобода и нюансы',
  C1: 'C1 — продвинутый язык',
  C2: 'C2 — мастерство',
}

export function buildCurriculum(lang: Lang, version: number, rows: Row[]): Curriculum {
  const levels = [...new Set(rows.map((r) => r[1]))]
  const topics: Topic[] = rows.map(([id, level, kind, title, summary, cando, prereq], i) => ({
    id: `${lang}.${id}`,
    level,
    module: `${lang}.${level}`,
    kind,
    title,
    summary,
    cando,
    // default dependency: previous topic of the same level, if none given
    prereq: prereq ? prereq.map((p) => `${lang}.${p}`) : i > 0 && rows[i - 1][1] === level ? [`${lang}.${rows[i - 1][0]}`] : [],
  }))
  return { lang, version, modules: levels.map((l) => ({ id: `${lang}.${l}`, level: l, title: MODULE_TITLE[l] })), topics }
}
